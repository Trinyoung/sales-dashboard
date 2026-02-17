// 等待 Vite 服务器启动，然后启动 Electron
import { spawn } from 'child_process';
import * as http from 'http';

const possiblePorts = [5173, 5174, 5175, 5176, 5177];
const maxRetries = 30; // 最多等待 30 秒
const retryDelay = 1000; // 每秒检查一次

const checkPort = (port) => {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}`, (res) => {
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

const findAvailablePort = async () => {
  for (let retry = 0; retry < maxRetries; retry++) {
    for (const port of possiblePorts) {
      const isAvailable = await checkPort(port);
      if (isAvailable) {
        console.log(`✓ 找到 Vite 服务器在端口 ${port}`);
        return port;
      }
    }
    if (retry < maxRetries - 1) {
      console.log(`等待 Vite 服务器启动... (${retry + 1}/${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, retryDelay));
    }
  }
  return null;
};

console.log('等待 Vite 开发服务器启动...');
findAvailablePort().then((port) => {
  if (port) {
    console.log(`启动 Electron，连接到 http://localhost:${port}`);
    // 使用 spawn 而不是 exec，以便实时输出日志
    const electronProcess = spawn('npx', ['tsx', 'scripts/electron-start.ts'], {
      cwd: process.cwd(),
      stdio: 'inherit', // 直接继承父进程的 stdio，实时输出日志
      shell: true,
    });

    electronProcess.on('error', (error) => {
      console.error(`Electron 启动错误: ${error}`);
      console.error(`错误详情: ${error.message}`);
    });

    electronProcess.on('exit', (code) => {
      if (code !== 0) {
        console.error(`Electron 进程退出，退出码: ${code}`);
      }
    });
  } else {
    console.error('✗ 无法找到 Vite 开发服务器，仍然尝试启动 Electron...');
    // 使用 spawn 而不是 exec
    startElectronProcess();
  }

  // 启动 Electron 进程的函数
  function startElectronProcess() {
    console.log('启动 Electron 进程...');
    const electronProcess = spawn('npx', ['tsx', 'scripts/electron-start.ts'], {
      cwd: process.cwd(),
      stdio: 'inherit',
      shell: true,
    });

    electronProcess.on('error', (error) => {
      console.error(`Electron 启动错误: ${error}`);
      console.error(`错误详情: ${error.message}`);
    });

    electronProcess.on('exit', (code) => {
      console.log(`Electron 进程已退出，退出码: ${code}`);
      // 不退出主进程，因为我们要等待 Vite 服务器启动
    });
  }
});



