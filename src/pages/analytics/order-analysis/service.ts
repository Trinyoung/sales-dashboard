// 订单分析 API 服务

import { get } from '../../../utils/request';
import {
  OrderQueryParams,
  OrderStatsParams,
  OrderListResponse,
  OrderStatsResponse,
  Order,
} from './models';

export default {
  /**
   * 查询订单列表
   */
  queryOrders: (params: OrderQueryParams) => {
    const queryParams: Record<string, string> = {};

    if (params.platform) {
      queryParams.platform = params.platform;
    }
    if (params.startDate) {
      queryParams.startDate = params.startDate;
    }
    if (params.endDate) {
      queryParams.endDate = params.endDate;
    }
    if (params.page) {
      queryParams.page = String(params.page);
    }
    if (params.pageSize) {
      queryParams.pageSize = String(params.pageSize);
    }

    return get<OrderListResponse>('/unified-order/orders', {
      params: queryParams,
    });
  },

  /**
   * 查询订单统计数据
   */
  getOrderStats: (params: OrderStatsParams) => {
    const queryParams: Record<string, string> = {};

    queryParams.statsType = params.statsType;

    if (params.platform) {
      queryParams.platform = params.platform;
    }
    if (params.startDate) {
      queryParams.startDate = params.startDate;
    }
    if (params.endDate) {
      queryParams.endDate = params.endDate;
    }
    if (params.dayOfWeek !== undefined) {
      queryParams.dayOfWeek = String(params.dayOfWeek);
    }

    return get<OrderStatsResponse>('/unified-order/stats', {
      params: queryParams,
    });
  },

  /**
   * 获取订单详情
   */
  getOrderDetail: (orderId: string, platform: string) => {
    const queryParams: Record<string, string> = {
      orderId,
      platform,
    };
    return get<Order>('/unified-order/detail', { params: queryParams });
  },
};
