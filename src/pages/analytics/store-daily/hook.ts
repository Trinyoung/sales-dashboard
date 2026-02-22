// 门店每日营业数据 Hook

import { useState, useCallback, useMemo } from 'react';
import { message } from 'antd';
import service from './service';
import {
  StoreDailyQuery,
  StoreDailyResponse,
  StoreDailyData,
  Platform,
  PLATFORM_NAMES,
  ProcessedSummary,
} from './models';

export default function useStoreDaily() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [rawData, setRawData] = useState<StoreDailyResponse>([]);
  const [storeId, setStoreId] = useState<string>('26595393'); // 默认门店ID

  /**
   * 获取门店每日营业数据
   */
  const fetchData = useCallback(
    async (query: StoreDailyQuery) => {
      try {
        setLoading(true);
        setError(null);

        // 确保有 storeId
        const queryWithStoreId = {
          ...query,
          storeId: query.storeId || storeId,
        };

        const response = await service.getStoreDailyData(queryWithStoreId);
        // debugger;
        setRawData(response);
      } catch (err: unknown) {
        const error =
          err instanceof Error ? err : new Error('获取门店营业数据失败');
        setError(error);
        message.error(error.message);
      } finally {
        setLoading(false);
      }
    },
    [storeId]
  );

  /**
   * 将原始数据转换为表格展示格式
   */
  const data = useMemo((): StoreDailyData[] => {
    const result: StoreDailyData[] = [];

    rawData.forEach(item => {
      // 遍历所有平台
      const platforms: Platform[] = ['meituan', 'elem', 'jingdong', 'offline'];

      platforms.forEach(platform => {
        const platformData = item.platforms[platform];
        if (platformData) {
          // 如果顾客数为0或未定义，则使用订单数作为顾客数
          const customerCount =
            platformData.customerCount && platformData.customerCount > 0
              ? platformData.customerCount
              : platformData.orderCount;

          result.push({
            date: item.date,
            platform,
            platformName: PLATFORM_NAMES[platform],
            revenue: platformData.revenue,
            orderCount: platformData.orderCount,
            customerCount: customerCount,
            orderTimes: platformData.orderTimes,
            avgOrderValue:
              platformData.orderCount > 0
                ? platformData.revenue / platformData.orderCount
                : 0,
          });
        }
      });
    });

    return result;
  }, [rawData]);

  /**
   * 根据平台筛选数据
   */
  const getFilteredData = useCallback(
    (platform?: Platform): StoreDailyData[] => {
      if (!platform || platform === 'all') {
        return data;
      }
      return data.filter(item => item.platform === platform);
    },
    [data]
  );

  /**
   * 计算汇总数据
   */
  const summary = useMemo((): ProcessedSummary | null => {
    if (data.length === 0) return null;

    const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0);
    const totalOrders = data.reduce((sum, item) => sum + item.orderCount, 0);
    const totalCustomers = data.reduce(
      (sum, item) => sum + item.customerCount,
      0
    );
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    return {
      totalRevenue,
      totalOrders,
      totalCustomers,
      avgOrderValue,
    };
  }, [data]);

  /**
   * 获取日期范围
   */
  const dateRange = useMemo(() => {
    if (rawData.length === 0) return null;

    const dates = rawData.map(item => item.date).sort();
    return {
      start: dates[0],
      end: dates[dates.length - 1],
    };
  }, [rawData]);

  return {
    loading,
    error,
    data,
    rawData,
    summary,
    dateRange,
    storeId,
    setStoreId,
    fetchData,
    getFilteredData,
  };
}
