import type { PartialUnifiedOrder, OrderItem } from './unified-order.types.js';
import type {
  JdShansongOrder,
  JdShansongProduct,
} from './jd-shansong.types.js';

/**
 * 京东闪送订单格式转换器
 * 闪送接口返回的订单格式与 order.jddj.com 不同，字段嵌套较深
 * 参考格式：jd-order2.json（listOrderinfoproduct、newOrderinfoExtend 等）
 */
function slimOrderData(
  platform: string,
  orderId: string,
  storeId: string,
  orderTime: Date
) {
  return { orderId, storeId, orderTime: orderTime.toISOString(), platform };
}

/** 闪送订单状态映射 */
const STATION_ORDER_STATUS_MAP: Record<number, string> = {
  0: '待接单',
  1: '已接单',
  2: '备餐中',
  3: '待取餐',
  4: '配送中',
  5: '已送达',
  6: '用户已收餐',
  7: '已取消',
};

export class JdShansongConverter {
  /**
   * 解析金额：闪送接口金额可能为分（整数）或元（小数）
   */
  private static parseAmount(val: number | string | undefined): number {
    if (val === undefined || val === null) return 0;
    const n = typeof val === 'string' ? parseFloat(val) : Number(val);
    if (isNaN(n)) return 0;
    // orderTotalPrice/orderPayment 等为元，mealFee 为分
    return n;
  }

  /**
   * 解析时间字符串
   */
  private static parseTime(timeStr: string | undefined): Date | undefined {
    if (!timeStr) return undefined;
    try {
      const d = new Date(timeStr);
      return isNaN(d.getTime()) ? undefined : d;
    } catch {
      return undefined;
    }
  }

  /**
   * 解析手机尾号（telephone 格式如 "17388873431,7917" 或 mobile 直接为手机号）
   */
  private static parsePhoneTail(
    telephone: string | undefined,
    mobile: string | undefined
  ): string | undefined {
    if (mobile) {
      const m = mobile.replace(/\D/g, '');
      return m.length >= 4 ? m.slice(-4) : m || undefined;
    }
    if (telephone) {
      const parts = telephone.split(',');
      const last = parts[parts.length - 1]?.trim();
      if (last && /^\d+$/.test(last)) return last;
      const digits = telephone.replace(/\D/g, '');
      return digits.length >= 4 ? digits.slice(-4) : undefined;
    }
    return undefined;
  }

  /**
   * 从 listOrderinfoproduct 提取商品列表
   * 闪送格式无商品单价，用 orderTotalPrice/sumProduct 按数量分摊
   */
  private static extractItems(order: JdShansongOrder): OrderItem[] {
    const items: OrderItem[] = [];
    const list = order.listOrderinfoproduct || [];
    if (list.length === 0) return items;

    const totalPrice =
      this.parseAmount(order.orderTotalPrice) ||
      this.parseAmount(order.orderSellerPrice);
    const sumProduct =
      Number(order.sumProduct) ||
      list.reduce(
        (s: number, sku: JdShansongProduct) => s + (Number(sku.itemTotal) || 1),
        0
      );
    const avgPrice = sumProduct > 0 ? totalPrice / sumProduct : 0;

    for (const sku of list) {
      const name = String(sku.skuName || '').trim();
      if (!name) continue;
      const quantity = Math.max(1, Number(sku.itemTotal) || 1);
      const price = avgPrice;
      items.push({ name, quantity, price });
    }
    return items;
  }

  /**
   * 判断是否为闪送格式（有 listOrderinfoproduct 且无 basicVo）
   */
  static isShansongFormat(order: unknown): boolean {
    if (!order || typeof order !== 'object') return false;
    const o = order as Record<string, unknown>;
    return Array.isArray(o.listOrderinfoproduct) && !o.basicVo;
  }

  /**
   * 转换闪送格式订单为统一格式
   */
  static convert(
    order: JdShansongOrder,
    syncConfigId?: string
  ): PartialUnifiedOrder {
    const orderId = String(order.orderId || order.o2oOrderId || '').trim();
    const storeId = String(order.stationNo || '').trim();
    if (!orderId) throw new Error('京东闪送订单缺少 orderId');
    if (!storeId) throw new Error('京东闪送订单缺少 stationNo');

    const storeName =
      String(order.stationName || order.supportStationName || '').trim() ||
      undefined;
    const orderAmount =
      this.parseAmount(order.orderTotalPrice) ||
      this.parseAmount(order.orderSellerPrice);
    const orderTime =
      this.parseTime(
        String(order.orderPaidTime || order.orderStartTime || '')
      ) ?? new Date();
    const deliveryTime = this.parseTime(
      String(
        order.orderPreDeliveryTime ||
          order.orderPreStartDeliveryTime ||
          order.orderCloseTime
      )
    );

    const extend = order.newOrderinfoExtend || {};
    const customerPaid =
      this.parseAmount(order.orderPayment) ||
      this.parseAmount(order.orderSellerPrice);
    const expectedIncome = customerPaid; // 闪送格式无单独预计收入，用实付近似
    const discountAmount =
      order.sellerDiscount != null
        ? -Math.abs(this.parseAmount(order.sellerDiscount))
        : undefined;

    const statusCode = Number(order.stationOrderStatus);
    const status =
      STATION_ORDER_STATUS_MAP[statusCode] ||
      String(order.stationOrderStatus ?? '');

    const items = this.extractItems(order);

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
      phoneTail: this.parsePhoneTail(order.telephone, order.mobile),
      recipientName: String(order.fullname || '').trim() || undefined,
      customerPaid,
      expectedIncome,
      discountAmount,
      status,
      deliveryPersonName:
        String(extend.diliverymanName || order.carrierName || '').trim() ||
        undefined,
      items,
      orderData: slimOrderData('jd', orderId, storeId, orderTime),
      syncedAt: new Date(),
      dataVersion: '2.0',
    };
  }

  static convertBatch(
    orders: JdShansongOrder[],
    syncConfigId?: string
  ): PartialUnifiedOrder[] {
    return orders.map(o => this.convert(o || {}, syncConfigId));
  }
}
