/**
 * 京东订单类型定义
 * 基于 jd-order2.json 实际数据结构生成
 */

// 商品SKU信息
export interface JdSku {
  name: string;
  count?: {
    text: string;
    value?: number;
  };
  price?: {
    text: string;
    value?: number;
  };
  originalPrice?: {
    text: string;
    value?: number;
  };
  skuId?: string;
  spuId?: string;
  upc?: string;
  imageUrl?: string;
  categoryId?: string;
  categoryName?: string;
}

// 商品费用项
export interface JdSkuFeeItem {
  name: string;
  totalCount?: {
    text: string;
    value?: number;
  };
  feeType?: string;
}

// 商品信息视图
export interface JdProductVo {
  skuVoList?: JdSku[];
  skuFeeVoList?: JdSkuFeeItem[];
  totalCount?: number;
  totalPrice?: string;
}

// 订单基础信息
export interface JdBasicVo {
  orderId?: string | number;
  jdOrderId?: string | number;
  stationNo?: string | number;
  stationName?: string;
  orderStatus?: number;
  orderStatusText?: string;
  orderStatusDesc?: string;
  createTime?: string;
  payTime?: string;
  deliverTime?: string;
  completeTime?: string;
  orderType?: string;
  orderTypeText?: string;
  source?: string;
  sourceText?: string;
}

// 订单费用信息
export interface JdFeeVo {
  originalPrice?: string;
  discountedPrice?: string;
  estimatedAmount?: string;
  foodAmount?: string;
  packageAmount?: string;
  deliverAmount?: string;
  discountAmount?: string;
  activityAmount?: string;
  couponAmount?: string;
  redPacketAmount?: string;
}

// 配送记录项
export interface JdDeliverItem {
  time?: string;
  desc?: string;
  status?: string;
  statusCode?: number;
}

// 配送信息
export interface JdDeliveryVo {
  deliverList?: JdDeliverItem[];
  deliverManName?: string;
  deliverManPhone?: string;
  deliveryType?: string;
  deliveryTypeText?: string;
  expectDeliverTime?: string;
  actualDeliverTime?: string;
}

// 用户信息
export interface JdUserVo {
  lastDigit?: string;
  userName?: string;
  userPhone?: string;
  distance?: number;
  distanceText?: string;
  address?: string;
  userId?: string;
}

// 订单概览
export interface JdOverviewVo {
  orderDescList?: string[];
  copyInfo?: string;
  orderTags?: string[];
  remark?: string;
}

// 订单数据主体
export interface JdOrderData {
  basicVo?: JdBasicVo;
  feeVo?: JdFeeVo;
  productVo?: JdProductVo;
  deliveryVo?: JdDeliveryVo;
  userVo?: JdUserVo;
  overviewVo?: JdOverviewVo;
}

// 京东订单（API返回的完整结构）
export interface JdOrder {
  orderData?: JdOrderData;
  basicVo?: JdBasicVo;
  feeVo?: JdFeeVo;
  productVo?: JdProductVo;
  deliveryVo?: JdDeliveryVo;
  userVo?: JdUserVo;
  overviewVo?: JdOverviewVo;
  orderId?: string | number;
  storeId?: string | number;
  storeName?: string;
  amount?: string | number;
  actualAmount?: string | number;
  expectedIncome?: string | number;
  orderDate?: string;
  createTime?: string;
  status?: string;
}
