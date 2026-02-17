// 美团外卖订单数据类型定义

// 订单状态枚举
export enum MeituanOrderStatus {
  CREATED = 1,        // 订单已创建
  CONFIRMED = 2,      // 订单已确认
  PREPARING = 3,      // 商家正在备餐
  READY = 4,         // 订单已备好
  DELIVERING = 5,    // 配送中
  COMPLETED = 6,     // 订单已完成
  CANCELLED = 7,     // 订单已取消
  REFUNDED = 8       // 订单已退款
}

// 支付状态
export enum MeituanPaymentStatus {
  UNPAID = 1,        // 未支付
  PAID = 2,          // 已支付
  REFUNDING = 3,     // 退款中
  REFUNDED = 4       // 已退款
}

// 订单商品信息
export interface MeituanOrderItem {
  skuId: string;           // 商品SKU ID
  name: string;            // 商品名称
  price: number;           // 商品单价（分）
  quantity: number;        // 商品数量
  unit: string;            // 单位
  spec?: string;           // 规格
  categoryName?: string;   // 分类名称
}

// 订单地址信息
export interface MeituanOrderAddress {
  name: string;            // 收货人姓名
  phone: string;           // 联系电话
  address: string;         // 详细地址
  latitude?: number;       // 纬度
  longitude?: number;      // 经度
}

// 订单配送信息
export interface MeituanDeliveryInfo {
  deliveryTime?: string;   // 预计送达时间
  riderName?: string;       // 骑手姓名
  riderPhone?: string;      // 骑手电话
  deliveryFee: number;      // 配送费（分）
}

// 订单金额信息
export interface MeituanOrderAmount {
  totalPrice: number;       // 订单总价（分）
  foodPrice: number;        // 餐品费（分）
  deliveryFee: number;      // 配送费（分）
  packageFee: number;       // 包装费（分）
  discount: number;         // 优惠金额（分）
  tip: number;             // 小费（分）
  actualPay: number;        // 实付金额（分）
}

// 美团外卖订单完整信息
export interface MeituanOrder {
  orderId: string;                 // 订单ID
  orderNo: string;                 // 订单号
  shopId: string;                  // 店铺ID
  shopName: string;                // 店铺名称
  status: MeituanOrderStatus;      // 订单状态
  paymentStatus: MeituanPaymentStatus; // 支付状态
  createTime: string;              // 创建时间
  confirmTime?: string;            // 确认时间
  completeTime?: string;           // 完成时间
  cancelTime?: string;             // 取消时间
  items: MeituanOrderItem[];       // 订单商品列表
  address: MeituanOrderAddress;     // 收货地址
  delivery: MeituanDeliveryInfo;   // 配送信息
  amount: MeituanOrderAmount;       // 金额信息
  remark?: string;                 // 备注
  invoiceRequired?: boolean;       // 是否需要发票
}

// 获取订单列表的参数
export interface MeituanOrderQuery {
  startTime?: string;              // 开始时间（时间戳，秒）
  endTime?: string;                // 结束时间（时间戳，秒）
  status?: MeituanOrderStatus;     // 订单状态
  page?: number;                   // 页码，从1开始
  pageSize?: number;               // 每页数量，最大100
  shopId?: string;                 // 店铺ID，不传则查询所有店铺
}

// 订单列表响应
export interface MeituanOrderListResponse {
  total: number;                   // 总数量
  page: number;                     // 当前页码
  pageSize: number;                 // 每页数量
  orders: MeituanOrder[];          // 订单列表
}

// 美团 API 配置
export interface MeituanApiConfig {
  appKey: string;                  // 应用Key
  appSecret: string;                // 应用Secret
  baseUrl?: string;                 // API基础URL，默认使用美团开放平台地址
  timeout?: number;                 // 请求超时时间（毫秒），默认5000
}

// 实时订单监听配置
export interface MeituanRealtimeConfig {
  interval?: number;                // 轮询间隔（毫秒），默认5000
  autoStart?: boolean;              // 是否自动开始，默认false
  onNewOrder?: (order: MeituanOrder) => void;  // 新订单回调
  onOrderUpdate?: (order: MeituanOrder) => void; // 订单更新回调
  onError?: (error: Error) => void; // 错误回调
}




