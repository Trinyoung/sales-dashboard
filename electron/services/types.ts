// Electron 服务类型定义

import { BrowserContext, Page } from 'playwright';
import { AxiosInstance } from 'axios';

// 导出一个常量，确保编译后的文件不为空（避免 ESM import type 错误）
export const TYPES_MODULE = true;

// 平台类型
export type Platform = 'eleme' | 'meituan' | 'jd';

// 登录类型（支持扫码、账号密码和短信验证码）
export type LoginType = 'qrcode' | 'password' | 'sms';

// 平台配置
export interface PlatformConfig {
  name: Platform;
  loginUrl: string;
  orderUrl: string;
  userDataDir: string;
  /** 饿了么直接调用订单接口时必填，见 docs/PLATFORM_CONFIGURATION.md */
  shopId?: number | string;
  /** 京东直接调用 order.jddj.com 订单接口时必填，可从环境变量 JD_STATION_NO 读取 */
  stationNo?: string;
}

// 登录选项
export interface LoginOptions {
  platform: Platform;
  loginType?: LoginType; // 可选：qrcode（默认）、password 或 sms
  username?: string; // 账号密码登录时必填
  password?: string; // 账号密码登录时必填
  mobile?: string; // 短信验证码登录时必填
  code?: string; // 短信验证码登录时必填
}

// 状态事件数据
export interface StatusEventData {
  platform: Platform;
  message: string;
}

// 错误事件数据
export interface ErrorEventData {
  platform: Platform;
  error: string;
}

// API 客户端配置
export interface ApiClientConfig {
  baseURL: string;
  token?: string;
}

// Playwright 服务接口
export interface IPlaywrightService {
  getPlatformConfig(platform: Platform): PlatformConfig | undefined;
  getContext(platform: Platform, headless?: boolean): Promise<BrowserContext>;
  createContextForSync(
    platform: Platform,
    headless?: boolean
  ): Promise<BrowserContext>;
  getDefaultHeadless(): boolean; // 获取默认的 headless 状态（根据环境自动判断）
  closeContext(platform: Platform): Promise<void>;
  closeAll(): Promise<void>;
  getUserDataDir(platform: Platform): Promise<string>;
  deleteUserDataDir(platform: Platform): Promise<void>;
  markForDeletion(platform: Platform): Promise<void>; // 标记目录为待删除
  cleanupMarkedDirectories(): Promise<void>; // 清理标记为待删除的目录
}

// 登录服务接口
export interface ILoginService {
  login(options: LoginOptions): Promise<boolean>;
  handlePasswordLogin(
    page: Page,
    platform: Platform,
    username: string,
    password: string
  ): Promise<boolean>;
  handleSmsLogin(
    page: Page,
    platform: Platform,
    mobile: string,
    code: string
  ): Promise<boolean>;
  checkLoginStatus(platform: Platform): Promise<boolean>;
  sendVerificationCode(platform: Platform, mobile: string): Promise<boolean>;
  logout(platform: Platform): Promise<boolean>;
}

// API 客户端服务接口
export interface IApiClientService {
  client: AxiosInstance;
  uploadOrders(data: {
    platform: 'eleme' | 'meituan' | 'jd';
    orders: any[];
    syncConfigId?: string;
  }): Promise<{ success: boolean; count: number }>;
  uploadOrdersBatch(data: {
    platform: 'eleme' | 'meituan' | 'jd';
    orders: any[];
    startDate: string;
    endDate: string;
  }): Promise<{ success: boolean; count: number }>;
  updateToken(token: string): void;
}

// 同步结果
export interface SyncResult {
  success: boolean;
  message: string;
  data?: {
    date: string;
    orderCount: number;
    uploadedCount: number;
    failedCount?: number;
  };
}

// 同步选项
export interface SyncOptions {
  platform: Platform;
  date: string;
  endDate?: string;
}

// 同步服务接口
export interface ISyncService {
  syncOrderByDate(date: string): Promise<SyncResult>;
  syncDateRange(startDate: string, endDate: string): Promise<SyncResult>;
  checkLoginStatus(): Promise<boolean>;
}
