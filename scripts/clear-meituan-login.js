// 清空美团登录状态的脚本
import { app } from 'electron';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function clearMeituanLogin() {
  try {
    // 获取美团数据目录路径
    const userDataDir = path.join(
      app.getPath('userData'),
      'playwright-data',
      'meituan'
    );

    console.log('美团数据目录:', userDataDir);

    try {
      // 检查目录是否存在
      await fs.access(userDataDir);
      
      // 删除目录
      await fs.rm(userDataDir, { recursive: true, force: true });
      console.log('✓ 美团登录数据已清空');
      return true;
    } catch (error) {
      if ((error).code === 'ENOENT') {
        console.log('✓ 美团数据目录不存在，无需清空');
        return true;
      }
      throw error;
    }
  } catch (error) {
    console.error('✗ 清空美团登录数据失败:', error.message);
    return false;
  }
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  app.whenReady().then(async () => {
    await clearMeituanLogin();
    app.quit();
  });
}

export { clearMeituanLogin };
