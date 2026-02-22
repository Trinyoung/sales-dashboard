// 订单分析数据模型

// 平台类型
export type Platform = 'meituan' | 'eleme' | 'jd' | 'all';

// 平台名称映射
export const PLATFORM_NAMES: Record<Platform, string> = {
  meituan: '美团',
  eleme: '饿了么',
  jd: '京东',
  all: '全部',
};

// 平台配置（包含logo和颜色）
export interface PlatformConfig {
  name: string;
  icon: string; // emoji或图标
  color: string; // 标志性颜色
  bgColor: string; // 背景色（带透明度）
}

export const PLATFORM_CONFIG: Record<Platform, PlatformConfig> = {
  meituan: {
    name: '美团',
    icon: '🍔',
    color: '#ff6b6b',
    bgColor: 'rgba(255, 107, 107, 0.1)',
  },
  eleme: {
    name: '饿了么',
    icon: '🍜',
    color: '#1890ff',
    bgColor: 'rgba(24, 144, 255, 0.1)',
  },
  jd: {
    name: '京东',
    icon: '📦',
    color: '#fa541c',
    bgColor: 'rgba(250, 84, 28, 0.1)',
  },
  all: {
    name: '全部',
    icon: '📊',
    color: '#667eea',
    bgColor: 'rgba(102, 126, 234, 0.1)',
  },
};

// 统计类型
export type StatsType = 'dayOfWeek' | 'hour' | 'platform' | 'deliveryTime';

// 订单查询参数
export interface OrderQueryParams {
  platform?: Platform;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}

// 订单统计查询参数
export interface OrderStatsParams {
  statsType: StatsType;
  platform?: Platform;
  startDate?: string;
  endDate?: string;
  dayOfWeek?: number; // 0-6，0表示周日
}

// 订单信息
export interface Order {
  _id?: string;
  id?: string;
  orderId?: string;
  orderNo: string;
  platform: Platform | string;
  platformName?: string;
  platform_type?: string;
  shopId?: string;
  shopName?: string;
  status: number | string;
  statusName?: string;
  createTime?: string;
  orderTime?: string;
  confirmTime?: string;
  completeTime?: string;
  deliveryTime?: number | null; // 配送时长（分钟）
  amount?: number; // 订单金额（元）
  paymentAmount?: number; // 支付金额
  actualAmount?: number; // 实际金额
  expectedIncome?: number; // 预期收入
  discountedAmount?: number; // 优惠金额
  deliveryFee?: number; // 配送费
  items?: OrderItem[];
  products?: string | OrderItem[]; // 商品信息（可能是字符串或数组）
  address?: string;
  deliveryAddress?: string;
  customerName?: string;
  [key: string]: any; // 允许动态属性访问
}

// 订单商品
export interface OrderItem {
  name: string;
  quantity: number;
  price: number;
}

// 订单列表响应
export interface OrderListResponse {
  orders?: Order[];
  result?: Order[];
  data?: {
    orders?: Order[];
    result?: Order[];
    list?: Order[];
    records?: Order[];
    pagination?: {
      page: number | string;
      pageSize: number | string;
      total: number;
      totalPages?: number;
      platformCounts?: Record<string, number>;
    };
    total?: number;
    count?: number;
  };
  pagination?: {
    page: number | string;
    pageSize: number | string;
    total: number;
    totalPages?: number;
    platformCounts?: Record<string, number>;
  };
  total?: number;
  page?: number | string;
  pageSize?: number | string;
  count?: number;
  success?: boolean;
  [key: string]: any; // 允许动态属性访问
}

// 周几统计数据
export interface DayOfWeekStats {
  dayOfWeek: number; // 0-6，0表示周日
  dayName: string; // 周一、周二等
  orderCount: number; // 订单数
  totalAmount: number; // 总金额
  avgAmount: number; // 平均金额
  actualAmount?: number; // 实际金额
  [key: string]: any; // 允许动态属性访问
}

// 时段统计数据
export interface HourStats {
  hour: number; // 0-23
  hourRange?: string; // 如 "08:00-09:00"
  orderCount: number; // 订单数
  totalAmount: number; // 总金额
  avgAmount: number; // 平均金额
  actualAmount?: number; // 实际金额
  [key: string]: any; // 允许动态属性访问
}

// 平台统计数据
export interface PlatformStats {
  platform: Platform | string;
  platformName: string;
  orderCount: number; // 订单数
  totalAmount: number; // 总金额
  actualAmount?: number; // 实际收入
  avgAmount: number; // 平均金额
  avgDeliveryTime: number; // 平均配送时长（分钟）
  [key: string]: any; // 允许动态属性访问
}

// 统计响应（根据 statsType 返回不同类型的数据）
export type OrderStatsResponse =
  | DayOfWeekStats[]
  | HourStats[]
  | PlatformStats[]
  | { avgDeliveryTime: number };

// 周几名称映射
export const DAY_NAMES = [
  '周日',
  '周一',
  '周二',
  '周三',
  '周四',
  '周五',
  '周六',
];

// 时段名称生成
export const getHourRange = (hour: number): string => {
  const start = `${String(hour).padStart(2, '0')}:00`;
  const end = `${String((hour + 1) % 24).padStart(2, '0')}:00`;
  return `${start}-${end}`;
};

// 原始订单数据（从API返回的未标准化格式）
export interface RawOrder {
  _id?: string;
  id?: string;
  orderId?: string;
  order_id?: string;
  orderNo?: string;
  order_no?: string;
  orderNumber?: string;
  order_number?: string;
  platform?: string | Platform;
  platform_type?: string | Platform;
  platformName?: string;
  platform_name?: string;
  shopId?: string;
  shop_id?: string;
  shopName?: string;
  shop_name?: string;
  storeName?: string;
  store_name?: string;
  status?: string | number;
  orderStatus?: string | number;
  order_status?: string | number;
  statusName?: string;
  status_name?: string;
  statusText?: string;
  status_text?: string;
  orderTime?: string;
  order_time?: string;
  createTime?: string;
  create_time?: string;
  createdAt?: string;
  created_at?: string;
  confirmTime?: string;
  confirm_time?: string;
  confirmedAt?: string;
  completeTime?: string;
  complete_time?: string;
  completedAt?: string;
  deliveryTime?: number | null;
  delivery_time?: number | null;
  deliveryDuration?: number | null;
  delivery_duration?: number | null;
  amount?: number | string;
  totalAmount?: number | string;
  total_amount?: number | string;
  price?: number | string;
  orderAmount?: number | string;
  order_amount?: number | string;
  paymentAmount?: number | string;
  actualAmount?: number | string;
  actual_amount?: number | string;
  paidAmount?: number | string;
  paid_amount?: number | string;
  expectedIncome?: number | string;
  expected_income?: number | string;
  discountedAmount?: number | string;
  discounted_amount?: number | string;
  deliveryFee?: number | string;
  delivery_fee?: number | string;
  products?: string | OrderItem[];
  items?: OrderItem[];
  goods?: OrderItem[];
  address?: string;
  deliveryAddress?: string;
  delivery_address?: string;
  customerName?: string;
  customer_name?: string;
  userName?: string;
  user_name?: string;
  [key: string]: unknown; // 允许其他未知字段
} // 原始统计数据项
export interface RawStatsItem {
  dayOfWeek?: number;
  day_of_week?: number;
  day?: number;
  weekday?: number;
  dayName?: string;
  day_name?: string;
  hour?: number;
  hourOfDay?: number;
  hour_of_day?: number;
  hourRange?: string;
  hour_range?: string;
  count?: number;
  orderCount?: number;
  order_count?: number;
  orderNum?: number;
  order_num?: number;
  amount?: number;
  totalAmount?: number;
  total_amount?: number;
  revenue?: number;
  actualAmount?: number;
  actual_amount?: number;
  avgAmount?: number;
  avg_amount?: number;
  avgPrice?: number;
  avg_price?: number;
  [key: string]: unknown;
}

// 平台统计数据项
export interface RawPlatformStatsItem {
  platform?: string | Platform;
  platform_type?: string | Platform;
  platformName?: string;
  platform_name?: string;
  count?: number;
  orderCount?: number;
  order_count?: number;
  orderNum?: number;
  order_num?: number;
  amount?: number;
  totalAmount?: number;
  total_amount?: number;
  revenue?: number;
  actualAmount?: number;
  actual_amount?: number;
  avgDeliveryTime?: number;
  avg_delivery_time?: number;
  avgDeliveryDuration?: number;
  avg_delivery_duration?: number;
  [key: string]: unknown;
}

// API响应错误类型
export interface ApiError {
  message?: string;
  response?: {
    data?: {
      message?: string;
    };
  };
}

// ECharts Tooltip 参数类型
export interface EChartsTooltipParams {
  name: string;
  value: number | string;
  data?: {
    totalAmount?: number;
    actualAmount?: number;
  };
}

// 扩展的订单类型（包含所有可能的字段）
export interface ExtendedOrder extends Order {
  [key: string]: unknown;
}
