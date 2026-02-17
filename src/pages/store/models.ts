// 门店信息管理相关类型定义

// 平台类型
export type Platform = 'meituan' | 'elem' | 'jd' | 'offline';

// 平台名称映射
export const PLATFORM_NAMES: Record<Platform, string> = {
  meituan: '美团',
  elem: '饿了么',
  jd: '京东',
  offline: '线下',
};

// 门店平台代码（后端格式：对象）
export interface StorePlatformCodes {
  meituan?: string;
  eleme?: string;  // 注意：后端使用 eleme 而不是 elem
  jd?: string;
  offline?: string;
}

// 门店信息（前端展示格式）
export interface Store {
  _id?: string;
  storeName: string;               // 门店名称
  address: string;                 // 门店地址
  storeCode?: string;              // 门店代码
  platformCodes: StorePlatformCodes;  // 各平台代码（对象格式）
  createdAt?: string;
  updatedAt?: string;
}

// 创建门店参数（后端格式）
export interface StoreCreate {
  storeName: string;
  address: string;
  storeCode?: string;
  platformCodes: StorePlatformCodes;
}

// 更新门店参数
export interface StoreUpdate {
  _id: string;
  storeName?: string;
  address?: string;
  storeCode?: string;
  platformCodes?: StorePlatformCodes;
}

// 门店查询参数
export interface StoreQuery {
  _id?: string;
  name?: string;
  manager?: string;
  page?: number;
  pageSize?: number;
}
