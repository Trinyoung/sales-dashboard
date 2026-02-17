// 订单同步相关的类型定义

import { PlatformType } from './model';

export interface SyncOrderParams {
  platform: PlatformType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  configName?: string; // 配置名称，如果不提供则使用默认配置
}

export interface SyncOrderResponse {
  success: boolean;
  message?: string;
  data?: {
    totalSynced: number; // 同步的订单总数
    failedCount?: number; // 失败的订单数
    platform: PlatformType;
    startDate: string;
    endDate: string;
  };
}

export interface PlatformConfigInfo {
  platform: PlatformType;
  configName: string;
  hasConfig: boolean; // 是否有配置
  lastSyncTime?: string; // 最后同步时间
}

export interface GetPlatformConfigsResponse {
  success: boolean;
  data?: PlatformConfigInfo[];
}

