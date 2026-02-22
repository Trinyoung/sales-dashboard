import type { PartialUnifiedOrder, OrderItem } from './unified-order.types.js';
import type {
  JdOrder,
  JdOrderData,
  JdProductVo,
  JdSkuFeeItem,
} from './jd.types.js';

function slimOrderData(
  platform: string,
  orderId: string,
  storeId: string,
  orderTime: Date
) {
  return { orderId, storeId, orderTime: orderTime.toISOString(), platform };
}

export class JdOrderConverter {
  private static parseAmount(amountStr: string): number {
    if (!amountStr) return 0;
    return parseFloat(amountStr.replace(/[¥￥]/g, '')) || 0;
  }

  private static parseJdTime(timeStr: string): Date | undefined {
    if (!timeStr) return undefined;
    try {
      const match = timeStr.match(/(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
      if (!match) return undefined;
      const [, month, day, hour, minute] = match;
      const year = new Date().getFullYear();
      return new Date(
        `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}T${hour}:${minute}:00`
      );
    } catch {
      return undefined;
    }
  }

  private static parseJdTimeFromDesc(desc: string): Date | undefined {
    if (!desc) return undefined;
    const match = desc.match(/(\d{2}-\d{2}\s+\d{2}:\d{2})/);
    return match ? this.parseJdTime(match[1]) : undefined;
  }

  private static extractStoreName(storeDesc: string): string | undefined {
    if (!storeDesc) return undefined;
    let cleaned = storeDesc.replace(/^所属门店[：:]\s*/, '');
    const parts = cleaned.split(/\s+/);
    if (parts.length > 1) cleaned = parts[parts.length - 1];
    return cleaned || undefined;
  }

  private static extractOrderAmount(copyInfo: string): number | undefined {
    if (!copyInfo) return undefined;
    const match = copyInfo.match(/合计[：:]\s*(\d+\.?\d*)\s*元/);
    return match ? parseFloat(match[1]) : undefined;
  }

  private static parsePhoneTail(phoneStr: string): string | undefined {
    if (!phoneStr) return undefined;
    const match = phoneStr.match(/手机尾号(\d+)/);
    return match
      ? match[1]
      : phoneStr.replace(/手机尾号/, '').trim() || undefined;
  }

  private static extractItems(order: { productVo?: JdProductVo }): OrderItem[] {
    const items: OrderItem[] = [];
    const skuList = order.productVo?.skuVoList || [];
    for (const sku of skuList) {
      if (!sku.name) continue;
      let quantity = 1;
      if (sku.count?.text) {
        const qtyMatch = sku.count.text.match(/x(\d+)/);
        if (qtyMatch) quantity = parseInt(qtyMatch[1], 10);
      }
      const price = this.parseAmount(sku.price?.text || '0');
      items.push({ name: sku.name, quantity, price });
    }
    return items;
  }

  static convert(order: JdOrder, syncConfigId?: string): PartialUnifiedOrder {
    const orderData: JdOrderData = order.orderData || order;
    const basicVo = orderData.basicVo || order.basicVo || {};
    const feeVo = orderData.feeVo || order.feeVo || {};
    const productVo = orderData.productVo || order.productVo || {};
    const deliveryVo = orderData.deliveryVo || order.deliveryVo || {};
    const userVo = orderData.userVo || order.userVo || {};
    const overviewVo = orderData.overviewVo || order.overviewVo || {};

    const orderId = String(
      basicVo?.orderId || basicVo?.jdOrderId || order.orderId || ''
    ).trim();
    const storeId = String(basicVo?.stationNo || order.storeId || '').trim();
    if (!orderId) throw new Error('京东订单缺少 orderId');
    if (!storeId) throw new Error('京东订单缺少 storeId');

    const storeName =
      this.extractStoreName(overviewVo?.orderDescList?.[0] || '') ||
      order.storeName;
    const orderAmount =
      this.extractOrderAmount(overviewVo?.copyInfo || '') ??
      (order.amount ? parseFloat(String(order.amount)) : undefined);

    let orderTime: Date;
    const parsedTime = this.parseJdTimeFromDesc(
      overviewVo?.orderDescList?.[1] || ''
    );
    if (parsedTime) orderTime = parsedTime;
    else if (order.orderDate) orderTime = new Date(order.orderDate);
    else if (order.createTime) orderTime = new Date(order.createTime);
    else orderTime = new Date();

    const deliveryTime = deliveryVo?.deliverList?.[0]?.time
      ? this.parseJdTime(deliveryVo.deliverList[0].time)
      : undefined;

    const customerPaid = feeVo?.discountedPrice
      ? this.parseAmount(feeVo.discountedPrice)
      : order.actualAmount
        ? parseFloat(String(order.actualAmount))
        : 0;
    const expectedIncome = feeVo?.estimatedAmount
      ? this.parseAmount(feeVo.estimatedAmount)
      : order.actualAmount
        ? parseFloat(String(order.actualAmount))
        : 0;

    let discountAmount: number | undefined;
    const activitySubsidy = productVo?.skuFeeVoList?.find(
      (item: JdSkuFeeItem) => item.name === '商家对顾客的活动补贴'
    );
    if (activitySubsidy?.totalCount?.text) {
      discountAmount = -Math.abs(
        this.parseAmount(activitySubsidy.totalCount.text)
      );
    }

    const items = this.extractItems({ productVo });

    return {
      platform: 'jd',
      syncConfigId,
      orderId,
      unifiedOrderId: `jd-${orderId}`,
      storeId,
      storeName,
      orderAmount,
      orderTime,
      deliveryTime,
      phoneTail: this.parsePhoneTail(userVo?.lastDigit || ''),
      recipientName: userVo?.userName,
      customerPaid,
      expectedIncome,
      discountAmount,
      status: basicVo?.orderStatusText || order.status,
      deliveryPersonName: deliveryVo?.deliverManName,
      distance: userVo?.distance,
      items,
      orderData: slimOrderData('jd', orderId, storeId, orderTime),
      syncedAt: new Date(),
      dataVersion: '2.0',
    };
  }

  static convertBatch(
    orders: JdOrder[],
    syncConfigId?: string
  ): PartialUnifiedOrder[] {
    return orders.map(o => this.convert(o, syncConfigId));
  }
}
