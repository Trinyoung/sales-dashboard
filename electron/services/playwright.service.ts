import { chromium, BrowserContext, Browser } from 'playwright';
import { app } from 'electron';
import path from 'path';
import { EventEmitter } from 'events';
// import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { exec } from 'child_process';
import { promisify } from 'util';
import type { Platform, PlatformConfig, IPlaywrightService } from './types.js';
import { getCookies } from './platform-cookie-store.service.js';
import type { SerializableCookie } from './platform-cookie-store.service.js';
import { getJdStationNoSync } from './platform-config.service.js';

const execAsync = promisify(exec);

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

export class PlaywrightService
  extends EventEmitter
  implements IPlaywrightService
{
  private contexts?: Map<string, BrowserContext>;
  private contextHeadlessState?: Map<string, boolean>; // 记录每个上下文的 headless 状态
  private syncContexts?: Map<
    string,
    { context: BrowserContext; browser: Browser }
  >; // 订单同步用的临时上下文（从 localStorage Cookie 注入）

  constructor() {
    super();
  }

  /**
   * 根据环境判断是否应该使用 headless 模式
   * 开发/测试环境：显示浏览器窗口（headless: false）
   * 生产环境：隐藏浏览器窗口（headless: true）
   */
  private shouldUseHeadless(): boolean {
    const nodeEnv = process.env.NODE_ENV || 'development';
    const isProduction = nodeEnv === 'production';

    // 也可以通过环境变量强制控制
    if (process.env.PLAYWRIGHT_HEADLESS !== undefined) {
      return process.env.PLAYWRIGHT_HEADLESS === 'true';
    }

    // 默认：生产环境使用 headless，开发/测试环境显示浏览器
    return isProduction;
  }

  /**
   * 获取默认的 headless 状态（根据环境自动判断）
   */
  getDefaultHeadless(): boolean {
    return this.shouldUseHeadless();
  }

  /**
   * 获取平台配置
   */
  getPlatformConfig(platform: Platform): PlatformConfig | undefined {
    const configs: Record<Platform, PlatformConfig> = {
      eleme: {
        name: 'eleme',
        loginUrl: 'https://melody.shop.ele.me/login',
        orderUrl: 'https://melody.shop.ele.me/login', // ✅ 检查登录状态时访问登录页（轻量且不需要 shopId，已登录会自动跳转）
        userDataDir: 'eleme',
        // 直接调用订单接口时必填，可从环境变量 ELEME_SHOP_ID 读取
        shopId: process.env.ELEME_SHOP_ID
          ? Number(process.env.ELEME_SHOP_ID)
          : undefined,
      },
      meituan: {
        name: 'meituan',
        loginUrl: 'https://waimaie.meituan.com/new_fe/login_gw#/login',
        orderUrl:
          'https://waimaie.meituan.com/#/new_fe/orderbusiness#/order/history',
        userDataDir: 'meituan',
      },
      jd: {
        name: 'jd',
        loginUrl:
          'https://store.jddj.com/base/login?appCode=lsp-store&backUrl=https%3A%2F%2Fstore.jddj.com%2F',
        orderUrl: 'https://store.jddj.com/plus/order/all',
        userDataDir: 'jd',
        stationNo: getJdStationNoSync(),
      },
    };

    return configs[platform];
  }

  /**
   * 获取或创建浏览器上下文
   * @param platform 平台名称
   * @param headless 是否使用无头模式。如果未指定，则根据环境自动判断（生产环境为 true，开发/测试环境为 false）
   */
  async getContext(
    platform: Platform,
    headless?: boolean
  ): Promise<BrowserContext> {
    // 如果未指定 headless，根据环境自动判断
    if (headless === undefined) {
      headless = this.shouldUseHeadless();
    }
    const config = this.getPlatformConfig(platform);
    if (!config) {
      throw new Error(`不支持的平台: ${platform}`);
    }

    const key = config.name;

    // 创建新的持久化上下文
    const userDataDir = path.join(
      app.getPath('userData'),
      'playwright-data',
      config.userDataDir
    );

    // 检查数据目录是否存在，如果不存在则说明已退出登录
    let dataDirExists = true;
    try {
      await fs.access(userDataDir);
    } catch {
      // 数据目录不存在，说明已退出登录
      dataDirExists = false;
      console.log(`[${platform}] 数据目录不存在，说明已退出登录`);

      // 清除内存中的上下文引用（如果存在）
      if (this.contexts && this.contexts.has(key)) {
        console.log(`[${platform}] 清除内存中的上下文引用`);
        try {
          const oldContext = this.contexts.get(key);
          if (oldContext) {
            await oldContext.close().catch(() => {});
          }
        } catch {}
        this.contexts.delete(key);
        if (this.contextHeadlessState) {
          this.contextHeadlessState.delete(key);
        }
      }
    }

    // 如果已存在且未关闭，且数据目录存在，检查 headless 状态是否匹配
    if (this.contexts && this.contexts.has(key) && dataDirExists) {
      const context = this.contexts.get(key)!;
      const existingHeadless = this.contextHeadlessState?.get(key) ?? false;

      try {
        await context.pages(); // 检查上下文是否有效

        // 如果 headless 状态不匹配，需要关闭旧上下文并创建新的
        if (existingHeadless !== headless) {
          console.log(
            `[${platform}] headless 状态不匹配（现有: ${existingHeadless}, 请求: ${headless}），关闭旧上下文并创建新的`
          );
          try {
            await context.close();
          } catch {}
          this.contexts.delete(key);
          if (this.contextHeadlessState) {
            this.contextHeadlessState.delete(key);
          }
        } else {
          // headless 状态匹配，直接返回
          return context;
        }
      } catch {
        // 上下文无效，清除引用
        this.contexts.delete(key);
        if (this.contextHeadlessState) {
          this.contextHeadlessState.delete(key);
        }
      }
    }

    this.emit('status', {
      platform: config.name,
      message: `正在初始化 ${config.name} 浏览器...`,
    });

    const context = await chromium.launchPersistentContext(userDataDir, {
      headless,
      viewport: { width: 1920, height: 1080 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      locale: 'zh-CN',
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--disable-setuid-sandbox',
        '--no-sandbox',
        ...(headless ? [] : ['--start-maximized']), // 非无头模式下最大化窗口
      ],
      ignoreDefaultArgs: ['--enable-automation'],
    });

    // 非无头模式下，确保浏览器窗口可见
    if (!headless) {
      const pages = context.pages();
      if (pages.length > 0) {
        // 确保第一个页面可见
        const firstPage = pages[0];
        await firstPage.bringToFront().catch(() => {
          // 忽略错误，继续执行
        });
      }
    }

    // 注入反检测脚本
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined,
      });
      Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5],
      });
      Object.defineProperty(navigator, 'languages', {
        get: () => ['zh-CN', 'zh', 'en-US', 'en'],
      });
      (window as any).chrome = { runtime: {} };
    });

    // ✅ 监听 Context 关闭事件（用户手动关闭浏览器时自动清理）
    context.on('close', () => {
      console.log(
        `[${platform}] Context 关闭事件触发（可能是用户手动关闭了浏览器）`
      );

      // 清理 Map 中的引用
      if (this.contexts?.has(key)) {
        console.log(`[${platform}] 从 Map 中移除 Context 引用`);
        this.contexts.delete(key);
      }
      if (this.contextHeadlessState?.has(key)) {
        this.contextHeadlessState.delete(key);
      }

      // 发送事件通知
      this.emit('contextClosed', { platform });
    });

    if (!this.contexts) {
      this.contexts = new Map();
    }
    if (!this.contextHeadlessState) {
      this.contextHeadlessState = new Map();
    }
    this.contexts.set(key, context);
    this.contextHeadlessState.set(key, headless);

    this.emit('status', {
      platform: config.name,
      message: `${config.name} 浏览器已启动`,
    });

    return context;
  }

  /**
   * 为订单同步创建临时上下文（从 localStorage 注入 Cookie，无需持久化存储）
   */
  async createContextForSync(
    platform: Platform,
    headless?: boolean
  ): Promise<BrowserContext> {
    if (headless === undefined) {
      headless = this.shouldUseHeadless();
    }
    const config = this.getPlatformConfig(platform);
    if (!config) {
      throw new Error(`不支持的平台: ${platform}`);
    }

    const cookies = await getCookies(platform);
    if (!cookies || cookies.length === 0) {
      throw new Error(`请先登录 ${platform} 平台`);
    }

    return this.createContextWithCookies(platform, cookies, headless);
  }

  /**
   * 使用指定 Cookie 创建临时浏览器上下文（非持久化）
   */
  private async createContextWithCookies(
    platform: Platform,
    cookies: SerializableCookie[],
    headless: boolean
  ): Promise<BrowserContext> {
    const config = this.getPlatformConfig(platform);
    if (!config) {
      throw new Error(`不支持的平台: ${platform}`);
    }

    const key = config.name;

    this.emit('status', {
      platform: config.name,
      message: `正在为 ${config.name} 同步创建浏览器上下文...`,
    });

    const browser = await chromium.launch({
      headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--disable-setuid-sandbox',
        '--no-sandbox',
        ...(headless ? [] : ['--start-maximized']),
      ],
      ignoreDefaultArgs: ['--enable-automation'],
    });
    // await page.addInitScript(() => {
    //   delete window.navigator.webdriver;
    // });
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      locale: 'zh-CN',
    });

    const keyNames = ['USERID', 'SID', 'ELEME_KEY', 'ksid'];
    const keyFound = cookies
      .filter(c => keyNames.includes(c.name))
      .map(c => c.name);
    console.log(
      `[${platform}] 即将注入 ${cookies.length} 个 Cookie，关键 Cookie: ${keyFound.length ? keyFound.join(', ') : '无'}`
    );

    await context.addCookies(
      cookies.map(c => ({
        name: c.name,
        value: c.value,
        domain: c.domain,
        path: c.path,
        expires: c.expires,
        httpOnly: c.httpOnly,
        secure: c.secure,
        sameSite: (c.sameSite as 'Strict' | 'Lax' | 'None') || 'Lax',
      }))
    );

    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5],
      });
      Object.defineProperty(navigator, 'languages', {
        get: () => ['zh-CN', 'zh', 'en-US', 'en'],
      });
      (window as { chrome?: { runtime: {} } }).chrome = { runtime: {} };
    });

    if (!this.syncContexts) {
      this.syncContexts = new Map();
    }
    this.syncContexts.set(key, { context, browser });

    this.emit('status', {
      platform: config.name,
      message: `${config.name} 同步上下文已就绪`,
    });

    return context;
  }

  /**
   * 诊断文件占用情况
   */
  private async diagnoseFileLocks(
    platform: Platform,
    userDataDir: string
  ): Promise<void> {
    console.log(`[${platform}] === 开始诊断文件占用情况 ===`);

    try {
      // Windows: 使用 PowerShell 检查文件占用
      if (process.platform === 'win32') {
        // 检查相关进程
        try {
          const { stdout } = await execAsync(
            `powershell -Command "Get-Process | Where-Object {$_.ProcessName -like '*chrome*' -or $_.ProcessName -like '*chromium*' -or $_.ProcessName -like '*electron*'} | Select-Object Id, ProcessName, Path | Format-Table -AutoSize | Out-String -Width 4096 -Encoding UTF8"`,
            { timeout: 5000, encoding: 'utf8' }
          );
          if (stdout.trim()) {
            console.log(`[${platform}] 找到相关进程:\n${stdout}`);
          } else {
            console.log(`[${platform}] 未找到 Chrome/Chromium/Electron 进程`);
          }
        } catch (error) {
          console.log(`[${platform}] 检查进程失败:`, error);
        }

        // 尝试使用 openfiles 命令（需要管理员权限）
        try {
          const { stdout } = await execAsync('openfiles /query /fo csv', {
            timeout: 5000,
            encoding: 'utf8',
          });
          const lines = stdout
            .split('\n')
            .filter(line =>
              line.toLowerCase().includes(userDataDir.toLowerCase())
            );
          if (lines.length > 0) {
            console.log(`[${platform}] 找到被占用的文件:`);
            lines.forEach(line => console.log(`[${platform}]   ${line}`));
          } else {
            console.log(
              `[${platform}] openfiles 未找到被占用的文件（可能需要管理员权限）`
            );
          }
        } catch (error) {
          console.log(`[${platform}] openfiles 命令失败（可能需要管理员权限）`);
        }

        // 尝试检查具体哪些文件无法删除
        try {
          async function checkFilesRecursively(
            dir: string,
            maxDepth: number = 3,
            currentDepth: number = 0
          ): Promise<string[]> {
            if (currentDepth >= maxDepth) return [];

            const lockedFiles: string[] = [];
            const entries = await fs.readdir(dir, { withFileTypes: true });

            for (const entry of entries) {
              const fullPath = path.join(dir, entry.name);
              try {
                if (entry.isDirectory()) {
                  const subFiles = await checkFilesRecursively(
                    fullPath,
                    maxDepth,
                    currentDepth + 1
                  );
                  lockedFiles.push(...subFiles);
                } else {
                  // 尝试打开文件，看是否被锁定
                  try {
                    const fileHandle = await fs.open(fullPath, 'r+');
                    await fileHandle.close();
                  } catch (error: any) {
                    if (
                      error.code === 'EBUSY' ||
                      error.code === 'EPERM' ||
                      error.code === 'EACCES'
                    ) {
                      lockedFiles.push(fullPath);
                    }
                  }
                }
              } catch (error: any) {
                if (
                  error.code === 'EBUSY' ||
                  error.code === 'EPERM' ||
                  error.code === 'EACCES'
                ) {
                  lockedFiles.push(fullPath);
                }
              }
            }

            return lockedFiles;
          }

          const lockedFiles = await checkFilesRecursively(userDataDir);

          if (lockedFiles.length > 0) {
            console.log(
              `[${platform}] 找到 ${lockedFiles.length} 个被锁定的文件:`
            );
            lockedFiles.slice(0, 10).forEach(file => {
              console.log(`[${platform}]   ✗ ${file}`);
            });
            if (lockedFiles.length > 10) {
              console.log(
                `[${platform}]   ... 还有 ${lockedFiles.length - 10} 个文件被锁定`
              );
            }
          } else {
            console.log(
              `[${platform}] 未找到被锁定的文件（可能目录本身被锁定）`
            );
          }
        } catch (error) {
          console.log(`[${platform}] 检查文件列表失败:`, error);
        }

        // 提供解决方案
        console.log(`[${platform}] === 建议的解决方案 ===`);
        console.log(`[${platform}] 1. 运行 PowerShell 脚本检查详细占用情况:`);
        console.log(
          `[${platform}]    .\\scripts\\check-file-locks.ps1 -Path "${userDataDir}"`
        );
        console.log(`[${platform}] 2. 或者运行 Node.js 脚本:`);
        console.log(
          `[${platform}]    node scripts/check-file-locks.js "${userDataDir}"`
        );
        console.log(`[${platform}] 3. 手动终止所有 Chrome 进程:`);
        console.log(`[${platform}]    taskkill /F /IM chrome.exe`);
        console.log(`[${platform}] 4. 如果仍然无法删除，重启计算机后删除`);
      } else {
        console.log(`[${platform}] 文件占用诊断目前仅支持 Windows 系统`);
      }
    } catch (error) {
      console.error(`[${platform}] 诊断文件占用时出错:`, error);
    }

    console.log(`[${platform}] === 诊断完成 ===`);
  }

  /**
   * 强制终止与平台相关的浏览器进程
   */
  private async killBrowserProcesses(platform: Platform): Promise<void> {
    const config = this.getPlatformConfig(platform);
    if (!config) return;

    try {
      // Windows 系统：终止所有 Chromium/Chrome 进程（Playwright 使用的）
      if (process.platform === 'win32') {
        // 方法1：尝试终止所有 chrome.exe 进程（Playwright 通常使用 chrome.exe）
        // 注意：这会终止所有 Chrome 进程，但 Playwright 通常使用独立的进程
        try {
          // 使用 wmic 查找包含 playwright 或 user-data-dir 的进程
          const userDataDir = path.join(
            app.getPath('userData'),
            'playwright-data',
            config.userDataDir
          );

          // PowerShell 命令：查找并终止相关进程
          // 使用 -OutputEncoding UTF8 确保输出编码正确
          const psCommand = `powershell -Command "$OutputEncoding = [System.Text.Encoding]::UTF8; $processes = Get-WmiObject Win32_Process | Where-Object {$_.CommandLine -like '*${userDataDir.replace(/\\/g, '\\\\')}*' -or ($_.CommandLine -like '*chrome.exe*' -and $_.CommandLine -like '*playwright*')}; if ($processes) { $processes | ForEach-Object { Stop-Process -Id $_.ProcessId -Force } }"`;
          try {
            await execAsync(psCommand, { timeout: 10000, encoding: 'utf8' });
            console.log(`[${platform}] 已尝试终止浏览器进程（PowerShell）`);
          } catch (error) {
            // 忽略错误，可能没有找到进程
            console.log(
              `[${platform}] PowerShell 终止进程失败（可能没有运行中的进程）`
            );
          }

          // 备用方法：使用 taskkill（更激进地终止所有 chrome 进程）
          try {
            // 方法1：终止所有 chrome.exe（包括子进程）
            await execAsync('taskkill /F /IM chrome.exe /T', {
              timeout: 10000,
              encoding: 'utf8',
            });
            console.log(
              `[${platform}] 已强制终止所有 chrome.exe 进程（包括子进程）`
            );
          } catch (error) {
            // 忽略错误，可能没有找到进程
            console.log(
              `[${platform}] taskkill 未找到 chrome.exe 进程（这是正常的）`
            );
          }

          // 等待更长时间，让 Windows 释放文件锁
          await new Promise(resolve => setTimeout(resolve, 3000));
        } catch (error) {
          console.log(`[${platform}] 终止浏览器进程时出错:`, error);
        }
      } else if (process.platform === 'darwin') {
        // macOS: 使用 pkill
        try {
          const userDataDir = path.join(
            app.getPath('userData'),
            'playwright-data',
            config.userDataDir
          );
          await execAsync(`pkill -f "chromium.*${userDataDir}"`, {
            timeout: 5000,
            encoding: 'utf8',
          });
          console.log(`[${platform}] 已尝试终止浏览器进程（macOS）`);
        } catch (error) {
          // 忽略错误
        }
      } else {
        // Linux: 使用 pkill
        try {
          const userDataDir = path.join(
            app.getPath('userData'),
            'playwright-data',
            config.userDataDir
          );
          await execAsync(`pkill -f "chromium.*${userDataDir}"`, {
            timeout: 5000,
            encoding: 'utf8',
          });
          console.log(`[${platform}] 已尝试终止浏览器进程（Linux）`);
        } catch (error) {
          // 忽略错误
        }
      }
    } catch (error) {
      console.log(
        `[${platform}] 终止浏览器进程时出错（可能没有运行中的进程）:`,
        error
      );
    }
  }

  /**
   * 等待特定平台的 Chrome 进程退出
   * @param platform 平台名称
   * @param maxWait 最大等待时间（毫秒），默认 10000ms
   */
  private async waitForChromeProcessExit(
    platform: Platform,
    maxWait: number = 10000
  ): Promise<void> {
    const startTime = Date.now();
    const userDataDir = await this.getUserDataDir(platform);

    while (Date.now() - startTime < maxWait) {
      const processExists = await this.checkPlatformChromeProcess(userDataDir);

      if (!processExists) {
        console.log(`[${platform}] ✓ Chrome 进程已退出`);
        return;
      }

      console.log(`[${platform}] Chrome 进程仍在运行，等待...`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log(`[${platform}] ⚠️ 等待超时，Chrome 进程可能仍在运行`);
  }

  /**
   * 检查特定平台的 Chrome 进程是否存在
   * @param userDataDir 用户数据目录
   * @returns 进程是否存在
   */
  private async checkPlatformChromeProcess(
    userDataDir: string
  ): Promise<boolean> {
    try {
      if (process.platform === 'win32') {
        const { stdout } = await execAsync(
          'wmic process where "name=\'chrome.exe\'" get commandline',
          { timeout: 5000, encoding: 'utf8' }
        );
        return stdout.includes(userDataDir);
      } else if (process.platform === 'darwin') {
        const { stdout } = await execAsync(
          `ps aux | grep -i chrome | grep "${userDataDir}" | grep -v grep`,
          { timeout: 5000, encoding: 'utf8' }
        );
        return stdout.trim().length > 0;
      } else {
        const { stdout } = await execAsync(
          `ps aux | grep -i chromium | grep "${userDataDir}" | grep -v grep`,
          { timeout: 5000, encoding: 'utf8' }
        );
        return stdout.trim().length > 0;
      }
    } catch (error) {
      return false;
    }
  }

  /**
   * 关闭指定平台的上下文
   * 优化：等待 Context 真正关闭 + 检测 Chrome 进程退出
   * 同时关闭持久化上下文和同步用的临时上下文
   */
  async closeContext(platform: Platform): Promise<void> {
    const config = this.getPlatformConfig(platform);
    if (!config) return;

    const key = config.name;

    // 先关闭同步用的临时上下文
    const syncEntry = this.syncContexts?.get(key);
    if (syncEntry) {
      try {
        console.log(`[${platform}] 正在关闭同步上下文...`);
        await syncEntry.context.close();
        await syncEntry.browser.close();
        this.syncContexts?.delete(key);
        console.log(`[${platform}] ✓ 同步上下文已关闭`);
      } catch (e) {
        console.log(`[${platform}] 关闭同步上下文时出错:`, e);
        this.syncContexts?.delete(key);
      }
    }

    if (!this.contexts) return;
    const context = this.contexts.get(key);
    if (!context) {
      console.log(`[${platform}] 持久化 Context 不存在，可能已被关闭`);
      return;
    }

    try {
      // ✅ 创建关闭完成的 Promise
      const contextClosedPromise = new Promise<void>(resolve => {
        // 监听 close 事件（一次性）
        context.once('close', () => {
          console.log(`[${platform}] Context close 事件触发`);
          resolve();
        });

        // 超时保护：最多等待 30 秒
        setTimeout(() => {
          console.log(`[${platform}] Context 关闭超时，强制继续`);
          resolve();
        }, 30000);
      });

      // 1. 先关闭所有页面
      const pages = context.pages();
      console.log(`[${platform}] 正在关闭 ${pages.length} 个页面...`);
      for (const page of pages) {
        try {
          await page.close();
        } catch (e) {
          console.log(`[${platform}] 关闭页面失败:`, e);
        }
      }

      // 2. 关闭上下文
      console.log(`[${platform}] 正在关闭浏览器上下文...`);
      await context.close();

      // 3. ✅ 等待 close 事件触发（而不是盲目等待）
      console.log(`[${platform}] 等待 Context 关闭完成...`);
      await contextClosedPromise;
      console.log(`[${platform}] Context 已关闭`);

      // 4. ✅ 等待 Chrome 进程退出
      console.log(`[${platform}] 等待 Chrome 进程退出...`);
      await this.waitForChromeProcessExit(platform, 10000);

      // 5. 从 Map 中删除（可能已经被 close 事件删除了）
      this.contexts.delete(key);
      if (this.contextHeadlessState) {
        this.contextHeadlessState.delete(key);
      }

      console.log(`[${platform}] ✓ Context 关闭流程完成`);
      console.log(`[${platform}] 浏览器上下文已完全关闭`);
    } catch (error) {
      console.error(`[${platform}] 关闭浏览器上下文时出错:`, error);
      // 即使出错，也删除引用
      this.contexts.delete(key);
      if (this.contextHeadlessState) {
        this.contextHeadlessState.delete(key);
      }
      // 不抛出错误，允许继续执行删除操作
    }

    // 尝试强制终止可能残留的浏览器进程
    await this.killBrowserProcesses(platform);
  }

  /**
   * 关闭所有上下文
   */
  async closeAll(): Promise<void> {
    if (this.syncContexts) {
      for (const [, entry] of this.syncContexts.entries()) {
        try {
          await entry.context.close();
          await entry.browser.close();
        } catch (e) {
          // 忽略
        }
      }
      this.syncContexts.clear();
    }
    if (!this.contexts) return;
    for (const [, context] of this.contexts.entries()) {
      await context.close();
    }
    this.contexts.clear();
    if (this.contextHeadlessState) {
      this.contextHeadlessState.clear();
    }
  }

  /**
   * 获取指定平台的数据目录路径
   */
  async getUserDataDir(platform: Platform): Promise<string> {
    const config = this.getPlatformConfig(platform);
    if (!config) {
      throw new Error(`不支持的平台: ${platform}`);
    }

    return path.join(
      app.getPath('userData'),
      'playwright-data',
      config.userDataDir
    );
  }

  /**
   * 删除指定平台的数据目录（完全清除登录状态）
   *
   * 注意：此方法应该在 closeContext 之后调用，确保浏览器进程已完全关闭
   */
  async deleteUserDataDir(platform: Platform): Promise<void> {
    const config = this.getPlatformConfig(platform);
    if (!config) {
      throw new Error(`不支持的平台: ${platform}`);
    }

    console.log(`[${platform}] 开始删除数据目录...`);

    // 先关闭上下文（如果存在）
    try {
      await this.closeContext(platform);
      console.log(`[${platform}] 浏览器上下文已关闭`);
    } catch (error) {
      console.log(`[${platform}] 关闭浏览器上下文时出错（可能不存在）:`, error);
    }

    // 再次尝试强制终止浏览器进程（确保完全关闭）
    await this.killBrowserProcesses(platform);
    await new Promise(resolve => setTimeout(resolve, 5000)); // 等待 5 秒确保进程完全终止和文件锁释放

    // 删除数据目录
    const userDataDir = path.join(
      app.getPath('userData'),
      'playwright-data',
      config.userDataDir
    );

    console.log(`[${platform}] 数据目录路径: ${userDataDir}`);

    try {
      await fs.access(userDataDir);
      console.log(`[${platform}] 数据目录存在，开始删除...`);

      // 使用重试机制删除目录（因为文件可能被占用）
      let retries = 10; // 增加重试次数
      let deleted = false;

      while (retries > 0 && !deleted) {
        try {
          // 尝试删除目录
          await fs.rm(userDataDir, { recursive: true, force: true });
          deleted = true;
          console.log(`[${platform}] ✓ 数据目录已成功删除`);
        } catch (error) {
          const err = error as NodeJS.ErrnoException;
          retries--;

          if (
            err.code === 'EBUSY' ||
            err.code === 'ENOTEMPTY' ||
            err.code === 'EPERM'
          ) {
            // 文件被占用或权限不足，等待后重试
            if (retries > 0) {
              const waitTime = 5000; // 增加到 5 秒，给 Windows 更多时间释放文件锁
              console.log(
                `[${platform}] 文件被占用（${err.code}），等待 ${waitTime}ms 后重试... (剩余 ${retries} 次)`
              );
              await new Promise(resolve => setTimeout(resolve, waitTime));
            } else {
              console.error(
                `[${platform}] ⚠️ 删除失败：文件仍被占用（${err.code}），可能需要手动删除`
              );
              console.error(`[${platform}] 请手动删除目录: ${userDataDir}`);

              // 输出诊断信息
              await this.diagnoseFileLocks(platform, userDataDir);

              // 不抛出错误，因为至少尝试了删除
              break;
            }
          } else if (err.code === 'ENOENT') {
            // 目录已不存在，说明删除成功
            deleted = true;
            console.log(`[${platform}] ✓ 数据目录已不存在（可能已被删除）`);
          } else {
            // 其他错误，记录并继续重试
            console.warn(
              `[${platform}] 删除时出错（${err.code}）:`,
              err.message
            );
            if (retries > 0) {
              await new Promise(resolve => setTimeout(resolve, 2000));
            } else {
              throw error;
            }
          }
        }
      }

      // 验证删除是否成功
      try {
        await fs.access(userDataDir);
        console.warn(`[${platform}] ⚠️ 警告：数据目录删除后仍然存在`);
        console.warn(`[${platform}] 请手动删除目录: ${userDataDir}`);
        this.emit('status', {
          platform: config.name,
          message: `${config.name} 数据目录删除失败，可能需要手动删除`,
        });
      } catch {
        // 目录不存在，说明删除成功
        if (!deleted) {
          console.log(`[${platform}] ✓ 数据目录已成功删除（验证通过）`);
        }
        this.emit('status', {
          platform: config.name,
          message: `${config.name} 数据目录已删除`,
        });
      }
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      // 目录不存在，忽略错误
      if (err.code === 'ENOENT') {
        console.log(`[${platform}] 数据目录不存在，无需删除`);
        this.emit('status', {
          platform: config.name,
          message: `${config.name} 数据目录已删除`,
        });
      } else {
        console.error(`[${platform}] 删除数据目录失败:`, err.message);
        // 不抛出错误，因为至少尝试了删除
        this.emit('status', {
          platform: config.name,
          message: `${config.name} 数据目录删除可能不完整，部分文件可能仍被占用`,
        });
      }
    }
  }

  /**
   * 标记目录为待删除
   * 如果删除失败，可以在下次应用启动时清理
   */
  async markForDeletion(platform: Platform): Promise<void> {
    try {
      const userDataDir = await this.getUserDataDir(platform);
      const markerFile = path.join(userDataDir, '.marked-for-deletion');

      // 确保目录存在
      try {
        await fs.access(userDataDir);
      } catch {
        console.log(`[${platform}] 数据目录不存在，无需标记`);
        return;
      }

      // 写入标记文件
      await fs.writeFile(
        markerFile,
        JSON.stringify({
          platform,
          markedAt: new Date().toISOString(),
          reason: 'logout',
        }),
        'utf-8'
      );

      console.log(`[${platform}] ✓ 已标记为待删除`);
    } catch (error) {
      console.error(`[${platform}] 标记待删除失败:`, error);
    }
  }

  /**
   * 清理所有标记为待删除的目录
   * 应在应用启动时调用，此时没有任何 Context 活跃，可以安全删除
   */
  async cleanupMarkedDirectories(): Promise<void> {
    console.log('[Cleanup] 开始检查待删除的目录...');

    const platforms: Platform[] = ['eleme', 'meituan', 'jd'];
    let cleanupCount = 0;

    for (const platform of platforms) {
      try {
        const userDataDir = await this.getUserDataDir(platform);
        const markerFile = path.join(userDataDir, '.marked-for-deletion');

        // 检查是否存在标记文件
        try {
          await fs.access(markerFile);
        } catch {
          // 标记文件不存在，跳过
          continue;
        }

        // 读取标记信息
        try {
          const markerContent = await fs.readFile(markerFile, 'utf-8');
          const markerData = JSON.parse(markerContent);
          console.log(`[${platform}] 发现待删除目录:`, markerData);
        } catch (error) {
          console.log(`[${platform}] 读取标记文件失败:`, error);
        }

        // 此时肯定没有进程占用，可以安全删除
        console.log(`[${platform}] 开始清理上次未删除的目录...`);
        await this.deleteUserDataDir(platform);
        cleanupCount++;

        console.log(`[${platform}] ✓ 已清理上次未删除的目录`);
      } catch (error) {
        console.error(`[${platform}] 清理失败:`, error);
        // 失败也不影响应用启动
      }
    }

    if (cleanupCount > 0) {
      console.log(`[Cleanup] ✓ 清理完成，共清理 ${cleanupCount} 个目录`);
    } else {
      console.log('[Cleanup] 没有需要清理的目录');
    }
  }
}
