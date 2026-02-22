// 门店经营数据录入 API 服务

import { post } from '../../utils/request';
import { StoreMetricsDataSubmitParams } from './store-metrics-models';

export default {
  /**
   * 提交门店经营数据
   */
  submitStoreMetricsData: (params: StoreMetricsDataSubmitParams) => {
    return post<{ success: boolean; message: string }>(
      '/store-metrics/data',
      params
    );
  },
};
