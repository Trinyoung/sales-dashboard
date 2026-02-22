import { BaseSyncService } from './base-sync.service.js';
import type { IPlaywrightService, IApiClientService } from '../types.js';
import { MeituanLoginService } from '../login/meituan-login.service.js';
import { convertToUnified } from './converters/index.js';
import type { Frame, Page } from 'playwright';
import dayjs from 'dayjs';
import { UnifiedOrder } from './converters/unified-order.types.js';
import { MeituanOrder } from './converters/meituan.types.js';

/**
 * 美团订单同步服务
 * 从后端代码迁移：src/meituan-sync/services/meituan-playwright-sync.service.ts
 */
export class MeituanSyncService extends BaseSyncService {
  private loginService: MeituanLoginService;
  private allOrders: MeituanOrder[] = [];
  private requestCount: number = 0;
  private pageNum: number = 1;
  private pageCount: number = 1;
  // private arrowButton: Locator | null = null;
  // private hashframeLocator: FrameLocator | null = null;

  constructor(
    playwrightService: IPlaywrightService,
    apiClient: IApiClientService
  ) {
    super(playwrightService, apiClient, 'meituan');
    this.loginService = new MeituanLoginService(playwrightService);

    // 转发登录服务的事件
    this.loginService.on('status', data => this.emit('status', data));
    this.loginService.on('error', data => this.emit('error', data));
    this.pageNum = 1;
  }

  /**
   * 检查登录状态
   */
  async checkLoginStatus(): Promise<boolean> {
    try {
      console.log('[MeituanSyncService] 开始检查登录状态...');
      const result = await this.loginService.checkLoginStatus('meituan');
      console.log(`[MeituanSyncService] 登录状态检查结果: ${result}`);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      console.error(`[MeituanSyncService] 检查登录状态失败:`, errorMessage);
      this.emit('error', {
        platform: this.platform,
        error: `检查登录状态失败: ${errorMessage}`,
      });
      return false;
    }
  }

  /**
   * 获取订单数据
   */
  protected async fetchOrders(
    startDate: string,
    endDate: string
  ): Promise<MeituanOrder[]> {
    this.pageNum = 1;
    this.pageCount = 1;
    const config = this.getPlatformConfig();
    if (!config) {
      throw new Error('无法获取美团平台配置');
    }

    // 重置状态
    this.allOrders = [];
    this.requestCount = 0;

    // 订单同步时根据环境自动判断是否显示浏览器（开发/测试环境显示，生产环境隐藏）
    const page = await this.createPage();

    try {
      this.emit('status', {
        platform: this.platform,
        message: `开始获取美团订单数据 - 日期: ${startDate === endDate ? startDate : `${startDate} 至 ${endDate}`}`,
      });

      // 设置API响应拦截器

      // 访问订单管理页面
      this.emit('status', {
        platform: this.platform,
        message: '正在访问订单管理页面...',
      });
      // console.log(`开始访问订单管理页面：${config.orderUrl}`);
      await page.goto(config.orderUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });
      this.setupResponseInterceptor(page);
      // 页面中，随机点三次
      for (let n = 0; n <= 3; n++) {
        await page.click('body', {
          position: {
            x: Math.random() * 1000 + 200,
            y: Math.random() * 600 + 200,
          }, // 随机位置
          delay: 150, // 慢点击
        });
      }

      // 2. 滚动页面（补充人工交互特征）
      await page.mouse.wheel(0, Math.random() * 200 + 100);
      await page.waitForTimeout(500);
      // const hashframeLocator = page.frameLocator('iframe#hashframe');
      // const startTimeInput = hashframeLocator.locator('input[placeholder="开始时间"]');

      // console.log(`箭头按钮是否可见：${isExists}`);
      // await this.arrowButton?.waitFor({ state: 'visible', timeout: 20000, onTimeout: () => console.log('arrowButton not found') });

      if (startDate !== dayjs().format('YYYY-MM-DD')) {
        // 第一步：同步创建 Locator 对象（关键！不连写 fill，仅获取定位器）
        await this.selectSpecifiedDate(page, startDate, endDate);
      }
      page.waitForTimeout(30000);
      // 检查是否需要登录
      const currentUrl = page.url();
      if (currentUrl.includes('/login')) {
        throw new Error('检测到需要登录，请先调用登录方法');
      }

      // 设置日期
      // await this.setDateRange(page, startDate, endDate);

      // 点击查询按钮
      // await this.clickQueryButton(page);

      // 等待订单数据加载，增加等待时间确保能够监听到订单列表接口
      console.log('[meituan] 等待订单数据加载，监听订单列表接口...');
      this.emit('status', {
        platform: this.platform,
        message: '等待订单数据加载，监听订单列表接口...',
      });

      // 增加等待时间，确保能够监听到订单列表接口的响应
      // 先等待 5 秒，确保页面加载和 API 调用完成
      await page.waitForTimeout(5000);

      // 检查是否获取到订单数据
      if (this.allOrders.length === 0) {
        console.log('[meituan] 未获取到订单数据，再等待 3 秒...');
        this.emit('status', {
          platform: this.platform,
          message: '未获取到订单数据，再等待 3 秒...',
        });
        // 再等待 3 秒，确保能够监听到订单列表接口
        await page.waitForTimeout(3000);
      }

      // 处理分页
      // await this.handlePagination(page);

      this.emit('status', {
        platform: this.platform,
        message: `共获取到 ${this.allOrders.length} 条订单`,
      });

      // 去重
      const uniqueOrders = this.deduplicateOrders(this.allOrders);
      this.emit('status', {
        platform: this.platform,
        message: `去重后剩余 ${uniqueOrders.length} 条订单`,
      });

      return uniqueOrders;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform: this.platform,
        error: `获取订单数据失败: ${errorMessage}`,
      });
      throw error;
    } finally {
      await page.close();
    }
  }
  /** 格式化为统一格式并精简 orderData 以减小上传体积 */
  protected async formatOrders(orders: MeituanOrder[]): Promise<UnifiedOrder[]> {
    console.log(
      `[meituan] formatOrders 进入，输入 orders.length=${orders.length}`
    );
    const list: UnifiedOrder[] = [];
    for (const order of orders) {
      try {
        const [unified] = convertToUnified('meituan', [order], 'upload');
        if (unified) list.push(unified as UnifiedOrder);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '未知错误';
        console.error(`[meituan] formatOrders 单条失败:`, msg);
        this.emit('error', {
          platform: this.platform,
          error: `订单格式化失败: ${msg}`,
        });
      }
    }
    console.log(`[meituan] formatOrders 完成，输出 list.length=${list.length}`);
    return list;
  }

  /**
   * 设置API响应拦截器
   */
  private setupResponseInterceptor(page: Page): void {
    page.on('response', async response => {
      const url = response.url();
      // 拦截订单列表API
      if (url.includes('/gw/api/unified/r/order/list/page/history')) {
        try {
          const contentType = response.headers()['content-type'] || '';
          if (!contentType.includes('json')) {
            return;
          }

          const data = await response.json();

          // 记录首次拦截的API
          if (this.requestCount === 0) {
            this.emit('status', {
              platform: this.platform,
              message: `拦截到订单API: ${url.substring(Math.max(0, url.length - 60))}`,
            });
          }

          // 提取订单数据（兼容多种响应结构）
          const orders = data?.data?.orderList || [];
          this.pageCount = data?.data?.pageInfo?.pageCount || this.pageCount;
          this.pageNum = data?.data?.pageInfo?.pageNum || this.pageNum;

          if (Array.isArray(orders) && orders.length > 0) {
            this.allOrders.push(...orders);
            this.requestCount++;
            this.emit('status', {
              platform: this.platform,
              message: `[请求${this.requestCount}] 拦截到 ${orders.length} 条订单，累计: ${this.allOrders.length}`,
            });
          }
          // if (this.pageNum < this.pageCount) {
          //   this.pageNum++;
          //   this.arrowButton?.click();
          //   if (!this.arrowButton) {
          //     this.arrowButton = this.hashframeLocator.locator('i.roo-icon.roo-icon-chevron-right');
          //     const buttonCount = await this.arrowButton?.count();
          //     console.log(`箭头按钮数量：${buttonCount}`);
          //     const isExists = await this.arrowButton.isVisible();
          //     if (!isExists) {
          //       console.log('箭头按钮未找到');
          //       return;
          //     }
          //   }
          //   this.arrowButton?.click();
          // }
        } catch (err) {
          // 忽略非JSON响应或解析错误
          const errorMsg = err instanceof Error ? err.message : '未知错误';
          this.emit('error', {
            platform: this.platform,
            error: `解析API响应失败: ${errorMsg}`,
          });
        }
      }
    });
  }

  /**
   * 设置日期范围
   */
  // private async setDateRange(page: Page, startDate: string, endDate: string): Promise<void> {
  //   this.emit('status', {
  //     platform: this.platform,
  //     message: `设置日期范围: ${startDate} 至 ${endDate}`,
  //   });

  //   try {
  //     // await page.waitForTimeout(2000);

  //     // 方式1：尝试点击日期输入框并输入日期
  //     const dateInputSelectors = [
  //       'input[type="text"]',
  //       '.roo-input',
  //       'input.roo-input',
  //     ];

  //     let dateSet = false;
  //     for (const selector of dateInputSelectors) {
  //       try {
  //         const inputs = await page.$$(selector);
  //         this.emit('status', {
  //           platform: this.platform,
  //           message: `找到设置日期Input：${inputs[0]}~${inputs[1]}`
  //         })
  //         if (inputs.length >= 2) {
  //           // 开始日期
  //           await inputs[0].click();
  //           await page.waitForTimeout(500);
  //           await inputs[0].fill('');
  //           await inputs[0].type(startDate);
  //           await page.waitForTimeout(300);

  //           // 结束日期
  //           await inputs[1].click();
  //           await page.waitForTimeout(500);
  //           await inputs[1].fill('');
  //           await inputs[1].type(endDate);
  //           await page.waitForTimeout(300);

  //           dateSet = true;
  //           break;
  //         }
  //       } catch (err) {
  //         continue;
  //       }
  //     }

  //     // 方式2：如果方式1失败，使用JavaScript直接设置
  //     if (!dateSet) {
  //       await page.evaluate(
  //         ({ startDate, endDate }) => {
  //           const inputs = Array.from(
  //             document.querySelectorAll('input[type="text"]')
  //           ) as HTMLInputElement[];
  //           if (inputs.length >= 2) {
  //             inputs[0].value = startDate;
  //             inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
  //             inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
  //             inputs[0].dispatchEvent(new Event('blur', { bubbles: true }));

  //             inputs[1].value = endDate;
  //             inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
  //             inputs[1].dispatchEvent(new Event('change', { bubbles: true }));
  //             inputs[1].dispatchEvent(new Event('blur', { bubbles: true }));
  //           }
  //         },
  //         { startDate, endDate }
  //       );
  //     }

  //     await page.waitForTimeout(1000);
  //   } catch (error) {
  //     const errorMessage = error instanceof Error ? error.message : '未知错误';
  //     this.emit('error', {
  //       platform: this.platform,
  //       error: `设置日期失败: ${errorMessage}`,
  //     });
  //   }
  // }

  private parseTargetDate(dateStr: string): {
    year: number;
    month: number;
    cnMonth: string;
    day: number;
  } {
    // 校验日期格式
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(dateStr)) {
      throw new Error(`传入的日期格式错误：${dateStr}，请使用YYYY-MM-DD格式`);
    }

    // 拆分年/月/日
    const [year, month, day] = dateStr.split('-').map(Number);
    // 中文月份映射（适配RooUI的“一月”“二月”）
    const cnMonthMap = [
      '一月',
      '二月',
      '三月',
      '四月',
      '五月',
      '六月',
      '七月',
      '八月',
      '九月',
      '十月',
      '十一月',
      '十二月',
    ];

    return {
      year,
      month,
      cnMonth: cnMonthMap[month - 1], // 数字月转中文月（1→一月）
      day,
    };
  }

  private async selectSpecifiedDate(
    page: Page,
    startDate: string,
    endDate: string
  ): Promise<void> {
    const start = this.parseTargetDate(startDate);
    const end = this.parseTargetDate(endDate);

    // 等待 iframe 加载完成
    const iframe = await page.waitForSelector('iframe#hashframe', {
      state: 'attached',
    });
    const frame = await iframe.contentFrame();
    if (!frame) throw new Error('无法获取 iframe 的 contentFrame');
    console.log(iframe, '找到iframe了');
    // 1. 点击开始时间输入框
    const startInput = await frame.waitForSelector(
      'input[placeholder="开始时间"]',
      { state: 'visible' }
    );
    console.log(startInput, '找到开始时间输入框了');
    await startInput.click();

    // 2. 选择开始日期
    await this.pickDateInPicker(
      page,
      frame,
      start.year,
      start.cnMonth,
      start.day
    );

    // 3. 点击结束时间输入框
    const endInput = await frame.waitForSelector(
      'input[placeholder="结束时间"]',
      { state: 'visible' }
    );
    await endInput.click();

    // 4. 选择结束日期
    await this.pickDateInPicker(page, frame, end.year, end.cnMonth, end.day);

    // 5. 验证结果
    const [startVal, endVal] = await Promise.all([
      (await frame.$('input[placeholder="开始时间"]'))!.inputValue(),
      (await frame.$('input[placeholder="结束时间"]'))!.inputValue(),
    ]);
    console.log(
      `🔍 验证结果：开始时间输入框：${startVal}，结束时间输入框：${endVal}`
    );
    this.emit('status', {
      platform: this.platform,
      message: `🔍 验证结果：开始时间输入框：${startVal}，结束时间输入框：${endVal}`,
    });
  }

  /**
   * 在弹出的日期选择面板中完成年月日选择
   * 注意：日期弹层是挂载在顶层 document.body，而非 iframe 内部
   */
  private async pickDateInPicker(
    page: Page,
    frame: Frame,
    targetYear: number,
    targetCnMonth: string,
    targetDay: number
  ): Promise<void> {
    // 辅助函数：尝试在 frame 或 page 中查找元素
    const tryFindElement = async (selector: string, options: any = {}) => {
      try {
        return await frame.waitForSelector(selector, options);
      } catch (error) {
        console.log(
          `Frame 中未找到 ${selector}，尝试在页面中查找:`,
          (error as Error).message
        );
        return await page.waitForSelector(selector, options);
      }
    };

    // 等待日期弹层出现
    const datePicker = await tryFindElement('div.roo-datepicker', {
      state: 'visible',
    });
    console.log(datePicker, '日期弹层出现了');
    // 1. 切到年份选择
    // 1. 获取年引发器并点击（div.action-select 下第一个 a 标签）
    let yearTrigger = null;
    try {
      // 首先尝试在 frame 中查找
      yearTrigger = frame
        .locator('.roo-datepicker')
        .first()
        .locator('.roo-datepicker-days .action-select a')
        .first();
      await yearTrigger.waitFor({ state: 'visible' });
      console.log('在 frame 中找到年份选择器');
    } catch (error) {
      // 如果 frame 中找不到，尝试在 page 中查找
      console.log('Frame 中未找到年份选择器，尝试在页面中查找:', (error as Error).message);
      yearTrigger = page
        .locator('.roo-datepicker')
        .first()
        .locator('.roo-datepicker-days .action-select a')
        .first();
      await yearTrigger.waitFor({ state: 'visible' });
      console.log('在页面中找到年份选择器');
    }
    await yearTrigger.click();

    console.log(yearTrigger, '找到年份选择器了');

    await tryFindElement('div.roo-datepicker-years', { state: 'visible' });
    console.log('年份选择器出现了');
    // 2. 选年份
    const yearBtn = await tryFindElement(
      `div.roo-datepicker-years a:text("${targetYear}")`,
      { state: 'visible' }
    );
    await yearBtn.click();
    console.log(yearBtn, '点击了年份');
    // 3. 等待并切到月份选择
    const monthPicker = await tryFindElement('div.roo-datepicker-months', {
      state: 'visible',
    });
    console.log(monthPicker, '月份选择器出现了');
    // 4. 选月份
    const monthBtn = await tryFindElement(
      `div.roo-datepicker-months a:text("${targetCnMonth}")`,
      { state: 'visible' }
    );
    console.log(monthBtn, '点击了月份');
    await monthBtn.click();
    console.log('点击了月份');

    // 4. 等待日期面板出现
    const dayPicker = await tryFindElement(
      'div.roo-datepicker-days[style*="display: block"]',
      { state: 'visible' }
    );
    console.log(dayPicker, '日期选择器出现了');
    // 5. 选具体日期（排除禁用、上月、下月残留）
    const daySelector = `div.roo-datepicker-days td:not(.disabled):not(.old):not(.new) a:text("${targetDay}")`;
    const dayBtn = await tryFindElement(daySelector, { state: 'visible' });
    console.log(dayBtn, '点击了日期');
    await dayBtn.click();
    console.log('点击了日期');
    // 6. 等待弹层关闭
    try {
      await frame.waitForSelector('div.roo-datepicker', { state: 'hidden' });
    } catch (error) {
      console.log(
        'Frame 中未找到隐藏的日期选择器，尝试在页面中查找:',
        (error as Error).message
      );
      await page.waitForSelector('div.roo-datepicker', { state: 'hidden' });
    }
    console.log('日期选择器关闭了');
  }

  // private async selectSpecifiedDate(
  //   page: Page,
  //   frameLocator: FrameLocator,
  //   startDate: string,
  //   endDate: string,
  // ) {
  //   const start = this.parseTargetDate(startDate);
  //   const end = this.parseTargetDate(endDate);
  //   const startTimeInput = await frameLocator.locator('input[placeholder="开始时间"]')
  //   // const endTimeInput = await frameLocator.locator('input[placeholder="结束时间"]')
  //   await startTimeInput.click({delay: 50}); // 点击时间;
  //   const switchToMonthAndBackToDays = async (targetYear: number, targetCnMonth: string) => {
  //     // 1. 先定位年份选择器，点击年份（触发年份/月份面板展开）
  //     const yearSelector = page?.locator(`div.action-select a:text("${targetYear}")`).first();
  //     await yearSelector.waitFor({ state: 'visible' });
  //     await yearSelector.click({ delay: 80 }); // 慢点击，适配RooUI交互延迟

  //     // 2. 等待月份选择面板显示，点击目标月份
  //     const monthPanel = page.locator('div.roo-datepicker-months');
  //     await monthPanel.waitFor({ state: 'visible' }); // 等待月份面板展开
  //     const targetMonth = monthPanel.locator(`td.month a:text("${targetCnMonth}")`).first();
  //     await targetMonth.waitFor({ state: 'visible' });
  //     await targetMonth.click({ delay: 80 }); // 点击具体月份，触发切回日期面板

  //     // 3. 关键：等待日期面板（days）重新显示（核心修复点）
  //     const daysPanel = page.locator('div.roo-datepicker-days[style*="display: block"]');
  //     await daysPanel.waitFor({
  //       state: 'visible',
  //       timeout: 10000
  //     });

  //     // 4. 返回激活的日期面板
  //     return daysPanel;
  //   };

  //   const startPanel = await switchToMonthAndBackToDays(start.year, start.cnMonth);
  // // 定位开始日期：非禁用 + 非上月/下月残留日期 + 日期数字匹配
  //   const startDay = startPanel.locator(
  //     `div.roo-datepicker-days td:not(.disabled):not(.old):not(.new) a:text("${start.day}")`
  //   ).first();
  //   await startDay.waitFor({ state: 'visible' });
  //   await startDay.click({ delay: 100 }); // 模拟人类点击
  //   // console.log(`✅ 已选中开始日期：${start.fullDate}`);

  //   // ========== 步骤5：选择结束日期 ==========
  //   const endPanel = await switchToMonthAndBackToDays(end.year, end.cnMonth);
  //   // 定位结束日期（规则同开始日期）
  //   const endDay = endPanel.locator(
  //     `div.roo-datepicker-days td:not(.disabled):not(.old):not(.new) a:text("${end.day}")`
  //   ).first();
  //   await endDay.waitFor({ state: 'visible' });
  //   await endDay.click({ delay: 100 });
  //   // console.log(`✅ 已选中结束日期：${end.fullDate}`);

  //   // ========== 步骤6：验证选择结果（可选） ==========
  //   const endTimeInput = frameLocator.locator('input[placeholder="结束时间"]');
  //   const [startInputValue, endInputValue] = await Promise.all([
  //     startTimeInput.inputValue(),
  //     endTimeInput.inputValue()
  //   ]);
  //   console.log(`🔍 验证结果：`);
  //   console.log(`   开始时间输入框：${startInputValue}`);
  //   console.log(`   结束时间输入框：${endInputValue}`);
  //   this.emit('status', {
  //     platform: this.platform,
  //     message: `🔍 验证结果：开始时间输入框：${startInputValue}，结束时间输入框：${endInputValue}`,
  //   });
  //   // 可选：若选择后弹窗未关闭，点击页面空白处关闭
  //   // await page.click('body', { position: { x: 10, y: 10 } });
  // }
  /**
   * 处理分页
   */
  // private async handlePagination(page: Page): Promise<void> {
  //   let hasNextPage = true;
  //   let pageNum = 1;
  //   const maxPages = 20; // 最多翻20页

  //   while (hasNextPage && pageNum <= maxPages) {
  //     this.emit('status', {
  //       platform: this.platform,
  //       message: `正在处理第 ${pageNum} 页...`,
  //     });

  //     // 等待表格或列表加载
  //     try {
  //       await page.waitForSelector('table, .order-list, .order-table, .el-table', {
  //         timeout: 10000,
  //       });
  //     } catch (error) {
  //       // 忽略超时错误
  //     }

  //     await page.waitForTimeout(2000);

  //     // 检查是否有下一页
  //     hasNextPage = await page.evaluate(() => {
  //       const nextButton = document.querySelector(
  //         '.el-pagination .btn-next:not(.disabled), .pagination .next:not(.disabled)'
  //       );
  //       return (
  //         nextButton !== null && !nextButton.classList.contains('disabled')
  //       );
  //     });

  //     if (hasNextPage) {
  //       try {
  //         await page.click('.el-pagination .btn-next, .pagination .next');
  //         await page.waitForTimeout(2000);
  //         pageNum++;
  //       } catch (error) {
  //         hasNextPage = false;
  //       }
  //     }
  //   }

  //   if (pageNum >= maxPages) {
  //     this.emit('status', {
  //       platform: this.platform,
  //       message: `已达到最大翻页次数（${maxPages}页），停止翻页`,
  //     });
  //   }
  // }

  /**
   * 订单去重
   */
  private deduplicateOrders(orders: MeituanOrder[]): MeituanOrder[] {
    const seen = new Set<string>();

    return orders.filter(order => {
      // 提取订单ID（支持多种结构）
      const orderId =
        order.orderInfo?.unifiedOrderInfo?.wmOrderViewId ||
        order.orderInfo?.unifiedOrderInfo?.wmOrderId ||
        order.commonInfo?.wm_order_id_view ||
        order.wmOrderViewId ||
        order.orderId ||
        order.id ||
        order.orderIdView ||
        order.wm_order_id_view;

      if (!orderId) {
        // 保留没有ID的订单用于调试
        return true;
      }

      const key = orderId.toString();
      if (seen.has(key)) {
        return false; // 重复订单，过滤掉
      }
      seen.add(key);
      return true;
    });
  }
}
