/**
 * 饿了么订单类型定义
 * 基于 eleme-order.json 实际数据结构生成
 */

// 订单项
export interface ElemeOrderItem {
  id?: number;
  name: string;
  price: number;
  quantity: number;
  categoryId?: number;
  categoryName?: string;
  skuId?: number;
  skuName?: string;
  unit?: string;
  spec?: string;
  activityId?: number;
  activityName?: string;
  activityType?: string;
  activityDiscount?: number;
  originalPrice?: number;
  subTotal?: number;
  boxPrice?: number;
  boxNum?: number;
}

// 订单分组（商品/赠品/加料等）
export interface ElemeOrderGroup {
  id?: number;
  name?: string;
  type: 'NORMAL' | 'EXTRA' | 'GIFT' | string;
  items?: ElemeOrderItem[];
}

// 商品信息
export interface ElemeFoodInfo {
  groups?: ElemeOrderGroup[];
  totalQuantity?: number;
  totalPrice?: number;
}

// 顾客支付信息
export interface ElemeCustomerPaidInfo {
  total?: string | number;
  foodAmount?: string | number;
  deliverAmount?: string | number;
  couponAmount?: string | number;
  redPacketAmount?: string | number;
  giftAmount?: string | number;
  activityAmount?: string | number;
}

// 预计收入信息
export interface ElemeExpectedIncomeInfo {
  total?: string | number;
  foodAmount?: string | number;
  deliverAmount?: string | number;
  activityAmount?: string | number;
}

// 商家活动信息
export interface ElemeMerchantActivityInfo {
  total?: string | number;
  totalSign?: 'POSITIVE' | 'NEGATIVE' | string;
  activityList?: Array<{
    activityId?: number;
    activityName?: string;
    activityType?: string;
    amount?: string | number;
  }>;
}

// 平台服务费信息
export interface ElemeServiceFeeInfo {
  total?: string | number;
  serviceRate?: string | number;
  serviceFee?: string | number;
}

// 结算信息
export interface ElemeSettlementInfo {
  orderTotalPrice?: string | number;
  foodAmount?: string | number;
  deliverAmount?: string | number;
  packageAmount?: string | number;
  customerPaidInfo?: ElemeCustomerPaidInfo;
  expectedIncomeInfo?: ElemeExpectedIncomeInfo;
  merchantActivityInfo?: ElemeMerchantActivityInfo;
  serviceFeeInfo?: ElemeServiceFeeInfo;
}

// 配送轨迹
export interface ElemeTraceView {
  time?: string;
  traceDesc?: string;
  traceType?: string;
}

// 配送追踪
export interface ElemeDistTraceView {
  traceView?: ElemeTraceView;
  traceList?: ElemeTraceView[];
}

// 配送信息
export interface ElemeDeliveryInfo {
  distTraceView?: ElemeDistTraceView;
  deliveryType?: string;
  deliveryTime?: string;
  deliveryFee?: string | number;
  riderName?: string;
  riderPhone?: string;
}

// 用户信息
export interface ElemeUserInfo {
  consigneeSecretPhones?: string[];
  ticketCustomerPhones?: string[];
  consigneeName?: string;
  distance?: number;
  address?: string;
  userId?: number;
  userName?: string;
}

// 订单头部信息
export interface ElemeHeader {
  shopName?: string;
  shopId?: number;
  orderLatestStatus?: string;
  orderStatusCode?: number;
  orderStatusName?: string;
}

// 订单数据主体
export interface ElemeOrderData {
  id?: string | number;
  orderId?: string | number;
  shopId?: string | number;
  storeId?: string | number;
  header?: ElemeHeader;
  activeTime?: string;
  settledTime?: string;
  createTime?: string;
  orderTime?: string;
  settlementInfo?: ElemeSettlementInfo;
  deliveryInfo?: ElemeDeliveryInfo;
  userInfo?: ElemeUserInfo;
  foodInfo?: ElemeFoodInfo;
  status?: string;
  statusCode?: number;
  remark?: string;
  invoice?: {
    type?: string;
    title?: string;
    taxNo?: string;
  };
}

// 饿了么订单（API返回的完整结构）
export interface ElemeOrder {
  orderData?: ElemeOrderData;
  orderId?: string | number;
  shopId?: string | number;
  storeId?: string | number;
  storeName?: string;
  amount?: string | number;
  actualAmount?: string | number;
  expectedIncome?: string | number;
  orderDate?: string;
  status?: string;
  statusCode?: number;
}
