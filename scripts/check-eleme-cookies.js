/**
 * 检查饿了么 Cookie 工具
 * 读取并显示保存在 Playwright 持久化上下文中的饿了么 Cookie
 */

import { chromium } from 'playwright';
import { app } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function checkElemeCookies() {
  console.log('========== 饿了么 Cookie 检查工具 ==========\n');

  // 获取用户数据目录
  let userDataDir;
  try {
    userDataDir = path.join(
      app.getPath('userData'),
      'playwright-data',
      'eleme'
    );
  } catch (e) {
    // 如果不在 Electron 环境，使用默认路径
    const appName = '销售数据分析系统';
    if (process.platform === 'win32') {
      userDataDir = path.join(
        process.env.APPDATA || '',
        appName,
        'playwright-data',
        'eleme'
      );
    } else if (process.platform === 'darwin') {
      userDataDir = path.join(
        process.env.HOME || '',
        'Library',
        'Application Support',
        appName,
        'playwright-data',
        'eleme'
      );
    } else {
      userDataDir = path.join(
        process.env.HOME || '',
        '.config',
        appName,
        'playwright-data',
        'eleme'
      );
    }
  }

  console.log(`用户数据目录: ${userDataDir}\n`);

  // 检查目录是否存在
  try {
    await fs.access(userDataDir);
    console.log('✅ 用户数据目录存在\n');
  } catch (e) {
    console.log('❌ 用户数据目录不存在，可能还未登录过饿了么\n');
    return;
  }

  // 列出目录内容
  try {
    const files = await fs.readdir(userDataDir, { withFileTypes: true });
    console.log('目录结构:');
    for (const file of files) {
      const type = file.isDirectory() ? '[目录]' : '[文件]';
      console.log(`  ${type} ${file.name}`);
    }
    console.log('');
  } catch (e) {
    console.error('读取目录失败:', e.message);
  }

  // 尝试读取 Cookie
  console.log('正在读取 Cookie...\n');
  let context;
  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: true,
    });

    const cookies = await context.cookies();

    console.log(`总共 ${cookies.length} 个 Cookie\n`);
    console.log('========== 所有 Cookie ==========');
    cookies.forEach((cookie, index) => {
      console.log(`\n--- Cookie #${index + 1} ---`);
      console.log(`名称: ${cookie.name}`);
      console.log(`域名: ${cookie.domain}`);
      console.log(`路径: ${cookie.path}`);
      console.log(
        `值: ${cookie.value.length > 50 ? cookie.value.substring(0, 50) + '...' : cookie.value}`
      );
      console.log(`HttpOnly: ${cookie.httpOnly}`);
      console.log(`Secure: ${cookie.secure}`);
      console.log(
        `过期: ${cookie.expires > 0 ? new Date(cookie.expires * 1000).toLocaleString('zh-CN') : '会话'}`
      );
    });

    // 筛选饿了么相关的 Cookie
    const elemeCookies = cookies.filter(
      c =>
        c.domain.includes('ele.me') ||
        c.domain.includes('shop.ele.me') ||
        c.domain.includes('eleme')
    );

    console.log('\n\n========== 饿了么相关 Cookie ==========');
    console.log(`共 ${elemeCookies.length} 个饿了么相关 Cookie\n`);

    if (elemeCookies.length === 0) {
      console.log('❌ 未找到饿了么相关的 Cookie');
      console.log('可能原因：');
      console.log('1. 还未通过浏览器登录过饿了么');
      console.log('2. Cookie 已过期');
      console.log('3. 登录时使用了不同的用户数据目录');
    } else {
      elemeCookies.forEach((cookie, index) => {
        console.log(`\n${index + 1}. ${cookie.name}`);
        console.log(`   域名: ${cookie.domain}`);
        console.log(`   HttpOnly: ${cookie.httpOnly}`);
        console.log(`   值长度: ${cookie.value.length} 字符`);
        console.log(
          `   过期: ${cookie.expires > 0 ? new Date(cookie.expires * 1000).toLocaleString('zh-CN') : '会话'}`
        );
      });

      // 检查关键 Cookie
      console.log('\n\n========== 关键 Cookie 检查 ==========');
      const keyCookies = [
        'USERID',
        'SID',
        'ELEME_KEY',
        'ksid',
        'ubt_ssid',
        'track_id',
        '_tb_token_',
        'cookie2',
      ];
      keyCookies.forEach(key => {
        const found = elemeCookies.find(c => c.name === key);
        if (found) {
          console.log(`✅ ${key}: 存在 (${found.value.length} 字符)`);
        } else {
          console.log(`❌ ${key}: 缺失`);
        }
      });
    }

    await context.close();
  } catch (e) {
    console.error('\n❌ 读取 Cookie 失败:', e.message);
    console.error(e.stack);
  }
}

// 运行检查
checkElemeCookies()
  .then(() => {
    console.log('\n\n========== 检查完成 ==========');
    process.exit(0);
  })
  .catch(e => {
    console.error('发生错误:', e);
    process.exit(1);
  });
