// 使用标准的 ES 模块导入
import { app, BrowserWindow } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import * as http from 'http';
import { existsSync } from 'fs';
import { PlaywrightService } from './services/playwright.service.js';
import { ApiClientService } from './services/api-client.service.js';
import { initializePlaywrightHandlers } from './ipc/playwright.handlers.js';
import type { IApiClientService } from './services/types.js';

// 验证导入是否成功
if (!app) {
  throw new Error('Failed to import app from electron');
}
if (!BrowserWindow) {
  throw new Error('Failed to import BrowserWindow from electron');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('========================================');
console.log('🚀 Electron 主进程开始加载...');
console.log('文件路径:', __filename);
console.log('目录路径:', __dirname);
console.log('========================================');

// 错误处理
process.on('uncaughtException', error => {
  console.error('❌ 未捕获的异常:', error);
  console.error('错误堆栈:', error.stack);
});

process.on('unhandledRejection', reason => {
  console.error('❌ 未处理的 Promise 拒绝:', reason);
});

// 设置应用名称
app.setName('销售数据分析系统');

// Playwright 服务实例
let playwrightService: PlaywrightService | undefined;
let apiClient: IApiClientService | undefined;

function createWindow(): void {
  console.log('创建 Electron 窗口...', __filename);
  console.log('__dirname:', __dirname);

  try {
    // 确定 preload.cjs 的路径
    // 编译后，preload.cjs 应该已经被复制到 electron-dist 目录
    console.log('preload.cjs 路径:', path.join(__dirname, 'preload.cjs'));
    console.log(
      'preload.cjs 是否存在:',
      existsSync(path.join(__dirname, 'preload.cjs'))
    );
    let preloadPath = path.join(__dirname, 'preload.cjs');

    // 确保使用绝对路径（Electron 要求）
    preloadPath = path.resolve(preloadPath);

    console.log('Preload 路径:', preloadPath);
    console.log('Preload 文件是否存在:', existsSync(preloadPath));

    if (!existsSync(preloadPath)) {
      console.error('❌ 错误: preload.cjs 文件不存在！路径:', preloadPath);
      console.error('请确保 electron-start.ts 脚本已正确复制 preload.cjs 文件');
      console.error('尝试的路径:', preloadPath);

      // 尝试备用路径（开发模式可能还没复制）
      const altPath = path.resolve(
        path.join(__dirname, '../electron/preload.cjs')
      );
      console.log('尝试备用路径:', altPath);
      console.log('备用路径是否存在:', existsSync(altPath));
      if (existsSync(altPath)) {
        console.warn('⚠ 使用备用路径:', altPath);
        preloadPath = altPath;
      } else {
        console.error('❌ 备用路径也不存在！');
      }
    } else {
      console.log('✓ preload.cjs 文件找到');
    }

    // 监听 preload 脚本加载错误
    const mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      icon: path.join(__dirname, '../public/logo.png'), // 设置窗口图标
      webPreferences: {
        preload: preloadPath,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: false,
      },
      show: false, // 先不显示，等加载完成后再显示
    });

    // 监听 preload 脚本加载错误
    mainWindow.webContents.on('preload-error', (event, preloadPath, error) => {
      console.error('❌ Preload 脚本加载错误:', preloadPath);
      console.error('错误详情:', error);
    });

    // 窗口加载完成后显示
    mainWindow.once('ready-to-show', () => {
      console.log('窗口准备就绪，显示窗口');
      mainWindow.show();
    });

    // 监听窗口错误
    mainWindow.webContents.on(
      'did-fail-load',
      (event, errorCode, errorDescription) => {
        console.error('窗口加载失败:', errorCode, errorDescription);
      }
    );

    // 监听控制台消息
    mainWindow.webContents.on('console-message', (event, level, message) => {
      console.log(`[渲染进程] ${level}: ${message}`);
    });

    // 监听 DOM 准备就绪，检查 window.electron 是否可用
    mainWindow.webContents.on('did-finish-load', () => {
      console.log('页面加载完成，检查 window.electron 是否可用...');
      mainWindow.webContents
        .executeJavaScript(
          `
        console.log('window.electron:', typeof window.electron !== 'undefined' ? window.electron : 'undefined');
        console.log('window.electron?.playwright:', typeof window.electron?.playwright !== 'undefined' ? window.electron.playwright : 'undefined');
      `
        )
        .catch(error => {
          console.error('执行 JavaScript 检查失败:', error);
        });
    });

    // 开发模式加载本地 Vite 服务器，生产模式加载打包文件
    // 尝试多个可能的端口（Vite 会自动选择可用端口）
    const possiblePorts = [5173, 5174, 5175, 5176, 5177];
    const prodFilePath = `file://${path.join(__dirname, '../dist/index.html')}`;

    if (app.isPackaged) {
      mainWindow.loadURL(prodFilePath);
    } else {
      // 开发模式：检测可用的 Vite 开发服务器端口
      const checkPort = (port: number): Promise<boolean> => {
        return new Promise(resolve => {
          const req = http.get(`http://localhost:${port}`, () => {
            resolve(true);
          });
          req.on('error', () => {
            resolve(false);
          });
          req.setTimeout(500, () => {
            req.destroy();
            resolve(false);
          });
        });
      };

      const findAvailablePort = async (
        maxRetries: number = 10,
        retryDelay: number = 500
      ): Promise<number | null> => {
        for (let retry = 0; retry < maxRetries; retry++) {
          for (const port of possiblePorts) {
            const isAvailable = await checkPort(port);
            if (isAvailable) {
              return port;
            }
          }
          // 如果所有端口都不可用，等待后重试
          if (retry < maxRetries - 1) {
            console.log(
              `未找到 Vite 服务器，${retryDelay}ms 后重试... (${retry + 1}/${maxRetries})`
            );
            await new Promise(resolve => setTimeout(resolve, retryDelay));
          }
        }
        return null;
      };

      // 查找可用端口并加载
      findAvailablePort().then(port => {
        if (port) {
          const devServerUrl = `http://localhost:${port}`;
          console.log(`✓ 找到 Vite 开发服务器: ${devServerUrl}`);
          mainWindow.loadURL(devServerUrl).catch(error => {
            console.error('加载 URL 失败:', error);
          });
        } else {
          console.error('✗ 无法找到可用的 Vite 开发服务器');
          // 显示错误页面
          mainWindow.loadURL(
            'data:text/html,<html><body style="padding: 40px; font-family: Arial; text-align: center; max-width: 600px; margin: 100px auto;"><h1 style="color: #ff4d4f;">无法连接到开发服务器</h1><p>请确保 Vite 开发服务器已启动</p><p style="color: #999; font-size: 14px;">尝试的端口: ' +
              possiblePorts.join(', ') +
              '</p></body></html>'
          );
        }
      });
    }
  } catch (error) {
    console.error('创建窗口失败:', error);
  }
}

console.log('📝 注册 app.whenReady() 回调...');

app.whenReady().then(async () => {
  console.log('========================================');
  console.log('✅ Electron 应用准备就绪');
  console.log('========================================');

  // 初始化 Playwright 服务
  try {
    playwrightService = new PlaywrightService();
    apiClient = new ApiClientService({
      baseURL: process.env.API_BASE_URL || 'http://localhost:3000',
    });

    // ✅ 启动时清理上次未删除的目录
    if (playwrightService) {
      console.log('🧹 开始清理上次标记为待删除的目录...');
      try {
        await playwrightService.cleanupMarkedDirectories();
      } catch (error) {
        console.error('❌ 清理标记目录失败:', error);
        // 失败不影响应用启动
      }
    }

    // 初始化 IPC 处理器
    if (playwrightService && apiClient) {
      initializePlaywrightHandlers(playwrightService, apiClient);
    }

    console.log('✓ Playwright 服务已初始化');
  } catch (error) {
    console.error('✗ Playwright 服务初始化失败:', error);
    // 即使 Playwright 初始化失败，也继续创建窗口
  }

  // 创建窗口
  createWindow();

  // macOS 特殊处理
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', async () => {
  // 关闭所有浏览器上下文
  if (playwrightService) {
    await playwrightService.closeAll();
  }

  // macOS 上，即使所有窗口关闭，应用通常也保持运行
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  // 确保清理资源
  if (playwrightService) {
    await playwrightService.closeAll();
  }
});
