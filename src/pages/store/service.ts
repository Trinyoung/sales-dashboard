// 门店管理 API 服务

import { get, post, patch, del } from '../../utils/request';
import { Store, StoreCreate, StoreUpdate, StoreQuery } from './models';

export default {
  /**
   * 获取门店列表
   */
  getStores: (query?: StoreQuery) => {
    return get<Store[]>('/store', { params: query as Record<string, string> });
  },

  /**
   * 创建门店
   */
  createStore: (data: StoreCreate) => {
    return post<Store, StoreCreate>('/store', data);
  },

  /**
   * 更新门店
   */
  updateStore: (data: StoreUpdate) => {
    return patch<Store, StoreUpdate>(`/store/${data._id}`, data);
  },

  /**
   * 删除门店
   */
  deleteStore: (id: string) => {
    return del<boolean>(`/store/${id}`);
  },
};
