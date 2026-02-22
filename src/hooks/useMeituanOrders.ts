// 美团外卖实时订单数据 Hook
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MeituanOrder,
  MeituanOrderQuery,
  MeituanRealtimeConfig,
} from '../types/meituan';
import { getMeituanService } from '../services/meituan';

export interface UseMeituanOrdersReturn {
  orders: MeituanOrder[];
  loading: boolean;
  error: Error | null;
  startPolling: () => void;
  stopPolling: () => void;
  refresh: () => Promise<void>;
  isPolling: boolean;
}

/**
 * 美团外卖实时订单数据 Hook
 *
 * @param query 查询参数
 * @param config 实时监听配置
 * @returns 订单数据和操作方法
 */
export function useMeituanOrders(
  query: MeituanOrderQuery = {},
  config: MeituanRealtimeConfig = {}
): UseMeituanOrdersReturn {
  const [orders, setOrders] = useState<MeituanOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [isPolling, setIsPolling] = useState(false);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastOrderIdsRef = useRef<Set<string>>(new Set());
  const {
    interval = 5000,
    autoStart = false,
    onNewOrder,
    onOrderUpdate,
    onError,
  } = config;

  /**
   * 获取订单数据
   */
  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const service = getMeituanService();
      const response = await service.getOrders({
        ...query,
        pageSize: query.pageSize || 50,
      });

      // 检测新订单和订单更新
      const currentOrderIds = new Set(
        response.orders.map(order => order.orderId)
      );

      response.orders.forEach(order => {
        if (!lastOrderIdsRef.current.has(order.orderId)) {
          // 新订单
          onNewOrder?.(order);
        } else {
          // 检查订单是否有更新
          const existingOrder = orders.find(o => o.orderId === order.orderId);
          if (existingOrder && existingOrder.status !== order.status) {
            // 订单状态更新
            onOrderUpdate?.(order);
          }
        }
      });

      lastOrderIdsRef.current = currentOrderIds;
      setOrders(response.orders);
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error('获取订单失败');
      setError(error);
      onError?.(error);
    } finally {
      setLoading(false);
    }
  }, [query, onNewOrder, onOrderUpdate, onError, orders]);

  /**
   * 开始轮询
   */
  const startPolling = useCallback(() => {
    if (intervalRef.current) {
      return; // 已经在轮询中
    }

    setIsPolling(true);

    // 立即获取一次
    fetchOrders();

    // 设置定时轮询
    intervalRef.current = setInterval(() => {
      fetchOrders();
    }, interval);
  }, [interval, fetchOrders]);

  /**
   * 停止轮询
   */
  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
      setIsPolling(false);
    }
  }, []);

  /**
   * 手动刷新
   */
  const refresh = useCallback(async () => {
    await fetchOrders();
  }, [fetchOrders]);

  // 组件挂载时自动开始（如果配置了）
  useEffect(() => {
    if (autoStart) {
      startPolling();
    }

    // 组件卸载时清理
    return () => {
      stopPolling();
    };
  }, [autoStart, startPolling, stopPolling]);

  return {
    orders,
    loading,
    error,
    startPolling,
    stopPolling,
    refresh,
    isPolling,
  };
}
