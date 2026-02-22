import type { PartialUnifiedOrder, OrderItem } from './unified-order.types.js';
import type { ElemeOrder, ElemeOrderData } from './eleme.types.js';

function slimOrderData(
  platform: string,
  orderId: string,
  storeId: string,
  orderTime: Date
) {
  return { orderId, storeId, orderTime: orderTime.toISOString(), platform };
}

export class ElemeOrderConverter {
  private static parsePhoneTail(phoneStr: string): string | undefined {
    if (!phoneStr) return undefined;
    const cleaned = phoneStr.replace(/^收餐人\s+/, '');
    const match = cleaned.match(/(\d{4})$/);
    return match ? match[1] : cleaned;
  }

  private static parseDeliveryPersonName(desc: string): string | undefined {
    if (!desc) return undefined;
    const match = desc.match(/骑士[：:]\s*(.+)/);
    return match ? match[1].trim() : desc;
  }

  private static parseDeliveryTime(
    timeStr: string | undefined,
    orderTime: Date
  ): Date | undefined {
    if (!timeStr) return undefined;
    try {
      const match = timeStr.match(/(\d{2}):(\d{2})/);
      if (!match) return undefined;
      const [, hour, minute] = match;
      const deliveryTime = new Date(orderTime);
      deliveryTime.setHours(parseInt(hour!, 10), parseInt(minute!, 10), 0, 0);
      return deliveryTime;
    } catch {
      return undefined;
    }
  }

  private static extractItems(order: ElemeOrderData): OrderItem[] {
    const items: OrderItem[] = [];
    const groups = order.foodInfo?.groups || [];
    for (const group of groups) {
      if (group.type === 'EXTRA') continue;
      for (const item of group.items || []) {
        if (item.name && item.quantity != null && item.price != null) {
          items.push({
            name: item.name,
            quantity: item.quantity,
            price: item.price,
          });
        }
      }
    }
    return items;
  }

  static convert(
    order: ElemeOrder,
    syncConfigId?: string
  ): PartialUnifiedOrder {
    const orderData = order.orderData || order;

    const orderId = String(
      orderData.id || order.orderId || orderData.orderId || ''
    ).trim();
    const storeId = String(
      orderData.shopId ||
        order.shopId ||
        order.storeId ||
        orderData.storeId ||
        ''
    ).trim();
    if (!orderId) throw new Error('饿了么订单缺少 orderId');
    if (!storeId) throw new Error('饿了么订单缺少 storeId');

    const storeName = orderData.header?.shopName || order.storeName;
    const orderAmount = orderData.settlementInfo?.orderTotalPrice
      ? parseFloat(String(orderData.settlementInfo.orderTotalPrice))
      : order.amount
        ? parseFloat(String(order.amount))
        : undefined;

    let orderTime: Date;
    if (orderData.activeTime) orderTime = new Date(orderData.activeTime);
    else if (order.orderDate) orderTime = new Date(order.orderDate);
    else orderTime = new Date();

    let deliveryTime: Date | undefined;
    if (orderData.settledTime) deliveryTime = new Date(orderData.settledTime);
    else if (orderData.deliveryInfo?.distTraceView?.traceView?.time) {
      deliveryTime = this.parseDeliveryTime(
        orderData.deliveryInfo.distTraceView.traceView.time,
        orderTime
      );
    }

    const phoneTail =
      this.parsePhoneTail(
        orderData.userInfo?.consigneeSecretPhones?.[0] ||
          orderData.userInfo?.ticketCustomerPhones?.[0]
      ) || undefined;
    const customerPaid = orderData.settlementInfo?.customerPaidInfo?.total
      ? parseFloat(String(orderData.settlementInfo.customerPaidInfo.total))
      : order.actualAmount
        ? parseFloat(String(order.actualAmount))
        : 0;
    const expectedIncome = orderData.settlementInfo?.expectedIncomeInfo?.total
      ? parseFloat(String(orderData.settlementInfo.expectedIncomeInfo.total))
      : order.expectedIncome
        ? parseFloat(String(order.expectedIncome))
        : 0;

    let discountAmount: number | undefined;
    if (orderData.settlementInfo?.merchantActivityInfo?.total) {
      const total = parseFloat(
        String(orderData.settlementInfo.merchantActivityInfo.total)
      );
      discountAmount =
        orderData.settlementInfo.merchantActivityInfo.totalSign === 'NEGATIVE'
          ? -Math.abs(total)
          : total;
    }

    const status =
      orderData.header?.orderLatestStatus || orderData.status || order.status;
    const deliveryPersonName = this.parseDeliveryPersonName(
      orderData.deliveryInfo?.distTraceView?.traceView?.traceDesc
    );
    const items = this.extractItems(orderData);
    const distance = orderData.userInfo?.distance;

    return {
      platform: 'eleme',
      syncConfigId,
      orderId,
      unifiedOrderId: `eleme-${orderId}`,
      storeId,
      storeName,
      orderAmount,
      orderTime,
      deliveryTime,
      phoneTail,
      recipientName: orderData.userInfo?.consigneeName,
      customerPaid,
      expectedIncome,
      discountAmount,
      status,
      deliveryPersonName,
      distance,
      items,
      orderData: slimOrderData('eleme', orderId, storeId, orderTime),
      syncedAt: new Date(),
      dataVersion: '2.0',
    };
  }

  static convertBatch(
    orders: ElemeOrder[],
    syncConfigId?: string
  ): PartialUnifiedOrder[] {
    return orders.map(o => this.convert(o, syncConfigId));
  }
}
