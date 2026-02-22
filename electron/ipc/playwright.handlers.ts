import { ipcMain, BrowserWindow } from 'electron';
import { getCookies } from '../services/platform-cookie-store.service.js';
import {
  getJdStationNo,
  setJdStationNo,
} from '../services/platform-config.service.js';
// import { PlaywrightService } from '../services/playwright.service.js';
import { ElemeLoginService } from '../services/login/eleme-login.service.js';
import { MeituanLoginService } from '../services/login/meituan-login.service.js';
import { JdLoginService } from '../services/login/jd-login.service.js';
import { ElemeSyncService } from '../services/sync/eleme-sync.service.js';
import { MeituanSyncService } from '../services/sync/meituan-sync.service.js';
import { JdSyncService } from '../services/sync/jd-sync.service.js';
import { OrderSyncSchedulerService } from '../services/sync/order-sync-scheduler.service.js';
import type {
  Platform,
  LoginOptions,
  StatusEventData,
  ErrorEventData,
  SyncOptions,
  SyncResult,
  IPlaywrightService,
  IApiClientService,
} from '../services/types.js';

let playwrightService: IPlaywrightService | undefined;
let orderSyncScheduler: OrderSyncSchedulerService | undefined;
let elemeLoginService: ElemeLoginService | undefined;
let meituanLoginService: MeituanLoginService | undefined;
let jdLoginService: JdLoginService | undefined;
let elemeSyncService: ElemeSyncService | undefined;
let meituanSyncService: MeituanSyncService | undefined;
let jdSyncService: JdSyncService | undefined;
let apiClient: IApiClientService | undefined;

/**
 * 初始化 Playwright IPC 处理器
 */
export function initializePlaywrightHandlers(
  playwright: IPlaywrightService,
  api: IApiClientService
): void {
  playwrightService = playwright;
  apiClient = api;

  // 初始化登录服务
  elemeLoginService = new ElemeLoginService(playwrightService);
  meituanLoginService = new MeituanLoginService(playwrightService);
  jdLoginService = new JdLoginService(playwrightService);

  // 初始化同步服务
  elemeSyncService = new ElemeSyncService(playwrightService, apiClient);
  meituanSyncService = new MeituanSyncService(playwrightService, apiClient);
  jdSyncService = new JdSyncService(playwrightService, apiClient);

  // 初始化订单同步定时任务
  orderSyncScheduler = new OrderSyncSchedulerService(
    elemeSyncService,
    meituanSyncService,
    jdSyncService
  );

  // 设置事件转发
  setupEventForwarding();

  // 注册 IPC 处理器
  registerIpcHandlers();
}

function setupEventForwarding(): void {
  // 转发登录服务事件
  const loginServices = [
    elemeLoginService,
    meituanLoginService,
    jdLoginService,
  ];
  loginServices.forEach(service => {
    if (!service) return;

    service.on('status', (data: StatusEventData) => {
      const windows = BrowserWindow.getAllWindows();
      windows.forEach(win => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('playwright:login:status', data);
        }
      });
    });

    service.on('error', (data: ErrorEventData) => {
      const windows = BrowserWindow.getAllWindows();
      windows.forEach(win => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('playwright:login:error', data);
        }
      });
    });
  });

  // 转发同步服务事件
  const syncServices = [elemeSyncService, meituanSyncService, jdSyncService];
  syncServices.forEach(service => {
    if (!service) return;

    service.on('status', (data: StatusEventData) => {
      const windows = BrowserWindow.getAllWindows();
      windows.forEach(win => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('playwright:sync:status', data);
        }
      });
    });

    service.on('error', (data: ErrorEventData) => {
      const windows = BrowserWindow.getAllWindows();
      windows.forEach(win => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('playwright:sync:error', data);
        }
      });
    });
  });
}

function registerIpcHandlers(): void {
  // 检查平台 Cookie
  ipcMain.handle('check-platform-cookies', async (_, platform: Platform) => {
    try {
      if (!playwrightService) {
        throw new Error('Playwright 服务未初始化');
      }

      console.log(`[IPC] 开始检查 ${platform} 平台的 Cookie...`);

      // 获取用户数据目录
      const userDataDir = await playwrightService.getUserDataDir(platform);
      console.log(`[IPC] 用户数据目录: ${userDataDir}`);

      // 获取浏览器上下文
      const context = await playwrightService.getContext(platform, true);
      const cookies = await context.cookies();

      console.log(`[IPC] 总共 ${cookies.length} 个 Cookie`);

      // 筛选平台相关的 Cookie
      let platformCookies = [];
      let keyCookies: string[] = [];

      if (platform === 'eleme') {
        platformCookies = cookies.filter(
          c => c.domain.includes('ele.me') || c.domain.includes('shop.ele.me')
        );
        keyCookies = [
          'USERID',
          'SID',
          'ELEME_KEY',
          'ksid',
          'ubt_ssid',
          'track_id',
          '_tb_token_',
          'cookie2',
        ];
      } else if (platform === 'meituan') {
        platformCookies = cookies.filter(
          c =>
            c.domain.includes('meituan.com') || c.domain.includes('sankuai.com')
        );
        keyCookies = [
          'token',
          'JSESSIONID',
          'wpush_server_ticket_id',
          'region_id',
          'region_version',
        ];
      } else if (platform === 'jd') {
        platformCookies = cookies.filter(
          c =>
            c.domain.includes('jd.com') ||
            c.domain.includes('jddj.com') ||
            c.domain.includes('jd.local')
        );
        keyCookies = [
          'josl-privilege1.jd.local',
          'sdtoken',
          'thor',
          '3AB9D23F7A4B3C9B',
          'pin',
          'unick',
        ];
      }

      console.log(
        `[IPC] ${platform} 相关 Cookie: ${platformCookies.length} 个`
      );
      console.log(
        `[IPC] Cookie 名称: ${platformCookies.map(c => c.name).join(', ')}`
      );

      // 检查关键 Cookie
      const keyCheck = keyCookies.map(key => {
        const found = platformCookies.find(c => c.name === key);
        return {
          name: key,
          exists: !!found,
          length: found ? found.value.length : 0,
          expires:
            found && found.expires > 0
              ? new Date(found.expires * 1000).toLocaleString('zh-CN')
              : '会话',
        };
      });

      return {
        success: true,
        userDataDir,
        totalCookies: cookies.length,
        platformCookies: platformCookies.map(c => ({
          name: c.name,
          domain: c.domain,
          path: c.path,
          httpOnly: c.httpOnly,
          secure: c.secure,
          valueLength: c.value.length,
          expires:
            c.expires > 0
              ? new Date(c.expires * 1000).toLocaleString('zh-CN')
              : '会话',
        })),
        keyCheck,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`[IPC] 检查 Cookie 失败:`, error);
      return {
        success: false,
        error: errorMsg,
      };
    }
  });

  console.log('[IPC] 开始注册 IPC handlers...');

  // 初始化 Playwright
  ipcMain.handle('playwright:initialize', async () => {
    try {
      // 检查 Playwright 浏览器是否安装
      const { chromium } = await import('playwright');
      await chromium.executablePath();
      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      return {
        success: false,
        error:
          'Playwright 浏览器未安装，请运行: npx playwright install chromium',
      };
    }
  });

  // 登录
  ipcMain.handle('playwright:login', async (event, options: LoginOptions) => {
    // 添加调试日志
    console.log('[IPC] playwright:login 被调用，参数:', {
      platform: options.platform,
      loginType: options.loginType,
      hasUsername: !!options.username,
      hasPassword: !!options.password,
      hasMobile: !!options.mobile,
      hasCode: !!options.code,
      mobile: options.mobile,
      code: options.code ? '***' : undefined,
    });

    return new Promise(resolve => {
      const service = getLoginService(options.platform);
      if (!service) {
        console.error('[IPC] 登录服务未找到:', options.platform);
        resolve({ success: false });
        return;
      }

      // 设置事件监听
      const statusHandler = (data: StatusEventData) => {
        event.sender.send('playwright:login:status', data);
      };
      const errorHandler = (data: ErrorEventData) => {
        event.sender.send('playwright:login:error', data);
        service.removeListener('status', statusHandler);
        service.removeListener('error', errorHandler);
      };

      service.on('status', statusHandler);
      service.on('error', errorHandler);

      service
        .login(options)
        .then(success => {
          service.removeListener('status', statusHandler);
          service.removeListener('error', errorHandler);
          resolve({ success });
        })
        .catch(error => {
          console.error('[IPC] 登录失败:', error);
          service.removeListener('status', statusHandler);
          service.removeListener('error', errorHandler);
          resolve({ success: false });
        });
    });
  });

  // 检查登录状态
  ipcMain.handle(
    'playwright:checkLogin',
    async (event, platform: Platform, shopId?: string) => {
      const service = getLoginService(platform);
      if (!service) {
        return { isLoggedIn: false };
      }
      const isLoggedIn = await service.checkLoginStatus(platform, shopId);
      return { isLoggedIn };
    }
  );

  // 发送验证码
  ipcMain.handle(
    'playwright:sendCode',
    async (event, platform: Platform, mobile: string) => {
      return new Promise(resolve => {
        const service = getLoginService(platform);
        if (!service) {
          resolve({ success: false, error: '登录服务未初始化' });
          return;
        }

        // 设置事件监听，转发状态和错误信息到前端
        const statusHandler = (data: StatusEventData) => {
          event.sender.send('playwright:login:status', data);
        };
        const errorHandler = (data: ErrorEventData) => {
          event.sender.send('playwright:login:error', data);
        };

        service.on('status', statusHandler);
        service.on('error', errorHandler);

        service
          .sendVerificationCode(platform, mobile)
          .then(success => {
            service.removeListener('status', statusHandler);
            service.removeListener('error', errorHandler);
            resolve({ success });
          })
          .catch(error => {
            service.removeListener('status', statusHandler);
            service.removeListener('error', errorHandler);
            resolve({
              success: false,
              error: error instanceof Error ? error.message : '发送验证码失败',
            });
          });
      });
    }
  );

  // 退出登录
  console.log('[IPC] 注册 playwright:logout handler');
  ipcMain.handle('playwright:logout', async (event, platform: Platform) => {
    console.log(`[IPC] playwright:logout 被调用，platform: ${platform}`);
    return new Promise(resolve => {
      const service = getLoginService(platform);
      if (!service) {
        resolve({ success: false, error: '登录服务未初始化' });
        return;
      }

      // 设置事件监听，转发状态和错误信息到前端
      const statusHandler = (data: StatusEventData) => {
        event.sender.send('playwright:login:status', data);
      };
      const errorHandler = (data: ErrorEventData) => {
        event.sender.send('playwright:login:error', data);
      };

      service.on('status', statusHandler);
      service.on('error', errorHandler);

      service
        .logout(platform)
        .then(success => {
          service.removeListener('status', statusHandler);
          service.removeListener('error', errorHandler);
          resolve({ success });
        })
        .catch(error => {
          service.removeListener('status', statusHandler);
          service.removeListener('error', errorHandler);
          resolve({
            success: false,
            error: error instanceof Error ? error.message : '退出登录失败',
          });
        });
    });
  });

  console.log('[IPC] IPC handlers 注册完成');

  // 同步订单（单日）
  ipcMain.handle(
    'playwright:syncOrders',
    async (event, options: SyncOptions) => {
      return new Promise(resolve => {
        const service = getSyncService(options.platform);
        if (!service) {
          resolve({ success: false, message: '同步服务未初始化' });
          return;
        }

        // 设置事件监听
        const statusHandler = (data: StatusEventData) => {
          event.sender.send('playwright:sync:status', data);
        };
        const errorHandler = (data: ErrorEventData) => {
          event.sender.send('playwright:sync:error', data);
        };

        service.on('status', statusHandler);
        service.on('error', errorHandler);

        service
          .syncOrderByDate(options.date)
          .then((result: SyncResult) => {
            service.removeListener('status', statusHandler);
            service.removeListener('error', errorHandler);
            resolve(result);
          })
          .catch(error => {
            service.removeListener('status', statusHandler);
            service.removeListener('error', errorHandler);
            resolve({
              success: false,
              message: error instanceof Error ? error.message : '同步失败',
              platform: options.platform,
              timestamp: new Date().toISOString(),
            });
          });
      });
    }
  );

  // 同步订单（日期范围）
  ipcMain.handle(
    'playwright:syncDateRange',
    async (event, options: SyncOptions) => {
      return new Promise(resolve => {
        const service = getSyncService(options.platform);
        if (!service) {
          resolve({ success: false, message: '同步服务未初始化' });
          return;
        }

        if (!options.endDate) {
          resolve({ success: false, message: '缺少结束日期' });
          return;
        }

        // 设置事件监听
        const statusHandler = (data: StatusEventData) => {
          event.sender.send('playwright:sync:status', data);
        };
        const errorHandler = (data: ErrorEventData) => {
          event.sender.send('playwright:sync:error', data);
        };

        service.on('status', statusHandler);
        service.on('error', errorHandler);

        service
          .syncDateRange(options.date, options.endDate)
          .then((result: SyncResult) => {
            service.removeListener('status', statusHandler);
            service.removeListener('error', errorHandler);
            resolve(result);
          })
          .catch(error => {
            service.removeListener('status', statusHandler);
            service.removeListener('error', errorHandler);
            resolve({
              success: false,
              message: error instanceof Error ? error.message : '同步失败',
              platform: options.platform,
              timestamp: new Date().toISOString(),
            });
          });
      });
    }
  );

  // 定时同步任务
  ipcMain.handle('playwright:scheduler:start', async () => {
    if (!orderSyncScheduler)
      return { success: false, error: '定时任务未初始化' };
    orderSyncScheduler.start();
    return { success: true };
  });

  ipcMain.handle('playwright:scheduler:stop', async () => {
    if (!orderSyncScheduler)
      return { success: false, error: '定时任务未初始化' };
    orderSyncScheduler.stop();
    return { success: true };
  });

  ipcMain.handle('playwright:scheduler:getStatus', async () => {
    if (!orderSyncScheduler) return null;
    return orderSyncScheduler.getStatus();
  });

  ipcMain.handle(
    'playwright:scheduler:setConfig',
    async (
      _,
      config: { time?: string; enabled?: boolean; includeJd?: boolean }
    ) => {
      if (!orderSyncScheduler)
        return { success: false, error: '定时任务未初始化' };
      orderSyncScheduler.setConfig(config);
      return { success: true };
    }
  );

  ipcMain.handle('playwright:scheduler:runNow', async () => {
    if (!orderSyncScheduler) return { success: false, results: {} };
    const results = await orderSyncScheduler.runNow();
    return { success: true, results };
  });

  // 生成京东订单接口 curl（用于 Postman 调试）
  ipcMain.handle(
    'playwright:getJdOrderCurl',
    async (
      _,
      options?: {
        date?: string;
        stationNo?: string;
        pageNo?: number;
        pageSize?: number;
      }
    ) => {
      const cookies = await getCookies('jd');
      if (!cookies || cookies.length === 0) {
        return {
          success: false,
          error: '未找到京东登录信息，请先登录',
          curl: null,
        };
      }
      const date = options?.date || new Date().toISOString().split('T')[0];
      // const stationNo = options?.stationNo || (await getJdStationNo()) || 'YOUR_STATION_NO';
      const pageNo = options?.pageNo ?? 1;
      const pageSize = options?.pageSize ?? 10;
      const cookieStr = cookies.map(c => `${c.name}=${c.value}`).join('; ');
      const params = new URLSearchParams({
        o2oOrderType: '10000',
        pageNo: String(pageNo),
        pageSize: String(pageSize),
        orderBy: '',
        desc: 'true',
        preStartDeliveryTime: `${date} 00:00:00`,
        preEndDeliveryTime: `${date} 23:59:59`,
        startTimeQuery: `${date} 00:00:00`,
        endTimeQuery: `${date} 23:59:59`,
        stationNo: '',
      });
      const url = `https://order.jddj.com/order/newManager/tabQuery/all?${params.toString()}`;
      const curl = `curl '${url}' \\
  -H 'authority: order.jddj.com' \\
  -H 'accept: application/json, text/javascript, */*; q=0.01' \\
  -H 'accept-language: zh-CN' \\
  -H 'cookie: ${cookieStr.replace(/'/g, "'\\''")}' \\
  -H 'referer: https://order.jddj.com/static/web/html/pick_assistant.html' \\
  -H 'user-agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' \\
  -H 'x-requested-with: XMLHttpRequest' \\
  --compressed`;
      return { success: true, curl, cookieCount: cookies.length };
    }
  );

  // 京东门店 ID 配置（用于直接 API 同步）
  ipcMain.handle('playwright:getJdStationNo', async () => {
    return getJdStationNo();
  });
  ipcMain.handle('playwright:setJdStationNo', async (_, stationNo: string) => {
    await setJdStationNo(stationNo);
    return { success: true };
  });

  // 检查同步服务登录状态
  ipcMain.handle(
    'playwright:checkSyncLogin',
    async (event, platform: Platform) => {
      try {
        const service = getSyncService(platform);
        if (!service) {
          console.error(`[checkSyncLogin] 同步服务未找到: ${platform}`);
          return { isLoggedIn: false };
        }
        console.log(`[checkSyncLogin] 开始检查 ${platform} 登录状态...`);
        const isLoggedIn = await service.checkLoginStatus();
        console.log(`[checkSyncLogin] ${platform} 登录状态: ${isLoggedIn}`);
        return { isLoggedIn };
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : '未知错误';
        console.error(
          `[checkSyncLogin] 检查 ${platform} 登录状态失败:`,
          errorMessage
        );
        return { isLoggedIn: false };
      }
    }
  );
}

function getLoginService(
  platform: Platform
): ElemeLoginService | MeituanLoginService | JdLoginService | null {
  switch (platform) {
    case 'eleme':
      return elemeLoginService || null;
    case 'meituan':
      return meituanLoginService || null;
    case 'jd':
      return jdLoginService || null;
    default:
      return null;
  }
}

function getSyncService(
  platform: Platform
): ElemeSyncService | MeituanSyncService | JdSyncService | null {
  switch (platform) {
    case 'eleme':
      return elemeSyncService || null;
    case 'meituan':
      return meituanSyncService || null;
    case 'jd':
      return jdSyncService || null;
    default:
      return null;
  }
}
