import { randomUUID } from 'crypto';
import { BaseSyncService } from './base-sync.service.js';
import type { IPlaywrightService, IApiClientService } from '../types.js';
import { ElemeLoginService } from '../login/eleme-login.service.js';
import { convertToUnified, ElemeOrder, UnifiedOrder } from './converters/index.js';
import type { Page } from 'playwright';
import type { BrowserContext } from 'playwright';
import { app } from 'electron';
import path from 'path';
import fs from 'fs/promises';
// import { ElemeOrderData } from './converters/eleme.types.js';

/**
 * 饿了么订单同步服务
 *
 * 实现依据：docs/PLATFORM_CONFIGURATION.md「饿了么平台」章节
 *                                                           
 * 核心逻辑：
 * 1. 首次运行时，访问订单页面并拦截 API 请求，自动提取所有配置信息
 * 2. 将配置（headers、bodyParams、shopId、ksid 等）持久化保存到 JSON 文件
 * 3. 后续同步时，直接使用保存的配置（只动态替换日期和 limit）
 * 4. 失败时重新拦截并更新配置，未登录则提醒用户
 *
 * 关键配置摘要：
 * - 订单接口: https://app-api.shop.ele.me/fulfill/weborder/queryAllOrders/?method=OrderWebService.queryAllOrders
 * - 请求方法: POST，Content-Type: application/json;charset=UTF-8
 * - 时间跨度限制: 最近 30 天
 * - 单次请求建议 limit: 1000
 */

/**
 * 饿了么订单同步配置接口
 */
interface ElemeOrderConfig {
  shopId: string | number;
  ksid: string;
  headers: Record<string, string>;
  bodyParamsTemplate: {
    service: string;
    method: string;
    params: {
      shopId: string | number;
      condition: {
        offset: number;
        limit: number;
        beginTime: string;
        endTime: string;
      };
      allOrderQueryType: string;
    };
    id: string;
    metas: {
      appVersion: string;
      appName: string;
      ksid: string;
      shopId: string | number;
    };
    ncp: string;
  };
  capturedAt: string; // 配置抓取时间
}

export class ElemeSyncService extends BaseSyncService {
  /** 文档约定：订单接口完整 URL（直接请求用） */
  private static readonly ORDER_API_URL =
    'https://app-api.shop.ele.me/fulfill/weborder/queryAllOrders/?method=OrderWebService.queryAllOrders';
  /** 订单计数接口完整 URL */
  private static readonly COUNT_API_URL =
    'https://app-api.shop.ele.me/fulfill/weborder/countAllOrders/?method=OrderWebService.countAllOrders';
  /** 文档约定：订单接口路径（页面拦截时匹配用） */
  private static readonly ORDER_API_PATH = '/fulfill/weborder/queryAllOrders';
  /** 订单计数接口路径 */
  private static readonly COUNT_API_PATH = '/fulfill/weborder/countAllOrders';
  /** 文档约定：时间跨度最多 30 天 */
  private static readonly DATE_RANGE_DAYS = 30;
  /** 文档建议：单次请求 limit 1000 或更大 */
  private static readonly DEFAULT_LIMIT = 100;
  /** 单次请求最大 limit */
  private static readonly MAX_LIMIT = 1000;
  /** 文档约定：user-agent（与 Postman 一致） */
  private static readonly USER_AGENT =
    'Rajax/1 PC/1 Windows/10.0_x64 Napos/8.0.4 ID/0DD7DBFA-1795-EF70-8017-1EACA488DA71';

  private loginService: ElemeLoginService;
  private allOrders: ElemeOrder[] = [];
  private requestCount: number = 0;
  private configFilePath: string;

  constructor(
    playwrightService: IPlaywrightService,
    apiClient: IApiClientService
  ) {
    super(playwrightService, apiClient, 'eleme');
    this.loginService = new ElemeLoginService(playwrightService);

    this.loginService.on('status', data => this.emit('status', data));
    this.loginService.on('error', data => this.emit('error', data));

    // 配置文件路径：userData/eleme-config.json
    const userDataPath = app.getPath('userData');
    this.configFilePath = path.join(userDataPath, 'eleme-config.json');
    console.log(`[ElemeSyncService] 配置文件路径: ${this.configFilePath}`);
  }

  async checkLoginStatus(): Promise<boolean> {
    try {
      const result = await this.loginService.checkLoginStatus('eleme');
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform: this.platform,
        error: `检查登录状态失败: ${errorMessage}`,
      });
      return false;
    }
  }

  /**
   * 从 Cookies 中提取 shopId
   */
  private async getShopIdFromCookies(
    context: BrowserContext
  ): Promise<string | null> {
    try {
      const cookies = await context.cookies();

      // 方法1: 从名为 shopId 的 Cookie 中提取
      const shopIdCookie = cookies.find(
        c => c.name === 'shopId' || c.name === 'SHOP_ID'
      );
      if (shopIdCookie?.value) {
        console.log(
          `[ElemeSyncService] 从 Cookie 中提取到 shopId: ${shopIdCookie.value}`
        );
        return shopIdCookie.value;
      }

      // 方法2: 从其他 Cookie 的值中查找包含 shopId 的部分
      for (const cookie of cookies) {
        if (
          cookie.value.includes('shopId') ||
          cookie.value.includes('shopid')
        ) {
          // 尝试从 JSON 格式的 Cookie 中提取
          try {
            const parsed = JSON.parse(decodeURIComponent(cookie.value));
            if (parsed.shopId) {
              console.log(
                `[ElemeSyncService] 从 ${cookie.name} Cookie 解析到 shopId: ${parsed.shopId}`
              );
              return String(parsed.shopId);
            }
          } catch (e) {
            // 不是 JSON 格式，继续
          }
        }
      }

      console.log('[ElemeSyncService] ⚠️ 未从 Cookie 中找到 shopId');
      return null;
    } catch (e) {
      console.log('[ElemeSyncService] ❌ 提取 shopId 失败:', e);
      return null;
    }
  }

  /**
   * 读取保存的配置文件
   */
  private async loadConfig(): Promise<ElemeOrderConfig | null> {
    try {
      const fileContent = await fs.readFile(this.configFilePath, 'utf-8');
      const config = JSON.parse(fileContent) as ElemeOrderConfig;
      console.log(
        `[ElemeSyncService] ✅ 成功加载配置文件，shopId: ${config.shopId}, 抓取时间: ${config.capturedAt}`
      );
      return config;
    } catch (e) {
      if ((e as any).code === 'ENOENT') {
        console.log('[ElemeSyncService] 配置文件不存在，需要首次拦截');
      } else {
        console.log('[ElemeSyncService] 读取配置文件失败:', e);
      }
      return null;
    }
  }

  /**
   * 保存配置文件（持久化到 JSON 文件，确保目录存在）
   */
  private async saveConfig(config: ElemeOrderConfig): Promise<void> {
    try {
      const dir = path.dirname(this.configFilePath);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(
        this.configFilePath,
        JSON.stringify(config, null, 2),
        'utf-8'
      );
      console.log(`[ElemeSyncService] ✅ 配置已保存到: ${this.configFilePath}`);
    } catch (e) {
      console.log('[ElemeSyncService] ❌ 保存配置文件失败:', e);
      throw e;
    }
  }

  /**
   * 访问订单页面并拦截 API 请求，提取配置信息
   * @returns 成功返回配置对象，失败返回 null
   */
  private async captureConfigFromOrderPage(): Promise<ElemeOrderConfig | null> {
    console.log(
      '[ElemeSyncService] ========== 开始拦截订单页面请求 =========='
    );

    let context: BrowserContext;
    let page: Page;

    try {
      // 使用非 headless 模式（方便用户看到页面加载）
      context = await this.getContext(false);
      page = await context.newPage();

      this.emit('status', {
        platform: this.platform,
        message: '正在提取配置信息，请稍候...',
      });

      // 首次从 Cookie 中提取 shopId（未登录时无法获取，需提醒登录）
      const shopId = await this.getShopIdFromCookies(context);
      if (!shopId) {
        this.emit('status', {
          platform: this.platform,
          message: '未登录或无法获取店铺信息，请先登录饿了么',
        });
        this.emit('error', {
          platform: this.platform,
          error: '无法从 Cookie 中提取 shopId，请确认已登录',
        });
        await page.close();
        return null;
      }

      console.log(`[ElemeSyncService] 将访问订单页面，shopId: ${shopId}`);
      const orderPageUrl = `https://melody.shop.ele.me/app/shop/${shopId}/order__querying#app.shop.order.querying`;

      // 设置拦截器，监听订单列表接口
      let capturedConfig: ElemeOrderConfig | null = null;

      page.on('request', async request => {
        const url = request.url();

        // 匹配订单接口
        if (url.includes('/fulfill/weborder/queryAllOrders')) {
          console.log('[ElemeSyncService] 🎯 捕获到订单接口请求！');
          console.log(`[ElemeSyncService] URL: ${url}`);

          // 提取 headers
          const headers = request.headers();
          console.log(
            `[ElemeSyncService] Headers:`,
            JSON.stringify(headers, null, 2)
          );

          // 提取 bodyParams
          const postData = request.postData();
          if (postData) {
            try {
              const bodyParams = JSON.parse(postData);
              console.log(
                `[ElemeSyncService] Body Params:`,
                JSON.stringify(bodyParams, null, 2)
              );

              // 提取 ksid 和 shopId
              const ksid = bodyParams.metas?.ksid || '';
              const requestShopId =
                bodyParams.params?.shopId || bodyParams.metas?.shopId || shopId;

              // 构建配置对象（修改 limit，日期后续动态替换）
              capturedConfig = {
                shopId: requestShopId,
                ksid: ksid,
                headers: { ...headers },
                bodyParamsTemplate: {
                  ...bodyParams,
                  params: {
                    ...bodyParams.params,
                    condition: {
                      ...bodyParams.params.condition,
                      limit: 1000, // 硬编码为 1000
                    },
                  },
                },
                capturedAt: new Date().toISOString(),
              };

              console.log('[ElemeSyncService] ✅ 配置信息已提取');
            } catch (e) {
              console.log('[ElemeSyncService] ❌ 解析请求体失败:', e);
            }
          }
        }
      });

      // 访问订单页面
      this.emit('status', {
        platform: this.platform,
        message: '正在加载订单页面...',
      });

      await page.goto(orderPageUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      // 等待订单接口被调用（最多等待 15 秒）
      console.log('[ElemeSyncService] 等待订单接口被调用...');
      const maxWaitTime = 150000;
      const startTime = Date.now();

      while (!capturedConfig && Date.now() - startTime < maxWaitTime) {
        await page.waitForTimeout(500);
      }

      await page.close();

      if (capturedConfig) {
        console.log('[ElemeSyncService] ✅ 成功捕获配置信息');
        // 保存配置
        await this.saveConfig(capturedConfig);
        this.emit('status', {
          platform: this.platform,
          message: '配置信息已保存',
        });
        return capturedConfig;
      } else {
        console.log('[ElemeSyncService] ❌ 未能捕获到订单接口请求');
        this.emit('status', {
          platform: this.platform,
          message: '未能获取订单配置，请确认已登录后重试',
        });
        this.emit('error', {
          platform: this.platform,
          error: '未能捕获到订单接口请求，请检查网络或登录状态',
        });
        return null;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.log('[ElemeSyncService] ❌ 拦截请求失败:', e);

      // 未登录时：更新提醒并提示先登录
      if (msg.includes('未登录') || msg.includes('登录状态')) {
        this.emit('status', {
          platform: this.platform,
          message: '请先登录饿了么',
        });
        this.emit('error', {
          platform: this.platform,
          error: '未登录饿了么，请先登录',
        });
      } else {
        this.emit('error', {
          platform: this.platform,
          error: `拦截配置失败: ${msg}`,
        });
      }

      return null;
    }
  }

  /**
   * 校验日期范围是否符合「最近 30 天」限制（见 PLATFORM_CONFIGURATION.md）
   */
  private validateDateRange(startDate: string, endDate: string): void {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      throw new Error(`开始日期不能晚于结束日期: ${startDate} ~ ${endDate}`);
    }
    if (diffDays > ElemeSyncService.DATE_RANGE_DAYS) {
      throw new Error(
        `饿了么订单时间跨度不能超过 ${ElemeSyncService.DATE_RANGE_DAYS} 天，当前: ${diffDays} 天 (${startDate} ~ ${endDate})`
      );
    }
  }

  /**
   * 获取订单数据（新实现方案）
   *
   * 流程：
   * 1. 尝试加载保存的配置文件
   * 2. 如果没有配置，则访问订单页面拦截请求获取配置
   * 3. 使用配置通过 page.evaluate + fetch 发起请求
   * 4. 如果失败，重新拦截配置并重试
   */
  protected async fetchOrders(
    startDate: string,
    endDate: string
  ): Promise<ElemeOrder[]> {
    this.validateDateRange(startDate, endDate);

    this.emit('status', {
      platform: this.platform,
      message: `开始获取饿了么订单 - 日期: ${startDate === endDate ? startDate : `${startDate} 至 ${endDate}`}`,
    });

    console.log('[ElemeSyncService] ========== 订单同步开始 ==========');
    console.log(`[ElemeSyncService] 日期范围: ${startDate} ~ ${endDate}`);

    // 步骤1: 尝试加载保存的配置
    let orderConfig = await this.loadConfig();

    // 步骤2: 如果没有配置或配置过期，拦截页面获取
    if (!orderConfig || this.isConfigExpired(orderConfig)) {
      console.log(
        !orderConfig
          ? '[ElemeSyncService] 未找到配置文件'
          : '[ElemeSyncService] 配置已过期'
      );
      this.emit('status', {
        platform: this.platform,
        message: !orderConfig
          ? '首次运行，正在获取配置信息...'
          : '配置已过期，正在更新...',
      });

      orderConfig = await this.captureConfigFromOrderPage();

      if (!orderConfig) {
        this.emit('status', {
          platform: this.platform,
          message: '无法获取配置信息，请先登录饿了么',
        });
        throw new Error('无法获取配置信息，请检查登录状态');
      }
    }

    console.log(
      `[ElemeSyncService] 使用配置: shopId=${orderConfig.shopId}, ksid=${orderConfig.ksid.substring(0, 10)}...`
    );

    // 步骤3: 使用配置发起请求
    this.emit('status', {
      platform: this.platform,
      message: '正在获取订单数据...',
    });

    const orders = await this.fetchOrdersWithConfig(
      startDate,
      endDate,
      orderConfig
    );

    if (orders !== null) {
      const unique = this.deduplicateOrders(orders);
      console.log(
        `[ElemeSyncService] ✅ 获取成功，共 ${orders.length} 条订单，去重后 ${unique.length} 条`
      );
      this.emit('status', {
        platform: this.platform,
        message: `成功获取 ${orders.length} 条订单，去重后 ${unique.length} 条`,
      });
      return unique;
    }

    // 步骤4: 失败时，重新拦截配置并重试
    console.log('[ElemeSyncService] ⚠️ 使用现有配置失败，尝试重新拦截配置');
    this.emit('status', {
      platform: this.platform,
      message: '配置可能已过期，正在刷新配置...',
    });

    orderConfig = await this.captureConfigFromOrderPage();
    if (!orderConfig) {
      this.emit('status', {
        platform: this.platform,
        message: '刷新配置失败，请先登录饿了么',
      });
      throw new Error('刷新配置失败，请检查登录状态');
    }

    const retryOrders = await this.fetchOrdersWithConfig(
      startDate,
      endDate,
      orderConfig
    );
    if (retryOrders !== null) {
      const unique = this.deduplicateOrders(retryOrders);
      console.log(
        `[ElemeSyncService] ✅ 重试成功，共 ${retryOrders.length} 条订单，去重后 ${unique.length} 条`
      );
      this.emit('status', {
        platform: this.platform,
        message: `重试成功，获取 ${retryOrders.length} 条订单，去重后 ${unique.length} 条`,
      });
      return unique;
    }

    throw new Error('获取订单失败，请重新登录');
  }

  /**
   * 调用 countAllOrders 接口获取总订单数
   * @returns 总订单数；失败时返回 null
   */
  private async getOrderCount(
    page: Page,
    startDate: string,
    endDate: string,
    orderConfig: ElemeOrderConfig
  ): Promise<number | null> {
    const beginTime = `${startDate}T00:00:00`;
    const endTime = `${endDate}T23:59:59`;

    // let context: BrowserContext;
    // let page: Page;

    // try {
    //   context = await this.getContext(true);
    //   page = await context.newPage();
    // } catch (e) {
    //   this.emit('status', {
    //     platform: this.platform,
    //     message: `获取浏览器上下文失败: ${e instanceof Error ? e.message : String(e)}`,
    //   });
    //   return null;
    // }

    try {
      console.log(
        '[ElemeSyncService] ---------- 调用 countAllOrders 接口 ----------'
      );

      // 先访问订单页面，确保 Cookie 和上下文正确加载
      // try {
      //   const orderPageUrl = `https://melody.shop.ele.me/app/shop/${orderConfig.shopId}/order__querying`;
      //   await page.goto(orderPageUrl, {
      //     waitUntil: 'domcontentloaded',
      //     timeout: 10000
      //   });
      //   await page.waitForTimeout(2000);
      //   console.log('[ElemeSyncService] ✅ 订单页面上下文已加载');
      // } catch (e) {
      //   console.log('[ElemeSyncService] ⚠️ 加载订单页面失败，继续尝试请求');
      // }

      // // 检查登录状态
      // const currentUrl = page.url();
      // const notInLoginPage = !currentUrl.includes('/login');

      // if (!notInLoginPage) {
      //   console.log('[ElemeSyncService] ❌ 已跳转到登录页，需先登录');
      //   await page.close();
      //   this.emit('error', {
      //     platform: this.platform,
      //     error: '未登录饿了么，请先完成登录',
      //   });
      //   return null;
      // }

      // 构建请求参数（与用户提供的 curl 命令一致）
      // const requestId = `${randomUUID()}|${Date.now()}`;
      // const body = {
      //   service: 'OrderWebService',
      //   method: 'countAllOrders',
      //   params: {
      //     shopId: orderConfig.shopId,
      //     allOrderQueryType: 'ALL',
      //     condition: {
      //       beginTime,
      //       endTime
      //     }
      //   },
      //   id: requestId,
      //   metas: {
      //     appVersion: orderConfig.bodyParamsTemplate.metas?.appVersion || '1.0.0',
      //     appName: orderConfig.bodyParamsTemplate.metas?.appName || 'melody',
      //     ksid: orderConfig.ksid,
      //     shopId: orderConfig.shopId
      //   },
      //   ncp: orderConfig.bodyParamsTemplate.ncp || '2.0.0'
      // };
      const requestId = `${randomUUID()}|${Date.now()}`;
      const body = {
        ...orderConfig.bodyParamsTemplate,
        method: 'countAllOrders',
        id: requestId, // 更新 id
        params: {
          ...orderConfig.bodyParamsTemplate.params,
          condition: {
            beginTime, // 动态替换
            endTime, // 动态替换
            // offset,     // 动态替换
            // limit,      // 动态替换
          },
        },
      };

      // 使用保存的 headers，动态更新必要字段
      const headers: Record<string, string> = {
        ...orderConfig.headers,
        'x-eleme-requestid': requestId, // 更新 requestId
        'x-shard': `shopid=${orderConfig.shopId}`, // 更新 shopId
        referer: `https://melody.shop.ele.me/app/query?shopId=${orderConfig.shopId}`,
      };
      // console.log(`[ElemeSyncService] 请求头:`, JSON.stringify(headers, null, 2));
      // 使用保存的 headers（从登录信息中获取），动态更新必要字段
      // 这些 headers 是从订单列表接口请求中捕获的，包含了所有必要的认证信息
      // const headers: Record<string, string> = {
      //   ...orderConfig.headers,
      //   'x-eleme-requestid': requestId, // 更新 requestId
      //   'x-shard': `shopid=${orderConfig.shopId}`, // 更新 shopId
      //   referer: `https://melody.shop.ele.me/app/query?shopId=${orderConfig.shopId}`,
      //   origin: 'https://melody.shop.ele.me',
      //   'sec-fetch-site': 'same-site',
      //   'sec-fetch-mode': 'cors',
      //   'sec-fetch-dest': 'empty',
      //   'accept-language': 'zh-CN',
      //   'user-agent': ElemeSyncService.USER_AGENT,
      //   'accept': 'application/json, text/plain, */*',
      //   'authority': 'app-api.shop.ele.me'
      // };

      console.log(
        `[ElemeSyncService] 计数接口 URL: ${ElemeSyncService.COUNT_API_URL}`
      );
      console.log(`[ElemeSyncService] 请求体:`, JSON.stringify(body, null, 2));
      console.log(
        `[ElemeSyncService] 请求头:`,
        JSON.stringify(headers, null, 2)
      );

      // 生成 curl 命令，方便在 Postman 中测试
      const curlCommand = this.generateCurlCommand(
        ElemeSyncService.COUNT_API_URL,
        headers,
        body
      );
      this.emit('status', {
        platform: this.platform,
        message: `订单计数接口 curl 命令已生成`,
        data: {
          type: 'curl',
          curlType: 'count',
          command: curlCommand,
        },
      });

      this.emit('status', {
        platform: this.platform,
        message: '正在获取订单总数...',
      });

      // 在浏览器环境中执行 fetch（使用与订单列表接口相同的方式）
      const response = await page.evaluate(
        async ({ url, headers, body }) => {
          try {
            const response = await fetch(url, {
              method: 'POST',
              headers: headers,
              body: JSON.stringify(body),
              credentials: 'include', // 🔑 自动携带所有 Cookie 和风控信息
            });

            if (!response.ok) {
              const text = await response.text();
              return {
                success: false,
                status: response.status,
                statusText: response.statusText,
                error: `HTTP ${response.status}: ${text.substring(0, 200)}`,
                isAuthError:
                  response.status === 401 ||
                  response.status === 403 ||
                  text.includes('认证') ||
                  text.includes('过期') ||
                  text.includes('登录'),
              };
            }

            const data = await response.json();
            return {
              success: true,
              status: response.status,
              statusText: response.statusText,
              data: data,
            };
          } catch (error: any) {
            return {
              success: false,
              error: error.message || String(error),
              stack: error.stack,
            };
          }
        },
        {
          url: ElemeSyncService.COUNT_API_URL,
          headers: headers,
          body: body,
        }
      );

      console.log(
        `[ElemeSyncService] 计数接口响应状态: ${response.status || '未知'} ${response.statusText || ''}`
      );

      if (!response.success) {
        console.log(
          `[ElemeSyncService] ❌ 计数接口请求失败: ${response.error}`
        );

        // 检测是否是认证错误
        if (response.isAuthError) {
          console.log('[ElemeSyncService] ❌ 认证错误，可能是 bx-et 过期');
          this.emit('error', {
            platform: this.platform,
            error: '认证已过期，请重新登录',
          });
          return null;
        }

        this.emit('error', {
          platform: this.platform,
          error: `订单计数接口请求失败: ${response.error}`,
        });
        return null;
      }

      const data = response.data;

      // 检查是否被风控拦截
      if (
        data &&
        typeof data === 'object' &&
        (data.rgv587_flag === 'sm' ||
          data.url?.includes('bixi.alicdn.com/punish'))
      ) {
        console.log('[ElemeSyncService] ❌ 请求被防护系统拦截');
        this.emit('error', {
          platform: this.platform,
          error: '请求被防护系统拦截，请检查登录状态',
        });
        return null;
      }

      console.log(
        `[ElemeSyncService] ✅ 计数接口返回数据:`,
        JSON.stringify(data, null, 2)
      );

      // 提取总订单数
      const totalCount = data?.result ?? 0;
      console.log(`[ElemeSyncService] 解析到总订单数: ${totalCount}`);

      return totalCount;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.log(`[ElemeSyncService] ❌ 计数接口请求异常:`, e);
      this.emit('error', {
        platform: this.platform,
        error: `订单计数请求失败: ${msg}`,
      });
      return null;
    }
  }

  /**
   * 使用保存的配置发起订单请求
   * 采用后端方案：page.evaluate() + fetch() + credentials: 'include'
   * @returns 订单列表；失败时返回 null
   */
  private async fetchOrdersWithConfig(
    startDate: string,
    endDate: string,
    orderConfig: ElemeOrderConfig,
    retryCount: number = 0
  ): Promise<any[] | null> {
    const beginTime = `${startDate}T00:00:00`;
    const endTime = `${endDate}T23:59:59`;

    let context: BrowserContext;
    let page: Page;

    try {
      context = await this.getContext(true);
      page = await context.newPage();
    } catch (e) {
      this.emit('status', {
        platform: this.platform,
        message: `获取浏览器上下文失败: ${e instanceof Error ? e.message : String(e)}`,
      });
      return null;
    }

    try {
      console.log('[ElemeSyncService] ---------- 开始获取订单数据 ----------');

      // 先访问订单页面，确保 Cookie 和上下文正确加载（对齐后端实现）
      this.emit('status', {
        platform: this.platform,
        message: '正在加载订单页面上下文...',
      });

      try {
        const orderPageUrl = `https://melody.shop.ele.me/app/shop/${orderConfig.shopId}/order__querying`;
        await page.goto(orderPageUrl, {
          waitUntil: 'domcontentloaded',
          timeout: 10000,
        });
        await page.waitForTimeout(2000);
        console.log('[ElemeSyncService] ✅ 订单页面上下文已加载');
      } catch (e) {
        console.log('[ElemeSyncService] ⚠️ 加载订单页面失败，继续尝试请求');
      }

      // 检查登录状态：优先以 URL 为准，Cookie 检查作为辅助
      const currentUrl = page.url();
      const notInLoginPage = !currentUrl.includes('/login');

      const allContextCookies = await context.cookies();
      const cookieNames = allContextCookies.map(c => c.name);
      const hasKeyCookies =
        cookieNames.includes('USERID') ||
        cookieNames.includes('SID') ||
        cookieNames.includes('ELEME_KEY') ||
        cookieNames.includes('ksid'); // ksid 也是关键标识

      if (!notInLoginPage) {
        console.log('[ElemeSyncService] ❌ 已跳转到登录页，需先登录');
        await page.close();

        // 尝试重新获取配置
        if (retryCount < 2) {
          console.log('[ElemeSyncService] 尝试重新获取配置...');
          this.emit('status', {
            platform: this.platform,
            message: '认证已过期，正在重新获取配置...',
          });

          const newConfig = await this.captureConfigFromOrderPage();
          if (newConfig) {
            return this.fetchOrdersWithConfig(
              startDate,
              endDate,
              newConfig,
              retryCount + 1
            );
          }
        }

        this.emit('error', {
          platform: this.platform,
          error: '未登录饿了么，请先完成登录',
        });
        return null;
      }

      if (!hasKeyCookies) {
        console.log(
          '[ElemeSyncService] ⚠️ 未检测到关键 Cookie，但当前在订单页，尝试继续请求',
          {
            url: currentUrl,
            cookieNames: cookieNames.join(', '),
          }
        );
      } else {
        console.log('[ElemeSyncService] ✅ 登录状态正常');
      }

      // 第一步：获取总订单数
      const totalCount = await this.getOrderCount(
        page,
        startDate,
        endDate,
        orderConfig
      );
      if (totalCount === null) {
        console.log('[ElemeSyncService] ❌ 获取订单总数失败，使用默认单次请求');

        // 尝试重新获取配置
        if (retryCount < 2) {
          console.log(
            '[ElemeSyncService] 可能是 bx-et 过期，尝试重新获取配置...'
          );
          this.emit('status', {
            platform: this.platform,
            message: '认证可能已过期，正在重新获取配置...',
          });

          await page.close();
          const newConfig = await this.captureConfigFromOrderPage();
          if (newConfig) {
            return this.fetchOrdersWithConfig(
              startDate,
              endDate,
              newConfig,
              retryCount + 1
            );
          }
          // 如果重新获取配置失败，创建新页面继续执行
          context = await this.getContext(true);
          page = await context.newPage();
        }

        // 如果获取总订单数失败，使用默认单次请求
        const orders = await this.fetchOrdersPage(
          page,
          orderConfig,
          beginTime,
          endTime,
          0,
          ElemeSyncService.DEFAULT_LIMIT
        );
        await page.close();
        return orders;
      }

      console.log(`[ElemeSyncService] 总订单数: ${totalCount}`);
      this.emit('status', {
        platform: this.platform,
        message: `共 ${totalCount} 条订单，正在获取...`,
      });

      // 第二步：根据总订单数决定是否分页
      const allOrders: ElemeOrder[] = [];
      const limit = ElemeSyncService.DEFAULT_LIMIT;
      const pageCount = Math.ceil(totalCount / limit);

      console.log(
        `[ElemeSyncService] 需要 ${pageCount} 页数据，每页 ${limit} 条`
      );

      // 逐页获取订单
      for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
        const offset = pageIndex * limit;
        console.log(
          `[ElemeSyncService] 获取第 ${pageIndex + 1}/${pageCount} 页，offset: ${offset}`
        );

        this.emit('status', {
          platform: this.platform,
          message: `正在获取第 ${pageIndex + 1}/${pageCount} 页订单...`,
        });

        const pageOrders = await this.fetchOrdersPage(
          page,
          orderConfig,
          beginTime,
          endTime,
          offset,
          limit
        );
        if (!pageOrders || !Array.isArray(pageOrders)) {
          console.log(
            `[ElemeSyncService] ❌ 获取第 ${pageIndex + 1} 页失败，停止分页`
          );

          // 尝试重新获取配置
          if (retryCount < 2) {
            console.log(
              '[ElemeSyncService] 可能是 bx-et 过期，尝试重新获取配置...'
            );
            this.emit('status', {
              platform: this.platform,
              message: '认证可能已过期，正在重新获取配置...',
            });

            await page.close();
            const newConfig = await this.captureConfigFromOrderPage();
            if (newConfig) {
              return this.fetchOrdersWithConfig(
                startDate,
                endDate,
                newConfig,
                retryCount + 1
              );
            }
          }

          break;
        }

        allOrders.push(...pageOrders);
        console.log(
          `[ElemeSyncService] 第 ${pageIndex + 1} 页获取成功，累计 ${allOrders.length} 条`
        );

        // 防止请求过快被风控，添加小延迟
        if (pageIndex < pageCount - 1) {
          await page.waitForTimeout(1000);
        }
      }

      await page.close();

      console.log(
        `[ElemeSyncService] ✅ 分页获取完成，共 ${allOrders.length} 条订单`
      );
      return allOrders;
    } catch (e) {
      await page.close();
      const msg = e instanceof Error ? e.message : String(e);
      console.log(`[ElemeSyncService] ❌ 请求异常:`, e);

      // 尝试重新获取配置
      if (retryCount < 2) {
        console.log(
          '[ElemeSyncService] 可能是 bx-et 过期，尝试重新获取配置...'
        );
        this.emit('status', {
          platform: this.platform,
          message: '认证可能已过期，正在重新获取配置...',
        });

        const newConfig = await this.captureConfigFromOrderPage();
        if (newConfig) {
          return this.fetchOrdersWithConfig(
            startDate,
            endDate,
            newConfig,
            retryCount + 1
          );
        }
      }

      this.emit('error', {
        platform: this.platform,
        error: `直接请求订单接口失败: ${msg}`,
      });
      return null;
    }
  }

  /**
   * 检查配置是否过期
   * @param orderConfig 订单配置
   * @returns 是否过期
   */
  private isConfigExpired(orderConfig: ElemeOrderConfig): boolean {
    const capturedAt = new Date(orderConfig.capturedAt);
    const now = new Date();
    const diffHours = (now.getTime() - capturedAt.getTime()) / (1000 * 60 * 60);
    return diffHours > 24; // 配置超过 24 小时认为过期
  }

  /**
   * 生成 curl 命令，方便在 Postman 中测试
   * @param url 请求 URL
   * @param headers 请求头
   * @param body 请求体
   * @returns curl 命令字符串
   */
  private generateCurlCommand(
    url: string,
    headers: Record<string, string>,
    body: any
  ): string {
    let curlCommand = `curl '${url}' \\\n`;

    // 添加请求头
    Object.entries(headers).forEach(([key, value]) => {
      curlCommand += `  -H '${key}: ${value}' \\\n`;
    });

    // 添加请求体
    curlCommand += `  --data-raw '${JSON.stringify(body)}' \\\n`;

    // 添加压缩选项
    curlCommand += `  --compressed`;

    return curlCommand;
  }

  /**
   * 分页获取订单数据
   * @param page 浏览器页面
   * @param orderConfig 订单配置
   * @param beginTime 开始时间
   * @param endTime 结束时间
   * @param offset 偏移量
   * @param limit 每页数量
   * @returns 订单列表；失败时返回 null
   */
  private async fetchOrdersPage(
    page: Page,
    orderConfig: ElemeOrderConfig,
    beginTime: string,
    endTime: string,
    offset: number,
    limit: number
  ): Promise<ElemeOrder[] | null> {
    try {
      // 使用保存的配置，动态替换日期、offset 和 limit
      const requestId = `${randomUUID()}|${Date.now()}`;
      const body = {
        ...orderConfig.bodyParamsTemplate,
        id: requestId, // 更新 id
        params: {
          ...orderConfig.bodyParamsTemplate.params,
          condition: {
            ...orderConfig.bodyParamsTemplate.params.condition,
            beginTime, // 动态替换
            endTime, // 动态替换
            offset, // 动态替换
            limit, // 动态替换
          },
        },
      };

      // 使用保存的 headers，动态更新必要字段
      const headers: Record<string, string> = {
        ...orderConfig.headers,
        'x-eleme-requestid': requestId, // 更新 requestId
        'x-shard': `shopid=${orderConfig.shopId}`, // 更新 shopId
        referer: `https://melody.shop.ele.me/app/query?shopId=${orderConfig.shopId}`,
      };

      console.log(
        `[ElemeSyncService] 发起请求：offset=${offset}, limit=${limit}`
      );

      // 生成 curl 命令，方便在 Postman 中测试
      const curlCommand = this.generateCurlCommand(
        ElemeSyncService.ORDER_API_URL,
        headers,
        body
      );
      this.emit('status', {
        platform: this.platform,
        message: `订单列表接口 curl 命令已生成`,
        data: {
          type: 'curl',
          curlType: 'list',
          command: curlCommand,
        },
      });

      // 在浏览器环境中执行 fetch（对齐后端实现，关键：credentials: 'include'）
      const response = await page.evaluate(
        async ({ url, headers, body }) => {
          try {
            const response = await fetch(url, {
              method: 'POST',
              headers: headers,
              body: JSON.stringify(body),
              credentials: 'include', // 🔑 自动携带所有 Cookie 和风控信息
            });

            if (!response.ok) {
              const text = await response.text();
              return {
                success: false,
                status: response.status,
                statusText: response.statusText,
                error: `HTTP ${response.status}: ${text.substring(0, 200)}`,
                isAuthError:
                  response.status === 401 ||
                  response.status === 403 ||
                  text.includes('认证') ||
                  text.includes('过期') ||
                  text.includes('登录'),
              };
            }

            const data = await response.json();
            return {
              success: true,
              status: response.status,
              statusText: response.statusText,
              data: data,
            };
          } catch (error: any) {
            return {
              success: false,
              error: error.message || String(error),
              stack: error.stack,
            };
          }
        },
        {
          url: ElemeSyncService.ORDER_API_URL,
          headers: headers,
          body: body,
        }
      );

      console.log(
        `[ElemeSyncService] 接口响应状态: ${response.status || '未知'} ${response.statusText || ''}`
      );

      if (!response.success) {
        console.log(`[ElemeSyncService] ❌ 接口请求失败: ${response.error}`);

        // 检测是否是认证错误
        if (response.isAuthError) {
          console.log('[ElemeSyncService] ❌ 认证错误，可能是 bx-et 过期');
          this.emit('error', {
            platform: this.platform,
            error: '认证已过期，请重新登录',
          });
          return null;
        }

        this.emit('error', {
          platform: this.platform,
          error: `订单接口请求失败: ${response.error}`,
        });
        return null;
      }

      const data = response.data;

      // 检查是否被风控拦截（对齐后端实现）
      if (
        data &&
        typeof data === 'object' &&
        (data.rgv587_flag === 'sm' ||
          data.url?.includes('bixi.alicdn.com/punish'))
      ) {
        console.log('[ElemeSyncService] ❌ 请求被防护系统拦截');
        this.emit('error', {
          platform: this.platform,
          error: '请求被防护系统拦截，请检查登录状态',
        });
        return null;
      }

      // console.log(`[ElemeSyncService] ✅ 接口返回数据:`, JSON.stringify(data, null, 2));

      const orders =
        data?.result?.orders ??
        data?.result?.data ??
        data?.result?.list ??
        data?.data ??
        data?.orders ??
        [];

      console.log(
        `[ElemeSyncService] 解析到订单数组: ${Array.isArray(orders) ? orders.length : '非数组'} 条`
      );

      if (!Array.isArray(orders)) {
        console.log(
          `[ElemeSyncService] ❌ 订单数据格式异常，result 字段: ${data?.result ? Object.keys(data.result).join(', ') : '无'}`
        );
        this.emit('error', {
          platform: this.platform,
          error: '订单接口返回格式异常',
        });
        return null;
      }

      return orders;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.log(`[ElemeSyncService] ❌ 分页请求异常:`, e);
      this.emit('error', {
        platform: this.platform,
        error: `分页请求失败: ${msg}`,
      });
      return null;
    }
  }

  /**
   * 通过打开订单管理页面并拦截请求获取订单（回退方案）
   */
  // private async fetchOrdersViaPage(
  //   startDate: string,
  //   endDate: string,
  //   orderUrl: string
  // ): Promise<any[]> {
  //   console.log('[ElemeSyncService] ---------- 使用页面拦截方式 ----------');
  //   console.log(`[ElemeSyncService] 将打开页面: ${orderUrl}`);

  //   this.allOrders = [];
  //   this.requestCount = 0;
  //   const beginTime = `${startDate}T00:00:00`;
  //   const endTime = `${endDate}T23:59:59`;

  //   const page = await this.createPage();
  //   try {
  //     await page.route(
  //       `**${ElemeSyncService.ORDER_API_PATH}**`,
  //       async route => {
  //         const request = route.request();
  //         console.log(`[ElemeSyncService] 🔄 拦截到订单请求: ${request.url()}`);

  //         const postData = request.postData();
  //         if (!postData) {
  //           console.log('[ElemeSyncService] ⚠️ 请求没有 body，放行原始请求');
  //           await route.continue();
  //           return;
  //         }

  //         try {
  //           const body = JSON.parse(postData);
  //           console.log(
  //             '[ElemeSyncService] 原始请求体:',
  //             JSON.stringify(body, null, 2)
  //           );

  //           if (!body.params) body.params = {};
  //           if (!body.params.condition) body.params.condition = {};
  //           body.params.condition.beginTime = beginTime;
  //           body.params.condition.endTime = endTime;
  //           body.params.condition.offset = 0;
  //           body.params.condition.limit = ElemeSyncService.DEFAULT_LIMIT;
  //           body.params.allOrderQueryType =
  //             body.params.allOrderQueryType ?? 'ALL';

  //           console.log(
  //             '[ElemeSyncService] 修改后请求体:',
  //             JSON.stringify(body, null, 2)
  //           );
  //           await route.continue({ postData: JSON.stringify(body) });
  //         } catch (e) {
  //           console.log(
  //             '[ElemeSyncService] ❌ 解析请求体失败，放行原始请求:',
  //             e
  //           );
  //           await route.continue();
  //         }
  //       }
  //     );

  //     this.setupResponseInterceptor(page);

  //     this.emit('status', {
  //       platform: this.platform,
  //       message: '正在访问订单管理页面...',
  //     });

  //     await page.goto(orderUrl, { waitUntil: 'networkidle', timeout: 30000 });
  //     console.log(`[ElemeSyncService] 页面已加载，当前 URL: ${page.url()}`);
  //     await page.waitForTimeout(2000);

  //     if (page.url().includes('/login')) {
  //       console.log('[ElemeSyncService] ❌ 页面跳转到登录页，需要先登录');
  //       throw new Error('检测到需要登录，请先完成饿了么登录');
  //     }

  //     await page.waitForTimeout(5000);
  //     console.log(
  //       `[ElemeSyncService] 等待 5 秒后，拦截到 ${this.requestCount} 个请求，累计 ${this.allOrders.length} 条订单`
  //     );

  //     if (this.allOrders.length === 0) {
  //       console.log(
  //         '[ElemeSyncService] 未自动拦截到订单，尝试手动触发查询按钮'
  //       );
  //       this.emit('status', {
  //         platform: this.platform,
  //         message: '未自动加载订单，尝试触发查询...',
  //       });
  //       await this.tryTriggerQuery(page);
  //       await page.waitForTimeout(3000);
  //       console.log(
  //         `[ElemeSyncService] 手动触发后，拦截到 ${this.requestCount} 个请求，累计 ${this.allOrders.length} 条订单`
  //       );
  //     }

  //     console.log(
  //       `[ElemeSyncService] 最终拦截到 ${this.allOrders.length} 条订单`
  //     );
  //     this.emit('status', {
  //       platform: this.platform,
  //       message: `共获取到 ${this.allOrders.length} 条订单`,
  //     });

  //     const uniqueOrders = this.deduplicateOrders(this.allOrders);
  //     console.log(
  //       `[ElemeSyncService] 去重后剩余 ${uniqueOrders.length} 条订单`
  //     );
  //     this.emit('status', {
  //       platform: this.platform,
  //       message: `去重后剩余 ${uniqueOrders.length} 条订单`,
  //     });

  //     return uniqueOrders;
  //   } catch (error) {
  //     const errorMessage = error instanceof Error ? error.message : '未知错误';
  //     this.emit('error', {
  //       platform: this.platform,
  //       error: `获取订单数据失败: ${errorMessage}`,
  //     });
  //     throw error;
  //   } finally {
  //     await page.close();
  //   }
  // }

  /**
   * 尝试在页面上点击查询/搜索按钮以触发请求
   */
  private async tryTriggerQuery(page: Page): Promise<void> {
    const selectors = [
      'button:has-text("查询")',
      'button:has-text("搜索")',
      '[class*="query"]',
      '[class*="search"]',
    ];
    for (const selector of selectors) {
      try {
        const btn = await page.$(selector);
        if (btn && (await btn.isVisible())) {
          await btn.click();
          return;
        }
      } catch {
        // 继续下一个
      }
    }
  }

  /**
   * 设置订单接口响应拦截（仅处理 queryAllOrders，按文档提取 result.orders 等）
   */
  private setupResponseInterceptor(page: Page): void {
    console.log(
      '[ElemeSyncService] 已设置响应拦截器，监听 queryAllOrders 接口'
    );

    page.on('response', async response => {
      const url = response.url();
      if (
        !url.includes(ElemeSyncService.ORDER_API_PATH) &&
        !url.includes('queryAllOrders')
      ) {
        return;
      }

      console.log(`[ElemeSyncService] 🎯 拦截到订单接口响应: ${url}`);
      console.log(`[ElemeSyncService] 响应状态: ${response.status()}`);

      try {
        const contentType = response.headers()['content-type'] || '';
        if (!contentType.includes('json')) {
          console.log(
            `[ElemeSyncService] ⚠️ 响应不是 JSON 格式: ${contentType}`
          );
          return;
        }

        const data = await response.json();
        console.log(
          `[ElemeSyncService] 接口返回数据:`,
          JSON.stringify(data, null, 2)
        );

        if (this.requestCount === 0) {
          this.emit('status', {
            platform: this.platform,
            message: `已拦截订单接口: ${url.includes('queryAllOrders') ? 'queryAllOrders' : 'fulfill/weborder'}`,
          });
        }

        const orders =
          data?.result?.orders ??
          data?.result?.data ??
          data?.result?.list ??
          data?.data ??
          data?.orders ??
          [];

        console.log(
          `[ElemeSyncService] 提取订单: ${Array.isArray(orders) ? orders.length : '非数组'} 条`
        );

        if (Array.isArray(orders) && orders.length > 0) {
          this.allOrders.push(...orders);
          this.requestCount++;
          console.log(
            `[ElemeSyncService] ✅ 第 ${this.requestCount} 个请求成功，获取 ${orders.length} 条订单，累计: ${this.allOrders.length}`
          );
          this.emit('status', {
            platform: this.platform,
            message: `[请求${this.requestCount}] 拦截 ${orders.length} 条，累计: ${this.allOrders.length}`,
          });
        } else if (this.requestCount === 0 && data?.result) {
          console.log(
            `[ElemeSyncService] ⚠️ 响应中未找到订单数组，result 字段: ${Object.keys(data.result).join(', ')}`
          );
          this.emit('status', {
            platform: this.platform,
            message: `响应结构: result.${Object.keys(data.result).join(', result.')}`,
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '未知错误';
        console.log(`[ElemeSyncService] ❌ 解析响应失败:`, err);
        this.emit('error', {
          platform: this.platform,
          error: `解析订单接口响应失败: ${msg}`,
        });
      }
    });
  }

  private deduplicateOrders(orders: ElemeOrder[]): ElemeOrder[] {
    const seen = new Set<string>();
    return orders.filter(order => {
      const orderId = order.orderId?.toString();
      if (!orderId) return true;
      const key = orderId.toString();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /** 格式化为统一格式并精简 orderData 以减小上传体积 */
  protected async formatOrders(
    orders: ElemeOrder[],
    // _date: string
  ): Promise<UnifiedOrder[]> {
    const list: UnifiedOrder[] =
      [];
    for (const order of orders) {
      try {
        const [unified] = convertToUnified('eleme', [order], 'upload');
        if (unified && unified.platform) list.push(unified as UnifiedOrder);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '未知错误';
        this.emit('error', {
          platform: this.platform,
          error: `订单格式化失败: ${msg}`,
        });
      }
    }
    return list;
  }
}
