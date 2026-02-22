// Node.js 脚本：检查文件被哪个进程占用
// 使用方法: node scripts/check-file-locks.js "C:\Users\luqingyang\AppData\Roaming\销售数据分析系统\playwright-data\meituan"

const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs').promises;
const path = require('path');

const execAsync = promisify(exec);

async function checkFileLocks(dirPath) {
  console.log(`正在检查路径: ${dirPath}\n`);

  try {
    await fs.access(dirPath);
  } catch (error) {
    console.error(`路径不存在: ${dirPath}`);
    process.exit(1);
  }

  // Windows: 使用 PowerShell 检查
  if (process.platform === 'win32') {
    console.log('=== 检查相关进程 ===');

    // 查找 Chrome/Chromium/Electron 进程
    try {
      const { stdout } = await execAsync(
        "powershell -Command \"Get-Process | Where-Object {$_.ProcessName -like '*chrome*' -or $_.ProcessName -like '*chromium*' -or $_.ProcessName -like '*electron*'} | Select-Object Id, ProcessName, Path | Format-Table -AutoSize\""
      );
      console.log(stdout);
    } catch (error) {
      console.log('未找到相关进程');
    }

    // 尝试使用 handle.exe (Sysinternals) 检查文件占用
    console.log('\n=== 检查文件占用（需要 handle.exe）===');
    try {
      const handlePath = 'C:\\Sysinternals\\handle.exe';
      const { stdout } = await execAsync(`"${handlePath}" -a "${dirPath}"`);
      console.log(stdout);
    } catch (error) {
      console.log('handle.exe 不可用，跳过此检查');
      console.log(
        '提示: 可以从 https://docs.microsoft.com/en-us/sysinternals/downloads/handle 下载 handle.exe'
      );
    }

    // 使用 openfiles 命令（需要管理员权限）
    console.log('\n=== 使用 openfiles 检查（需要管理员权限）===');
    try {
      const { stdout } = await execAsync('openfiles /query /fo csv');
      const lines = stdout.split('\n').filter(line => line.includes(dirPath));
      if (lines.length > 0) {
        console.log('找到被占用的文件:');
        lines.forEach(line => console.log(`  ${line}`));
      } else {
        console.log('未找到被占用的文件（可能需要管理员权限）');
      }
    } catch (error) {
      console.log('openfiles 命令失败（可能需要管理员权限）');
    }

    // 尝试删除文件，找出具体哪个文件失败
    console.log('\n=== 尝试访问文件，找出被锁定的文件 ===');
    await checkFilesRecursively(dirPath);
  } else {
    console.log('此脚本目前仅支持 Windows 系统');
  }
}

async function checkFilesRecursively(dirPath) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      try {
        if (entry.isDirectory()) {
          await checkFilesRecursively(fullPath);
        } else {
          // 尝试打开文件，看是否被锁定
          try {
            const fileHandle = await fs.open(fullPath, 'r+');
            await fileHandle.close();
          } catch (error) {
            if (error.code === 'EBUSY' || error.code === 'EPERM') {
              console.log(`  ✗ 文件被锁定: ${fullPath}`);
              console.log(`    错误: ${error.message}`);
            }
          }
        }
      } catch (error) {
        console.log(`  ✗ 无法访问: ${fullPath}`);
        console.log(`    错误: ${error.message}`);
      }
    }
  } catch (error) {
    console.error(`读取目录失败: ${error.message}`);
  }
}

// 主函数
const dirPath = process.argv[2];
if (!dirPath) {
  console.error('请提供要检查的目录路径');
  console.error(
    '使用方法: node scripts/check-file-locks.js "C:\\path\\to\\directory"'
  );
  process.exit(1);
}

checkFileLocks(dirPath).catch(error => {
  console.error('检查失败:', error);
  process.exit(1);
});
