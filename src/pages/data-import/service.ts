// 数据导入 API 服务

import { ImportParams, ImportResult } from './models';
import http from '../../utils/http';

// 平台名称映射到后端需要的值
const PLATFORM_MAP: Record<string, string> = {
  meituan: '美团',
  elem: '饿了么',
  jingdong: '京东',
  offline: '线下',
};

export default {
  /**
   * 导入平台数据
   * 接口：POST /api/data-upload/store-metrics
   */
  importPlatformData: async (params: ImportParams): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append('file', params.file);
    // 将平台代码转换为中文名称
    formData.append(
      'platform',
      PLATFORM_MAP[params.platform] || params.platform
    );
    // 添加门店ID
    formData.append('storeId', params.storeId);

    // 使用通用请求工具发送 FormData
    return http.post<ImportResult>('/api/data-upload/store-metrics', formData);
  },
};
