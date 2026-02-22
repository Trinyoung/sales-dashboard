// 平台配置 API 服务

import { post, get } from '../../utils/request';
import { PlatformConfig, PlatformConfigResponse } from './model';

// 平台登录状态接口
export interface PlatformStatus {
  platform: 'eleme' | 'meituan' | 'jd';
  loginStatus: boolean;
  lastLoginTime?: string;
}

export interface PlatformStatusResponse {
  platforms: PlatformStatus[];
}

// 平台登录请求参数
export interface PlatformLoginParams {
  platform: 'eleme' | 'meituan' | 'jd';
  loginType: 'qrcode' | 'password' | 'sms' | 'cookie';
  username?: string;
  password?: string;
  mobile?: string;
  code?: string;
  cookie?: string;
}

export interface PlatformLoginResponse {
  success: boolean;
  message?: string;
  qrcode?: string; // 扫码登录时返回二维码
}

// 发送验证码请求参数
export interface SendCodeParams {
  platform: 'eleme' | 'meituan' | 'jd';
  mobile: string;
}

export interface SendCodeResponse {
  success: boolean;
  message?: string;
}

export default {
  // 获取所有平台登录状态
  getPlatformStatus: () => {
    // 使用 /api 前缀，通过 Vite 代理到 http://localhost:3000
    // vite.config.ts 中配置了 /api 代理，会自动移除 /api 前缀
    return get<PlatformStatusResponse>('/playwright/status');
  },

  // 发送验证码
  sendVerificationCode: (data: SendCodeParams) => {
    // 使用 /api 前缀，通过 Vite 代理到 http://localhost:3000
    // vite.config.ts 中配置了 /api 代理，会自动移除 /api 前缀
    return post<SendCodeResponse, SendCodeParams>(
      '/playwright/send-code',
      data
    );
  },

  // 平台登录
  platformLogin: (data: PlatformLoginParams) => {
    // 使用 /api 前缀，通过 Vite 代理到 http://localhost:3000
    // vite.config.ts 中配置了 /api 代理，会自动移除 /api 前缀
    return post<PlatformLoginResponse, PlatformLoginParams>(
      '/playwright/login',
      data
    );
  },

  // 配置美团平台
  configMeituan: (data: PlatformConfig) => {
    return post<PlatformConfigResponse, PlatformConfig>(
      '/meituan-sync/config',
      data
    );
  },

  // 配置饿了么平台
  configEleme: (data: PlatformConfig) => {
    return post<PlatformConfigResponse, PlatformConfig>(
      '/eleme-sync/config',
      data
    );
  },

  // 配置京东平台
  configJD: (data: PlatformConfig) => {
    return post<PlatformConfigResponse, PlatformConfig>(
      '/jd-sync/config',
      data
    );
  },
};
