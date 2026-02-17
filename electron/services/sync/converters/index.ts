import type { PartialUnifiedOrder } from './unified-order.types.js';
import { MeituanOrderConverter } from './meituan.converter.js';
import { ElemeOrderConverter } from './eleme.converter.js';
import { JdOrderConverter } from './jd.converter.js';
import { JdShansongConverter } from './jd-shansong.converter.js';

export type { UnifiedOrder, PartialUnifiedOrder, OrderItem } from './unified-order.types.js';
export { MeituanOrderConverter } from './meituan.converter.js';
export { ElemeOrderConverter } from './eleme.converter.js';
export { JdOrderConverter } from './jd.converter.js';
export { JdShansongConverter } from './jd-shansong.converter.js';

type Platform = 'meituan' | 'eleme' | 'jd';

/** 京东订单格式：外卖接口(basicVo) 或 闪送接口(listOrderinfoproduct) */
export type JdOrderFormat = 'default' | 'shansong';

/**
 * 将平台原始订单批量转换为统一格式（orderData 精简以减小上传体积）
 * @param platform 平台
 * @param orders 原始订单列表
 * @param syncConfigId 同步配置ID
 * @param jdFormat 京东专用：'default' 外卖接口格式，'shansong' 闪送接口格式；不传则自动检测
 */
export function convertToUnified(
  platform: Platform,
  orders: any[],
  syncConfigId: string = 'upload',
  jdFormat?: JdOrderFormat,
): PartialUnifiedOrder[] {
  switch (platform) {
    case 'meituan':
      return MeituanOrderConverter.convertBatch(orders, syncConfigId);
    case 'eleme':
      return ElemeOrderConverter.convertBatch(orders, syncConfigId);
    case 'jd': {
      const format = jdFormat ?? (orders.length > 0 && JdShansongConverter.isShansongFormat(orders[0]) ? 'shansong' : 'default');
      if (format === 'shansong') {
        return JdShansongConverter.convertBatch(orders, syncConfigId);
      }
      return JdOrderConverter.convertBatch(orders, syncConfigId);
    }
    default:
      throw new Error(`不支持的平台: ${platform}`);
  }
}
