// 数据导入2 API 服务（AI-enhanced BI）

import {
  ImportParams,
  ImportResult,
  ImportType,
  Platform,
  PLATFORM_NAMES,
} from './models';
import http from '../../utils/http';

// 平台代码到中文名称的映射
const PLATFORM_MAP: Record<Platform, string> = {
  meituan: '美团',
  elem: '饿了么',
  jingdong: '京东',
  offline: '线下',
};

// 根据导入类型获取接口路径
const getImportEndpoint = (importType: ImportType): string => {
  const endpointMap: Record<ImportType, string> = {
    store: '/api/v1/import/store-metrics',
    purchase: '/api/v1/import/purchase-data',
    order: '/api/v1/import/order-data',
  };
  return endpointMap[importType];
};

export default {
  /**
   * 导入数据到 AI-enhanced BI
   * 接口：POST http://localhost:8000/api/v1/import/{type}
   *
   * 示例：
   * - 门店数据：POST http://localhost:8000/api/v1/import/store-metrics
   * - 进货数据：POST http://localhost:8000/api/v1/import/purchase-data
   * - 订单数据：POST http://localhost:8000/api/v1/import/order-data
   */
  importData: async (params: ImportParams): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append('file', params.file);
    formData.append('store_id', params.storeId); // 注意：使用 store_id 而不是 storeId
    formData.append('platform', PLATFORM_MAP[params.platform]); // 转换为中文名称（如"美团"）

    if (params.description) {
      formData.append('description', params.description);
    }

    // 根据导入类型获取接口路径（使用相对路径，通过代理访问）
    const endpoint = getImportEndpoint(params.importType);

    // 使用通用请求工具发送 FormData
    return http.post<ImportResult>(endpoint, formData);
  },

  /**
   * 获取导入历史
   * 接口：GET http://localhost:8000/api/v1/import/history
   */
  getImportHistory: async (storeId?: string) => {
    return http.get('/api/v1/import/history', {
      params: storeId ? { store_id: storeId } : undefined,
    });
  },
};
