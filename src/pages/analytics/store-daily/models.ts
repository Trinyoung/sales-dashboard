// 门店每日营业数据模型

// 平台类型
export type Platform = 'meituan' | 'elem' | 'jingdong' | 'offline' | 'all';

// 平台名称映射
export const PLATFORM_NAMES: Record<Platform, string> = {
  meituan: '美团',
  elem: '饿了么',
  jingdong: '京东',
  offline: '线下',
  all: '全部',
};

// 平台选项
export interface PlatformOption {
  label: string;
  value: Platform;
}

// 快捷时间选项
export type QuickDateRange = 
  | 'today'           // 今天
  | 'yesterday'       // 昨天
  | 'last7days'       // 近7日
  | 'last30days'      // 近30天
  | 'thisMonth'       // 本月
  | 'lastMonth'       // 上月
  | 'thisYear'        // 今年
  | 'custom';         // 自定义

// 平台数据
export interface PlatformData {
  orderCount: number;        // 订单数
  customerCount: number;     // 顾客数
  orderTimes: number;        // 订单次数
  revenue: number;           // 营业收入（元）
}

// 每日汇总数据
export interface DailySummary {
  totalRevenue: number;      // 总营业收入
  totalOrders: number;       // 总订单数
  purchaseCost?: {           // 进货成本
    total?: number;          // 总进货成本
    // 实际返回的数据结构：以渠道名称为 key 的对象，value 为金额
    [channelName: string]: number | Array<{ channelName: string; amount: number }> | undefined;
    // 兼容旧格式
    ziyan?: number;          // 紫燕进货成本（兼容旧格式）
    kuaile?: number;         // 快驴进货成本（兼容旧格式）
    offline?: number;        // 线下进货成本（兼容旧格式）
    // 或者 channels 数组格式
    channels?: Array<{       // 渠道进货成本数组
      channelName: string;   // 渠道名称
      amount: number;        // 进货金额
    }>;
  };
}

// 后端返回的原始数据结构
export interface StoreDailyRawData {
  date: string;                              // 日期 YYYY-MM-DD
  platforms: {
    meituan?: PlatformData;
    elem?: PlatformData;
    jingdong?: PlatformData;
    offline?: PlatformData;
  };
  summary: DailySummary;
}

// 转换后的门店每日营业数据（用于表格展示）
export interface StoreDailyData {
  date: string;                    // 日期 YYYY-MM-DD
  platform: Platform;              // 平台
  platformName: string;            // 平台名称
  revenue: number;                 // 营业收入（元）
  orderCount: number;              // 订单数
  customerCount: number;           // 顾客数
  orderTimes: number;              // 订单次数
  avgOrderValue: number;           // 客单价（元）
}

// 查询参数
export interface StoreDailyQuery {
  startDate?: string;              // 开始日期 YYYY-MM-DD
  endDate?: string;                // 结束日期 YYYY-MM-DD
  platform?: Platform;             // 平台筛选
  quickRange?: QuickDateRange;     // 快捷时间范围
  month?: string;                  // 月份 YYYY-MM（按月查询）
  storeId?: string;                // 门店ID（可选）
}

// API 响应（后端返回的原始数据）
export type StoreDailyResponse = StoreDailyRawData[];

// 处理后的数据汇总
export interface ProcessedSummary {
  totalRevenue: number;          // 总营业收入
  totalOrders: number;           // 总订单数
  totalCustomers: number;        // 总顾客数
  avgOrderValue: number;         // 平均客单价
}

// 按平台分组的数据
export interface PlatformGroupedData {
  platform: Platform;
  platformName: string;
  data: StoreDailyData[];
  summary: {
    revenue: number;
    orderCount: number;
    avgOrderValue: number;
  };
}

// 图表数据点
export interface ChartDataPoint {
  date: string;
  [platform: string]: string | number;  // 动态平台字段
}
