import type { PartialUnifiedOrder, OrderItem } from './unified-order.types.js';
import type {
  MeituanOrder,
  MeituanOrderData,
  MeituanOrderInfo,
  MeituanFoodInfo,
  MeituanCommonInfo,
  MeituanUnifiedOrderInfo,
  MeituanChargeInfo,
  MeituanUnifiedUserInfo,
  MeituanUnifiedLogisticsInfo,
} from './meituan.types.js';

/** 精简 orderData，仅保留必要字段以减小上传体积 */
function slimOrderData(
  platform: string,
  orderId: string,
  storeId: string,
  orderTime: Date
) {
  return { orderId, storeId, orderTime: orderTime.toISOString(), platform };
}

/**
 * 递归解析：当数据量过大时，commonInfo、orderInfo 及嵌套字段（chargeInfo、unifiedOrderInfo 等）
 * 可能被序列化为 JSON 字符串，需要递归解析为对象
 */
function ensureParsed(value: unknown): unknown {
  if (value == null) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      try {
        return ensureParsed(JSON.parse(trimmed));
      } catch {
        return value;
      }
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(item => ensureParsed(item));
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      result[k] = ensureParsed(v);
    }
    return result;
  }
  return value;
}

export class MeituanOrderConverter {
  private static parsePhoneTail(phoneStr: string): string | undefined {
    if (!phoneStr) return undefined;
    const match = phoneStr.match(/手机尾号(\d+)/);
    return match
      ? match[1]
      : phoneStr.replace(/手机尾号/, '').trim() || undefined;
  }

  private static parseDeliveryTime(
    timeStr: string | undefined,
    orderTime: Date
  ): Date | undefined {
    if (!timeStr) return undefined;
    try {
      const m1 = timeStr.match(/(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
      if (m1) {
        const [, month, day, hour, minute] = m1;
        return new Date(
          `${orderTime.getFullYear()}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}T${hour}:${minute}:00`
        );
      }
      const m2 = timeStr.match(/(\d{2}):(\d{2})/);
      if (m2) {
        const deliveryTime = new Date(orderTime);
        deliveryTime.setHours(parseInt(m2[1]!, 10), parseInt(m2[2]!, 10), 0, 0);
        return deliveryTime;
      }
    } catch {
      return undefined;
    }
    return undefined;
  }

  private static extractItems(order: {
    foodInfo?: MeituanFoodInfo;
  }): OrderItem[] {
    const items: OrderItem[] = [];
    const cartDetailVos = order.foodInfo?.cartDetailVos || [];
    for (const cart of cartDetailVos) {
      for (const detail of cart.details || []) {
        if (
          detail.foodName &&
          detail.count != null &&
          detail.foodPrice != null
        ) {
          items.push({
            name: detail.foodName,
            quantity: detail.count,
            price: detail.foodPrice,
          });
        }
      }
    }
    return items;
  }

  static convert(
    order: MeituanOrder,
    syncConfigId?: string
  ): PartialUnifiedOrder {
    // 递归解析：数据量过大时 commonInfo、orderInfo、chargeInfo、unifiedOrderInfo 等可能为 JSON 字符串
    const parsed = ensureParsed(order) as Record<string, unknown>;
    const orderData = (parsed.orderData || parsed) as MeituanOrderData;
    const orderInfo = ensureParsed(
      orderData.orderInfo || parsed.orderInfo || orderData
    ) as MeituanOrderInfo;
    const commonInfo =
      (ensureParsed(
        orderData.commonInfo || parsed.commonInfo
      ) as MeituanCommonInfo) || {};
    const unifiedOrderInfo =
      (ensureParsed(orderInfo.unifiedOrderInfo) as MeituanUnifiedOrderInfo) ||
      {};
    const chargeInfo =
      (ensureParsed(orderInfo.chargeInfo) as MeituanChargeInfo) || {};
    const fixedSettlementInfo = chargeInfo.fixedSettlementInfo || {};
    const unifiedUserInfo =
      (ensureParsed(orderInfo.unifiedUserInfo) as MeituanUnifiedUserInfo) || {};
    const unifiedLogisticsInfo =
      (ensureParsed(
        orderInfo.unifiedLogisticsInfo
      ) as MeituanUnifiedLogisticsInfo) || {};
    const foodInfo =
      (ensureParsed(orderInfo.foodInfo) as MeituanFoodInfo) || {};

    // 订单ID：兼容多种 API 响应结构（与 deduplicateOrders 及后端 converter 对齐）
    const orderId = String(
      unifiedOrderInfo.wmOrderViewId ||
        unifiedOrderInfo.wmOrderId ||
        commonInfo.wm_order_id_view ||
        parsed.wmOrderViewId ||
        parsed.wmOrderId ||
        parsed.orderId ||
        parsed.id ||
        (typeof parsed.orderIdView === 'object'
          ? (parsed.orderIdView as Record<string, unknown>)?.orderId
          : parsed.orderIdView) ||
        parsed.wm_order_id_view ||
        orderInfo.wmOrderViewId ||
        orderInfo.wmOrderId ||
        orderInfo.basicVo?.wmOrderId ||
        ''
    ).trim();
    const storeId = String(
      commonInfo.wmPoiId ||
        unifiedOrderInfo.basicVo?.wmPoiId ||
        unifiedOrderInfo.wmPoiId ||
        parsed.wmPoiId ||
        parsed.poiId ||
        parsed.storeId ||
        orderInfo.wmPoiId ||
        ''
    ).trim();

    if (!orderId) throw new Error('美团订单缺少 orderId');
    if (!storeId) throw new Error('美团订单缺少 storeId');

    const storeName =
      unifiedOrderInfo.poiName ||
      (parsed.poiName as string) ||
      (parsed.storeName as string);
    const orderAmount = fixedSettlementInfo.foodAmount
      ? parseFloat(String(fixedSettlementInfo.foodAmount))
      : undefined;

    let orderTime: Date;
    if (commonInfo.order_time) {
      orderTime = new Date(commonInfo.order_time * 1000);
    } else if (unifiedOrderInfo.orderTimeFmt) {
      const match = unifiedOrderInfo.orderTimeFmt.match(
        /(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/
      );
      if (match) {
        const [, month, day, hour, minute] = match;
        orderTime = new Date(
          `${new Date().getFullYear()}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}T${hour}:${minute}:00`
        );
      } else {
        orderTime = parsed.orderDate
          ? new Date(parsed.orderDate as string)
          : new Date();
      }
    } else {
      orderTime = parsed.orderDate
        ? new Date(parsed.orderDate as string)
        : new Date();
    }

    const deliveryTime =
      this.parseDeliveryTime(
        unifiedOrderInfo.expectTimeVo?.expectTimeFmt ||
          unifiedLogisticsInfo.logisticsProcessVo?.formatTime,
        orderTime
      ) || undefined;

    const customerPaid = fixedSettlementInfo.userPayTotalAmount
      ? parseFloat(String(fixedSettlementInfo.userPayTotalAmount))
      : parsed.actualAmount
        ? parseFloat(String(parsed.actualAmount))
        : 0;
    const expectedIncome =
      fixedSettlementInfo.orderSettleAmount || fixedSettlementInfo.settleAmount
        ? parseFloat(
            String(
              fixedSettlementInfo.orderSettleAmount ||
                fixedSettlementInfo.settleAmount
            )
          )
        : parsed.actualAmount
          ? parseFloat(String(parsed.actualAmount))
          : 0;
    const discountAmount = fixedSettlementInfo.activityAmount
      ? parseFloat(String(fixedSettlementInfo.activityAmount))
      : undefined;

    const items = this.extractItems({ foodInfo });

    return {
      platform: 'meituan',
      syncConfigId,
      orderId,
      unifiedOrderId: `meituan-${orderId}`,
      storeId,
      storeName,
      orderAmount,
      orderTime,
      deliveryTime,
      userId: commonInfo.wmUserId ? String(commonInfo.wmUserId) : undefined,
      phoneTail: this.parsePhoneTail(
        unifiedUserInfo.recipientPhoneVo?.appRecipientPhoneVo
          ?.recipientPhoneShow
      ),
      recipientName: unifiedUserInfo.recipientName,
      customerPaid,
      expectedIncome,
      discountAmount,
      status: unifiedOrderInfo.statusDesc || (parsed.status as string),
      deliveryPersonName: unifiedLogisticsInfo.riderName,
      distance: unifiedUserInfo.customerAddressVo?.distanceText,
      items,
      orderData: slimOrderData('meituan', orderId, storeId, orderTime),
      syncedAt: new Date(),
      dataVersion: '2.0',
    };
  }

  static convertBatch(
    orders: MeituanOrder[],
    syncConfigId?: string
  ): PartialUnifiedOrder[] {
    return orders.map(o => this.convert(o, syncConfigId));
  }
}
