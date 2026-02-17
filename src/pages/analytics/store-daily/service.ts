// 门店每日营业数据 API 服务

import { get } from '../../../utils/request';
import { StoreDailyQuery, StoreDailyResponse } from './models';

// 进货数据接口响应
export interface PurchaseDataResponse {
  date: string;                    // 日期 YYYY-MM-DD
  channel: string;                 // 渠道ID
  channelName: string;             // 渠道名称
  amount: number;                  // 进货金额（元）
  quantity?: number;               // 进货数量（可选）
}

export default {
  /**
   * 获取门店每日营业数据
   */
  getStoreDailyData: (query: StoreDailyQuery) => {
    const params: Record<string, string> = {};
    
    // 必须参数
    if (query.storeId) {
      params.storeId = query.storeId;
    }
    
    // 日期参数
    if (query.startDate) {
      params.startDate = query.startDate;
    }
    if (query.endDate) {
      params.endDate = query.endDate;
    }
    
    // 月份查询（如果有月份，优先使用月份）
    if (query.month) {
      // 月份查询时，计算该月的开始和结束日期
      const [year, month] = query.month.split('-');
      const startDate = `${year}-${month}-01`;
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
      params.startDate = startDate;
      params.endDate = endDate;
    }

    // 注意：后端接口不支持 platform 和 quickRange 参数，这些在前端处理
    return get<StoreDailyResponse>('/store/metrics/by-date', { params });
  },

  /**
   * 获取门店进货数据
   */
  getPurchaseData: (query: { storeId: string; startDate: string; endDate: string }) => {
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

    return get<PurchaseDataResponse[]>('/store/store-delivery-items', { params });
  }
};
