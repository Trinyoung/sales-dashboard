// 平台配置相关的类型定义

export enum PlatformType {
  Meituan = 'meituan',
  Eleme = 'eleme',
  JD = 'jd',
}

export interface PlatformConfig {
  curlCommand: string;
  name: string;
}

export interface PlatformConfigResponse {
  success: boolean;
  message?: string;
}

