import { BaseSyncService } from './base-sync.service.js';
import type { IPlaywrightService, IApiClientService } from '../types.js';
import { JdLoginService } from '../login/jd-login.service.js';
import { convertToUnified } from './converters/index.js';
// import { humanDelay, humanScroll } from './human-behavior.js';
import { getCookies } from '../platform-cookie-store.service.js';
// import type { Page } from 'playwright';
import { JdOrder, JdOrderData } from './converters/jd.types.js';
import type { UnifiedOrder } from './converters/unified-order.types.js';
/**
 * 京东订单同步服务
 * 从后端代码迁移：src/jd-sync/services/jd-playwright-sync.service.ts
 */
/** 京东 601 风控错误，用于触发重试 */
export class Jd601Error extends Error {
  constructor(message = '京东接口返回 601（风控拦截）') {
    super(message);
    this.name = 'Jd601Error';
  }
}

export class JdSyncService extends BaseSyncService {
  private loginService: JdLoginService;
  private allOrders: JdOrderData[] = [];
  private requestCount: number = 0;
  /** 是否在本次请求中检测到 601 风控 */
  private error601Detected = false;

  constructor(
    playwrightService: IPlaywrightService,
    apiClient: IApiClientService
  ) {
    super(playwrightService, apiClient, 'jd');
    this.loginService = new JdLoginService(playwrightService);

    // 转发登录服务的事件
    this.loginService.on('status', data => this.emit('status', data));
    this.loginService.on('error', data => this.emit('error', data));
  }

  /**
   * 检查登录状态
   */
  async checkLoginStatus(): Promise<boolean> {
    try {
      console.log('[JdSyncService] 开始检查登录状态...');
      const result = await this.loginService.checkLoginStatus('jd');
      console.log(`[JdSyncService] 登录状态检查结果: ${result}`);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      console.error(`[JdSyncService] 检查登录状态失败:`, errorMessage);
      this.emit('error', {
        platform: this.platform,
        error: `检查登录状态失败: ${errorMessage}`,
      });
      return false;
    }
  }

  /** 当前获取的订单是否为闪送格式（用于 formatOrders 选择转换器） */
  private lastFetchWasShansong = false;

  /**
   * 获取订单数据（优先尝试直接调用 API，失败则回退到 Playwright；601 时尝试闪送接口）
   * 含 601 风控检测，失败不自动重试，避免触发反爬虫
   */
  protected async fetchOrders(
    startDate: string,
    endDate: string
  ): Promise<JdOrderData[]|undefined> {
    this.lastFetchWasShansong = false;
    const config = this.getPlatformConfig();
    if (!config) {
      throw new Error('无法获取京东平台配置');
    }

    // const stationNo = config.stationNo;

    // 1. 优先尝试 order.jddj.com 外卖接口（需配置 stationNo）
    // if (stationNo) {
    try {
      const orders = await this.fetchOrdersViaApi(startDate, endDate);
      console.log(orders, 'orders is bbbbb');
      if (orders !== null && orders.length > 0) {
        return orders;
      }
    } catch (e) {
      if (e instanceof Jd601Error) {
        // 2. 601 风控时，尝试闪送接口
        this.emit('status', {
          platform: this.platform,
          message: '检测到 601 风控，尝试闪送接口...',
        });
        try {
          const shansongOrders = await this.fetchOrdersViaShansong(
            startDate,
            endDate,
            // stationNo
          );
          if (shansongOrders !== null && shansongOrders.length > 0) {
            this.lastFetchWasShansong = true;
            return shansongOrders;
          }
        } catch (shansongErr) {
          const msg =
            shansongErr instanceof Error
              ? shansongErr.message
              : String(shansongErr);
          this.emit('status', {
            platform: this.platform,
            message: `闪送接口失败: ${msg}`,
          });
          console.warn('[JdSyncService] 闪送接口失败:', msg);
        }
        throw e;
      }
      const msg = e instanceof Error ? e.message : String(e);
      this.emit('status', {
        platform: this.platform,
        message: `直接 API 失败: ${msg}，回退到浏览器模式...`,
      });
      console.warn('[JdSyncService] 直接 API 失败，回退 Playwright:', msg);
    }
    // }

    // 3. 回退到 Playwright 浏览器自动化
    // try {
    //   return await this.fetchOrdersViaPlaywright(startDate, endDate);
    // } catch (e) {
    //   if (e instanceof Jd601Error && stationNo) {
    //     // Playwright 也 601，尝试闪送接口
    //     this.emit('status', {
    //       platform: this.platform,
    //       message: '浏览器模式 601 风控，尝试闪送接口...',
    //     });
    //     try {
    //       const shansongOrders = await this.fetchOrdersViaShansong(startDate, endDate);
    //       if (shansongOrders !== null && shansongOrders.length > 0) {
    //         this.lastFetchWasShansong = true;
    //         return shansongOrders;
    //       }
    //     } catch (shansongErr) {
    //       const msg = shansongErr instanceof Error ? shansongErr.message : String(shansongErr);
    //       this.emit('status', {
    //         platform: this.platform,
    //         message: `闪送接口失败: ${msg}`,
    //       });
    //       console.warn('[JdSyncService] 闪送接口失败:', msg);
    //     }
    //   }
    //   throw e;
    // }
  }

  /**
   * 直接调用 order.jddj.com 订单接口（无需 Playwright）
   */
  private async fetchOrdersViaApi(
    startDate: string,
    endDate: string
    // stationNo: string
  ): Promise<JdOrderData[] | null> {
    const cookies = await getCookies('jd');
    if (!cookies || cookies.length === 0) {
      throw new Error('未找到京东登录信息，请先登录');
    }

    const cookieStr = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    const allOrders: JdOrderData[] = [];
    const pageSize = 20;
    let pageNo = 1;
    let hasMore = true;
    console.log(cookieStr, 'cookieStr is bbbbb');
    this.emit('status', {
      platform: this.platform,
      message: `直接调用订单接口 - 日期: ${startDate === endDate ? startDate : `${startDate} 至 ${endDate}`}`,
    });

    while (hasMore) {
      const params = new URLSearchParams({
        o2oOrderType: '10000',
        pageNo: String(pageNo),
        pageSize: String(pageSize),
        orderBy: '',
        desc: 'true',
        preStartDeliveryTime: `${startDate} 00:00:00`,
        preEndDeliveryTime: `${endDate} 23:59:59`,
        startTimeQuery: `${startDate} 00:00:00`,
        endTimeQuery: `${endDate} 23:59:59`,
        stationNo: '',
      });

      const url = `https://order.jddj.com/order/newManager/tabQuery/all?${params.toString()}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          authority: 'order.jddj.com',
          accept: 'application/json, text/javascript, */*; q=0.01',
          'accept-language': 'zh-CN',
          cookie: cookieStr,
          referer: 'https://order.jddj.com/static/web/html/pick_assistant.html',
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'x-requested-with': 'XMLHttpRequest',
        },
        credentials: 'include',
        // compress: true
      });
      // const response = await fetch(url, {
      //   method: 'GET',
      //   headers: {
      //     'authority': 'order.jddj.com',
      //     'accept': 'application/json, text/javascript, */*; q=0.01',
      //     'accept-language': 'zh-CN',
      //     'referer': 'https://order.jddj.com/static/web/html/pick_assistant.html',
      //     'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      //     'x-requested-with': 'XMLHttpRequest',
      //     'Accept-Encoding': 'gzip, deflate, br',
      //     'cookie': cookie // 传入修复编码后的Cookie
      //   },
      //   credentials: 'include',
      //   compress: true
      // });
      if (!res.ok) {
        throw new Error(`请求失败: ${res.status} ${res.statusText}`);
      }

      const data = await res.json();

      // 检测 601 风控
      const code =
        data?.code ?? data?.result?.code ?? data?.errorCode ?? data?.status;
      if (code === 601 || code === '601') {
        throw new Jd601Error(
          '京东接口 601（风控拦截）。为避免触发反爬虫，请勿连续重试，建议半小时后再试。'
        );
      }
      console.log(data, 'data is bbbbb');
      const orders = data?.result?.newOrderinfoMains?.resultList || [];

      if (Array.isArray(orders) && orders.length > 0) {
        allOrders.push(...orders);
        this.emit('status', {
          platform: this.platform,
          message: `[API] 第 ${pageNo} 页获取 ${orders.length} 条，累计: ${allOrders.length}`,
        });
      }

      hasMore = Array.isArray(orders) && orders.length >= pageSize;
      pageNo++;
      if (pageNo > 50) break;
    }

    const uniqueOrders = this.deduplicateOrders(allOrders);
    this.emit('status', {
      platform: this.platform,
      message: `共获取到 ${uniqueOrders.length} 条订单`,
    });
    return uniqueOrders;
  }

  /**
   * 闪送接口：601 时作为备选方案，返回 listOrderinfoproduct 格式
   * 接口：sff.jddj.com POST，api=dsm.o2o.order.cater.ofcOrderListQuery
   */
  private async fetchOrdersViaShansong(
    startDate: string,
    endDate: string
    // stationNo: string
  ): Promise<JdOrderData[] | null> {
    const cookies = await getCookies('jd');
    if (!cookies || cookies.length === 0) {
      throw new Error('未找到京东登录信息，请先登录');
    }

    const cookieStr = cookies.map(c => `${c.name}=${c.value}`).join('; ');
    const allOrders: JdOrderData[] = [];
    const pageSize = 20;
    let pageNo = 1;
    let hasMore = true;

    this.emit('status', {
      platform: this.platform,
      message: `调用闪送接口 - 日期: ${startDate === endDate ? startDate : `${startDate} 至 ${endDate}`}`,
    });

    const apiUrl =
      'https://sff.jddj.com/api?v=1.0&appId=YNE4XWZFDHXOYGKZU5FN&api=dsm.o2o.order.cater.ofcOrderListQuery';

    while (hasMore) {
      const body = JSON.stringify({
        pageNo,
        stationNo: '',
        tabId: 1,
        tagId: 1,
        orderStartTimeBegin: startDate,
        orderStartTimeEnd: endDate,
        pageSize,
      });

      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          authority: 'sff.jddj.com',
          accept: 'application/json, text/javascript, */*; q=0.01',
          'accept-language': 'zh-CN',
          'content-type': 'application/json;charset=UTF-8',
          cookie: cookieStr,
          referer: 'https://store.jddj.com/',
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'x-requested-with': 'XMLHttpRequest',
          'client-type': 'web',
          'dsm-platform': 'pc',
        },
        body,
      });

      if (!res.ok) {
        throw new Error(`闪送接口请求失败: ${res.status} ${res.statusText}`);
      }

      const data = await res.json();

      const code =
        data?.code ?? data?.result?.code ?? data?.errorCode ?? data?.status;
      if (code === 601 || code === '601') {
        throw new Jd601Error('闪送接口也返回 601（风控拦截）');
      }

      // 闪送格式：resultList 或 result?.orderPage?.resultList 等，单条为 listOrderinfoproduct 结构
      const orders =
        data?.result?.resultList ||
        data?.result?.orderPage?.resultList ||
        data?.result?.orderPage?.list ||
        data?.result?.orderList ||
        data?.result?.list ||
        data?.data?.resultList ||
        data?.data?.orderList ||
        data?.data?.list ||
        data?.orderList ||
        data?.list ||
        [];

      if (Array.isArray(orders) && orders.length > 0) {
        allOrders.push(...orders);
        this.emit('status', {
          platform: this.platform,
          message: `[闪送] 第 ${pageNo} 页获取 ${orders.length} 条，累计: ${allOrders.length}`,
        });
      }

      hasMore = Array.isArray(orders) && orders.length >= pageSize;
      pageNo++;
      if (pageNo > 50) break;
    }

    // const uniqueOrders = this.deduplicateOrdersShansong(allOrders);
    this.emit('status', {
      platform: this.platform,
      message: `闪送接口共获取到 ${allOrders.length} 条订单`,
    });
    return allOrders.length > 0 ? allOrders : null;
  }

  /**
   * 通过 Playwright 浏览器自动化获取订单
   */
  // private async fetchOrdersViaPlaywright(
  //   startDate: string,
  //   endDate: string
  // ): Promise<any[]> {
  //   this.allOrders = [];
  //   this.requestCount = 0;
  //   this.error601Detected = false;

  //   let page: Page;
  //   try {
  //     page = await this.createPage();
  //   } catch (e) {
  //     const err = e instanceof Error ? e : new Error(String(e));
  //     throw err;
  //   }

  //   try {
  //     this.emit('status', {
  //       platform: this.platform,
  //       message: `开始获取京东订单数据 - 日期: ${startDate === endDate ? startDate : `${startDate} 至 ${endDate}`}`,
  //     });

  //     this.setupResponseInterceptor(page);

  //     const today = new Date().toISOString().split('T')[0];
  //     const isToday = startDate === today && endDate === today;

  //     const orderPageUrl = isToday
  //       ? 'https://store.jddj.com/plus/order/index'
  //       : 'https://store.jddj.com/plus/order/all';

  //     this.emit('status', {
  //       platform: this.platform,
  //       message: isToday ? '访问今日订单页面...' : '访问全部订单页面...',
  //     });

  //     await page.goto(orderPageUrl, {
  //       waitUntil: 'domcontentloaded',
  //       timeout: 30000,
  //     });

  //     await humanDelay(2000, 3500);
  //     await humanScroll(page, 'down');
  //     await humanDelay(500, 1200);
  //     await this.closePopups(page);

  //     const currentUrl = page.url();
  //     if (currentUrl.includes('login') || currentUrl.includes('sso')) {
  //       throw new Error('检测到需要登录，请先调用登录方法');
  //     }

  //     if (isToday) {
  //       this.emit('status', {
  //         platform: this.platform,
  //         message: '今日订单页面已加载，无需选择日期',
  //       });
  //       await humanDelay(2500, 4500);
  //     } else {
  //       await this.setDateRange(page, startDate, endDate);
  //     }

  //     if (!isToday) {
  //       await this.clickQueryButton(page);
  //     }

  //     await humanDelay(2500, 4000);
  //     await this.handlePagination(page);

  //     const uniqueOrders = this.deduplicateOrders(this.allOrders);

  //     if (this.error601Detected && uniqueOrders.length === 0) {
  //       throw new Jd601Error(
  //         '京东接口 601（风控拦截）。为避免触发反爬虫，请勿连续重试，建议半小时后再试。'
  //       );
  //     }

  //     this.emit('status', {
  //       platform: this.platform,
  //       message: `共获取到 ${uniqueOrders.length} 条订单`,
  //     });

  //     await page.close();
  //     return uniqueOrders;
  //   } catch (error) {
  //     if (typeof page !== 'undefined') await page.close();
  //     const lastError =
  //       error instanceof Error ? error : new Error(String(error));

  //     if (lastError instanceof Jd601Error) {
  //       this.emit('error', {
  //         platform: this.platform,
  //         error: lastError.message,
  //       });
  //       throw lastError;
  //     }

  //     this.emit('error', {
  //       platform: this.platform,
  //       error: `获取订单数据失败: ${lastError.message}`,
  //     });
  //     throw lastError;
  //   }
  // }

  /** 格式化为统一格式并精简 orderData 以减小上传体积 */
  protected async formatOrders(
    orders: JdOrderData[],
    // _date: string
  ): Promise<UnifiedOrder[]> {
    // const jdFormat = this.lastFetchWasShansong ? 'shansong' : 'default';
    const jdFormat = 'shansong';
    const list: UnifiedOrder[] =
      [];
    for (const order of orders) {
      try {
        const [unified] = convertToUnified('jd', [order], 'upload', jdFormat);
        if (unified && unified.platform) list.push(unified as UnifiedOrder);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '未知错误';
        this.emit('error', {
          platform: this.platform,
          error: `订单格式化失败: ${msg}`,
        });
      }
    }
    return list;
  }

  /**
   * 设置API响应拦截器
   */
  // private setupResponseInterceptor(page: Page): void {
  //   page.on('response', async response => {
  //     const url = response.url();
  //     console.log('url setupResponseInterceptor', url);
  //     // 拦截京东到家订单API（扩展路径匹配）
  //     if (
  //       url.includes('OrderListQuery') ||
  //       url.includes('orderList') ||
  //       url.includes('/order/list') ||
  //       url.includes('/order/query') ||
  //       url.includes('pcAllOrderListQuery') ||
  //       url.includes('pcTodayOrderListQuery') ||
  //       url.includes('/gw/order') ||
  //       url.includes('api.m.jd.com') ||
  //       url.includes('shop.jd.com/api') ||
  //       url.includes('store.jddj.com/api') ||
  //       url.includes('jddj.com/api/order') ||
  //       url.includes('/api/lsp-store') ||
  //       url.includes('/lsp/order') ||
  //       url.includes('daojia') ||
  //       url.includes('sff.jddj.com/api') ||
  //       url.includes('dsm.o2o.order.cater.pcAllOrderListQuery')
  //     ) {
  //       try {
  //         const contentType = response.headers()['content-type'] || '';
  //         if (!contentType.includes('json')) {
  //           return;
  //         }

  // //         const data = await response.json();

  // //         // 检测 601 风控错误（京东反爬虫机制）
  // //         const code =
  // //           data?.code ?? data?.result?.code ?? data?.errorCode ?? data?.status;
  // //         if (code === 601 || code === '601') {
  // //           this.error601Detected = true;
  // //           console.warn(
  // //             '[JdSyncService] 检测到 601 风控响应:',
  // //             JSON.stringify(data).substring(0, 300)
  // //           );
  // //         }

  // //         // 记录首次拦截的API
  // //         if (this.requestCount === 0) {
  // //           this.emit('status', {
  // //             platform: this.platform,
  // //             message: `拦截到订单API: ${url.substring(Math.max(0, url.length - 60))}`,
  // //           });
  // //         }

  // //         // 提取订单数据（兼容多种响应结构）
  // //         const orders =
  // //           data?.result?.orderPage?.resultList ||
  // //           data?.result?.orderPage?.list ||
  // //           data?.result?.orderList ||
  // //           data?.result?.list ||
  // //           data?.data?.orderList ||
  // //           data?.data?.list ||
  // //           data?.orderList ||
  // //           data?.list ||
  // //           [];
  // //         console.log(orders, 'orders ==============================>');
  // //         if (Array.isArray(orders) && orders.length > 0) {
  // //           this.allOrders.push(...orders);
  // //           this.requestCount++;
  // //           this.emit('status', {
  // //             platform: this.platform,
  // //             message: `[请求${this.requestCount}] 拦截到 ${orders.length} 条订单，累计: ${this.allOrders.length}`,
  // //           });
  // //         } else if (data && this.requestCount === 0) {
  // //           // 记录响应结构用于调试
  // //           const resultKeys = data?.result ? Object.keys(data.result) : [];
  // //           const dataKeys = data?.data ? Object.keys(data.data) : [];
  // //           this.emit('status', {
  // //             platform: this.platform,
  // //             message: `响应结构: result.${resultKeys.join(', result.')}, data.${dataKeys.join(', data.')}`,
  // //           });
  // //         }
  // //       } catch (err) {
  // //         // 忽略非JSON响应或解析错误
  // //         const errorMsg = err instanceof Error ? err.message : '未知错误';
  // //         this.emit('error', {
  // //           platform: this.platform,
  // //           error: `解析API响应失败: ${errorMsg}`,
  // //         });
  // //       }
  // //     }
  // //   });
  // // }

  // /**
  //  * 关闭可能出现的弹窗
  //  */
  // private async closePopups(page: Page): Promise<void> {
  //   try {
  //     const closeSelectors = [
  //       'button:has-text("取消")',
  //       'button:has-text("关闭")',
  //       'button:has-text("知道了")',
  //       'button:has-text("稍后")',
  //       '.el-dialog__close',
  //       '.el-message-box__close',
  //       '[class*="close"]',
  //       '[aria-label="Close"]',
  //     ];

  //     for (const selector of closeSelectors) {
  //       try {
  //         const closeBtn = await page.$(selector);
  //         if (closeBtn) {
  //           await closeBtn.click();
  //           await humanDelay(400, 800);
  //           break;
  //         }
  //       } catch (e) {
  //         continue;
  //       }
  //     }

  //     await page.keyboard.press('Escape');
  //     await humanDelay(400, 800);
  //   } catch (error) {
  //     // 忽略错误
  //   }
  // }

  // /**
  //  * 设置日期范围
  //  */
  // private async setDateRange(
  //   page: Page,
  //   startDate: string,
  //   endDate: string
  // ): Promise<void> {
  //   this.emit('status', {
  //     platform: this.platform,
  //     message: `设置日期范围: ${startDate} 至 ${endDate}`,
  //   });

  //   try {
  //     await humanDelay(1500, 2800);

  //     const today = new Date().toISOString().split('T')[0];
  //     const yesterday = new Date(Date.now() - 86400000)
  //       .toISOString()
  //       .split('T')[0];

  //     // 1. 如果是今天或昨天，优先使用快捷按钮
  //     let quickButtonClicked = false;
  //     if (
  //       startDate === endDate &&
  //       (startDate === today || startDate === yesterday)
  //     ) {
  //       const quickButtons = [
  //         {
  //           date: today,
  //           selectors: [
  //             'button:has-text("今日")',
  //             'button:has-text("今天")',
  //             '.today-btn',
  //           ],
  //         },
  //         {
  //           date: yesterday,
  //           selectors: [
  //             'button:has-text("昨日")',
  //             'button:has-text("昨天")',
  //             '.yesterday-btn',
  //           ],
  //         },
  //       ];

  //       for (const btn of quickButtons) {
  //         if (startDate === btn.date) {
  //           for (const selector of btn.selectors) {
  //             try {
  //               const button = await page.$(selector);
  //               if (button) {
  //                 await button.click();
  //                 await humanDelay(1200, 2000);
  //                 quickButtonClicked = true;
  //                 break;
  //               }
  //             } catch (e) {
  //               continue;
  //             }
  //           }
  //           if (quickButtonClicked) break;
  //         }
  //       }
  //     }

  //     // 2. 如果快捷按钮不可用，使用日期输入框
  //     if (!quickButtonClicked) {
  //       const dateInputSelectors = [
  //         'input[placeholder*="日期"]',
  //         'input[type="text"]',
  //         '.el-date-editor input',
  //         '.el-input__inner',
  //       ];

  //       let dateSet = false;
  //       for (const selector of dateInputSelectors) {
  //         try {
  //           const inputs = await page.$$(selector);
  //           if (inputs.length >= 2) {
  //             // 开始日期和结束日期都设置为同一天（如果startDate === endDate）
  //             const targetDate = startDate === endDate ? startDate : startDate;

  //             for (let i = 0; i < 2; i++) {
  //               await inputs[i].click();
  //               await page.waitForTimeout(300);
  //               await inputs[i].fill('');
  //               await page.waitForTimeout(200);
  //               await inputs[i].type(targetDate, { delay: 50 });
  //               await page.waitForTimeout(300);

  //               // 输入完成后按Enter关闭日历
  //               await inputs[i].press('Enter');
  //               await page.waitForTimeout(200);
  //             }

  //             // 点击页面其他地方，确保日历关闭
  //             try {
  //               await page.click('body');
  //               await page.waitForTimeout(500);
  //             } catch (e) {
  //               // 忽略
  //             }

  //             // 按ESC确保日历关闭
  //             await page.keyboard.press('Escape');
  //             await page.waitForTimeout(500);

  //             dateSet = true;
  //             break;
  //           }
  //         } catch (err) {
  //           continue;
  //         }
  //       }

  //       // 3. JavaScript备用方式
  //       if (!dateSet) {
  //         await page.evaluate(
  //           ({ startDate, endDate }) => {
  //             const inputs = Array.from(
  //               document.querySelectorAll('input[type="text"]')
  //             ) as HTMLInputElement[];
  //             const targetDate = startDate === endDate ? startDate : startDate;
  //             inputs.slice(0, 2).forEach(input => {
  //               input.value = targetDate;
  //               input.dispatchEvent(new Event('input', { bubbles: true }));
  //               input.dispatchEvent(new Event('change', { bubbles: true }));
  //               input.dispatchEvent(new Event('blur', { bubbles: true }));
  //             });
  //           },
  //           { startDate, endDate }
  //         );
  //         await humanDelay(400, 700);
  //         await page.keyboard.press('Escape');
  //       }
  //     }

  //     await humanDelay(1200, 2000);
  //   } catch (error) {
  //     const errorMessage = error instanceof Error ? error.message : '未知错误';
  //     this.emit('error', {
  //       platform: this.platform,
  //       error: `设置日期范围失败: ${errorMessage}`,
  //     });
  //   }
  // }

  /**
   * 点击查询按钮（模拟真人：先移动鼠标再点击）
   */
  // private async clickQueryButton(page: Page): Promise<void> {
  //   try {
  //     const buttonSelectors = [
  //       'button:has-text("查询")',
  //       'button:has-text("搜索")',
  //       'button:has-text("确定")',
  //       'button:has-text("确认")',
  //       '.el-button--primary:has-text("查询")',
  //       '.el-button:has-text("查询")',
  //       '.search-btn',
  //       '.query-btn',
  //       '.btn-search',
  //     ];

  //     let clicked = false;
  //     for (const selector of buttonSelectors) {
  //       try {
  //         const button = await page.$(selector);
  //         if (button) {
  //           const buttonText = await button.textContent();
  //           if (
  //             buttonText?.includes('查询') ||
  //             buttonText?.includes('搜索') ||
  //             buttonText?.includes('确定') ||
  //             buttonText?.includes('确认')
  //           ) {
  //             const box = await button.boundingBox();
  //             if (box) {
  //               const x = box.x + box.width / 2 + (Math.random() - 0.5) * 10;
  //               const y = box.y + box.height / 2 + (Math.random() - 0.5) * 10;
  //               await page.mouse.move(x, y, {
  //                 steps: 5 + Math.floor(Math.random() * 5),
  //               });
  //               await humanDelay(150, 400);
  //               await page.mouse.click(x, y);
  //             } else {
  //               await button.click();
  //             }
  //             await humanDelay(800, 1500);
  //             clicked = true;
  //             break;
  //           }
  //         }
  //       } catch (err: unknown) {
  //         continue;
  //       }
  //     }

  //     if (!clicked) {
  //       await page.evaluate(() => {
  //         const buttons = Array.from(document.querySelectorAll('button'));
  //         const queryButton = buttons.find(
  //           btn =>
  //             btn.textContent?.includes('查询') ||
  //             btn.textContent?.includes('搜索') ||
  //             btn.textContent?.includes('确定')
  //         );
  //         if (queryButton) {
  //           (queryButton as HTMLButtonElement).click();
  //         }
  //       });
  //       await humanDelay(800, 1500);
  //     }
  //   } catch (error) {
  //     const errorMessage = error instanceof Error ? error.message : '未知错误';
  //     this.emit('error', {
  //       platform: this.platform,
  //       error: `点击查询按钮失败: ${errorMessage}`,
  //     });
  //   }
  // }

  /**
   * 处理分页
   */
  // private async handlePagination(page: import('playwright').Page): Promise<void> {
  //   let hasNextPage = true;
  //   let pageNum = 1;
  //   const maxPages = 20; // 最多翻20页

  //   while (hasNextPage && pageNum <= maxPages) {
  //     this.emit('status', {
  //       platform: this.platform,
  //       message: `正在处理第 ${pageNum} 页...`,
  //     });

  //     // 等待订单列表元素
  //     try {
  //       await page.waitForSelector('table, .order-list, .order-table, #12', {
  //         timeout: 10000,
  //       });
  //     } catch (error) {
  //       // 忽略超时错误
  //     }

  //     await page.waitForTimeout(2000);

  //     // 检查是否有下一页
  //     hasNextPage = await page.evaluate(() => {
  //       const nextBtn = document.querySelector(
  //         '.pagination-next:not(.disabled), .next:not(.disabled), .el-pagination .btn-next:not(.disabled)'
  //       );
  //       return nextBtn !== null && !nextBtn.classList.contains('disabled');
  //     });

  //     if (hasNextPage) {
  //       try {
  //         await page.click('.pagination-next, .next, .el-pagination .btn-next');
  //         await humanDelay(1800, 3000);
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
  private deduplicateOrders(orders: JdOrder[]): JdOrder[] {
    const seen = new Set<string>();

    return orders.filter(order => {
      // 提取订单ID（京东订单ID在basicVo中）
      const basicVo = order.basicVo || {};
      const orderId =
        basicVo.orderId ||
        order.orderId;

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
