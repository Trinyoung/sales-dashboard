// 进货数据录入 API 服务

import { post } from '../../utils/request';
import http from '../../utils/http';
import {
  PurchaseDataSubmitParams,
  PurchaseImportParams,
} from './purchase-models';

export default {
  /**
   * 提交进货数据
   */
  submitPurchaseData: (params: PurchaseDataSubmitParams) => {
    return post<{ success: boolean; message: string }>(
      '/purchase/data',
      params
    );
  },

  /**
   * 导入进货数据
   * 接口：POST /api/data-upload/store-delivery-items
   */
  importPurchaseData: async (
    params: PurchaseImportParams
  ): Promise<{
    success: boolean;
    message: string;
    importedCount?: number;
    failedCount?: number;
    errors?: string[];
  }> => {
    const formData = new FormData();
    formData.append('file', params.file);
    // 添加门店ID
    formData.append('storeId', params.storeId);
    // 添加进货渠道ID（字段名为 channel）
    formData.append('channel', params.channelId);

    // 使用通用请求工具发送 FormData
    return http.post<{
      success: boolean;
      message: string;
      importedCount?: number;
      failedCount?: number;
      errors?: string[];
    }>('/api/data-upload/store-delivery-items', formData);
  },
};
