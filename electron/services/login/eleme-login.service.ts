import { BaseLoginService } from './base-login.service.js';
import type { Page, BrowserContext } from 'playwright';
import type { Platform, StatusEventData, ErrorEventData } from '../types.js';
import { hasCookies } from '../platform-cookie-store.service.js';

/**
 * 饿了么登录服务
 * 从后端代码迁移：src/eleme-sync/services/eleme-playwright-sync.service.ts
 */
export class ElemeLoginService extends BaseLoginService {
  private isLoggingIn: boolean = false;
  // 保存发送验证码后的页面，key: platform-mobile
  private verificationCodePages: Map<string, Page> = new Map();

  /**
   * 处理账号密码登录
   */
  async handlePasswordLogin(
    page: Page,
    platform: Platform,
    username: string,
    password: string
  ): Promise<boolean> {
    this.emit('status', {
      platform,
      message: '正在使用账号密码登录...',
    } as StatusEventData);

    try {
      // 等待页面加载完成
      await page.waitForTimeout(2000);

      // 切换到账号密码登录tab
      const passwordTabSelectors = [
        '#rc-tabs-0-tab-ACCOUNT_LOGIN',
        'div[role="tab"][id="rc-tabs-0-tab-ACCOUNT_LOGIN"]',
        'div.cook-tabs-tab-btn:has-text("账号密码")',
        'text=账号密码登录',
        'text=密码登录',
      ];

      let tabClicked = false;
      for (const selector of passwordTabSelectors) {
        try {
          const tab = await page.$(selector);
          if (tab && (await tab.isVisible())) {
            await tab.click();
            this.emit('status', {
              platform,
              message: '已切换到账号密码登录',
            } as StatusEventData);
            tabClicked = true;
            await page.waitForTimeout(1000);
            break;
          }
        } catch (e) {
          // 继续尝试下一个选择器
        }
      }

      // 如果选择器找不到，尝试通过JavaScript查找
      if (!tabClicked) {
        const tabFound = await page.evaluate(() => {
          const accountTab = document.querySelector(
            '#rc-tabs-0-tab-ACCOUNT_LOGIN, div[role="tab"][id="rc-tabs-0-tab-ACCOUNT_LOGIN"], div.cook-tabs-tab-btn:has-text("账号密码")'
          );
          if (accountTab) {
            (accountTab as HTMLElement).click();
            return true;
          }
          return false;
        });

        if (tabFound) {
          this.emit('status', {
            platform,
            message: '已通过JavaScript切换到账号密码登录',
          } as StatusEventData);
          await page.waitForTimeout(1000);
          tabClicked = true;
        }
      }

      // 填写账号（使用后端代码中的特定选择器）
      this.emit('status', {
        platform,
        message: `正在填写账号: ${username}...`,
      } as StatusEventData);

      try {
        const accountInput = await page.$(
          '#username_login_username, input#username_login_username, input.cook-input[id="username_login_username"]'
        );
        if (accountInput && (await accountInput.isVisible())) {
          await accountInput.fill('');
          await accountInput.fill(username);
          this.emit('status', {
            platform,
            message: `✅ 已填写账号: ${username}`,
          } as StatusEventData);
          await page.waitForTimeout(200);
        } else {
          // 备用选择器
          await page.fill(
            'input[placeholder*="账号"], input[placeholder*="用户名"]',
            username
          );
          this.emit('status', {
            platform,
            message: `✅ 已填写账号（使用备用选择器）: ${username}`,
          } as StatusEventData);
          await page.waitForTimeout(200);
        }
      } catch (error: any) {
        this.emit('error', {
          platform,
          error: `填写账号失败: ${error.message}`,
        } as ErrorEventData);
        return false;
      }

      // 填写密码（使用后端代码中的特定选择器）
      this.emit('status', {
        platform,
        message: '正在填写密码...',
      } as StatusEventData);

      try {
        const passwordInput = await page.$(
          '#username_login_password, input#username_login_password, input.cook-input[id="username_login_password"]'
        );
        if (passwordInput && (await passwordInput.isVisible())) {
          await passwordInput.fill('');
          await passwordInput.fill(password);
          this.emit('status', {
            platform,
            message: '✅ 已填写密码',
          } as StatusEventData);
          await page.waitForTimeout(200);
        } else {
          // 备用选择器
          await page.fill('input[type="password"]', password);
          this.emit('status', {
            platform,
            message: '✅ 已填写密码（使用备用选择器）',
          } as StatusEventData);
          await page.waitForTimeout(200);
        }
      } catch (error: any) {
        this.emit('error', {
          platform,
          error: `填写密码失败: ${error.message}`,
        } as ErrorEventData);
        return false;
      }

      // 勾选协议复选框（账号密码登录使用第一个复选框，参考后端实现）
      this.emit('status', {
        platform,
        message: '正在勾选协议复选框...',
      } as StatusEventData);

      try {
        // 先按顺序尝试勾选"账号密码登录"的协议复选框（第一个）
        const allCheckboxes = await page.$$(
          'input.cook-checkbox-input, input[type="checkbox"].cook-checkbox-input'
        );
        if (allCheckboxes.length >= 1) {
          const targetCheckbox = allCheckboxes[0]; // 第一个：账号密码登录
          const isVisible = await targetCheckbox.isVisible();
          const isChecked = await targetCheckbox.isChecked();
          if (isVisible && !isChecked) {
            await targetCheckbox.click();
            await page.waitForTimeout(200);
          }
        }

        // 优先使用JavaScript精确查找带有data-spm-anchor-id的复选框
        const checkboxInfo = await page.evaluate(() => {
          // 优先查找带有data-spm-anchor-id属性的复选框（正确的协议复选框）
          const checkboxesWithAnchor = document.querySelectorAll(
            'input.cook-checkbox-input[data-spm-anchor-id], input[type="checkbox"].cook-checkbox-input[data-spm-anchor-id]'
          );

          if (checkboxesWithAnchor.length > 0) {
            // 找到第一个未勾选的
            for (let i = 0; i < checkboxesWithAnchor.length; i++) {
              const checkbox = checkboxesWithAnchor[i];
              const cb = checkbox as HTMLInputElement;
              if (!cb.checked) {
                cb.click();
                cb.dispatchEvent(new Event('change', { bubbles: true }));
                return { found: true, clicked: true, hasAnchor: true };
              }
            }
            // 如果都勾选了，返回第一个
            return { found: true, clicked: false, hasAnchor: true };
          }

          // 如果没有找到带data-spm-anchor-id的，查找所有cook-checkbox-input
          const allCookCheckboxes = document.querySelectorAll(
            'input.cook-checkbox-input, input[type="checkbox"].cook-checkbox-input'
          );

          // 优先选择value为空字符串的（协议复选框的特征）
          for (let i = 0; i < allCookCheckboxes.length; i++) {
            const checkbox = allCookCheckboxes[i];
            const cb = checkbox as HTMLInputElement;
            if (cb.value === '' && !cb.checked) {
              cb.click();
              cb.dispatchEvent(new Event('change', { bubbles: true }));
              return { found: true, clicked: true, hasAnchor: false };
            }
          }

          // 如果都没找到，选择第一个未勾选的
          for (let i = 0; i < allCookCheckboxes.length; i++) {
            const checkbox = allCookCheckboxes[i];
            const cb = checkbox as HTMLInputElement;
            if (!cb.checked) {
              cb.click();
              cb.dispatchEvent(new Event('change', { bubbles: true }));
              return { found: true, clicked: true, hasAnchor: false };
            }
          }

          return { found: false, clicked: false, hasAnchor: false };
        });

        if (checkboxInfo.found) {
          this.emit('status', {
            platform,
            message: `✅ 已勾选协议复选框${checkboxInfo.hasAnchor ? ' (使用data-spm-anchor-id定位)' : ''}`,
          } as StatusEventData);
          await page.waitForTimeout(200);
        }
      } catch (e) {
        this.emit('status', {
          platform,
          message: '⚠️ 勾选协议复选框失败，继续尝试登录...',
        } as StatusEventData);
      }

      // 点击登录按钮
      const loginButtonSelectors = [
        'button:has-text("登录")',
        'button[type="submit"]',
        'button:has-text("立即登录")',
      ];

      let loginClicked = false;
      for (const selector of loginButtonSelectors) {
        try {
          const button = await page.$(selector);
          if (
            button &&
            (await button.isVisible()) &&
            !(await button.isDisabled())
          ) {
            await button.click();
            loginClicked = true;
            await page.waitForTimeout(2000);
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      if (!loginClicked) {
        this.emit('error', {
          platform,
          error: '未找到登录按钮',
        } as ErrorEventData);
        return false;
      }

      // 等待登录成功
      await page.waitForFunction(
        () => {
          const url = window.location.href;
          const cookies = document.cookie;

          const hasLoginCookie =
            cookies.includes('USERID') ||
            cookies.includes('SID') ||
            cookies.includes('ELEME_KEY') ||
            cookies.includes('ubt_ssid') ||
            cookies.includes('track_id') ||
            cookies.includes('_tb_token_') ||
            cookies.includes('cookie2');

          const notInLoginPage =
            url.includes('napos-order-pc') ||
            url.includes('dashboard') ||
            url.includes('napos') ||
            !url.includes('/login');

          const cookieCount = cookies.split(';').filter(c => c.trim()).length;
          const hasManyCookies = cookieCount >= 5;

          return hasLoginCookie || (notInLoginPage && hasManyCookies);
        },
        { timeout: 30000 } // 30秒超时
      );

      this.emit('status', {
        platform,
        message: '登录成功！',
      } as StatusEventData);

      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform,
        error: `账号密码登录失败: ${errorMessage}`,
      } as ErrorEventData);
      return false;
    }
  }

  /**
   * 处理短信验证码登录
   */
  async handleSmsLogin(
    page: Page,
    platform: Platform,
    mobile: string,
    code: string
  ): Promise<boolean> {
    this.emit('status', {
      platform,
      message: '正在使用短信验证码登录...',
    } as StatusEventData);

    try {
      // 检查是否已经有发送验证码后的页面
      const pageKey = `${platform}-${mobile}`;
      let targetPage = this.verificationCodePages.get(pageKey);

      // 如果找到了保存的页面，检查页面是否仍然有效
      if (targetPage) {
        try {
          await targetPage.url(); // 检查页面是否仍然有效
        } catch {
          // 页面已关闭，清除引用
          this.verificationCodePages.delete(pageKey);
          targetPage = null;
        }
      }

      // 如果没有找到有效的页面，需要先发送验证码
      if (!targetPage) {
        const codeSent = await this.sendVerificationCode(platform, mobile);
        if (!codeSent) {
          this.emit('error', {
            platform,
            error: '发送验证码失败，请重试',
          } as ErrorEventData);
          return false;
        }
        // 重新获取页面引用
        targetPage = this.verificationCodePages.get(pageKey);
        if (!targetPage) {
          this.emit('error', {
            platform,
            error: '无法获取验证码页面，请重试',
          } as ErrorEventData);
          return false;
        }
      }

      // 使用发送验证码后的页面，而不是传入的 page
      // 关闭传入的 page（如果它是新创建的）
      if (page !== targetPage) {
        try {
          await page.close().catch(() => {});
        } catch {}
      }

      // 等待验证码输入框出现
      await targetPage.waitForTimeout(2000);

      // 填写验证码
      // 饿了么点击"获取验证码"后会出现6个独立的输入框，每个只能输入1位数字
      let codeFilled = false;

      // 优先适配6个独立输入框的场景
      try {
        if (code && code.length > 0) {
          // 尝试通过data-id和特征class查找所有验证码格子
          const digitInputs =
            (await targetPage.$$(
              'div[class*="sms__code"] input.code-input__item__10oBXdcig_YJy0cRmFBwrl'
            )) ||
            (await targetPage.$$(
              'div[class*="sms__code"] input[type="tel"][data-id]'
            ));

          if (digitInputs.length > 0) {
            const digits = code.trim().split('');
            const len = Math.min(digits.length, digitInputs.length);

            for (let i = 0; i < len; i++) {
              const input = digitInputs[i];
              const digit = digits[i];
              if (!input) {
                continue;
              }
              const visible = await input.isVisible();
              if (!visible) {
                continue;
              }
              // 先清空再输入一位数字
              await input.fill('');
              await input.type(digit);
            }

            this.emit('status', {
              platform,
              message: `已按位填写验证码到 ${len} 个输入框`,
            } as StatusEventData);
            codeFilled = true;
            await targetPage.waitForTimeout(500);
          }
        }
      } catch (e) {
        // 如果6格输入框失败，尝试单输入框
      }

      // 兼容旧版：如果没有6格输入框或未成功填写，则退回到单输入框选择器逻辑
      if (!codeFilled) {
        const codeSelectors = [
          'input[placeholder*="验证码"]',
          'input[placeholder*="验证"]',
          'input[name*="code"]',
          'input[name*="verify"]',
        ];

        for (const selector of codeSelectors) {
          try {
            const codeInput = await targetPage.$(selector);
            if (codeInput && (await codeInput.isVisible())) {
              await codeInput.fill('');
              await codeInput.fill(code);
              codeFilled = true;
              await targetPage.waitForTimeout(500);
              break;
            }
          } catch (e) {
            // 继续尝试下一个selector
          }
        }
      }

      if (!codeFilled) {
        this.emit('error', {
          platform,
          error: '未找到验证码输入框',
        } as ErrorEventData);
        return false;
      }

      // 勾选协议复选框（短信验证码登录使用第二个复选框）
      let agreementChecked = false;
      try {
        const allCheckboxes = await targetPage.$$(
          'input.cook-checkbox-input, input[type="checkbox"].cook-checkbox-input'
        );
        if (allCheckboxes.length >= 2) {
          const targetCheckbox = allCheckboxes[1]; // 第二个：手机号登录
          const isVisible = await targetCheckbox.isVisible();
          const isChecked = await targetCheckbox.isChecked();
          if (isVisible && !isChecked) {
            await targetCheckbox.click();
            agreementChecked = true;
            await targetPage.waitForTimeout(200);
          } else if (isVisible && isChecked) {
            agreementChecked = true;
          }
        }
      } catch (e) {
        // 忽略错误，继续
      }

      this.emit('status', {
        platform,
        message: '验证码已填写，等待自动登录...',
      } as StatusEventData);

      // 饿了么在输入完验证码后会自动登录，不需要点击登录按钮
      // 监听登录接口调用或等待页面跳转
      let loginSuccess = false;

      // 方法1：监听登录相关的网络请求
      const loginRequestPromise = targetPage
        .waitForResponse(
          response => {
            const url = response.url();
            // 监听登录相关的接口
            return (
              url.includes('/login') ||
              url.includes('/auth') ||
              url.includes('/user/info') ||
              url.includes('/account') ||
              response.status() === 200
            );
          },
          { timeout: 30000 }
        )
        .catch(() => null);

      // 方法2：等待页面跳转或 Cookie 变化
      const loginCheckPromise = targetPage
        .waitForFunction(
          () => {
            const url = window.location.href;
            const cookies = document.cookie;

            const hasLoginCookie =
              cookies.includes('USERID') ||
              cookies.includes('SID') ||
              cookies.includes('ELEME_KEY') ||
              cookies.includes('ubt_ssid') ||
              cookies.includes('track_id') ||
              cookies.includes('_tb_token_') ||
              cookies.includes('cookie2');

            const notInLoginPage =
              url.includes('napos-order-pc') ||
              url.includes('dashboard') ||
              url.includes('napos') ||
              !url.includes('/login');

            const cookieCount = cookies.split(';').filter(c => c.trim()).length;
            const hasManyCookies = cookieCount >= 5;

            return hasLoginCookie || (notInLoginPage && hasManyCookies);
          },
          { timeout: 30000 }
        )
        .catch(() => null);

      // 等待任一条件满足（登录接口调用或页面跳转）
      try {
        await Promise.race([loginRequestPromise, loginCheckPromise]);
        // 等待页面稳定
        await targetPage.waitForTimeout(2000);

        // 最终确认登录状态
        loginSuccess = await targetPage.evaluate(() => {
          const url = window.location.href;
          const cookies = document.cookie;

          const hasLoginCookie =
            cookies.includes('USERID') ||
            cookies.includes('SID') ||
            cookies.includes('ELEME_KEY') ||
            cookies.includes('ubt_ssid') ||
            cookies.includes('track_id') ||
            cookies.includes('_tb_token_') ||
            cookies.includes('cookie2');

          const notInLoginPage =
            url.includes('napos-order-pc') ||
            url.includes('dashboard') ||
            url.includes('napos') ||
            !url.includes('/login');

          const cookieCount = cookies.split(';').filter(c => c.trim()).length;
          const hasManyCookies = cookieCount >= 5;

          return hasLoginCookie || (notInLoginPage && hasManyCookies);
        });
      } catch (error) {
        // 如果 Promise.race 超时，尝试最后一次检查
        loginSuccess = await targetPage.evaluate(() => {
          const url = window.location.href;
          const cookies = document.cookie;
          const hasLoginCookie =
            cookies.includes('USERID') ||
            cookies.includes('SID') ||
            cookies.includes('ELEME_KEY');
          const notInLoginPage =
            url.includes('napos-order-pc') ||
            url.includes('dashboard') ||
            url.includes('napos') ||
            !url.includes('/login');
          return hasLoginCookie || notInLoginPage;
        });
      }

      if (!loginSuccess) {
        this.emit('error', {
          platform,
          error: '登录超时或失败，请检查验证码是否正确',
        } as ErrorEventData);
        return false;
      }

      this.emit('status', {
        platform,
        message: '登录成功！',
      } as StatusEventData);

      // 登录成功后，清理页面引用
      this.verificationCodePages.delete(pageKey);

      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform,
        error: `短信验证码登录失败: ${errorMessage}`,
      } as ErrorEventData);
      // 注意：不清理页面引用，让用户查看问题
      return false;
    }
  }

  /**
   * 检查登录状态
   * 优先从 localStorage 快速检查，无需启动 Playwright 浏览器
   */
  async checkLoginStatus(
    platform: Platform,
    _shopId?: string
  ): Promise<boolean> {
    try {
      // ✅ 优化 1: 先检查缓存（5分钟内的结果直接返回）
      const cachedResult = this.getCachedLoginStatus(platform, _shopId);
      if (cachedResult !== null) {
        return cachedResult;
      }

      // ✅ 优化 2: 从 localStorage 快速检查（无需启动浏览器）
      const stored = await hasCookies(platform);
      if (stored) {
        console.log(`[${platform}] ✓ localStorage 有 Cookie，快速判定为已登录`);
        this.setCachedLoginStatus(platform, true, _shopId);
        return true;
      }

      console.log(`[${platform}] localStorage 无 Cookie，判定为未登录`);
      this.setCachedLoginStatus(platform, false, _shopId);
      return false;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform,
        error: `检查登录状态失败: ${errorMessage}`,
      } as ErrorEventData);
      return false;
    }
  }

  /**
   * 发送验证码
   */
  async sendVerificationCode(
    platform: Platform,
    mobile: string
  ): Promise<boolean> {
    try {
      const config = this.playwrightService.getPlatformConfig(platform);
      if (!config) {
        throw new Error(`不支持的平台: ${platform}`);
      }

      // 发送验证码时根据环境自动判断是否显示浏览器
      const context = await this.playwrightService.getContext(platform);
      const page = await context.newPage();

      this.emit('status', {
        platform,
        message: `正在为手机号 ${mobile} 发送验证码...`,
      } as StatusEventData);

      // 访问登录页面
      await page.goto(config.loginUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      // 确保浏览器窗口可见（如果使用持久化上下文，窗口应该已经显示）
      // 等待页面完全加载
      await page
        .waitForLoadState('networkidle', { timeout: 10000 })
        .catch(() => {
          // 忽略超时，继续执行
        });

      // 清除本地存储
      await page.evaluate(() => {
        try {
          localStorage.clear();
          sessionStorage.clear();
        } catch (e) {
          // 忽略
        }
      });

      await page.waitForTimeout(2000);

      // 切换到手机号登录tab
      const phoneTabSelectors = [
        '#rc-tabs-0-tab-PHONE_LOGIN',
        'div[role="tab"][id="rc-tabs-0-tab-PHONE_LOGIN"]',
        'div.cook-tabs-tab-btn:has-text("手机号")',
        'text=手机号',
      ];

      let tabClicked = false;
      for (const selector of phoneTabSelectors) {
        try {
          const tab = await page.$(selector);
          if (tab && (await tab.isVisible())) {
            await tab.click();
            tabClicked = true;
            await page.waitForTimeout(1000);
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      // 如果选择器找不到，尝试通过JavaScript查找
      if (!tabClicked) {
        const tabFound = await page.evaluate(() => {
          const phoneTab = document.querySelector(
            '#rc-tabs-0-tab-PHONE_LOGIN, div[role="tab"][id="rc-tabs-0-tab-PHONE_LOGIN"], div.cook-tabs-tab-btn:has-text("手机号")'
          );
          if (phoneTab) {
            (phoneTab as HTMLElement).click();
            return true;
          }
          return false;
        });

        if (tabFound) {
          await page.waitForTimeout(1000);
          tabClicked = true;
        }
      }

      // 填写手机号
      const phoneSelectors = [
        'input[placeholder*="手机号"]',
        'input[placeholder*="手机"]',
        'input[type="tel"]',
        'input[name*="phone"]',
        'input[name*="mobile"]',
      ];

      let phoneFilled = false;
      for (const selector of phoneSelectors) {
        try {
          const input = await page.$(selector);
          if (input && (await input.isVisible())) {
            await input.fill('');
            await input.fill(mobile);
            phoneFilled = true;
            await page.waitForTimeout(500);
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      if (!phoneFilled) {
        const errorMsg = '未找到手机号输入框，请检查页面是否加载完成';
        this.emit('error', {
          platform,
          error: errorMsg,
        } as ErrorEventData);
        // 不关闭页面，让用户查看问题
        console.error(`[${platform}] ${errorMsg}`);
        return false;
      }

      // 勾选协议复选框（手机号登录使用第二个复选框）
      let agreementChecked = false;
      try {
        const allCheckboxes = await page.$$(
          'input.cook-checkbox-input, input[type="checkbox"].cook-checkbox-input'
        );
        if (allCheckboxes.length >= 2) {
          const targetCheckbox = allCheckboxes[1]; // 第二个：手机号登录
          const isVisible = await targetCheckbox.isVisible();
          const isChecked = await targetCheckbox.isChecked();
          if (isVisible && !isChecked) {
            await targetCheckbox.click();
            agreementChecked = true;
            await page.waitForTimeout(300);
          } else if (isVisible && isChecked) {
            agreementChecked = true;
          }
        }
      } catch (e) {
        // 忽略错误，继续
      }

      // 点击获取验证码按钮
      const codeButtonSelectors = [
        'button:has-text("获取验证码")',
        'button:has-text("发送验证码")',
        'button:has-text("获取")',
        '[class*="send-code"]',
        '[class*="get-code"]',
      ];

      let codeSent = false;
      for (const selector of codeButtonSelectors) {
        try {
          const button = await page.$(selector);
          if (
            button &&
            (await button.isVisible()) &&
            !(await button.isDisabled())
          ) {
            await button.click();
            codeSent = true;
            await page.waitForTimeout(2000);
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      if (!codeSent) {
        const errorMsg = '未找到获取验证码按钮或按钮不可用，请检查页面状态';
        this.emit('error', {
          platform,
          error: errorMsg,
        } as ErrorEventData);
        // 不关闭页面，让用户查看问题
        console.error(`[${platform}] ${errorMsg}`);
        return false;
      }

      this.emit('status', {
        platform,
        message: '验证码发送成功，请查收短信',
      } as StatusEventData);

      // 保存页面引用，供 handleSmsLogin 复用
      const pageKey = `${platform}-${mobile}`;
      // 如果之前有页面，先关闭它
      const oldPage = this.verificationCodePages.get(pageKey);
      if (oldPage) {
        try {
          await oldPage.close().catch(() => {});
        } catch {}
      }
      this.verificationCodePages.set(pageKey, page);

      // 注意：不关闭页面，留给 handleSmsLogin 使用
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      const fullError = `发送验证码失败: ${errorMessage}`;
      console.error(`[${platform}] ${fullError}`, error);
      this.emit('error', {
        platform,
        error: fullError,
      } as ErrorEventData);
      // 注意：如果 page 变量存在，不关闭页面，让用户查看问题
      return false;
    }
  }
}
