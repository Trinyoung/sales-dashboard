// 扩展 Window 接口，添加 electron API 类型定义
interface ElectronAPI {
  send: (channel: string, data?: any) => void;
  receive: (channel: string, callback: (...args: any[]) => void) => void;
  playwright?: {
    // 初始化
    initialize: () => Promise<{ success: boolean; error?: string }>;

    // 登录相关
    login: (options: {
      platform: 'eleme' | 'meituan' | 'jd';
      loginType: 'password' | 'sms'; // 必填：password 或 sms
      username?: string; // 账号密码登录时必填
      password?: string; // 账号密码登录时必填
      mobile?: string; // 短信验证码登录时必填
      code?: string; // 短信验证码登录时必填
    }) => Promise<{ success: boolean }>;
    checkLogin: (
      platform: 'eleme' | 'meituan' | 'jd'
    ) => Promise<{ isLoggedIn: boolean }>;
    sendCode: (
      platform: 'eleme' | 'meituan' | 'jd',
      mobile: string
    ) => Promise<{ success: boolean }>;
    logout: (
      platform: 'eleme' | 'meituan' | 'jd'
    ) => Promise<{ success: boolean; error?: string }>;
    checkPlatformCookies: (platform: 'eleme' | 'meituan' | 'jd') => Promise<{
      success: boolean;
      userDataDir?: string;
      totalCookies?: number;
      platformCookies?: Array<{
        name: string;
        domain: string;
        path: string;
        httpOnly: boolean;
        secure: boolean;
        valueLength: number;
        expires: string;
      }>;
      keyCheck?: Array<{
        name: string;
        exists: boolean;
        length: number;
        expires: string;
      }>;
      error?: string;
    }>;

    // 同步相关
    syncOrders: (options: {
      platform: 'eleme' | 'meituan' | 'jd';
      date: string;
    }) => Promise<{
      success: boolean;
      message: string;
      data?: {
        date: string;
        orderCount: number;
        uploadedCount: number;
        failedCount?: number;
      };
      platform: 'eleme' | 'meituan' | 'jd';
      timestamp: string;
    }>;
    syncDateRange: (options: {
      platform: 'eleme' | 'meituan' | 'jd';
      date: string;
      endDate: string;
    }) => Promise<{
      success: boolean;
      message: string;
      data?: {
        date: string;
        orderCount: number;
        uploadedCount: number;
        failedCount?: number;
      };
      platform: 'eleme' | 'meituan' | 'jd';
      timestamp: string;
    }>;
    checkSyncLogin: (
      platform: 'eleme' | 'meituan' | 'jd'
    ) => Promise<{ isLoggedIn: boolean }>;
    getJdOrderCurl: (options?: {
      date?: string;
      stationNo?: string;
      pageNo?: number;
      pageSize?: number;
    }) => Promise<{
      success: boolean;
      curl?: string;
      error?: string;
      cookieCount?: number;
    }>;
    getJdStationNo: () => Promise<string | undefined>;
    setJdStationNo: (stationNo: string) => Promise<{ success: boolean }>;

    // 定时同步任务
    schedulerStart: () => Promise<{ success: boolean; error?: string }>;
    schedulerStop: () => Promise<{ success: boolean; error?: string }>;
    schedulerGetStatus: () => Promise<{
      enabled: boolean;
      nextRunAt: string | null;
      lastRunAt: string | null;
      lastResult: Record<string, any> | null;
      includeJd?: boolean;
    } | null>;
    schedulerSetConfig: (config: {
      time?: string;
      enabled?: boolean;
      includeJd?: boolean;
    }) => Promise<{ success: boolean; error?: string }>;
    schedulerRunNow: () => Promise<{
      success: boolean;
      results: Record<string, any>;
    }>;

    // 登录事件监听
    onLoginStatus: (
      callback: (data: {
        platform: 'eleme' | 'meituan' | 'jd';
        message: string;
      }) => void
    ) => void;
    onLoginError: (
      callback: (data: {
        platform: 'eleme' | 'meituan' | 'jd';
        error: string;
      }) => void
    ) => void;

    // 同步事件监听
    onSyncStatus: (
      callback: (data: {
        platform: 'eleme' | 'meituan' | 'jd';
        message: string;
      }) => void
    ) => void;
    onSyncError: (
      callback: (data: {
        platform: 'eleme' | 'meituan' | 'jd';
        error: string;
      }) => void
    ) => void;

    // 移除登录事件监听
    removeLoginStatusListener: (callback: (data: any) => void) => void;
    removeLoginErrorListener: (callback: (data: any) => void) => void;

    // 移除同步事件监听
    removeSyncStatusListener: (callback: (data: any) => void) => void;
    removeSyncErrorListener: (callback: (data: any) => void) => void;
  };
}

declare global {
  interface Window {
    electron?: ElectronAPI;
  }
}

export {};
