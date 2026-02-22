// 门店管理 Hook

import { useState, useCallback } from 'react';
import { message } from 'antd';
import service from './service';
import { Store, StoreCreate, StoreUpdate, StoreQuery } from './models';

export default function useStores() {
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchStores = useCallback(async (query?: StoreQuery) => {
    try {
      setLoading(true);
      const response = await service.getStores(query);
      setStores(response);
      setError(null);
    } catch (err) {
      setError(err as Error);
      message.error('获取门店列表失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const createStore = useCallback(
    async (data: StoreCreate) => {
      try {
        setLoading(true);
        await service.createStore(data);
        message.success('创建门店成功');
        fetchStores();
      } catch (err) {
        setError(err as Error);
        message.error('创建门店失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchStores]
  );

  const updateStore = useCallback(
    async (data: StoreUpdate) => {
      try {
        setLoading(true);
        await service.updateStore(data);
        message.success('更新门店成功');
        fetchStores();
      } catch (err) {
        setError(err as Error);
        message.error('更新门店失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchStores]
  );

  const deleteStore = useCallback(
    async (id: string) => {
      try {
        setLoading(true);
        await service.deleteStore(id);
        message.success('删除门店成功');
        fetchStores();
      } catch (err: unknown) {
        setError(err instanceof Error ? err : new Error(String(err)));
        message.error('删除门店失败');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchStores]
  );

  return {
    stores,
    loading,
    error,
    fetchStores,
    createStore,
    updateStore,
    deleteStore,
  };
}
