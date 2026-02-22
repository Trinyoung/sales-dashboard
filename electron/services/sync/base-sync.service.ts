import { EventEmitter } from 'events';
import type { Page, BrowserContext } from 'playwright';
import type {
  Platform,
  PlatformConfig,
  IPlaywrightService,
  IApiClientService,
  ISyncService,
  SyncResult,
  // SyncOptions,
  StatusEventData,
  ErrorEventData,
} from '../types.js';
import type { UnifiedOrder } from './converters/unified-order.types.js';
import type { JdOrderData } from './converters/jd.types.js';
import type { MeituanOrderData } from './converters/meituan.types.js';
import type { ElemeOrderData } from './converters/eleme.types.js';
/**
 * 基础同步服务
 * 提供通用的订单同步功能，包括：
 * - 订单数据上传
 * - 错误处理和重试机制
 * - 进度事件通知
 */
export abstract class BaseSyncService
  extends EventEmitter
  implements ISyncService
{
  protected playwrightService: IPlaywrightService;
  protected apiClient: IApiClientService;
  protected platform: Platform;
  protected maxRetryCount: number = 3;
  protected retryDelay: number = 2000; // 2秒

  constructor(
    playwrightService: IPlaywrightService,
    apiClient: IApiClientService,
    platform: Platform
  ) {
    super();
    this.playwrightService = playwrightService;
    this.apiClient = apiClient;
    this.platform = platform;
  }

  /**
   * 同步指定日期的订单
   */
  async syncOrderByDate(date: string): Promise<SyncResult> {
    return this.syncDateRange(date, date);
  }

  /**
   * 同步日期范围的订单
   * ✅ 优化：任务完成后自动关闭浏览器上下文，释放内存
   */
  async syncDateRange(startDate: string, endDate: string): Promise<SyncResult> {
    const dateRange =
      startDate === endDate ? startDate : `${startDate} 至 ${endDate}`;

    this.emit('status', {
      platform: this.platform,
      message: `开始同步 ${this.platform} 订单 - 日期: ${dateRange}`,
    } as StatusEventData);

    try {
      // 检查登录状态
      const isLoggedIn = await this.checkLoginStatus();
      if (!isLoggedIn) {
        const errorMsg = `请先登录 ${this.platform} 平台`;
        this.emit('error', {
          platform: this.platform,
          error: errorMsg,
        } as ErrorEventData);
        return {
          success: false,
          message: errorMsg,
        };
      }

      let retryCount = 0;
      let lastError: Error | null = null;

      // 重试逻辑
      while (retryCount < this.maxRetryCount) {
        try {
          this.emit('status', {
            platform: this.platform,
            message: `正在同步订单（尝试 ${retryCount + 1}/${this.maxRetryCount}）...`,
          } as StatusEventData);

          // 获取订单数据（由子类实现）
          const orders = await this.fetchOrders(startDate, endDate);

          if (!orders || orders.length === 0) {
            this.emit('status', {
              platform: this.platform,
              message: `日期 ${dateRange} 没有订单数据`,
            } as StatusEventData);
            return {
              success: true,
              message: `日期 ${dateRange} 没有订单数据`,
              data: {
                date: startDate,
                orderCount: 0,
                uploadedCount: 0,
              },
            };
          }

          console.log(
            `[${this.platform}] 步骤1: 获取到 ${orders.length} 条订单，开始格式化`
          );
          this.emit('status', {
            platform: this.platform,
            message: `获取到 ${orders.length} 条订单，正在格式化为统一格式（精简体积）...`,
          } as StatusEventData);

          const formattedOrders = await this.formatOrders(orders, startDate);
          console.log(
            `[${this.platform}] 步骤2: 格式化完成，共 ${formattedOrders.length} 条，准备上传`
          );

          this.emit('status', {
            platform: this.platform,
            message: `格式化完成，开始上传 ${formattedOrders.length} 条到后端...`,
          } as StatusEventData);

          console.log(
            `[${this.platform}] 步骤3: 即将调用 uploadOrders，formattedOrders.length=${formattedOrders.length}`
          );
          const uploadResult = await this.uploadOrders(formattedOrders);
          console.log(
            `[${this.platform}] 步骤4: uploadOrders 返回，count=${uploadResult.count}`
          );

          const successMsg = `日期 ${dateRange} 的订单同步成功，共 ${orders.length} 条订单，上传 ${uploadResult.count} 条`;
          this.emit('status', {
            platform: this.platform,
            message: successMsg,
          } as StatusEventData);

          return {
            success: true,
            message: successMsg,
            data: {
              date: startDate,
              orderCount: orders.length,
              uploadedCount: uploadResult.count,
              failedCount: orders.length - uploadResult.count,
            },
          };
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));
          retryCount++;
          console.error(
            `[${this.platform}] syncDateRange 捕获异常:`,
            lastError.message,
            lastError.stack
          );

          const errorMsg = `同步失败（尝试 ${retryCount}/${this.maxRetryCount}）: ${lastError.message}`;
          this.emit('error', {
            platform: this.platform,
            error: errorMsg,
          } as ErrorEventData);

          // 如果不是最后一次重试，等待后重试
          if (retryCount < this.maxRetryCount) {
            this.emit('status', {
              platform: this.platform,
              message: `${this.retryDelay / 1000} 秒后重试...`,
            } as StatusEventData);
            await this.delay(this.retryDelay);
          }
        }
      }

      // 所有重试都失败
      const finalErrorMsg = `同步失败，已重试 ${this.maxRetryCount} 次: ${lastError?.message || '未知错误'}`;
      this.emit('error', {
        platform: this.platform,
        error: finalErrorMsg,
      } as ErrorEventData);

      return {
        success: false,
        message: finalErrorMsg,
      };
    } finally {
      // ✅ 同步任务完成后（无论成功或失败），自动关闭浏览器上下文，释放内存
      console.log(
        `[${this.platform}] 同步任务完成，正在关闭浏览器上下文释放内存...`
      );
      try {
        await this.playwrightService.closeContext(this.platform);
        console.log(`[${this.platform}] ✓ 浏览器上下文已关闭，内存已释放`);
      } catch (error) {
        // 关闭失败不影响同步结果，只记录日志
        console.warn(`[${this.platform}] 关闭浏览器上下文时出错:`, error);
      }
    }
  }

  /**
   * 检查登录状态（由子类实现）
   */
  abstract checkLoginStatus(): Promise<boolean>;

  /**
   * 格式化订单数据为统一格式（由子类实现）
   * @param orders 原始订单数据
   * @param date 日期
   * @returns 格式化后的订单数组
   */
  protected abstract formatOrders(
    orders: JdOrderData[]|MeituanOrderData[]|ElemeOrderData[]|undefined[],
    date: string
  ): Promise<UnifiedOrder[]>;

  /**
   * 获取订单数据（由子类实现）
   * @param startDate 开始日期 (YYYY-MM-DD)
   * @param endDate 结束日期 (YYYY-MM-DD)
   * @returns 订单数据数组
   */
  protected abstract fetchOrders(
    startDate: string,
    endDate: string
  ): Promise<JdOrderData[]|MeituanOrderData[]|ElemeOrderData[]|undefined>;

  /**
   * 上传订单数据到后端（POST /unified-order/upload，原始订单由后端转换）
   * @param orders 格式化后的订单数据
   * @param _date 日期（保留参数，用于日志等）
   */
  protected async uploadOrders(
    orders: UnifiedOrder[]
  ): Promise<{ success: boolean; count: number }> {
    console.log(
      `[${this.platform}] uploadOrders 进入，orders.length=${orders.length}`
    );
    try {
      const batchSize = 50;
      let totalUploaded = 0;
      for (let i = 0; i < orders.length; i += batchSize) {
        const batch = orders.slice(i, i + batchSize);
        const batchNumber = Math.floor(i / batchSize) + 1;
        const totalBatches = Math.ceil(orders.length / batchSize);

        console.log(
          `[${this.platform}] 批次 ${batchNumber}/${totalBatches}: 即将调用 apiClient.uploadOrders，batch.length=${batch.length}`
        );
        this.emit('status', {
          platform: this.platform,
          message: `正在上传第 ${batchNumber}/${totalBatches} 批订单（${batch.length} 条）...`,
        } as StatusEventData);

        try {
          const result = await this.apiClient.uploadOrders({
            platform: this.platform,
            orders: batch,
          });
          console.log(
            `[${this.platform}] 批次 ${batchNumber} 上传成功，result.count=${result.count}`
          );

          totalUploaded += result.count;

          this.emit('status', {
            platform: this.platform,
            message: `第 ${batchNumber} 批订单上传成功（${result.count} 条）`,
          } as StatusEventData);
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : '未知错误';
          console.error(
            `[${this.platform}] 批次 ${batchNumber} 上传失败:`,
            errorMsg
          );
          this.emit('error', {
            platform: this.platform,
            error: `第 ${batchNumber} 批订单上传失败: ${errorMsg}`,
          } as ErrorEventData);
          // 继续上传下一批，不中断整个流程
        }

        // 批次之间稍作延迟，避免服务器压力过大
        if (i + batchSize < orders.length) {
          await this.delay(500);
        }
      }

      return {
        success: true,
        count: totalUploaded,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : '未知错误';
      throw new Error(`上传订单失败: ${errorMsg}`);
    }
  }

  /**
   * 延迟函数
   */
  protected delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 获取平台配置
   */
  protected getPlatformConfig(): PlatformConfig | undefined {
    return this.playwrightService.getPlatformConfig(this.platform);
  }

  /**
   * 获取浏览器上下文（用于订单同步）
   * 从 localStorage 注入 Cookie 创建临时上下文，无需持久化存储
   * @param headless 是否使用无头模式。如果未指定，则根据环境自动判断（生产环境为 true，开发/测试环境为 false）
   */
  protected async getContext(headless?: boolean): Promise<BrowserContext> {
    return this.playwrightService.createContextForSync(this.platform, headless);
  }

  /**
   * 创建新页面
   * @param headless 是否使用无头模式。如果未指定，则根据环境自动判断（生产环境为 true，开发/测试环境为 false）
   */
  protected async createPage(headless?: boolean): Promise<Page> {
    const context = await this.getContext(headless);
    return context.newPage();
  }

  /**
   * 等待页面加载完成
   */
  protected async waitForPageLoad(
    page: Page,
    timeout: number = 30000
  ): Promise<void> {
    await page.waitForLoadState('domcontentloaded', { timeout });
    await page.waitForTimeout(1000); // 额外等待1秒确保页面完全加载
  }

  /**
   * 安全地执行操作，自动处理错误
   */
  protected async safeExecute<T>(
    operation: () => Promise<T>,
    errorMessage: string
  ): Promise<T | null> {
    try {
      return await operation();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform: this.platform,
        error: `${errorMessage}: ${errorMsg}`,
      } as ErrorEventData);
      return null;
    }
  }
}
