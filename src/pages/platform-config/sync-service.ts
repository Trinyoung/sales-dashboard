// 订单同步 API 服务

import { post, get } from '../../utils/request';
import { PlatformType } from './model';
import {
  SyncOrderParams,
  SyncOrderResponse,
  GetPlatformConfigsResponse,
} from './sync-model';

export default {
  /**
   * 获取平台配置列表（从数据库）
   */
  getPlatformConfigs: () => {
    return get<GetPlatformConfigsResponse>('/platform-config/list');
  },

  /**
   * 同步美团订单
   */
  syncMeituanOrders: (params: Omit<SyncOrderParams, 'platform'>) => {
    return post<SyncOrderResponse, Omit<SyncOrderParams, 'platform'>>(
      '/meituan-sync/sync',
      params
    );
  },

  /**
   * 同步饿了么订单
   */
  syncElemeOrders: (params: Omit<SyncOrderParams, 'platform'>) => {
    return post<SyncOrderResponse, Omit<SyncOrderParams, 'platform'>>(
      '/eleme-sync/sync',
      params
    );
  },

  /**
   * 同步京东订单
   */
  syncJDOrders: (params: Omit<SyncOrderParams, 'platform'>) => {
    return post<SyncOrderResponse, Omit<SyncOrderParams, 'platform'>>(
      '/jd-sync/sync',
      params
    );
  },

  /**
   * 通用同步方法（根据平台类型调用对应的接口）
   */
  syncOrders: (params: SyncOrderParams) => {
    const { platform, ...restParams } = params;
    switch (platform) {
      case PlatformType.Meituan:
        return this.syncMeituanOrders(restParams);
      case PlatformType.Eleme:
        return this.syncElemeOrders(restParams);
      case PlatformType.JD:
        return this.syncJDOrders(restParams);
      default:
        throw new Error(`不支持的平台类型: ${platform}`);
    }
  },
};
