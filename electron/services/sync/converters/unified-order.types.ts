/**
 * 统一订单类型定义（与后端 unified-order.schema 一致）
 * 上传时使用精简的 orderData 减小请求体
 */

export interface OrderItem {
  name: string;
  quantity: number;
  price: number;
}

/** 统一订单（orderData 为精简备份以减小体积） */
export interface UnifiedOrder {
  platform: string;
  syncConfigId?: string;
  orderId: string;
  unifiedOrderId: string;
  daySeq?: number;
  storeId: string;
  storeName?: string;
  orderAmount?: number;
  orderTime: Date;
  deliveryTime?: Date;
  userId?: string;
  phoneTail?: string;
  recipientName?: string;
  customerPaid: number;
  expectedIncome: number;
  discountAmount?: number;
  status?: string;
  deliveryPersonName?: string;
  distance?: string;
  items: OrderItem[];
  /** 精简备份：仅保留必要字段，减小上传体积 */
  orderData: {
    orderId: string;
    storeId: string;
    orderTime: string;
    platform: string;
  };
  syncedAt: Date;
  dataVersion: string;
}

export type PartialUnifiedOrder = Partial<UnifiedOrder>;
