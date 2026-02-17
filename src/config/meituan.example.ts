// 美团外卖 API 配置示例
// 请复制此文件为 meituan.ts 并填入您的实际配置信息

import { initMeituanService } from '../services/meituan';

/**
 * 初始化美团外卖服务
 * 
 * 使用步骤：
 * 1. 在美团开放平台（https://open.meituan.com）注册应用
 * 2. 获取 AppKey 和 AppSecret
 * 3. 将配置信息填入下方
 * 4. 在应用入口处调用此函数进行初始化
 */
export function initMeituanConfig() {
  initMeituanService({
    appKey: 'YOUR_APP_KEY',           // 替换为您的 AppKey
    appSecret: 'YOUR_APP_SECRET',     // 替换为您的 AppSecret
    baseUrl: 'https://openapi.waimai.meituan.com',  // API 基础地址
    timeout: 5000                     // 请求超时时间（毫秒）
  });
  
  console.log('美团外卖服务初始化成功');
}

// 注意：此文件包含敏感信息，请勿提交到版本控制系统
// 建议将 meituan.ts 添加到 .gitignore




