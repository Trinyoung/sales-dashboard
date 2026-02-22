// Electron TypeScript 启动包装脚本
// 先编译 TypeScript，然后运行编译后的 JavaScript

import { spawn } from 'child_process';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 获取 electron 可执行文件路径
// electron/index.js 导出的是可执行文件的路径字符串，而不是文件路径
const electronPath = require('electron');

// Electron 主文件路径
const electronSrcDir = path.join(__dirname, '../electron');
const electronDistDir = path.join(__dirname, '../electron-dist');
const mainTsPath = path.join(electronSrcDir, 'main.ts');
const mainJsPath = path.join(electronDistDir, 'main.js');

// 模块级变量，确保所有回调都能访问到同一个变量
let electronProcess: any = null;
let isCompiling = false; // 编译锁，确保同一时间只有一个编译任务在执行

// 防抖函数
function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      func(...args);
    }, wait);
  };
}

// 编译 TypeScript
async function compileTypeScript(): Promise<boolean> {
  return new Promise(resolve => {
    console.log('正在编译 Electron TypeScript 文件...');

    const { execSync } = require('child_process');
    const fs = require('fs');
    try {
      // 先清理旧的编译输出
      const distDir = path.join(__dirname, '../electron-dist');
      if (existsSync(distDir)) {
        console.log('清理旧的编译输出...');
        fs.rmSync(distDir, { recursive: true, force: true });
      }

      execSync('npx tsc -p tsconfig.electron.json', {
        cwd: path.join(__dirname, '..'),
        stdio: 'inherit',
        encoding: 'utf-8',
      });
      console.log('✓ TypeScript 编译完成');

      // 确保 electron-dist 目录存在
      if (!existsSync(electronDistDir)) {
        fs.mkdirSync(electronDistDir, { recursive: true });
        console.log('✓ 创建 electron-dist 目录');
      }

      // 复制 preload.cjs 到 electron-dist 目录
      const preloadSrc = path.join(electronSrcDir, 'preload.cjs');
      const preloadDest = path.join(electronDistDir, 'preload.cjs');
      if (existsSync(preloadSrc)) {
        fs.copyFileSync(preloadSrc, preloadDest);
        console.log('✓ preload.cjs 已复制到 electron-dist');
      } else {
        console.warn('⚠ preload.cjs 源文件不存在:', preloadSrc);
      }

      resolve(true);
    } catch (error: any) {
      console.error('✗ TypeScript 编译失败');
      console.error('退出码:', error.status);
      if (error.stdout) {
        console.error('标准输出:', error.stdout);
      }
      if (error.stderr) {
        console.error('错误输出:', error.stderr);
      }
      if (error.message) {
        console.error('错误消息:', error.message);
      }
      resolve(false);
    }
  });
}

// 启动 Electron
async function startElectron() {
  const fs = require('fs');

  // 编译并启动 Electron 的函数
  async function compileAndStart() {
    // 检查是否有编译任务正在执行
    if (isCompiling) {
      console.log('\n=== 编译任务已在执行中，跳过本次触发 ===');
      return false;
    }

    try {
      isCompiling = true;
      console.log('\n=== 开始编译和启动 Electron ===');

      // 检查编译后的文件是否存在
      if (!existsSync(mainJsPath)) {
        console.log('编译后的文件不存在，开始编译...');
        const compiled = await compileTypeScript();
        if (!compiled) {
          console.error('编译失败，无法启动 Electron');
          return false;
        }
      } else {
        // 检查源文件是否比编译后的文件新（需要重新编译）
        // 检查所有 TypeScript 源文件，不仅仅是 main.ts
        let needsRecompile = false;

        // 检查 main.ts
        if (existsSync(mainTsPath)) {
          const srcStat = fs.statSync(mainTsPath);
          const distStat = fs.statSync(mainJsPath);
          if (srcStat.mtime > distStat.mtime) {
            console.log('检测到 main.ts 更新，需要重新编译');
            needsRecompile = true;
          }
        }

        // 检查 ipc/playwright.handlers.ts
        const handlersTsPath = path.join(
          electronSrcDir,
          'ipc',
          'playwright.handlers.ts'
        );
        const handlersJsPath = path.join(
          electronDistDir,
          'ipc',
          'playwright.handlers.js'
        );
        if (existsSync(handlersTsPath) && existsSync(handlersJsPath)) {
          const srcStat = fs.statSync(handlersTsPath);
          const distStat = fs.statSync(handlersJsPath);
          if (srcStat.mtime > distStat.mtime) {
            console.log('检测到 ipc/playwright.handlers.ts 更新，需要重新编译');
            needsRecompile = true;
          }
        } else if (existsSync(handlersTsPath) && !existsSync(handlersJsPath)) {
          console.log(
            '检测到 ipc/playwright.handlers.ts 存在但编译文件不存在，需要重新编译'
          );
          needsRecompile = true;
        }

        // 检查 services 目录下的所有 TypeScript 文件
        const servicesSrcDir = path.join(electronSrcDir, 'services');
        const servicesDistDir = path.join(electronDistDir, 'services');
        if (existsSync(servicesSrcDir)) {
          const checkServicesDir = (srcDir: string, distDir: string) => {
            const files = fs.readdirSync(srcDir, { withFileTypes: true });
            for (const file of files) {
              if (file.isDirectory()) {
                checkServicesDir(
                  path.join(srcDir, file.name),
                  path.join(distDir, file.name)
                );
              } else if (file.name.endsWith('.ts')) {
                const srcFile = path.join(srcDir, file.name);
                const distFile = path.join(
                  distDir,
                  file.name.replace('.ts', '.js')
                );
                if (existsSync(srcFile)) {
                  if (!existsSync(distFile)) {
                    console.log(`检测到新文件 ${srcFile}，需要重新编译`);
                    needsRecompile = true;
                    return;
                  }
                  const srcStat = fs.statSync(srcFile);
                  const distStat = fs.statSync(distFile);
                  if (srcStat.mtime > distStat.mtime) {
                    console.log(`检测到 ${srcFile} 更新，需要重新编译`);
                    needsRecompile = true;
                    return;
                  }
                }
              }
            }
          };
          checkServicesDir(servicesSrcDir, servicesDistDir);
        }

        // 检查 preload.cjs 是否更新
        const preloadSrc = path.join(electronSrcDir, 'preload.cjs');
        const preloadDest = path.join(electronDistDir, 'preload.cjs');
        if (existsSync(preloadSrc) && existsSync(preloadDest)) {
          const srcStat = fs.statSync(preloadSrc);
          const distStat = fs.statSync(preloadDest);
          if (srcStat.mtime > distStat.mtime) {
            console.log('检测到 preload.cjs 更新，需要重新复制');
            // 直接复制，不需要重新编译 TypeScript
            fs.copyFileSync(preloadSrc, preloadDest);
            console.log('✓ preload.cjs 已更新');
          }
        }

        if (needsRecompile) {
          console.log('重新编译 TypeScript...');
          const compiled = await compileTypeScript();
          if (!compiled) {
            console.error('编译失败，无法启动 Electron');
            return false;
          }
        }
      }

      // 检查 preload.cjs 是否存在，如果不存在则复制
      const preloadSrc = path.join(electronSrcDir, 'preload.cjs');
      const preloadDest = path.join(electronDistDir, 'preload.cjs');

      // 确保 preload.cjs 始终是最新的（开发模式下）
      if (existsSync(preloadSrc)) {
        const fs = require('fs');
        if (!existsSync(electronDistDir)) {
          fs.mkdirSync(electronDistDir, { recursive: true });
        }
        // 如果目标不存在或源文件更新，则复制
        if (
          !existsSync(preloadDest) ||
          (existsSync(preloadDest) &&
            fs.statSync(preloadSrc).mtime > fs.statSync(preloadDest).mtime)
        ) {
          fs.copyFileSync(preloadSrc, preloadDest);
          console.log('✓ preload.cjs 已复制/更新到 electron-dist');
        }
      } else {
        console.warn('⚠ preload.cjs 源文件不存在:', preloadSrc);
      }

      // 停止当前运行的 Electron 进程
      if (electronProcess) {
        console.log('停止当前运行的 Electron 进程...');
        try {
          // 发送终止信号
          electronProcess.kill();
          // 等待进程完全退出，增加等待时间
          await new Promise(resolve => setTimeout(resolve, 2000)); // 等待 2 秒
          console.log('✓ Electron 进程已停止');
        } catch (error) {
          console.log('停止 Electron 进程时出错（可能已退出）:', error);
        }
      }

      // 启动 Electron，运行编译后的 JavaScript 文件
      console.log('启动 Electron...');
      electronProcess = spawn(electronPath, [mainJsPath], {
        stdio: 'inherit',
        shell: true,
        cwd: path.join(__dirname, '..'),
      });

      electronProcess.on('close', (code: number) => {
        console.log(`Electron 进程已退出，退出码: ${code}`);
        // 不退出主进程，因为我们要监听文件变化
      });

      electronProcess.on('error', (error: Error) => {
        console.error('Electron 启动错误:', error);
      });

      return true;
    } finally {
      // 无论成功失败，都释放编译锁
      isCompiling = false;
    }
  }

  // 创建防抖版本的编译启动函数
  const debouncedCompileAndStart = debounce(compileAndStart, 500);

  // 首次启动
  await compileAndStart();

  // 添加文件监听，实现热更新
  console.log('\n=== 启动文件监听（热更新）===');
  console.log('监听目录:', electronSrcDir);

  // 监听 electron 目录下的所有 TypeScript 文件
  const watchDirs = [
    electronSrcDir,
    path.join(electronSrcDir, 'ipc'),
    path.join(electronSrcDir, 'services'),
    path.join(electronSrcDir, 'services', 'sync'),
    path.join(electronSrcDir, 'services', 'login'),
  ];

  // 监听每个目录
  watchDirs.forEach(dir => {
    if (existsSync(dir)) {
      fs.watch(
        dir,
        {
          recursive: true,
          encoding: 'utf8',
        },
        (eventType, filename) => {
          // 只处理 TypeScript 文件和 preload.cjs
          if (
            filename &&
            (filename.endsWith('.ts') || filename === 'preload.cjs')
          ) {
            console.log(`\n=== 文件变化检测 ===`);
            console.log(`事件类型: ${eventType}`);
            console.log(`文件: ${filename}`);
            console.log(`目录: ${dir}`);

            // 使用防抖函数，避免文件保存时的多次触发
            debouncedCompileAndStart();
          }
        }
      );
      console.log(`已开始监听: ${dir}`);
    }
  });

  console.log('\n=== 热更新已启用 ===');
  console.log('修改主进程文件后，Electron 会自动重启');
  console.log('修改渲染进程文件后，Vite 会自动刷新页面');
  console.log('================================');
}

// 启动
startElectron();
