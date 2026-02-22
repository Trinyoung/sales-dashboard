/**
 * 美团订单类型定义
 * 基于 meituan-order.json 实际数据结构生成
 */

// 公共信息
export interface MeituanCommonInfo {
  confirmTime: number;
  order_time: number;
  wmPoiId: number;
  wm_order_id_view: string;
  wmUserId?: number;
  appId?: number;
  version?: string;
  timestamp?: number;
}

// 订单基础信息
export interface MeituanBasicVo {
  wmPoiId?: number;
  wmOrderId?: number;
  daySeq?: string;
  isPickUpOrder?: boolean;
}

// 预计送达时间
export interface MeituanExpectTime {
  expectTimeFmt?: string;
  expectTimeStamp?: number;
}

// 订单核心信息
export interface MeituanUnifiedOrderInfo {
  wmOrderViewId?: string | number;
  wmOrderId?: string | number;
  basicVo?: MeituanBasicVo;
  poiName?: string;
  wmPoiId?: number;
  orderTimeFmt?: string;
  orderTimeStamp?: number;
  statusDesc?: string;
  statusCode?: number;
  expectTimeVo?: MeituanExpectTime;
  isPickUpOrder?: boolean;
  orderType?: string;
  orderTypeDesc?: string;
}

// 配送流程
export interface MeituanLogisticsProcess {
  formatTime?: string;
  timestamp?: number;
  status?: string;
  statusCode?: number;
  desc?: string;
}

// 统一配送信息
export interface MeituanUnifiedLogisticsInfo {
  riderName?: string;
  riderPhone?: string;
  logisticsProcessVo?: MeituanLogisticsProcess;
  deliveryType?: string;
  deliveryTypeDesc?: string;
  expectDeliverTime?: string;
  actualDeliverTime?: string;
}

// 收货人电话
export interface MeituanRecipientPhone {
  recipientPhoneShow?: string;
  recipientPhoneEncrypted?: string;
}

// 收货人电话视图
export interface MeituanRecipientPhoneVo {
  appRecipientPhoneVo?: MeituanRecipientPhone;
  backupRecipientPhoneVo?: MeituanRecipientPhone;
}

// 顾客地址
export interface MeituanCustomerAddress {
  distanceText?: number;
  distance?: number;
  address?: string;
  lat?: number;
  lng?: number;
  cityName?: string;
  districtName?: string;
}

// 统一用户信息
export interface MeituanUnifiedUserInfo {
  recipientPhoneVo?: MeituanRecipientPhoneVo;
  recipientName?: string;
  customerAddressVo?: MeituanCustomerAddress;
  userId?: number;
  userName?: string;
  userPhone?: string;
}

// 结算明细项
export interface MeituanSettlementDetail {
  name?: string;
  amount?: string | number;
  type?: string;
  typeCode?: string;
}

// 固定结算信息
export interface MeituanFixedSettlementInfo {
  foodAmount?: string | number;
  foodAmountOrigin?: string | number;
  foodAmountActual?: string | number;
  userPayTotalAmount?: string | number;
  orderSettleAmount?: string | number;
  settleAmount?: string | number;
  activityAmount?: string | number;
  packageAmount?: string | number;
  shippingAmount?: string | number;
  platformServiceFee?: string | number;
  settlementDetailList?: MeituanSettlementDetail[];
}

// 费用信息
export interface MeituanChargeInfo {
  fixedSettlementInfo?: MeituanFixedSettlementInfo;
  totalAmount?: string | number;
  discountAmount?: string | number;
  actualAmount?: string | number;
}

// 购物车商品明细
export interface MeituanCartDetail {
  foodName: string;
  count: number;
  foodPrice: number;
  foodId?: number;
  skuId?: number;
  spec?: string;
  unit?: string;
  boxNum?: number;
  boxPrice?: number;
  activityId?: number;
  activityName?: string;
  activityType?: string;
  originalPrice?: number;
  subTotal?: number;
  categoryId?: number;
  categoryName?: string;
}

// 购物车项
export interface MeituanCartItem {
  details?: MeituanCartDetail[];
  categoryId?: number;
  categoryName?: string;
  type?: string;
  typeCode?: string;
}

// 商品信息
export interface MeituanFoodInfo {
  cartDetailVos?: MeituanCartItem[];
  totalCount?: number;
  totalPrice?: number;
  foodCount?: number;
  boxCount?: number;
  boxPrice?: number;
}

// 订单信息主体
export interface MeituanOrderInfo {
  unifiedOrderInfo?: MeituanUnifiedOrderInfo;
  unifiedLogisticsInfo?: MeituanUnifiedLogisticsInfo;
  unifiedUserInfo?: MeituanUnifiedUserInfo;
  chargeInfo?: MeituanChargeInfo;
  foodInfo?: MeituanFoodInfo;
  wmOrderViewId?: string | number;
  wmOrderId?: string | number;
  basicVo?: MeituanBasicVo;
}

// 订单数据
export interface MeituanOrderData {
  orderInfo?: MeituanOrderInfo;
  commonInfo?: MeituanCommonInfo;
}

// 订单ID视图
export interface MeituanOrderIdView {
  orderId?: string | number;
}

// 美团订单（API返回的完整结构）
export interface MeituanOrder {
  orderData?: MeituanOrderData;
  orderInfo?: MeituanOrderInfo;
  commonInfo?: MeituanCommonInfo;
  wmOrderViewId?: string | number;
  wmOrderId?: string | number;
  orderId?: string | number;
  id?: string | number;
  orderIdView?: string | number | MeituanOrderIdView;
  wm_order_id_view?: string | number;
  wmPoiId?: string | number;
  poiId?: string | number;
  storeId?: string | number;
  poiName?: string;
  storeName?: string;
  actualAmount?: string | number;
  orderDate?: string | Date;
  status?: string;
}
