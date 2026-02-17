// 门店经营数据录入相关类型定义

import { Platform } from '../analytics/store-daily/models';
import { Dayjs } from 'dayjs';

// 门店经营数据录入项（用于提交到后端）
export interface StoreMetricsDataItem {
  date: string;                    // 日期 YYYY-MM-DD
  revenue: number;                 // 营业收入（元）
  orderCount: number;              // 单数
  customerCount: number;           // 顾客数
  avgOrderValue: number;           // 客单价（元）
}

// 门店经营数据录入表单项（用于表单，日期可以是Dayjs对象）
export interface StoreMetricsFormItem {
  date: string | Dayjs;           // 日期（可以是字符串或Dayjs对象）
  revenue?: number;                // 营业收入（元）
  orderCount?: number;             // 单数
  customerCount?: number;          // 顾客数
  avgOrderValue?: number;          // 客单价（元）
}

// 门店经营数据录入表单数据
export interface StoreMetricsDataForm {
  storeId: string;                // 门店ID（必填）
  platform: Platform;              // 平台（必填）
  items: StoreMetricsFormItem[];   // 经营数据项列表
}

// 门店经营数据提交参数
export interface StoreMetricsDataSubmitParams {
  storeId: string;
  platform: Platform;
  items: StoreMetricsDataItem[];
}

