import { BaseLoginService } from './base-login.service.js';
import type { Page } from 'playwright';
import type { Platform, StatusEventData, ErrorEventData } from '../types.js';
import { hasCookies } from '../platform-cookie-store.service.js';

/**
 * 京东登录服务
 * 从后端代码迁移：src/jd-sync/services/jd-playwright-sync.service.ts
 */
export class JdLoginService extends BaseLoginService {
  private isLoggingIn: boolean = false;
  private isSendingCode: boolean = false;
  // 保存发送验证码后的页面，key: platform-mobile
  private verificationCodePages: Map<string, Page> = new Map();

  /**
   * 处理账号密码登录
   * 参考后端实现：jd-playwright-sync.service.ts:114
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
      const config = this.playwrightService.getPlatformConfig(platform);
      if (!config) {
        throw new Error(`不支持的平台: ${platform}`);
      }

      // 确保页面已加载完成
      await page
        .waitForLoadState('networkidle', { timeout: 10000 })
        .catch(() => {
          // 忽略超时，继续执行
        });
      await page.waitForTimeout(2000);

      // 检查页面是否在登录页面
      const currentUrl = page.url();
      if (
        !currentUrl.includes('/base/login') &&
        !currentUrl.includes('/login')
      ) {
        this.emit('status', {
          platform,
          message: '页面不在登录页，正在重新导航...',
        } as StatusEventData);
        await page.goto(config.loginUrl, {
          waitUntil: 'domcontentloaded',
          timeout: 30000,
        });
        await page.waitForTimeout(2000);
      }

      // 等待页面完全加载
      await page
        .waitForLoadState('networkidle', { timeout: 10000 })
        .catch(() => {
          // 忽略超时，继续执行
        });
      await page.waitForTimeout(2000);

      // 填写账号（手机号/用户名）
      // 根据真实DOM：<input class="jd-input__inner" name="loginName" placeholder="请输入用户名">
      this.emit('status', {
        platform,
        message: `正在填写账号: ${username}...`,
      } as StatusEventData);

      const usernameSelectors = [
        // 优先使用京东特定的选择器
        'input.jd-input__inner[name="loginName"]',
        'input.jd-input__inner[placeholder="请输入用户名"]',
        'input[name="loginName"]',
        'input.jd-input__inner',
        // 通用选择器
        'input[placeholder*="手机号"]',
        'input[placeholder*="账号"]',
        'input[placeholder*="用户名"]',
        'input[placeholder="请输入用户名"]',
        'input[type="tel"]',
        'input[name*="phone"]',
        'input[name*="mobile"]',
        'input[name*="username"]',
      ];

      let usernameFilled = false;
      for (const selector of usernameSelectors) {
        try {
          const usernameInput = await page.$(selector);
          if (usernameInput && (await usernameInput.isVisible())) {
            await usernameInput.fill('');
            await usernameInput.fill(username);
            this.emit('status', {
              platform,
              message: `✅ 已填写账号: ${username}`,
            } as StatusEventData);
            usernameFilled = true;
            await page.waitForTimeout(500);
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找
      if (!usernameFilled) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找账号输入框...',
        } as StatusEventData);

        try {
          const inputFound = await page.evaluate(usernameValue => {
            // 优先查找京东特定的输入框
            const jdInput =
              document.querySelector(
                'input.jd-input__inner[name="loginName"]'
              ) ||
              document.querySelector(
                'input.jd-input__inner[placeholder="请输入用户名"]'
              ) ||
              document.querySelector('input[name="loginName"]');
            if (jdInput) {
              (jdInput as HTMLInputElement).value = usernameValue;
              (jdInput as HTMLInputElement).dispatchEvent(
                new Event('input', { bubbles: true })
              );
              (jdInput as HTMLInputElement).dispatchEvent(
                new Event('change', { bubbles: true })
              );
              return true;
            }

            // 如果没找到，查找所有输入框
            const inputs = document.querySelectorAll('input');
            for (let i = 0; i < inputs.length; i++) {
              const inp = inputs[i];
              const placeholder = inp.placeholder || '';
              const name = inp.name || '';
              const type = inp.type || '';
              if (
                (type === 'tel' ||
                  placeholder.includes('手机号') ||
                  placeholder.includes('账号') ||
                  placeholder.includes('用户名') ||
                  name.includes('loginName')) &&
                inp.type !== 'password'
              ) {
                (inp as HTMLInputElement).value = usernameValue;
                (inp as HTMLInputElement).dispatchEvent(
                  new Event('input', { bubbles: true })
                );
                (inp as HTMLInputElement).dispatchEvent(
                  new Event('change', { bubbles: true })
                );
                return true;
              }
            }
            return false;
          }, username);

          if (inputFound) {
            this.emit('status', {
              platform,
              message: '✅ 通过JavaScript已填写账号',
            } as StatusEventData);
            usernameFilled = true;
            await page.waitForTimeout(500);
          }
        } catch (e) {
          this.emit('status', {
            platform,
            message: `通过JavaScript填写账号失败: ${e}`,
          } as StatusEventData);
        }
      }

      if (!usernameFilled) {
        this.emit('error', {
          platform,
          error: '未找到账号输入框',
        } as ErrorEventData);
        return false;
      }

      // 填写密码
      // 根据真实DOM：<input class="jd-input__inner" name="password" type="password" placeholder="请输入密码">
      this.emit('status', {
        platform,
        message: '正在填写密码...',
      } as StatusEventData);

      const passwordSelectors = [
        // 优先使用京东特定的选择器
        'input.jd-input__inner[name="password"]',
        'input.jd-input__inner[type="password"]',
        'input.jd-input__inner[placeholder="请输入密码"]',
        'input[name="password"]',
        // 通用选择器
        'input[type="password"]',
        'input[placeholder*="密码"]',
        'input[placeholder="请输入密码"]',
      ];

      let passwordFilled = false;
      for (const selector of passwordSelectors) {
        try {
          const passwordInput = await page.$(selector);
          if (passwordInput && (await passwordInput.isVisible())) {
            await passwordInput.fill('');
            await passwordInput.fill(password);
            this.emit('status', {
              platform,
              message: '✅ 已填写密码',
            } as StatusEventData);
            passwordFilled = true;
            await page.waitForTimeout(500);
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找
      if (!passwordFilled) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找密码输入框...',
        } as StatusEventData);

        try {
          const inputFound = await page.evaluate(passwordValue => {
            // 优先查找京东特定的密码输入框
            const jdPasswordInput =
              document.querySelector(
                'input.jd-input__inner[name="password"]'
              ) ||
              document.querySelector(
                'input.jd-input__inner[type="password"]'
              ) ||
              document.querySelector('input[name="password"]');
            if (jdPasswordInput) {
              (jdPasswordInput as HTMLInputElement).value = passwordValue;
              (jdPasswordInput as HTMLInputElement).dispatchEvent(
                new Event('input', { bubbles: true })
              );
              (jdPasswordInput as HTMLInputElement).dispatchEvent(
                new Event('change', { bubbles: true })
              );
              return true;
            }

            // 如果没找到，查找所有密码输入框
            const passwordInput = document.querySelector(
              'input[type="password"]'
            );
            if (passwordInput) {
              (passwordInput as HTMLInputElement).value = passwordValue;
              (passwordInput as HTMLInputElement).dispatchEvent(
                new Event('input', { bubbles: true })
              );
              (passwordInput as HTMLInputElement).dispatchEvent(
                new Event('change', { bubbles: true })
              );
              return true;
            }
            return false;
          }, password);

          if (inputFound) {
            this.emit('status', {
              platform,
              message: '✅ 通过JavaScript已填写密码',
            } as StatusEventData);
            passwordFilled = true;
            await page.waitForTimeout(500);
          }
        } catch (e) {
          this.emit('status', {
            platform,
            message: `通过JavaScript填写密码失败: ${e}`,
          } as StatusEventData);
        }
      }

      if (!passwordFilled) {
        this.emit('error', {
          platform,
          error: '未找到密码输入框',
        } as ErrorEventData);
        return false;
      }

      // 点击登录按钮
      // 根据真实DOM：<button class="jd-button jd-button--primary login-btn" id="accountLogin">登录</button>
      this.emit('status', {
        platform,
        message: '正在点击登录按钮...',
      } as StatusEventData);

      const loginButtonSelectors = [
        // 优先使用京东特定的选择器
        'button.jd-button.login-btn',
        'button.jd-button.jd-button--primary.login-btn',
        'button#accountLogin',
        'button.login-btn',
        'button.jd-button--primary:has-text("登录")',
        'button.jd-button:has-text("登录")',
        // 通用选择器
        'button:has-text("登录")',
        'button[type="submit"]',
      ];

      let loginClicked = false;
      for (const selector of loginButtonSelectors) {
        try {
          const loginButton = await page.$(selector);
          if (loginButton && (await loginButton.isVisible())) {
            const isDisabled = await loginButton
              .evaluate(el => {
                return (
                  el.hasAttribute('disabled') ||
                  (el.hasAttribute('aria-disabled') &&
                    el.getAttribute('aria-disabled') === 'true') ||
                  (el as HTMLButtonElement).disabled ||
                  el.classList.contains('disabled')
                );
              })
              .catch(() => false);

            if (!isDisabled) {
              await loginButton.click();
              this.emit('status', {
                platform,
                message: `✅ 已点击登录按钮 (使用选择器: ${selector})`,
              } as StatusEventData);
              loginClicked = true;
              await page.waitForTimeout(500);
              break;
            }
          }
        } catch (e) {
          // 继续
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找
      if (!loginClicked) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找登录按钮...',
        } as StatusEventData);

        try {
          const buttonFound = await page.evaluate(() => {
            const jdButton =
              document.querySelector('button.jd-button.login-btn') ||
              document.querySelector('button#accountLogin');
            if (jdButton) {
              const ariaDisabled = jdButton.getAttribute('aria-disabled');
              const isDisabled =
                (jdButton as HTMLButtonElement).disabled ||
                ariaDisabled === 'true';
              if (!isDisabled) {
                (jdButton as HTMLElement).click();
                return true;
              }
            }
            return false;
          });

          if (buttonFound) {
            this.emit('status', {
              platform,
              message: '✅ 通过JavaScript已点击登录按钮',
            } as StatusEventData);
            loginClicked = true;
            await page.waitForTimeout(500);
          }
        } catch (e) {
          this.emit('status', {
            platform,
            message: `通过JavaScript查找登录按钮失败: ${e}`,
          } as StatusEventData);
        }
      }

      if (!loginClicked) {
        this.emit('error', {
          platform,
          error: '未找到登录按钮或按钮不可用',
        } as ErrorEventData);
        return false;
      }

      // 等待登录完成
      try {
        await page.waitForFunction(
          () => {
            const cookies = document.cookie;
            const url = window.location.href;
            // 京东登录成功的关键 Cookie 判定：
            // - josl-privilege1.jd.local：平台核心登录凭证
            // - sdtoken / thor：补充验证（部分环境中会出现）
            const hasLoginCookie =
              cookies.includes('josl-privilege1.jd.local') ||
              cookies.includes('sdtoken') ||
              cookies.includes('thor');
            const notInLoginPage =
              !url.includes('/login') &&
              !url.includes('sso') &&
              url.includes('store.jddj.com') &&
              !url.includes('/base/login');
            return hasLoginCookie && notInLoginPage;
          },
          {
            timeout: 30000,
            polling: 1000,
          }
        );

        this.emit('status', {
          platform,
          message: '✅ 检测到登录成功！',
        } as StatusEventData);
        await page.waitForTimeout(2000);
      } catch (error: any) {
        this.emit('error', {
          platform,
          error: '❌ 登录超时或失败',
        } as ErrorEventData);
        return false;
      }

      // 最终验证登录状态
      const loginSuccess = await page.evaluate(() => {
        const cookies = document.cookie;
        const url = window.location.href;

        const hasLoginCookie =
          cookies.includes('josl-privilege1.jd.local') ||
          cookies.includes('sdtoken') ||
          cookies.includes('thor');

        const notInLoginPage =
          !url.includes('/login') &&
          !url.includes('sso') &&
          url.includes('store.jddj.com') &&
          !url.includes('/base/login');

        return hasLoginCookie && notInLoginPage;
      });

      if (loginSuccess) {
        this.emit('status', {
          platform,
          message: '✅ 账号密码登录成功！',
        } as StatusEventData);

        // 登录成功后，等待一段时间确保 Cookie 保存到磁盘（持久化上下文会自动保存）
        // 注意：页面会在 base-login.service.ts 中关闭，这里先等待 Cookie 保存
        await page.waitForTimeout(2000);
      } else {
        this.emit('error', {
          platform,
          error: '❌ 登录验证失败',
        } as ErrorEventData);
      }

      return loginSuccess;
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
   * 参考后端实现：jd-playwright-sync.service.ts:436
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
      const config = this.playwrightService.getPlatformConfig(platform);
      if (!config) {
        throw new Error(`不支持的平台: ${platform}`);
      }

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

      const loginUrl =
        'https://store.jddj.com/base/login?appCode=lsp-store&backUrl=https%3A%2F%2Fstore.jddj.com%2F';

      // 如果页面不在登录页面，重新导航
      const currentUrl = targetPage.url();
      if (!currentUrl.includes('/base/login')) {
        await targetPage.goto(loginUrl, {
          waitUntil: 'domcontentloaded',
          timeout: 30000,
        });
        await targetPage.waitForTimeout(2000);
      }

      // 切换到短信登录（如果需要）
      try {
        const smsLoginSelectors = [
          'text=短信登录',
          'text=验证码登录',
          'button:has-text("短信")',
        ];

        for (const selector of smsLoginSelectors) {
          try {
            const element = await targetPage.$(selector);
            if (element && (await element.isVisible())) {
              await element.click();
              await targetPage.waitForTimeout(1000);
              break;
            }
          } catch (e) {
            // 继续
          }
        }
      } catch (error) {
        // 忽略
      }

      // 填写手机号（如果还没有填写）
      const phoneSelectors = [
        'input[placeholder*="手机号"]',
        'input[type="tel"]',
        'input[name*="phone"]',
      ];

      for (const selector of phoneSelectors) {
        try {
          const phoneInput = await targetPage.$(selector);
          if (phoneInput && (await phoneInput.isVisible())) {
            const currentValue = await phoneInput.inputValue();
            if (currentValue !== mobile) {
              await phoneInput.fill('');
              await phoneInput.fill(mobile);
              await targetPage.waitForTimeout(500);
            }
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      // 填写验证码
      // 根据真实DOM：<input class="jd-input__inner" name="validateCode" placeholder="请输入手机验证码">
      const codeSelectors = [
        // 优先使用京东特定的选择器
        'input.jd-input__inner[name="validateCode"]',
        'input.jd-input__inner[placeholder="请输入手机验证码"]',
        'input.jd-input__inner',
        'input[name="validateCode"]',
        // 通用选择器
        'input[placeholder*="验证码"]',
        'input[placeholder*="验证"]',
        'input[placeholder="请输入手机验证码"]',
        'input[name*="code"]',
        'input[name*="verify"]',
      ];

      let codeFilled = false;
      for (const selector of codeSelectors) {
        try {
          const codeInput = await targetPage.$(selector);
          if (codeInput && (await codeInput.isVisible())) {
            await codeInput.fill(code);
            this.emit('status', {
              platform,
              message: '已填写验证码',
            } as StatusEventData);
            codeFilled = true;
            await targetPage.waitForTimeout(500);
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找
      if (!codeFilled) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找验证码输入框...',
        } as StatusEventData);

        try {
          const inputFound = await targetPage.evaluate(codeValue => {
            // 优先查找京东特定的输入框
            const jdInput =
              document.querySelector(
                'input.jd-input__inner[name="validateCode"]'
              ) ||
              document.querySelector(
                'input.jd-input__inner[placeholder="请输入手机验证码"]'
              ) ||
              document.querySelector('input[name="validateCode"]');
            if (jdInput) {
              (jdInput as HTMLInputElement).value = codeValue;
              (jdInput as HTMLInputElement).dispatchEvent(
                new Event('input', { bubbles: true })
              );
              (jdInput as HTMLInputElement).dispatchEvent(
                new Event('change', { bubbles: true })
              );
              return true;
            }

            // 如果没找到，查找所有输入框
            const inputs = document.querySelectorAll('input');
            for (let i = 0; i < inputs.length; i++) {
              const inp = inputs[i];
              const placeholder = inp.placeholder || '';
              const name = inp.name || '';
              if (
                placeholder.includes('验证码') ||
                name.includes('validateCode') ||
                name.includes('code')
              ) {
                (inp as HTMLInputElement).value = codeValue;
                (inp as HTMLInputElement).dispatchEvent(
                  new Event('input', { bubbles: true })
                );
                (inp as HTMLInputElement).dispatchEvent(
                  new Event('change', { bubbles: true })
                );
                return true;
              }
            }
            return false;
          }, code);

          if (inputFound) {
            this.emit('status', {
              platform,
              message: '✅ 通过JavaScript已填写验证码',
            } as StatusEventData);
            codeFilled = true;
            await targetPage.waitForTimeout(200);
          }
        } catch (e) {
          this.emit('status', {
            platform,
            message: `通过JavaScript填写验证码失败: ${e}`,
          } as StatusEventData);
        }
      }

      if (!codeFilled) {
        this.emit('error', {
          platform,
          error: '未找到验证码输入框',
        } as ErrorEventData);
        return false;
      }

      // 点击登录按钮
      // 根据真实DOM：<button class="jd-button jd-button--primary login-btn" id="accountLogin">登录</button>
      const loginButtonSelectors = [
        // 优先使用京东特定的选择器
        'button.jd-button.login-btn',
        'button.jd-button.jd-button--primary.login-btn',
        'button#accountLogin',
        'button.login-btn',
        'button.jd-button--primary:has-text("登录")',
        'button.jd-button:has-text("登录")',
        // 通用选择器
        'button:has-text("登录")',
        'button[type="submit"]',
        'button:has-text("立即登录")',
      ];

      let loginClicked = false;
      for (const selector of loginButtonSelectors) {
        try {
          const loginButton = await targetPage.$(selector);
          if (loginButton && (await loginButton.isVisible())) {
            // 检查按钮是否被禁用
            const isDisabled = await loginButton
              .evaluate(el => {
                return (
                  el.hasAttribute('disabled') ||
                  (el.hasAttribute('aria-disabled') &&
                    el.getAttribute('aria-disabled') === 'true') ||
                  (el as HTMLButtonElement).disabled ||
                  el.classList.contains('disabled') ||
                  (el as HTMLElement).style.pointerEvents === 'none'
                );
              })
              .catch(() => false);

            if (!isDisabled) {
              await loginButton.click();
              this.emit('status', {
                platform,
                message: `已点击登录按钮 (使用选择器: ${selector})`,
              } as StatusEventData);
              loginClicked = true;
              await targetPage.waitForTimeout(500);
              break;
            }
          }
        } catch (e) {
          // 继续
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找
      if (!loginClicked) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找登录按钮...',
        } as StatusEventData);

        try {
          const buttonFound = await targetPage.evaluate(() => {
            // 优先查找京东特定的按钮
            const jdButton =
              document.querySelector('button.jd-button.login-btn') ||
              document.querySelector('button#accountLogin') ||
              document.querySelector(
                'button.jd-button.jd-button--primary.login-btn'
              );
            if (jdButton) {
              const ariaDisabled = jdButton.getAttribute('aria-disabled');
              const isDisabled =
                (jdButton as HTMLButtonElement).disabled ||
                ariaDisabled === 'true';
              if (!isDisabled) {
                (jdButton as HTMLElement).click();
                return true;
              }
            }

            // 如果没找到，查找所有按钮
            const buttons = document.querySelectorAll('button');
            for (let i = 0; i < buttons.length; i++) {
              const btn = buttons[i];
              const text = (btn.textContent || '').trim();
              const className = btn.className || '';
              if (
                (className.includes('login-btn') ||
                  text === '登录' ||
                  text.includes('登录')) &&
                !(btn as HTMLButtonElement).disabled
              ) {
                const ariaDisabled = btn.getAttribute('aria-disabled');
                if (ariaDisabled !== 'true') {
                  (btn as HTMLButtonElement).click();
                  return true;
                }
              }
            }
            return false;
          });

          if (buttonFound) {
            this.emit('status', {
              platform,
              message: '✅ 通过JavaScript已点击登录按钮',
            } as StatusEventData);
            loginClicked = true;
            await targetPage.waitForTimeout(500);
          }
        } catch (e) {
          this.emit('status', {
            platform,
            message: `通过JavaScript查找登录按钮失败: ${e}`,
          } as StatusEventData);
        }
      }

      if (!loginClicked) {
        this.emit('error', {
          platform,
          error: '未找到登录按钮或按钮不可用',
        } as ErrorEventData);
        return false;
      }

      // 等待登录完成
      try {
        await targetPage.waitForFunction(
          () => {
            const cookies = document.cookie;
            const url = window.location.href;
            const hasLoginCookie =
              cookies.includes('josl-privilege1.jd.local') ||
              cookies.includes('sdtoken') ||
              cookies.includes('thor');
            const notInLoginPage =
              !url.includes('/login') &&
              !url.includes('sso') &&
              url.includes('store.jddj.com');
            return hasLoginCookie && notInLoginPage;
          },
          {
            timeout: 30000,
            polling: 1000,
          }
        );

        this.emit('status', {
          platform,
          message: '检测到登录成功！',
        } as StatusEventData);
        await targetPage.waitForTimeout(2000);
      } catch (error: any) {
        this.emit('error', {
          platform,
          error: '登录超时或失败',
        } as ErrorEventData);
        return false;
      }

      // 最终验证登录状态
      const loginSuccess = await targetPage.evaluate(() => {
        const cookies = document.cookie;
        const url = window.location.href;
        const hasLoginCookie =
          cookies.includes('josl-privilege1.jd.local') ||
          cookies.includes('sdtoken') ||
          cookies.includes('thor');
        const notInLoginPage =
          !url.includes('/login') &&
          !url.includes('sso') &&
          url.includes('store.jddj.com') &&
          !url.includes('/base/login');
        return hasLoginCookie && notInLoginPage;
      });

      if (loginSuccess) {
        this.emit('status', {
          platform,
          message: '验证码登录成功！',
        } as StatusEventData);

        // 登录成功后，等待一段时间确保 Cookie 保存到磁盘（持久化上下文会自动保存）
        // 注意：不要立即关闭页面，让 Cookie 有时间写入磁盘
        await targetPage.waitForTimeout(2000);

        // 关闭页面（Cookie 已经保存到持久化上下文中）
        await targetPage.close();
      } else {
        this.emit('error', {
          platform,
          error: '登录验证失败',
        } as ErrorEventData);
      }

      // 登录成功后，清理页面引用
      this.verificationCodePages.delete(pageKey);

      return loginSuccess;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      this.emit('error', {
        platform,
        error: `验证码登录失败: ${errorMessage}`,
      } as ErrorEventData);
      return false;
    }
  }

  /**
   * 检查登录状态
   * 优先从 localStorage 快速检查，无需启动 Playwright 浏览器
   */
  async checkLoginStatus(
    platform: Platform,
    shopId?: string
  ): Promise<boolean> {
    try {
      // ✅ 优化 1: 先检查缓存（5分钟内的结果直接返回）
      const cachedResult = this.getCachedLoginStatus(platform, shopId);
      if (cachedResult !== null) {
        return cachedResult;
      }

      // ✅ 优化 2: 从 localStorage 快速检查（无需启动浏览器）
      const stored = await hasCookies(platform);
      if (stored) {
        console.log(`[${platform}] ✓ localStorage 有 Cookie，快速判定为已登录`);
        this.setCachedLoginStatus(platform, true, shopId);
        return true;
      }

      console.log(`[${platform}] localStorage 无 Cookie，判定为未登录`);
      this.setCachedLoginStatus(platform, false, shopId);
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
   * 参考后端实现：jd-playwright-sync.service.ts:286
   */
  async sendVerificationCode(
    platform: Platform,
    mobile: string
  ): Promise<boolean> {
    // 防止并发调用
    if (this.isSendingCode) {
      this.emit('status', {
        platform,
        message: '正在发送验证码，请勿重复调用',
      } as StatusEventData);
      return false;
    }

    this.isSendingCode = true;
    let page: Page | null = null;

    try {
      const config = this.playwrightService.getPlatformConfig(platform);
      if (!config) {
        throw new Error(`不支持的平台: ${platform}`);
      }

      // 发送验证码时根据环境自动判断是否显示浏览器
      const context = await this.playwrightService.getContext(platform);
      page = await context.newPage();

      this.emit('status', {
        platform,
        message: `正在为手机号 ${mobile} 发送验证码...`,
      } as StatusEventData);

      const loginUrl =
        'https://store.jddj.com/base/login?appCode=lsp-store&backUrl=https%3A%2F%2Fstore.jddj.com%2F';

      // 清除Cookie（在导航前清除，避免重复导航）
      await context.clearCookies();

      // 强制访问登录页面
      await page.goto(loginUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      await page.waitForTimeout(2000);

      // 查找并点击"短信登录"或"验证码登录"选项
      const smsLoginSelectors = [
        'text=短信登录',
        'text=验证码登录',
        'text=手机验证码登录',
        'button:has-text("短信")',
        'a:has-text("短信")',
      ];

      for (const selector of smsLoginSelectors) {
        try {
          const element = await page.$(selector);
          if (element && (await element.isVisible())) {
            await element.click();
            this.emit('status', {
              platform,
              message: '已切换到短信登录模式',
            } as StatusEventData);
            await page.waitForTimeout(1000);
            break;
          }
        } catch (e) {
          // 继续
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
          const phoneInput = await page.$(selector);
          if (phoneInput && (await phoneInput.isVisible())) {
            await phoneInput.fill('');
            await phoneInput.fill(mobile);
            this.emit('status', {
              platform,
              message: `已填写手机号: ${mobile}`,
            } as StatusEventData);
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
        console.error(`[${platform}] ${errorMsg}`);
        // 不关闭页面，让用户查看问题
        return false;
      }

      // 点击"获取验证码"按钮
      // 根据真实DOM：<a class="jd-link jd-link--warning"><span class="jd-link__inner">获取验证码</span></a>
      const codeButtonSelectors = [
        // 优先使用京东特定的选择器
        'a.jd-link.jd-link--warning',
        'a.jd-link:has-text("获取验证码")',
        'a.jd-link',
        'a[class*="jd-link"]:has-text("获取验证码")',
        // 通用选择器
        'text=获取验证码',
        'a:has-text("获取验证码")',
        'button:has-text("获取验证码")',
        'button:has-text("发送验证码")',
        'button:has-text("获取")',
        '[class*="send-code"]',
        '[class*="get-code"]',
      ];

      let codeSent = false;
      for (const selector of codeButtonSelectors) {
        try {
          const codeButton = await page.$(selector);
          if (codeButton && (await codeButton.isVisible())) {
            // 对于链接元素（a标签），检查是否被禁用
            const isDisabled = await codeButton
              .evaluate(el => {
                return (
                  el.hasAttribute('disabled') ||
                  el.classList.contains('disabled') ||
                  (el as HTMLElement).style.pointerEvents === 'none' ||
                  (el as HTMLElement).style.display === 'none'
                );
              })
              .catch(() => false);

            if (!isDisabled) {
              await codeButton.click();
              this.emit('status', {
                platform,
                message: `已点击获取验证码按钮 (使用选择器: ${selector})`,
              } as StatusEventData);
              codeSent = true;
              await page.waitForTimeout(2000);
              break;
            }
          }
        } catch (e) {
          // 继续
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找
      if (!codeSent) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找获取验证码按钮...',
        } as StatusEventData);

        try {
          const buttonFound = await page.evaluate(() => {
            // 优先查找京东特定的链接
            const jdLinks = document.querySelectorAll(
              'a.jd-link, a.jd-link--warning'
            );
            for (let i = 0; i < jdLinks.length; i++) {
              const link = jdLinks[i];
              const text = (link.textContent || '').trim();
              if (text.includes('获取验证码') || text.includes('发送验证码')) {
                (link as HTMLElement).click();
                return true;
              }
            }

            // 如果没找到，查找所有包含"获取验证码"文本的元素
            const allElements = document.querySelectorAll(
              'a, button, span, div'
            );
            for (let i = 0; i < allElements.length; i++) {
              const el = allElements[i];
              const text = (el.textContent || '').trim();
              if (text === '获取验证码' || text.includes('获取验证码')) {
                const style = window.getComputedStyle(el);
                if (style.display !== 'none' && style.visibility !== 'hidden') {
                  (el as HTMLElement).click();
                  return true;
                }
              }
            }
            return false;
          });

          if (buttonFound) {
            this.emit('status', {
              platform,
              message: '✅ 通过JavaScript已点击获取验证码按钮',
            } as StatusEventData);
            codeSent = true;
            await page.waitForTimeout(2000);
          }
        } catch (e) {
          this.emit('status', {
            platform,
            message: `通过JavaScript查找按钮失败: ${e}`,
          } as StatusEventData);
        }
      }

      if (!codeSent) {
        const errorMsg = '未找到获取验证码按钮或按钮不可用，请检查页面状态';
        this.emit('error', {
          platform,
          error: errorMsg,
        } as ErrorEventData);
        console.error(`[${platform}] ${errorMsg}`);
        // 不关闭页面，让用户查看问题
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
      // 注意：不关闭页面，让用户查看问题
      return false;
    } finally {
      this.isSendingCode = false;
    }
  }
}
