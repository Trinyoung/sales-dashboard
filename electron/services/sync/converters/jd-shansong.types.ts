/**
 * 京东闪送订单类型定义
 * 基于 jd-order2.json 中的闪送格式（listOrderinfoproduct）生成
 */

// 商品项
export interface JdShansongProduct {
  skuId?: string | number;
  skuName?: string;
  itemTotal?: number;
  itemPrice?: number | string;
  itemDiscount?: number | string;
  categoryId?: string;
  categoryName?: string;
}

// 订单扩展信息
export interface JdShansongOrderExtend {
  diliverymanName?: string;
  diliverymanPhone?: string;
  carrierName?: string;
  carrierPhone?: string;
  deliveryTime?: string;
  pickupTime?: string;
  distance?: number;
  distanceText?: string;
}

// 京东闪送订单
export interface JdShansongOrder {
  orderId?: string | number;
  o2oOrderId?: string | number;
  stationNo?: string | number;
  stationName?: string;
  supportStationName?: string;
  orderTotalPrice?: number | string;
  orderSellerPrice?: number | string;
  orderPayment?: number | string;
  orderPaidTime?: string;
  orderStartTime?: string;
  orderCloseTime?: string;
  orderPreDeliveryTime?: string;
  orderPreStartDeliveryTime?: string;
  stationOrderStatus?: number;
  sellerDiscount?: number | string;
  sumProduct?: number;
  telephone?: string;
  mobile?: string;
  fullname?: string;
  carrierName?: string;
  listOrderinfoproduct?: JdShansongProduct[];
  newOrderinfoExtend?: JdShansongOrderExtend;
}
