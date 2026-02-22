import { EventEmitter } from 'events';
import type { Page, BrowserContext } from 'playwright';
import type {
  Platform,
  LoginOptions,
  StatusEventData,
  ErrorEventData,
  IPlaywrightService,
} from '../types.js';
import { saveCookies, clearCookies } from '../platform-cookie-store.service.js';

/**
 * 登录状态缓存接口
 */
interface LoginStatusCache {
  isLoggedIn: boolean;
  timestamp: number;
}

export class BaseLoginService extends EventEmitter {
  protected playwrightService: IPlaywrightService;

  /**
   * 登录状态缓存（静态，所有实例共享）
   * 缓存 5 分钟内的检测结果，避免频繁打开浏览器
   */
  private static loginStatusCache = new Map<string, LoginStatusCache>();

  /**
   * 缓存有效期（毫秒）
   * 默认 5 分钟，可以根据需要调整
   */
  private static CACHE_DURATION = 5 * 60 * 1000; // 5分钟

  constructor(playwrightService: IPlaywrightService) {
    super();
    this.playwrightService = playwrightService;
  }

  /**
   * 获取缓存的登录状态
   * @param platform 平台名称
   * @param shopId 可选的店铺ID
   * @returns 缓存的登录状态，如果缓存不存在或已过期则返回 null
   */
  protected getCachedLoginStatus(
    platform: Platform,
    shopId?: string
  ): boolean | null {
    const cacheKey = `${platform}-${shopId || 'default'}`;
    const cached = BaseLoginService.loginStatusCache.get(cacheKey);

    if (!cached) {
      return null;
    }

    const now = Date.now();
    const age = now - cached.timestamp;

    // 检查缓存是否过期
    if (age > BaseLoginService.CACHE_DURATION) {
      console.log(`[${platform}] 缓存已过期（${Math.round(age / 1000)}秒前）`);
      BaseLoginService.loginStatusCache.delete(cacheKey);
      return null;
    }

    console.log(
      `[${platform}] ✓ 使用缓存结果（${Math.round(age / 1000)}秒前）: ${cached.isLoggedIn ? '已登录' : '未登录'}`
    );
    return cached.isLoggedIn;
  }

  /**
   * 更新缓存的登录状态
   * @param platform 平台名称
   * @param isLoggedIn 登录状态
   * @param shopId 可选的店铺ID
   */
  protected setCachedLoginStatus(
    platform: Platform,
    isLoggedIn: boolean,
    shopId?: string
  ): void {
    const cacheKey = `${platform}-${shopId || 'default'}`;
    BaseLoginService.loginStatusCache.set(cacheKey, {
      isLoggedIn,
      timestamp: Date.now(),
    });
    console.log(
      `[${platform}] 缓存已更新: ${isLoggedIn ? '已登录' : '未登录'}`
    );
  }

  /**
   * 清除指定平台的缓存
   * @param platform 平台名称
   */
  protected clearCachedLoginStatus(platform: Platform): void {
    // 清除该平台的所有缓存（包括所有 shopId）
    const keysToDelete: string[] = [];
    BaseLoginService.loginStatusCache.forEach((_, key) => {
      if (key.startsWith(`${platform}-`)) {
        keysToDelete.push(key);
      }
    });

    keysToDelete.forEach(key => {
      BaseLoginService.loginStatusCache.delete(key);
    });

    if (keysToDelete.length > 0) {
      console.log(`[${platform}] 已清除 ${keysToDelete.length} 个缓存项`);
    }
  }

  /**
   * 通用登录流程
   */
  async login(options: LoginOptions): Promise<boolean> {
    const { platform, loginType } = options;
    const config = this.playwrightService.getPlatformConfig(platform);

    if (!config) {
      throw new Error(`不支持的平台: ${platform}`);
    }

    // 验证登录类型和参数
    const actualLoginType = loginType || 'qrcode'; // 默认为扫码登录

    if (actualLoginType === 'password') {
      if (!options.username || !options.password) {
        throw new Error('账号密码登录需要提供用户名和密码');
      }
    } else if (actualLoginType === 'sms') {
      if (!options.mobile || !options.code) {
        throw new Error('短信验证码登录需要提供手机号和验证码');
      }
    } else if (actualLoginType !== 'qrcode') {
      throw new Error(
        `不支持的登录类型: ${actualLoginType}，仅支持 qrcode、password 和 sms`
      );
    }

    try {
      // 登录时根据环境自动判断是否显示浏览器（开发/测试环境显示，生产环境隐藏）
      const context = await this.playwrightService.getContext(platform);
      const page = await context.newPage();

      this.emit('status', {
        platform,
        message: `正在打开 ${platform} 登录页面...`,
      } as StatusEventData);

      // 访问登录页面（先访问，再清除 Cookie，避免页面空白）
      await page.goto(config.loginUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      // 等待页面加载完成
      await page
        .waitForLoadState('networkidle', { timeout: 10000 })
        .catch(() => {
          // 忽略超时，继续执行
        });
      await page.waitForTimeout(2000);

      // 清除 Cookie 和本地存储（在页面加载后清除）
      await context.clearCookies();
      await page.evaluate(() => {
        try {
          localStorage.clear();
          sessionStorage.clear();
        } catch {
          // 忽略
        }
      });

      // 如果清除后页面变成空白，重新加载
      const pageContent = await page
        .evaluate(() => document.body?.innerText || '')
        .catch(() => '');
      if (!pageContent || pageContent.trim().length < 10) {
        this.emit('status', {
          platform,
          message: '页面内容为空，正在重新加载...',
        } as StatusEventData);
        await page.reload({
          waitUntil: 'domcontentloaded',
          timeout: 30000,
        });
        await page
          .waitForLoadState('networkidle', { timeout: 10000 })
          .catch(() => {});
        await page.waitForTimeout(2000);
      }

      // 根据登录类型处理
      const actualLoginType = loginType || 'qrcode'; // 默认为扫码登录
      let success = false;

      if (actualLoginType === 'password') {
        success = await this.handlePasswordLogin(
          page,
          platform,
          options.username!,
          options.password!
        );
        if (success) {
          await page.waitForTimeout(1000);
          await this.saveCookiesToLocalStorage(platform, context);
        }
        await page.close();
      } else if (actualLoginType === 'sms') {
        // SMS 登录时，页面可能已经被 handleSmsLogin 复用或关闭，不需要在这里关闭
        success = await this.handleSmsLogin(
          page,
          platform,
          options.mobile!,
          options.code!
        );
        if (success && context) {
          await new Promise(r => setTimeout(r, 1000));
          await this.saveCookiesToLocalStorage(platform, context);
        }
      } else if (actualLoginType === 'qrcode') {
        success = await this.handleQrcodeLogin(page, platform);
        if (success) {
          await page.waitForTimeout(1000);
          await this.saveCookiesToLocalStorage(platform, context);
        }
        await page.close();
      }

      return success;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform,
        error: errorMessage,
      } as ErrorEventData);
      return false;
    }
  }

  /**
   * 登录成功后，将 Cookie 保存到 localStorage（快速登录检查用）
   */
  protected async saveCookiesToLocalStorage(
    platform: Platform,
    context: BrowserContext
  ): Promise<void> {
    try {
      const cookies = await context.cookies();
      const serializable = cookies.map(c => ({
        name: c.name,
        value: c.value,
        domain: c.domain,
        path: c.path,
        expires: c.expires,
        httpOnly: c.httpOnly,
        secure: c.secure,
        sameSite: c.sameSite,
      }));
      await saveCookies(platform, serializable);
      this.setCachedLoginStatus(platform, true);
    } catch (e) {
      console.warn(`[${platform}] 保存 Cookie 到 localStorage 失败:`, e);
    }
  }

  /**
   * 抽象方法：处理账号密码登录
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async handlePasswordLogin(
    _page: Page,
    _platform: Platform,
    _username: string,
    _password: string
  ): Promise<boolean> {
    throw new Error('handlePasswordLogin 方法需要在子类中实现');
  }

  /**
   * 抽象方法：处理短信验证码登录
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async handleSmsLogin(
    _page: Page,
    _platform: Platform,
    _mobile: string,
    _code: string
  ): Promise<boolean> {
    throw new Error('handleSmsLogin 方法需要在子类中实现');
  }

  /**
   * 抽象方法：处理扫码登录
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async handleQrcodeLogin(_page: Page, _platform: Platform): Promise<boolean> {
    throw new Error('handleQrcodeLogin 方法需要在子类中实现');
  }

  /**
   * 抽象方法：检查登录状态
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async checkLoginStatus(_platform: Platform): Promise<boolean> {
    throw new Error('checkLoginStatus 方法需要在子类中实现');
  }

  /**
   * 抽象方法：发送验证码
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async sendVerificationCode(
    _platform: Platform,
    _mobile: string
  ): Promise<boolean> {
    throw new Error('sendVerificationCode 方法需要在子类中实现');
  }

  /**
   * 退出登录
   * 清除 Cookie、本地存储，并关闭浏览器上下文
   * 即使没有登录状态，也会尝试删除数据目录
   *
   * 优化：使用异步删除，不阻塞用户操作，避免文件锁定问题
   *
   * 注意：不调用 getContext，而是直接关闭已存在的上下文，避免创建新的上下文导致文件被锁定
   */
  async logout(platform: Platform): Promise<boolean> {
    try {
      const config = this.playwrightService.getPlatformConfig(platform);
      if (!config) {
        throw new Error(`不支持的平台: ${platform}`);
      }

      this.emit('status', {
        platform,
        message: `正在退出 ${platform} 登录...`,
      } as StatusEventData);

      // ✅ 优化 1: 立即清除缓存和 localStorage Cookie，让用户马上看到"未登录"状态
      this.clearCachedLoginStatus(platform);
      await clearCookies(platform);
      console.log(`[${platform}] 登录状态缓存和 localStorage 已清除`);

      // 直接关闭已存在的浏览器上下文（如果存在）
      // closeContext 现已优化：等待 Context 关闭事件 + 检测进程退出
      try {
        console.log(`[${platform}] 开始关闭浏览器上下文...`);
        await this.playwrightService.closeContext(platform);
        console.log(`[${platform}] ✓ 浏览器上下文已完全关闭`);
      } catch (error) {
        // 如果上下文不存在或关闭失败，记录但继续
        console.log(`[${platform}] 关闭上下文时出错:`, error);
      }

      // ✅ 优化 2: 标记为待删除（即使删除失败也有后备方案）
      console.log(`[${platform}] 标记数据目录为待删除...`);
      await this.playwrightService.markForDeletion(platform);

      // ✅ 优化 3: 先返回成功状态，让用户不用等待文件删除
      this.emit('status', {
        platform,
        message: `✅ ${platform} 登录状态已清除`,
      } as StatusEventData);

      // ✅ 优化 4: 异步删除数据目录（30秒后，不阻塞用户操作）
      // 增加到30秒，给 Chrome 进程和文件系统更多时间
      this.deleteInBackground(platform, 30000);

      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform,
        error: `退出登录失败: ${errorMessage}`,
      } as ErrorEventData);
      return false;
    }
  }

  /**
   * 在后台异步删除用户数据目录
   * 延迟删除可以避免文件锁定问题，因为浏览器进程有足够时间完全退出
   *
   * @param platform 平台名称
   * @param delay 延迟时间（毫秒），默认 30000ms（30秒，从10秒增加）
   */
  private deleteInBackground(platform: Platform, delay: number = 30000): void {
    console.log(`[${platform}] 将在 ${delay / 1000} 秒后异步删除数据目录`);

    setTimeout(async () => {
      try {
        console.log(`[${platform}] 开始后台删除数据目录...`);
        await this.playwrightService.deleteUserDataDir(platform);
        console.log(`[${platform}] ✓ 后台删除成功`);

        // 删除成功后，移除标记文件（如果存在）
        try {
          const path = await import('path');
          const fs = await import('fs/promises');
          const userDataDir =
            await this.playwrightService.getUserDataDir(platform);
          const markerFile = path.join(userDataDir, '.marked-for-deletion');
          await fs.unlink(markerFile).catch(() => {
            // 忽略错误
          });
        } catch {
          // 忽略错误
        }
      } catch (deleteError) {
        const errorMessage =
          deleteError instanceof Error ? deleteError.message : '未知错误';
        console.error(`[${platform}] ✗ 后台删除失败: ${errorMessage}`);
        console.error(`[${platform}] 提示：数据目录将在下次应用启动时清理`);

        // ✅ 失败时保持标记文件，供应用启动时清理
        // 标记文件已在 logout() 中创建
      }
    }, delay);
  }
}
