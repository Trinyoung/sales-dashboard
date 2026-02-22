import { BaseLoginService } from './base-login.service.js';
import type { Page } from 'playwright';
import type { Platform, StatusEventData, ErrorEventData } from '../types.js';
import { hasCookies } from '../platform-cookie-store.service.js';

/**
 * 美团登录服务
 * 从后端代码迁移：src/meituan-sync/services/meituan-playwright-sync.service.ts
 */
export class MeituanLoginService extends BaseLoginService {
  private isLoggingIn: boolean = false;
  private isSendingCode: boolean = false;
  private verificationCodePages: Map<string, Page> = new Map(); // 保存发送验证码后的页面引用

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

      // 切换到账号登录tab（参考后端实现）
      this.emit('status', {
        platform,
        message: '正在切换到账号登录tab...',
      } as StatusEventData);

      try {
        // 优先使用用户提供的特定选择器：第一个ep-tab_item
        const accountTabClicked = await page.evaluate(() => {
          const epTabs = document.querySelectorAll(
            '.ep-tab_item, div.ep-tab_item'
          );
          if (epTabs.length > 0) {
            const firstTab = epTabs[0];
            const text = (firstTab.textContent || '').trim();
            // 检查是否是账号登录tab（第一个tab）
            if (
              text === '账号登录' ||
              text.includes('账号登录') ||
              epTabs.length === 1
            ) {
              try {
                (firstTab as HTMLElement).click();
                return true;
              } catch (e) {
                return false;
              }
            }
          }
          return false;
        });

        if (accountTabClicked) {
          this.emit('status', {
            platform,
            message: '✅ 已切换到账号登录tab',
          } as StatusEventData);
          await page.waitForTimeout(500);
        } else {
          // 尝试使用选择器方式
          const accountTabSelectors = [
            'div.ep-tab_item:first-child',
            '.ep-tab_item:first-child',
            'div.ep-tab_item:has-text("账号登录")',
            '.ep-tab_item:has-text("账号登录")',
          ];

          for (const selector of accountTabSelectors) {
            try {
              const tab = await page.$(selector);
              if (tab && (await tab.isVisible())) {
                await tab.click();
                this.emit('status', {
                  platform,
                  message: `✅ 已切换到账号登录tab (使用选择器: ${selector})`,
                } as StatusEventData);
                await page.waitForTimeout(500);
                break;
              }
            } catch (e) {
              // 继续
            }
          }
        }
      } catch (e) {
        this.emit('status', {
          platform,
          message: '⚠️ 切换账号登录tab失败，继续尝试登录...',
        } as StatusEventData);
      }

      // 填写账号（使用后端代码中的特定选择器）
      this.emit('status', {
        platform,
        message: `正在填写账号: ${username}...`,
      } as StatusEventData);

      try {
        const accountInput = await page.$(
          '#login, input#login, input.ep-input[id="login"]'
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
            'input[placeholder*="账号"], input[placeholder*="手机号"]',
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
          '#password, input#password, input.ep-input[id="password"]'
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
          const cookies = document.cookie;
          const url = window.location.href;

          const hasLoginCookie =
            cookies.includes('token') ||
            cookies.includes('JSESSIONID') ||
            cookies.includes('wpush_server_ticket_id');

          const notInLoginPage =
            !url.includes('/login') &&
            (url.includes('waimaie.meituan.com') ||
              url.includes('meituan.com'));

          return hasLoginCookie && notInLoginPage;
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
      // 参照后端实现：优先使用特定选择器
      const codeInputSelectors = [
        // 优先使用用户提供的特定选择器（加快查找速度）
        '.ep-sms-input',
        'input.ep-sms-input',
        'input.ep-input.ep-sms-input',
        'input[class*="ep-sms-input"]',
        // 其他通用选择器
        'input[placeholder*="验证码"]',
        'input[placeholder*="验证"]',
        'input[placeholder*="请输入验证码"]',
        'input[name*="code"]',
        'input[name*="verify"]',
        'input[name*="verificationCode"]',
        'input[type="tel"]',
        'input[type="text"][placeholder*="验证码"]',
      ];

      let codeFilled = false;
      for (const selector of codeInputSelectors) {
        try {
          const input = await targetPage.$(selector);
          if (input && (await input.isVisible())) {
            await input.fill('');
            await input.fill(code);
            codeFilled = true;
            await targetPage.waitForTimeout(500);
            break;
          }
        } catch (e) {
          // 继续
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找（参照后端实现）
      if (!codeFilled) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找验证码输入框...',
        } as StatusEventData);

        try {
          const inputFound = await targetPage.evaluate(codeValue => {
            // 优先使用用户提供的特定选择器
            const smsInput = document.querySelector(
              '.ep-sms-input, input.ep-sms-input, input.ep-input.ep-sms-input'
            );
            if (smsInput) {
              (smsInput as HTMLInputElement).value = codeValue;
              (smsInput as HTMLInputElement).dispatchEvent(
                new Event('input', { bubbles: true })
              );
              (smsInput as HTMLInputElement).dispatchEvent(
                new Event('change', { bubbles: true })
              );
              return true;
            }

            // 如果特定选择器没找到，查找所有输入框
            const inputs = document.querySelectorAll('input');
            for (let i = 0; i < inputs.length; i++) {
              const inp = inputs[i];
              const placeholder = inp.placeholder || '';
              const name = inp.name || '';
              const className = inp.className || '';
              if (
                className.includes('ep-sms-input') ||
                placeholder.includes('验证码') ||
                placeholder.includes('验证') ||
                name.includes('code') ||
                name.includes('verify')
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

      // 等待验证码输入完成，确保页面状态更新
      this.emit('status', {
        platform,
        message: '验证码已填写，等待页面状态更新...',
      } as StatusEventData);
      await targetPage.waitForTimeout(1000); // 增加等待时间，确保表单状态更新

      // 勾选协议复选框（必须勾选才能登录，参照后端实现）
      this.emit('status', {
        platform,
        message: '正在查找并勾选协议复选框...',
      } as StatusEventData);

      const agreementSelectors = [
        // 优先使用用户提供的特定选择器（加快查找速度）
        '#checkbox',
        'input#checkbox',
        'input.selectChecked',
        'input[class="selectChecked"]',
        'input[class*="selectChecked"]',
        'input[value="second_checkbox"]',
        'input[type="checkbox"][id="checkbox"]',
        'input[type="checkbox"].selectChecked',
        // 其他通用选择器
        'input[type="checkbox"]:not(:checked)',
        'input[type="checkbox"]',
        '[class*="checkbox"]',
        '[class*="agree"]',
      ];

      let agreementChecked = false;

      // 先尝试等待元素出现，再点击
      for (const selector of agreementSelectors) {
        try {
          // 等待元素出现（最多等待3秒）
          const checkbox = await targetPage
            .waitForSelector(selector, {
              timeout: 3000,
              state: 'attached',
            })
            .catch(() => null);

          if (checkbox) {
            // 确保元素可见
            const isVisible = await checkbox.isVisible().catch(() => false);
            if (!isVisible) {
              continue;
            }

            const isChecked = await checkbox.isChecked().catch(() => false);
            if (!isChecked) {
              await checkbox.click();
              this.emit('status', {
                platform,
                message: `✅ 已勾选协议复选框 (使用选择器: ${selector})`,
              } as StatusEventData);
              agreementChecked = true;
              await targetPage.waitForTimeout(300);
              break;
            } else {
              this.emit('status', {
                platform,
                message: `✅ 协议复选框已勾选 (使用选择器: ${selector})`,
              } as StatusEventData);
              agreementChecked = true;
              break;
            }
          }
        } catch (e) {
          // 继续尝试下一个选择器
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找（参照后端实现）
      if (!agreementChecked) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找协议复选框...',
        } as StatusEventData);

        try {
          const checkboxFound = await targetPage.evaluate(() => {
            // 优先使用用户提供的特定选择器
            const specificCheckbox = document.querySelector(
              '#checkbox, input#checkbox, input.selectChecked, input[class="selectChecked"], input[value="second_checkbox"]'
            );
            if (
              specificCheckbox &&
              !(specificCheckbox as HTMLInputElement).checked
            ) {
              (specificCheckbox as HTMLInputElement).click();
              (specificCheckbox as HTMLInputElement).dispatchEvent(
                new Event('change', { bubbles: true })
              );
              return true;
            }

            // 如果特定选择器没找到，查找所有复选框
            const checkboxes = document.querySelectorAll(
              'input[type="checkbox"]'
            );
            for (let i = 0; i < checkboxes.length; i++) {
              const checkbox = checkboxes[i];
              if (!(checkbox as HTMLInputElement).checked) {
                (checkbox as HTMLInputElement).click();
                (checkbox as HTMLInputElement).dispatchEvent(
                  new Event('change', { bubbles: true })
                );
                return true;
              }
            }
            return false;
          });

          if (checkboxFound) {
            this.emit('status', {
              platform,
              message: '✅ 通过JavaScript已勾选协议复选框',
            } as StatusEventData);
            agreementChecked = true;
            await targetPage.waitForTimeout(300);
          }
        } catch (e) {
          this.emit('status', {
            platform,
            message: `通过JavaScript勾选协议失败: ${e}`,
          } as StatusEventData);
        }
      }

      if (!agreementChecked) {
        this.emit('status', {
          platform,
          message: '⚠️ 未找到协议复选框，尝试继续登录...',
        } as StatusEventData);
      }

      // 等待一下确保表单状态更新
      await targetPage.waitForTimeout(500);

      // 点击登录按钮（参照后端实现：优先使用特定选择器）
      this.emit('status', {
        platform,
        message: '正在查找并点击登录按钮...',
      } as StatusEventData);

      const loginButtonSelectors = [
        // 优先使用用户提供的特定选择器（加快查找速度）
        '.ep-login_btn',
        'button.ep-login_btn',
        'button.ep-login_btn.ep_button',
        'button[class*="ep-login_btn"]',
        'button[type="submit"].ep-login_btn',
        // 其他通用选择器
        'button:has-text("登录")',
        'button[type="submit"]',
        'button:has-text("立即登录")',
        'button[class*="login"]',
        'button[class*="submit"]',
      ];

      let loginClicked = false;

      // 先尝试等待元素出现，再点击
      for (const selector of loginButtonSelectors) {
        try {
          // 等待元素出现（最多等待3秒）
          const loginButton = await targetPage
            .waitForSelector(selector, {
              timeout: 3000,
              state: 'attached',
            })
            .catch(() => null);

          if (loginButton) {
            const isVisible = await loginButton.isVisible().catch(() => false);
            const isDisabled = await loginButton.isDisabled().catch(() => true);

            if (isVisible && !isDisabled) {
              await loginButton.click();
              this.emit('status', {
                platform,
                message: `✅ 已点击登录按钮 (使用选择器: ${selector})`,
              } as StatusEventData);
              loginClicked = true;
              await targetPage.waitForTimeout(500);
              break;
            }
          }
        } catch (e) {
          // 继续尝试下一个选择器
        }
      }

      // 如果通过选择器找不到，尝试通过JavaScript查找（参照后端实现）
      if (!loginClicked) {
        this.emit('status', {
          platform,
          message: '尝试通过JavaScript查找登录按钮...',
        } as StatusEventData);

        try {
          const buttonFound = await targetPage.evaluate(() => {
            // 优先使用用户提供的特定选择器
            const loginBtn = document.querySelector(
              '.ep-login_btn, button.ep-login_btn, button.ep-login_btn.ep_button'
            );
            if (loginBtn && !(loginBtn as HTMLButtonElement).disabled) {
              (loginBtn as HTMLElement).click();
              return true;
            }

            // 如果特定选择器没找到，查找所有按钮
            const buttons = document.querySelectorAll('button');
            for (let i = 0; i < buttons.length; i++) {
              const btn = buttons[i];
              const text = (btn.textContent || '').trim();
              const className = btn.className || '';
              if (
                className.includes('ep-login_btn') ||
                text === '登录' ||
                text.includes('登录')
              ) {
                if (!(btn as HTMLButtonElement).disabled) {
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

      // 等待登录完成（参照后端实现）
      try {
        await targetPage.waitForFunction(
          () => {
            const cookies = document.cookie;
            const url = window.location.href;
            const hasLoginCookie =
              cookies.includes('token') ||
              cookies.includes('JSESSIONID') ||
              cookies.includes('wpush_server_ticket_id');
            const notInLoginPage =
              !url.includes('/login') && !url.includes('sso');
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
        await targetPage.waitForTimeout(2000);
      } catch (error: any) {
        this.emit('error', {
          platform,
          error: '❌ 登录超时或失败',
        } as ErrorEventData);
        return false;
      }

      // 最终验证登录状态（参照后端实现）
      const loginSuccess = await targetPage.evaluate(() => {
        const cookies = document.cookie;
        const url = window.location.href;

        const hasLoginCookie =
          cookies.includes('token') ||
          cookies.includes('JSESSIONID') ||
          cookies.includes('wpush_server_ticket_id');

        const notInLoginPage =
          !url.includes('/login') &&
          (url.includes('waimaie.meituan.com') || url.includes('meituan.com'));

        return hasLoginCookie && notInLoginPage;
      });

      if (loginSuccess) {
        this.emit('status', {
          platform,
          message: '✅ 验证码登录成功！',
        } as StatusEventData);
        // 登录成功后，清除页面引用
        this.verificationCodePages.delete(pageKey);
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
        error: `短信验证码登录失败: ${errorMessage}`,
      } as ErrorEventData);
      return false;
    }
  }

  /**
   * 处理扫码登录
   * 参照后端实现：data-analyzer-backend/src/meituan-sync/services/meituan-playwright-sync.service.ts:1908-2264
   */
  async handleQrcodeLogin(page: Page, platform: Platform): Promise<boolean> {
    this.emit('status', {
      platform,
      message: '等待扫码登录（120秒）...',
    } as StatusEventData);

    try {
      // 等待登录完成（通过Cookie和URL变化判断）
      // 参照后端实现：等待120秒，每秒检查一次
      await page.waitForFunction(
        () => {
          const cookies = document.cookie;
          const url = window.location.href;
          const hasLoginCookie =
            cookies.includes('token') ||
            cookies.includes('JSESSIONID') ||
            cookies.includes('wpush_server_ticket_id');
          const notInLoginPage =
            !url.includes('/login') && !url.includes('sso');
          return hasLoginCookie && notInLoginPage;
        },
        {
          timeout: 120000, // 120秒超时
          polling: 1000, // 每秒检查一次
        }
      );

      this.emit('status', {
        platform,
        message: '✅ 检测到登录成功！',
      } as StatusEventData);

      await page.waitForTimeout(2000);

      // 最终验证登录状态
      const loginSuccess = await page.evaluate(() => {
        const cookies = document.cookie;
        const url = window.location.href;

        const hasLoginCookie =
          cookies.includes('token') ||
          cookies.includes('JSESSIONID') ||
          cookies.includes('wpush_server_ticket_id');

        const notInLoginPage =
          !url.includes('/login') &&
          (url.includes('waimaie.meituan.com') || url.includes('meituan.com'));

        return hasLoginCookie && notInLoginPage;
      });

      if (loginSuccess) {
        this.emit('status', {
          platform,
          message: '✅ 扫码登录成功！登录状态已保存',
        } as StatusEventData);
      } else {
        this.emit('error', {
          platform,
          error: '❌ 登录验证失败，请重试',
        } as ErrorEventData);
      }

      return loginSuccess;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      if (errorMessage.includes('timeout')) {
        this.emit('error', {
          platform,
          error: '❌ 登录超时（120秒），请重试',
        } as ErrorEventData);
      } else {
        this.emit('error', {
          platform,
          error: `扫码登录失败: ${errorMessage}`,
        } as ErrorEventData);
      }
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

      await page.waitForTimeout(2000);

      // 切换到短信验证码登录tab
      const smsTabSelectors = [
        'text=验证码登录',
        'text=手机验证码登录',
        'text=短信登录',
        '[role="tab"]:has-text("验证码")',
      ];

      let tabClicked = false;
      for (const selector of smsTabSelectors) {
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
        console.error(`[${platform}] ${errorMsg}`);
        // 不关闭页面，让用户查看问题
        return false;
      }

      // 点击获取验证码按钮
      // 美团使用 div.timer-button 作为获取验证码按钮
      const codeButtonSelectors = [
        '.timer-button', // 美团专用：div.timer-button
        'div.timer-button:has-text("获取验证码")',
        'div.timer-button:has-text("发送验证码")',
        'button:has-text("获取验证码")',
        'button:has-text("发送验证码")',
        'button:has-text("获取")',
        '[class*="send-code"]',
        '[class*="get-code"]',
        'text=获取验证码', // 文本选择器
      ];

      let codeSent = false;
      for (const selector of codeButtonSelectors) {
        try {
          const button = await page.$(selector);
          if (button && (await button.isVisible())) {
            // timer-button 是 div，没有 disabled 属性，直接点击
            const isDisabled = await button
              .evaluate(el => {
                return (
                  el.hasAttribute('disabled') ||
                  el.classList.contains('disabled') ||
                  (el as HTMLElement).style.pointerEvents === 'none'
                );
              })
              .catch(() => false);

            if (!isDisabled) {
              await button.click();
              codeSent = true;
              await page.waitForTimeout(2000);
              break;
            }
          }
        } catch (e) {
          // 继续尝试下一个选择器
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

      // 保存页面引用，供 handleSmsLogin 使用
      const pageKey = `${platform}-${mobile}`;
      // 如果已存在旧页面，先关闭它
      const oldPage = this.verificationCodePages.get(pageKey);
      if (oldPage && oldPage !== page) {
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
