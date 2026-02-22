// 商品分析 API 服务

import { get } from '../../../utils/request';
import type { ProductStatisticsResponse, ProductAnalysisQuery } from './models';

export default {
  /**
   * 获取商品采购统计数据
   * 接口：GET /store/delivery-items/product-statistics
   */
  getProductStatistics: (query: ProductAnalysisQuery) => {
    const params: Record<string, string> = {};

    if (query.storeId) {
      params.storeId = query.storeId;
    }
    if (query.startDate) {
      params.startDate = query.startDate;
    }
    if (query.endDate) {
      params.endDate = query.endDate;
    }
    if (query.productName) {
      params.productName = query.productName;
    }
    if (query.channelId) {
      params.channelId = query.channelId;
    }

    return get<ProductStatisticsResponse>(
      '/store/delivery-items/product-statistics',
      { params }
    );
  },

  /**
   * 获取商品列表（保留用于兼容）
   */
  getProducts: () => {
    return get<any[]>('/product');
  },

  /**
   * 获取进货数据（保留用于兼容）
   */
  getPurchaseData: (query: {
    storeId: string;
    startDate: string;
    endDate: string;
  }) => {
    const params: Record<string, string> = {};

    if (query.storeId) {
      params.storeId = query.storeId;
    }
    if (query.startDate) {
      params.startDate = query.startDate;
    }
    if (query.endDate) {
      params.endDate = query.endDate;
    }

    return get<any[]>('/store/store-delivery-items', { params });
  },
};
