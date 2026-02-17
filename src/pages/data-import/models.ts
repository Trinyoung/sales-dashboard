// 数据导入相关类型定义

import { Platform } from '../analytics/store-daily/models';

// 导入平台类型
export type ImportPlatform = Platform;

// 导入结果
export interface ImportResult {
  success: boolean;
  message: string;
  importedCount?: number;
  failedCount?: number;
  errors?: string[];
}

// 导入参数
export interface ImportParams {
  platform: ImportPlatform;
  file: File;
  storeId: string;  // 改为必填
}

// 平台导入配置
export interface PlatformImportConfig {
  platform: ImportPlatform;
  platformName: string;
  description: string;
  supportedFormats: string[];
  maxFileSize: number; // MB
  templateUrl?: string; // 模板下载地址
}
