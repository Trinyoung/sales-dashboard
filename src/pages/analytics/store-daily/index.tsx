// 门店每日营业状况查看页面

import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Table,
  Row,
  Col,
  Statistic,
  Select,
  DatePicker,
  Button,
  Form,
  message,
  Tooltip,
} from 'antd';
import {
  ReloadOutlined,
  ShoppingCartOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import useStoreDaily from './hook';
import {
  StoreDailyQuery,
  QuickDateRange,
  Platform,
  StoreDailyData,
  PLATFORM_NAMES,
} from './models';
import type { ColumnsType } from 'antd/es/table';
import ReactECharts from 'echarts-for-react';
import storeService from '../../store/service';
import { Store } from '../../store/models';

const { RangePicker } = DatePicker;
const { Option } = Select;

// 平台选项
const PLATFORM_OPTIONS: Array<{ label: string; value: Platform }> = [
  { label: '全部平台', value: 'all' },
  { label: PLATFORM_NAMES.meituan, value: 'meituan' },
  { label: PLATFORM_NAMES.elem, value: 'elem' },
  { label: PLATFORM_NAMES.jingdong, value: 'jingdong' },
  { label: PLATFORM_NAMES.offline, value: 'offline' },
];

// 快捷时间选项
const QUICK_DATE_OPTIONS: Array<{ label: string; value: QuickDateRange }> = [
  { label: '今天', value: 'today' },
  { label: '昨天', value: 'yesterday' },
  { label: '近7日', value: 'last7days' },
  { label: '近30天', value: 'last30days' },
  { label: '本月', value: 'thisMonth' },
  { label: '上月', value: 'lastMonth' },
  { label: '今年', value: 'thisYear' },
  { label: '自定义', value: 'custom' },
];

const StoreDaily: React.FC = () => {
  const {
    loading,
    data,
    summary,
    fetchData,
    getFilteredData,
    storeId,
    setStoreId,
    rawData,
  } = useStoreDaily();

  const [platform, setPlatform] = useState<Platform>('all');
  const [quickRange, setQuickRange] = useState<QuickDateRange>('last7days');
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);

  // 获取门店列表
  useEffect(() => {
    const fetchStores = async () => {
      try {
        setLoadingStores(true);
        const data = await storeService.getStores();
        setStores(data);
        // 设置第一个门店为默认值（如果当前没有选择门店）
        if (data && data.length > 0) {
          const currentStoreId = storeId || '';
          const hasValidStore = data.some(
            store => (store.storeCode || store._id || '') === currentStoreId
          );
          if (!hasValidStore) {
            const firstStore = data[0];
            const defaultStoreId = firstStore.storeCode || firstStore._id || '';
            if (defaultStoreId) {
              setStoreId(defaultStoreId);
            }
          }
        }
      } catch (error) {
        console.error('获取门店列表失败:', error);
        message.error('获取门店列表失败');
      } finally {
        setLoadingStores(false);
      }
    };
    fetchStores();
  }, [storeId]);
  // 默认设置为最近7天
  const defaultStartDate = dayjs().subtract(6, 'day');
  const defaultEndDate = dayjs();
  const [dateRangePicker, setDateRangePicker] = useState<
    [Dayjs | null, Dayjs | null]
  >([defaultStartDate, defaultEndDate]);
  const [monthPicker, setMonthPicker] = useState<Dayjs | null>(null);

  // 获取筛选后的数据
  const filteredData = useMemo(() => {
    return getFilteredData(platform === 'all' ? undefined : platform);
  }, [data, platform, getFilteredData]);

  // 计算外卖数据汇总（美团+饿了么+京东）
  const deliverySummary = useMemo(() => {
    const deliveryPlatforms: Platform[] = ['meituan', 'elem', 'jingdong'];
    const deliveryData = filteredData.filter(item =>
      deliveryPlatforms.includes(item.platform)
    );

    const totalRevenue = deliveryData.reduce(
      (sum, item) => sum + item.revenue,
      0
    );
    const totalOrders = deliveryData.reduce(
      (sum, item) => sum + item.orderCount,
      0
    );
    const totalCustomers = deliveryData.reduce(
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
  }, [filteredData]);

  // 计算线下数据汇总
  const offlineSummary = useMemo(() => {
    const offlineData = filteredData.filter(
      item => item.platform === 'offline'
    );

    const totalRevenue = offlineData.reduce(
      (sum, item) => sum + item.revenue,
      0
    );
    const totalOrders = offlineData.reduce(
      (sum, item) => sum + item.orderCount,
      0
    );
    const totalCustomers = offlineData.reduce(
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
  }, [filteredData]);

  // 按日期获取进货数据汇总（从 by-date 接口的 summary.purchaseCost 中获取）
  const purchaseDataByDate = useMemo(() => {
    const dateMap = new Map<
      string,
      {
        total: number;
        ziyan: number;
        kuaile: number;
        offline: number;
        channels: Record<string, number>; // 使用渠道名称作为 key
      }
    >();

    rawData.forEach(item => {
      const date = item.date;
      let purchaseCost = {
        total: 0,
        ziyan: 0,
        kuaile: 0,
        offline: 0,
        channels: {} as Record<string, number>,
      };
      // 从 summary.purchaseCost 中获取
      if (item.summary?.purchaseCost) {
        const purchaseCostData = item.summary.purchaseCost;
        const channels: Record<string, number> = {};

        // 优先从 channels 数组中获取数据（实际返回的数据结构）
        // debugger;
        if (
          purchaseCostData.channels &&
          Array.isArray(purchaseCostData.channels)
        ) {
          purchaseCostData.channels.forEach(channel => {
            console.log(channel);
            const channelName = channel.channelName;
            const amount = channel.amount || 0;
            // 累加同一渠道的金额
            channels[channelName] = (channels[channelName] || 0) + amount;
          });
        } else {
          // 如果 purchaseCost 直接以渠道名称为 key（实际返回的数据结构）
          // 遍历 purchaseCost 对象的所有 key，排除 total、channels、ziyan、kuaile、offline 等已知字段
          const knownKeys = ['total', 'channels', '紫燕', '快驴', '线下'];
          Object.keys(purchaseCostData).forEach(key => {
            if (!knownKeys.includes(key)) {
              const value = purchaseCostData[key];
              // 如果值是数字，则作为渠道金额
              if (typeof value === 'number') {
                channels[key] = (channels[key] || 0) + value;
              }
            }
          });

          // 兼容旧格式：从 ziyan/kuaile/offline 字段获取
          // if (purchaseCostData['紫燕'] !== undefined) {
          //   channels['紫燕'] = (channels['紫燕'] || 0) + (purchaseCostData.ziyan || 0);
          // }
          // if (purchaseCostData['快驴']!== undefined) {
          //   channels['快驴'] = (channels['快驴'] || 0) + (purchaseCostData.kuaile || 0);
          // }
          // if (purchaseCostData['线下'] !== undefined) {
          //   channels['线下'] = (channels['线下'] || 0) + (purchaseCostData.offline || 0);
          // }

          // 如果直接以渠道名称为 key（如 '紫燕'、'快驴'、'线下'）
          if (
            purchaseCostData.channels?.['紫燕'] !== undefined &&
            typeof purchaseCostData.channels?.['紫燕']?.amount === 'number'
          ) {
            channels['紫燕'] =
              (channels['紫燕'] || 0) +
              purchaseCostData?.channels?.['紫燕']?.amount;
          }
          if (
            purchaseCostData.channels?.['快驴'] !== undefined &&
            typeof purchaseCostData?.channels?.['快驴']?.amount === 'number'
          ) {
            channels['快驴'] =
              (channels['快驴'] || 0) +
              purchaseCostData?.channels?.['快驴']?.amount;
          }
          if (
            purchaseCostData?.channels?.['线下'] !== undefined &&
            typeof purchaseCostData?.channels?.['线下']?.amount === 'number'
          ) {
            channels['线下'] =
              (channels['线下'] || 0) +
              purchaseCostData?.channels?.['线下']?.amount;
          }
        }

        // 计算各渠道的金额（用于兼容旧代码）
        const ziyanValue = channels['紫燕'] || 0;
        const kuaileValue = channels['快驴'] || 0;
        const offlineValue = channels['线下'] || 0;

        purchaseCost = {
          total: purchaseCostData.total || 0,
          ziyan: ziyanValue,
          kuaile: kuaileValue,
          offline: offlineValue,
          channels,
        };
      }

      dateMap.set(date, purchaseCost);
    });

    return dateMap;
  }, [rawData]);

  // 计算进货成本汇总（从 purchaseDataByDate 中获取，确保数据一致性）
  const purchaseSummary = useMemo(() => {
    let ziyanAmount = 0;
    let kuaileAmount = 0;
    let offlineAmount = 0;
    let totalAmount = 0;

    // 从 purchaseDataByDate 中汇总数据
    purchaseDataByDate.forEach(purchaseData => {
      // 优先从 channels 对象中获取数据（使用渠道名称作为 key）
      // channels 对象的值是 number，不是对象
      if (
        purchaseData.channels &&
        Object.keys(purchaseData.channels).length > 0
      ) {
        ziyanAmount += purchaseData.channels['紫燕'] ?? 0;
        kuaileAmount += purchaseData.channels['快驴'] ?? 0;
        offlineAmount += purchaseData.channels['线下'] ?? 0;
      } else {
        // 如果没有 channels 对象，则使用旧的字段
        ziyanAmount += purchaseData.ziyan ?? 0;
        kuaileAmount += purchaseData.kuaile ?? 0;
        offlineAmount += purchaseData.offline ?? 0;
      }
      totalAmount += purchaseData.total ?? 0;
    });

    return {
      ziyan: ziyanAmount,
      kuaile: kuaileAmount,
      offline: offlineAmount,
      total: totalAmount,
    };
  }, [purchaseDataByDate]);

  // 初始化加载数据
  useEffect(() => {
    // 确保门店列表加载完成后再查询
    if (stores.length > 0 && storeId) {
      handleQuery({
        quickRange: 'last7days',
        startDate: defaultStartDate.format('YYYY-MM-DD'),
        endDate: defaultEndDate.format('YYYY-MM-DD'),
      });
    }
  }, [stores, storeId]);

  // 处理快捷时间选择
  const handleQuickRangeChange = (value: QuickDateRange) => {
    setQuickRange(value);

    // 清空月份选择器，因为快捷时间和月份查询互斥
    setMonthPicker(null);

    if (value === 'custom') {
      // 自定义时间，不自动查询，保持当前日期范围
      return;
    }

    let startDate: Dayjs | null = null;
    let endDate: Dayjs | null = null;

    switch (value) {
      case 'today':
        startDate = dayjs();
        endDate = dayjs();
        break;
      case 'yesterday':
        startDate = dayjs().subtract(1, 'day');
        endDate = dayjs().subtract(1, 'day');
        break;
      case 'last7days':
        startDate = dayjs().subtract(6, 'day');
        endDate = dayjs();
        break;
      case 'last30days':
        startDate = dayjs().subtract(29, 'day');
        endDate = dayjs();
        break;
      case 'thisMonth':
        startDate = dayjs().startOf('month');
        endDate = dayjs().endOf('month');
        break;
      case 'lastMonth':
        startDate = dayjs().subtract(1, 'month').startOf('month');
        endDate = dayjs().subtract(1, 'month').endOf('month');
        break;
      case 'thisYear':
        startDate = dayjs().startOf('year');
        endDate = dayjs().endOf('year');
        break;
    }

    if (startDate && endDate) {
      setDateRangePicker([startDate, endDate]);
      handleQuery({
        quickRange: value,
        startDate: startDate.format('YYYY-MM-DD'),
        endDate: endDate.format('YYYY-MM-DD'),
      });
    }
  };

  // 处理日期范围选择
  const handleDateRangeChange = (
    dates: [Dayjs | null, Dayjs | null] | null
  ) => {
    if (!dates || !dates[0] || !dates[1]) {
      setDateRangePicker([null, null]);
      return;
    }

    setDateRangePicker(dates);
    setQuickRange('custom');
    // 清空月份选择器，因为日期范围和月份查询互斥
    setMonthPicker(null);

    handleQuery({
      quickRange: 'custom',
      startDate: dates[0].format('YYYY-MM-DD'),
      endDate: dates[1].format('YYYY-MM-DD'),
    });
  };

  // 处理月份选择
  const handleMonthChange = (date: Dayjs | null) => {
    setMonthPicker(date);

    // 清空快捷时间和日期范围，因为月份查询和它们互斥
    if (date) {
      setQuickRange('custom');
      setDateRangePicker([null, null]);

      const startDate = date.startOf('month');
      const endDate = date.endOf('month');

      handleQuery({
        month: date.format('YYYY-MM'),
        startDate: startDate.format('YYYY-MM-DD'),
        endDate: endDate.format('YYYY-MM-DD'),
      });
    } else {
      // 如果清空月份选择，恢复默认的最近7天
      const startDate = dayjs().subtract(6, 'day');
      const endDate = dayjs();
      setDateRangePicker([startDate, endDate]);
      setQuickRange('last7days');
      handleQuery({
        quickRange: 'last7days',
        startDate: startDate.format('YYYY-MM-DD'),
        endDate: endDate.format('YYYY-MM-DD'),
      });
    }
  };

  // 执行查询
  const handleQuery = (overrideQuery?: Partial<StoreDailyQuery>) => {
    const query: StoreDailyQuery = {
      platform: platform !== 'all' ? platform : undefined,
      storeId: storeId || undefined,
      ...overrideQuery,
    };

    // 优先级：月份查询 > 日期范围 > 快捷时间
    if (monthPicker) {
      query.month = monthPicker.format('YYYY-MM');
      query.startDate = monthPicker.startOf('month').format('YYYY-MM-DD');
      query.endDate = monthPicker.endOf('month').format('YYYY-MM-DD');
      // 月份查询时，确保 quickRange 为 custom
      if (!overrideQuery?.quickRange) {
        query.quickRange = 'custom';
      }
    } else if (overrideQuery?.startDate && overrideQuery?.endDate) {
      // 使用传入的日期范围（来自快捷时间选择）
      query.startDate = overrideQuery.startDate;
      query.endDate = overrideQuery.endDate;
      // 确保 quickRange 被正确传递
      if (overrideQuery.quickRange) {
        query.quickRange = overrideQuery.quickRange;
      }
    } else if (dateRangePicker[0] && dateRangePicker[1]) {
      // 使用日期范围选择器的值
      query.startDate = dateRangePicker[0].format('YYYY-MM-DD');
      query.endDate = dateRangePicker[1].format('YYYY-MM-DD');
      // 如果快捷时间不是 custom，保持当前的 quickRange
      if (quickRange && quickRange !== 'custom') {
        query.quickRange = quickRange;
      } else {
        query.quickRange = 'custom';
      }
    }

    fetchData(query);
  };

  // 按日期分组数据
  const groupedData = useMemo(() => {
    const dateMap = new Map<
      string,
      {
        date: string;
        meituan?: StoreDailyData;
        elem?: StoreDailyData;
        jingdong?: StoreDailyData;
        offline?: StoreDailyData;
      }
    >();

    filteredData.forEach(item => {
      if (!dateMap.has(item.date)) {
        dateMap.set(item.date, { date: item.date });
      }
      const dayData = dateMap.get(item.date)!;
      // 只处理有效的平台，排除 'all'
      if (item.platform !== 'all') {
        dayData[item.platform] = item;
      }
    });

    return Array.from(dateMap.values()).sort(
      (a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf()
    );
  }, [filteredData]);

  // 计算每列的最大值和最小值
  const columnExtremes = useMemo(() => {
    const extremes: Record<
      string,
      {
        max: number;
        min: number;
        maxIndices: Set<number>;
        minIndices: Set<number>;
      }
    > = {};

    const platforms: Platform[] = ['meituan', 'elem', 'jingdong', 'offline'];
    const fields = ['orderCount', 'revenue', 'customerCount', 'avgOrderValue'];

    platforms.forEach(platform => {
      fields.forEach(field => {
        const key = `${platform}_${field}`;
        const values: Array<{ value: number; index: number }> = [];

        groupedData.forEach((record, index) => {
          // 只处理有效的平台，排除 'all'
          if (platform === 'all') return;
          const platformKey = platform as
            | 'meituan'
            | 'elem'
            | 'jingdong'
            | 'offline';
          const data = record[platformKey] as StoreDailyData | undefined;
          if (data && data[field as keyof StoreDailyData] !== undefined) {
            const value = data[field as keyof StoreDailyData] as number;
            if (typeof value === 'number' && !isNaN(value)) {
              values.push({ value, index });
            }
          }
        });

        if (values.length > 0) {
          const sortedValues = [...values].sort((a, b) => a.value - b.value);
          const maxValue = sortedValues[sortedValues.length - 1].value;
          const minValue = sortedValues[0].value;

          // 找出所有最大值和最小值的索引
          const maxIndices = new Set<number>();
          const minIndices = new Set<number>();

          values.forEach(({ value, index }) => {
            if (Math.abs(value - maxValue) < 0.01) {
              maxIndices.add(index);
            }
            if (Math.abs(value - minValue) < 0.01) {
              minIndices.add(index);
            }
          });

          extremes[key] = {
            max: maxValue,
            min: minValue,
            maxIndices,
            minIndices,
          };
        }
      });
    });

    return extremes;
  }, [groupedData]);

  // 创建平台列
  const createPlatformColumns = (platform: Platform, platformName: string) => {
    const createCell = (
      field: string,
      title: string,
      width: number,
      format?: (value: number) => string
    ) => {
      const key = `${platform}_${field}`;
      return {
        title,
        key,
        width,
        align: 'right' as const,
        render: (
          _: unknown,
          record: Record<string, unknown>,
          index: number
        ) => {
          // 只处理有效的平台，排除 'all'
          if (platform === 'all') return '-';
          const data = record[platform] as StoreDailyData | undefined;
          if (!data || data[field as keyof StoreDailyData] === undefined) {
            return '-';
          }

          const value = data[field as keyof StoreDailyData] as number;
          if (typeof value !== 'number' || isNaN(value)) {
            return '-';
          }

          const extremes = columnExtremes[key];
          let color = '';

          if (extremes) {
            // 判断是否为最大值或最小值
            if (extremes.maxIndices.has(index)) {
              color = '#ff4d4f'; // 红色 - 最大值
            } else if (extremes.minIndices.has(index)) {
              color = '#52c41a'; // 绿色 - 最小值
            }
          }

          const displayValue = format ? format(value) : value.toString();

          return (
            <span style={{ color, fontWeight: color ? 600 : 'normal' }}>
              {displayValue}
            </span>
          );
        },
      };
    };

    return {
      title: platformName,
      key: platform,
      children: [
        createCell('orderCount', '订单数', 100),
        createCell('revenue', '营业收入（元）', 120, v => `¥${v.toFixed(2)}`),
        createCell('customerCount', '顾客数', 100),
        {
          ...createCell(
            'avgOrderValue',
            '客单价（元）',
            120,
            v => `¥${v.toFixed(2)}`
          ),
          className: 'platform-divider-column',
        },
      ],
    };
  };

  // 计算汇总列的极值
  const summaryExtremes = useMemo(() => {
    const extremes: Record<
      string,
      {
        max: number;
        min: number;
        maxIndices: Set<number>;
        minIndices: Set<number>;
      }
    > = {};

    const summaryFields = [
      {
        key: 'totalOrderCount',
        getValue: (record: Record<string, unknown>) => {
          const platforms: Array<'meituan' | 'elem' | 'jingdong' | 'offline'> =
            ['meituan', 'elem', 'jingdong', 'offline'];
          return platforms.reduce((sum, platform) => {
            const data = record[platform] as StoreDailyData | undefined;
            return sum + (data?.orderCount || 0);
          }, 0);
        },
      },
      {
        key: 'totalRevenue',
        getValue: (record: Record<string, unknown>) => {
          const platforms: Array<'meituan' | 'elem' | 'jingdong' | 'offline'> =
            ['meituan', 'elem', 'jingdong', 'offline'];
          return platforms.reduce((sum, platform) => {
            const data = record[platform] as StoreDailyData | undefined;
            return sum + (data?.revenue || 0);
          }, 0);
        },
      },
      {
        key: 'totalCustomerCount',
        getValue: (record: Record<string, unknown>) => {
          const platforms: Array<'meituan' | 'elem' | 'jingdong' | 'offline'> =
            ['meituan', 'elem', 'jingdong', 'offline'];
          return platforms.reduce((sum, platform) => {
            const data = record[platform] as StoreDailyData | undefined;
            return sum + (data?.customerCount || 0);
          }, 0);
        },
      },
      {
        key: 'purchaseCost',
        getValue: (record: Record<string, unknown>) => {
          const date = record.date as string;
          const purchaseData = purchaseDataByDate.get(date);
          return purchaseData?.total || 0;
        },
      },
      {
        key: 'profit',
        getValue: (record: Record<string, unknown>) => {
          const platforms: Array<'meituan' | 'elem' | 'jingdong' | 'offline'> =
            ['meituan', 'elem', 'jingdong', 'offline'];
          const revenue = platforms.reduce((sum, platform) => {
            const data = record[platform] as StoreDailyData | undefined;
            return sum + (data?.revenue || 0);
          }, 0);
          const date = record.date as string;
          const purchaseData = purchaseDataByDate.get(date);
          const purchaseCost = purchaseData?.total || 0;
          return revenue - purchaseCost;
        },
      },
    ];

    summaryFields.forEach(({ key, getValue }) => {
      const values: Array<{ value: number; index: number }> = [];

      groupedData.forEach((record, index) => {
        const value = getValue(record);
        // 对于进货成本和利润，允许0和负数
        if (typeof value === 'number' && !isNaN(value)) {
          if (key === 'purchaseCost' || key === 'profit') {
            values.push({ value, index });
          } else if (value > 0) {
            values.push({ value, index });
          }
        }
      });

      if (values.length > 0) {
        const sortedValues = [...values].sort((a, b) => a.value - b.value);
        const maxValue = sortedValues[sortedValues.length - 1].value;
        const minValue = sortedValues[0].value;

        // 找出所有最大值和最小值的索引
        const maxIndices = new Set<number>();
        const minIndices = new Set<number>();

        values.forEach(({ value, index }) => {
          if (Math.abs(value - maxValue) < 0.01) {
            maxIndices.add(index);
          }
          if (Math.abs(value - minValue) < 0.01) {
            minIndices.add(index);
          }
        });

        extremes[key] = {
          max: maxValue,
          min: minValue,
          maxIndices,
          minIndices,
        };
      }
    });

    return extremes;
  }, [groupedData, purchaseDataByDate]);

  // 计算每日汇总数据
  const dailySummaryColumns = useMemo(() => {
    const createSummaryCell = (
      key: string,
      title: string,
      width: number,
      format?: (value: number) => string
    ) => {
      return {
        title,
        key,
        width,
        align: 'right' as const,
        fixed: 'right' as const,
        render: (
          _: unknown,
          record: Record<string, unknown>,
          index: number
        ) => {
          const platforms: Array<'meituan' | 'elem' | 'jingdong' | 'offline'> =
            ['meituan', 'elem', 'jingdong', 'offline'];
          let total = 0;

          if (key === 'totalOrderCount') {
            total = platforms.reduce((sum, platform) => {
              const data = record[platform] as StoreDailyData | undefined;
              return sum + (data?.orderCount || 0);
            }, 0);

            // 计算线上和线下的订单数
            const onlinePlatforms: Array<'meituan' | 'elem' | 'jingdong'> = [
              'meituan',
              'elem',
              'jingdong',
            ];
            const onlineOrderCount = onlinePlatforms.reduce((sum, platform) => {
              const data = record[platform] as StoreDailyData | undefined;
              return sum + (data?.orderCount || 0);
            }, 0);
            const offlineOrderCount =
              (record.offline as StoreDailyData | undefined)?.orderCount || 0;

            if (total <= 0) {
              return '-';
            }

            const extremes = summaryExtremes[key];
            let color = '';

            if (extremes) {
              if (extremes.maxIndices.has(index)) {
                color = '#ff4d4f'; // 红色 - 最大值
              } else if (extremes.minIndices.has(index)) {
                color = '#52c41a'; // 绿色 - 最小值
              }
            }

            return (
              <span
                style={{
                  color,
                  fontWeight: color ? 600 : 'normal',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {total}
                <Tooltip
                  title={
                    <div>
                      <div>线上平台: {onlineOrderCount}</div>
                      <div>线下: {offlineOrderCount}</div>
                    </div>
                  }
                >
                  <QuestionCircleOutlined
                    style={{
                      color: color || '#8c8c8c',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  />
                </Tooltip>
              </span>
            );
          } else if (key === 'totalRevenue') {
            total = platforms.reduce((sum, platform) => {
              const data = record[platform] as StoreDailyData | undefined;
              return sum + (data?.revenue || 0);
            }, 0);

            // 计算线上和线下的营业总额
            const onlinePlatforms: Array<'meituan' | 'elem' | 'jingdong'> = [
              'meituan',
              'elem',
              'jingdong',
            ];
            const onlineRevenue = onlinePlatforms.reduce((sum, platform) => {
              const data = record[platform] as StoreDailyData | undefined;
              return sum + (data?.revenue || 0);
            }, 0);
            const offlineRevenue =
              (record.offline as StoreDailyData | undefined)?.revenue || 0;

            if (total <= 0) {
              return '-';
            }

            const extremes = summaryExtremes[key];
            let color = '';

            if (extremes) {
              if (extremes.maxIndices.has(index)) {
                color = '#ff4d4f'; // 红色 - 最大值
              } else if (extremes.minIndices.has(index)) {
                color = '#52c41a'; // 绿色 - 最小值
              }
            }

            const displayValue = format
              ? format(total)
              : `¥${total.toFixed(2)}`;

            return (
              <span
                style={{
                  color,
                  fontWeight: color ? 600 : 'normal',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {displayValue}
                <Tooltip
                  title={
                    <div>
                      <div>线上平台: ¥{onlineRevenue.toFixed(2)}</div>
                      <div>线下: ¥{offlineRevenue.toFixed(2)}</div>
                    </div>
                  }
                >
                  <QuestionCircleOutlined
                    style={{
                      color: color || '#8c8c8c',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  />
                </Tooltip>
              </span>
            );
          } else if (key === 'totalCustomerCount') {
            total = platforms.reduce((sum, platform) => {
              const data = record[platform] as StoreDailyData | undefined;
              return sum + (data?.customerCount || 0);
            }, 0);
          } else if (key === 'purchaseCost') {
            // 进货成本 - 只显示总金额，后面加问号显示各渠道详情
            const date = record.date as string;
            const purchaseData = purchaseDataByDate.get(date);
            const purchaseCost = purchaseData?.total || 0;

            if (purchaseCost <= 0) {
              return '-';
            }

            const extremes = summaryExtremes[key];
            let color = '';

            if (extremes) {
              if (extremes.maxIndices.has(index)) {
                color = '#ff4d4f'; // 红色 - 最大值
              } else if (extremes.minIndices.has(index)) {
                color = '#52c41a'; // 绿色 - 最小值
              }
            }

            const displayValue = format
              ? format(purchaseCost)
              : `¥${purchaseCost.toFixed(2)}`;

            return (
              <span
                style={{
                  color,
                  fontWeight: color ? 600 : 'normal',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {displayValue}
                {purchaseData &&
                  purchaseData.channels &&
                  Object.keys(purchaseData.channels).length > 0 && (
                    <Tooltip
                      title={
                        <div>
                          {Object.entries(purchaseData.channels).map(
                            ([channelName, amount]) => (
                              <div key={channelName}>
                                {channelName}: ￥{amount.toFixed(2)}
                              </div>
                            )
                          )}
                        </div>
                      }
                    >
                      <QuestionCircleOutlined
                        style={{
                          color: color || '#8c8c8c',
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      />
                    </Tooltip>
                  )}
              </span>
            );
          } else if (key === 'profit') {
            // 利润 = 营业收入 - 进货成本
            const revenue = platforms.reduce((sum, platform) => {
              const data = record[platform] as StoreDailyData | undefined;
              return sum + (data?.revenue || 0);
            }, 0);
            const date = record.date as string;
            const purchaseData = purchaseDataByDate.get(date);
            const purchaseCost = purchaseData?.total || 0;
            total = revenue - purchaseCost;

            // 利润处理
            const extremes = summaryExtremes[key];
            let color = '';

            if (extremes) {
              if (extremes.maxIndices.has(index)) {
                color = '#ff4d4f'; // 红色 - 最大值
              } else if (extremes.minIndices.has(index)) {
                color = '#52c41a'; // 绿色 - 最小值
              }
            }

            // 利润为负数时显示红色
            if (total < 0) {
              color = '#ff4d4f';
            }

            const displayValue = format
              ? format(total)
              : `¥${total.toFixed(2)}`;

            return (
              <span style={{ color, fontWeight: color ? 600 : 'normal' }}>
                {displayValue}
              </span>
            );
          }

          if (total <= 0) {
            return '-';
          }

          const extremes = summaryExtremes[key];
          let color = '';

          if (extremes) {
            // 判断是否为最大值或最小值
            if (extremes.maxIndices.has(index)) {
              color = '#ff4d4f'; // 红色 - 最大值
            } else if (extremes.minIndices.has(index)) {
              color = '#52c41a'; // 绿色 - 最小值
            }
          }

          const displayValue = format ? format(total) : total.toString();

          return (
            <span style={{ color, fontWeight: color ? 600 : 'normal' }}>
              {displayValue}
            </span>
          );
        },
      };
    };

    return [
      createSummaryCell('totalOrderCount', '订单总数', 120),
      createSummaryCell(
        'totalRevenue',
        '营业总额（元）',
        140,
        v => `¥${v.toFixed(2)}`
      ),
      createSummaryCell('totalCustomerCount', '顾客总数', 120),
      createSummaryCell(
        'purchaseCost',
        '进货成本（元）',
        140,
        v => `¥${v.toFixed(2)}`
      ),
      createSummaryCell('profit', '利润（元）', 140, v => `¥${v.toFixed(2)}`),
    ];
  }, [summaryExtremes, purchaseDataByDate]);

  // 周几映射
  const weekdayMap: Record<number, string> = {
    0: '周日',
    1: '周一',
    2: '周二',
    3: '周三',
    4: '周四',
    5: '周五',
    6: '周六',
  };

  // 表格列定义
  const columns: ColumnsType<Record<string, unknown>> = [
    {
      title: '日期',
      dataIndex: 'date',
      key: 'date',
      width: 160,
      fixed: 'left',
      render: (date: string) => {
        const dateObj = dayjs(date);
        const weekday = weekdayMap[dateObj.day()];
        return `${dateObj.format('YYYY-MM-DD')}（${weekday}）`;
      },
    },
    createPlatformColumns('meituan', PLATFORM_NAMES.meituan),
    createPlatformColumns('elem', PLATFORM_NAMES.elem),
    createPlatformColumns('jingdong', PLATFORM_NAMES.jingdong),
    createPlatformColumns('offline', PLATFORM_NAMES.offline),
    ...dailySummaryColumns,
  ];

  // 平台颜色映射
  const platformColors: Record<Platform, string> = {
    meituan: '#ffc107', // 黄色
    elem: '#1890ff', // 蓝色
    jingdong: '#ff4d4f', // 红色
    offline: '#8c8c8c', // 灰色
    all: '#722ed1', // 紫色（全部平台，备用）
  };

  // 准备图表数据
  const chartOption = useMemo(() => {
    if (filteredData.length === 0) return null;

    // 按日期和平台分组
    const datePlatformMap = new Map<string, Map<Platform, StoreDailyData>>();

    filteredData.forEach(item => {
      if (!datePlatformMap.has(item.date)) {
        datePlatformMap.set(item.date, new Map());
      }
      datePlatformMap.get(item.date)!.set(item.platform, item);
    });

    const dates = Array.from(datePlatformMap.keys()).sort();
    const platforms = Array.from(
      new Set(filteredData.map(item => item.platform))
    );

    const series = platforms.map(platform => {
      const platformName =
        filteredData.find(d => d.platform === platform)?.platformName ||
        PLATFORM_NAMES[platform];
      return {
        name: platformName,
        type: 'line' as const,
        data: dates.map(date => {
          const platformData = datePlatformMap.get(date)?.get(platform);
          return platformData ? platformData.revenue : 0;
        }),
        smooth: true,
        itemStyle: {
          color: platformColors[platform] || '#722ed1',
        },
        lineStyle: {
          color: platformColors[platform] || '#722ed1',
        },
      };
    });

    return {
      title: {
        text: '营业收入趋势',
        left: 'center',
      },
      tooltip: {
        trigger: 'axis' as const,
        formatter: (params: unknown) => {
          const paramsArray = params as Array<{
            axisValue: string;
            seriesName: string;
            value: number;
          }>;
          let result = `${paramsArray[0]?.axisValue || ''}<br/>`;
          paramsArray.forEach(param => {
            result += `${param.seriesName}: ¥${param.value.toFixed(2)}<br/>`;
          });
          return result;
        },
      },
      legend: {
        data: platforms.map(
          p => data.find(d => d.platform === p)?.platformName || p
        ),
        top: 30,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category' as const,
        boundaryGap: false,
        data: dates,
      },
      yAxis: {
        type: 'value' as const,
        axisLabel: {
          formatter: (value: number) => `¥${value.toFixed(0)}`,
        },
      },
      series,
    };
  }, [filteredData]);

  // 订单数图表
  const orderChartOption = useMemo(() => {
    if (filteredData.length === 0) return null;

    const datePlatformMap = new Map<string, Map<Platform, StoreDailyData>>();

    filteredData.forEach(item => {
      if (!datePlatformMap.has(item.date)) {
        datePlatformMap.set(item.date, new Map());
      }
      datePlatformMap.get(item.date)!.set(item.platform, item);
    });

    const dates = Array.from(datePlatformMap.keys()).sort();
    const platforms = Array.from(
      new Set(filteredData.map(item => item.platform))
    );

    const series = platforms.map(platform => {
      const platformName =
        filteredData.find(d => d.platform === platform)?.platformName ||
        PLATFORM_NAMES[platform];
      return {
        name: platformName,
        type: 'bar' as const,
        data: dates.map(date => {
          const platformData = datePlatformMap.get(date)?.get(platform);
          return platformData ? platformData.orderCount : 0;
        }),
        itemStyle: {
          color: platformColors[platform] || '#722ed1',
        },
      };
    });

    return {
      title: {
        text: '订单数趋势',
        left: 'center',
      },
      tooltip: {
        trigger: 'axis' as const,
      },
      legend: {
        data: platforms.map(
          p =>
            filteredData.find(d => d.platform === p)?.platformName ||
            PLATFORM_NAMES[p]
        ),
        top: 30,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category' as const,
        data: dates,
      },
      yAxis: {
        type: 'value' as const,
      },
      series,
    };
  }, [filteredData]);

  // 进货统计图表
  const purchaseChartOption = useMemo(() => {
    if (purchaseDataByDate.size === 0) return null;

    // 获取所有日期并排序
    const dates = Array.from(purchaseDataByDate.keys()).sort();

    // 收集所有渠道名称
    const channelNamesSet = new Set<string>();
    purchaseDataByDate.forEach(purchaseData => {
      if (purchaseData.channels) {
        Object.keys(purchaseData.channels).forEach(channelName => {
          channelNamesSet.add(channelName);
        });
      }
    });

    const channelNames = Array.from(channelNamesSet);

    // 如果没有渠道数据，返回 null
    if (channelNames.length === 0) return null;

    // 渠道颜色映射
    const channelColors: Record<string, string> = {
      紫燕: '#2bc155',
      快驴: '#1890ff',
      线下: '#8c8c8c',
    };

    // 为每个渠道创建系列
    const series = channelNames.map(channelName => ({
      name: channelName,
      type: 'line' as const,
      data: dates.map(date => {
        const purchaseData = purchaseDataByDate.get(date);
        return purchaseData?.channels?.[channelName] || 0;
      }),
      smooth: true,
      itemStyle: {
        color: channelColors[channelName] || '#722ed1',
      },
      lineStyle: {
        color: channelColors[channelName] || '#722ed1',
      },
    }));

    return {
      title: {
        text: '进货统计',
        left: 'center',
      },
      tooltip: {
        trigger: 'axis' as const,
        formatter: (params: unknown) => {
          const paramsArray = params as Array<{
            axisValue: string;
            seriesName: string;
            value: number;
          }>;
          let result = `${paramsArray[0]?.axisValue || ''}<br/>`;
          paramsArray.forEach(param => {
            result += `${param.seriesName}: ¥${param.value.toFixed(2)}<br/>`;
          });
          return result;
        },
      },
      legend: {
        data: channelNames,
        top: 30,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category' as const,
        boundaryGap: false,
        data: dates,
      },
      yAxis: {
        type: 'value' as const,
        axisLabel: {
          formatter: (value: number) => `¥${value.toFixed(0)}`,
        },
      },
      series,
    };
  }, [purchaseDataByDate]);

  return (
    <div>
      <style>{`
        .table-row-zebra {
          background-color: #fafafa !important;
        }
        .table-row-zebra:hover {
          background-color: #f0f0f0 !important;
        }
        /* 为每个平台组的最后一列添加分割线 */
        .ant-table-thead > tr > th[data-column-key*="_avgOrderValue"],
        .ant-table-tbody > tr > td[data-column-key*="_avgOrderValue"] {
          border-right: 2px solid #bfbfbf !important;
        }
      `}</style>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24 }}>
        <h1
          style={{ margin: 0, fontSize: 24, fontWeight: 600, color: '#262626' }}
        >
          门店数据分析
        </h1>
        <p style={{ margin: '8px 0 0 0', color: '#8c8c8c', fontSize: 14 }}>
          查看门店每日营业状况，支持多平台数据对比分析
        </p>
      </div>

      {/* 筛选器卡片 */}
      <Card
        title={
          <span style={{ fontSize: 18, fontWeight: 600, color: '#262626' }}>
            查询条件
          </span>
        }
        style={{
          marginBottom: 24,
          borderRadius: 12,
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          border: '1px solid #f0f0f0',
        }}
        bodyStyle={{ padding: '24px' }}
      >
        <Form
          layout="inline"
          style={{ marginBottom: 0 }}
          wrapperCol={{ style: { marginBottom: 0 } }}
        >
          <Form.Item
            label={
              <span style={{ fontWeight: 500, fontSize: 14, color: '#595959' }}>
                门店
              </span>
            }
            style={{ marginBottom: 20, marginRight: 24 }}
          >
            <Select
              value={storeId}
              onChange={value => setStoreId(value)}
              placeholder="请选择门店"
              style={{ width: 200 }}
              loading={loadingStores}
              showSearch
              allowClear
              filterOption={(input, option) =>
                (option?.label ?? '')
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
              options={stores.map(store => ({
                value: store.storeCode || store._id || '',
                label: `${store.storeName}${store.storeCode ? ` (${store.storeCode})` : ''}`,
              }))}
            />
          </Form.Item>

          <Form.Item
            label={
              <span style={{ fontWeight: 500, fontSize: 14, color: '#595959' }}>
                平台筛选
              </span>
            }
            style={{ marginBottom: 20, marginRight: 24 }}
          >
            <Select
              value={platform}
              onChange={value => {
                setPlatform(value);
              }}
              style={{ width: 140 }}
            >
              {PLATFORM_OPTIONS.map(opt => (
                <Option key={opt.value} value={opt.value}>
                  {opt.label}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label={
              <span style={{ fontWeight: 500, fontSize: 14, color: '#595959' }}>
                快捷时间
              </span>
            }
            style={{ marginBottom: 20, marginRight: 24 }}
          >
            <Select
              value={quickRange}
              onChange={handleQuickRangeChange}
              style={{ width: 140 }}
              disabled={monthPicker !== null}
            >
              {QUICK_DATE_OPTIONS.map(opt => (
                <Option key={opt.value} value={opt.value}>
                  {opt.label}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label={
              <span style={{ fontWeight: 500, fontSize: 14, color: '#595959' }}>
                日期范围
              </span>
            }
            style={{ marginBottom: 20, marginRight: 24 }}
          >
            <RangePicker
              value={dateRangePicker}
              onChange={handleDateRangeChange}
              format="YYYY-MM-DD"
              disabled={
                monthPicker !== null ||
                (quickRange !== 'custom' && quickRange !== undefined)
              }
              style={{ width: 240 }}
            />
          </Form.Item>

          <Form.Item
            label={
              <span style={{ fontWeight: 500, fontSize: 14, color: '#595959' }}>
                按月查询
              </span>
            }
            style={{ marginBottom: 20, marginRight: 24 }}
          >
            <DatePicker
              picker="month"
              value={monthPicker}
              onChange={handleMonthChange}
              format="YYYY-MM"
              placeholder="选择月份"
              style={{ width: 160 }}
              allowClear
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginLeft: 'auto' }}>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={() => handleQuery()}
              loading={loading}
              size="large"
              style={{
                height: 40,
                borderRadius: 8,
                fontWeight: 500,
                minWidth: 120,
                boxShadow: '0 2px 8px rgba(24, 144, 255, 0.3)',
              }}
            >
              刷新数据
            </Button>
          </Form.Item>
        </Form>
      </Card>

      {/* 汇总统计卡片 - 四个维度同一行展示，自适应宽度 */}
      {summary && (
        <div
          style={{
            marginBottom: 24,
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '20px',
            width: '100%',
          }}
        >
          {/* 营业收入维度 */}
          <Card
            title={
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: 'rgba(255,255,255,0.95)',
                }}
              >
                营业收入
              </span>
            }
            style={{
              borderRadius: 12,
              boxShadow: '0 6px 20px rgba(102, 126, 234, 0.3)',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              border: 'none',
              flex: '1 1 0',
              minWidth: '240px',
              maxWidth: 'none',
              transition: 'all 0.3s ease',
              cursor: 'pointer',
            }}
            bodyStyle={{ padding: '24px 20px' }}
            hoverable
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow =
                '0 8px 24px rgba(102, 126, 234, 0.4)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow =
                '0 6px 20px rgba(102, 126, 234, 0.3)';
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14 }}
                    >
                      总营业收入
                    </span>
                  }
                  value={summary.totalRevenue}
                  precision={2}
                  prefix="￥"
                  valueStyle={{ color: '#fff', fontSize: 20, fontWeight: 600 }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      外卖营业收入
                    </span>
                  }
                  value={deliverySummary.totalRevenue}
                  precision={2}
                  prefix="￥"
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      线下营业收入
                    </span>
                  }
                  value={offlineSummary.totalRevenue}
                  precision={2}
                  prefix="￥"
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
            </div>
          </Card>

          {/* 单量维度 */}
          <Card
            title={
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: 'rgba(255,255,255,0.95)',
                }}
              >
                单量
              </span>
            }
            style={{
              borderRadius: 12,
              boxShadow: '0 6px 20px rgba(240, 147, 251, 0.3)',
              background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
              border: 'none',
              flex: '1 1 0',
              minWidth: '240px',
              maxWidth: 'none',
              transition: 'all 0.3s ease',
              cursor: 'pointer',
            }}
            bodyStyle={{ padding: '24px 20px' }}
            hoverable
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow =
                '0 8px 24px rgba(240, 147, 251, 0.4)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow =
                '0 6px 20px rgba(240, 147, 251, 0.3)';
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14 }}
                    >
                      总订单数
                    </span>
                  }
                  value={summary.totalOrders}
                  prefix={
                    <ShoppingCartOutlined
                      style={{ color: 'rgba(255,255,255,0.9)' }}
                    />
                  }
                  valueStyle={{ color: '#fff', fontSize: 20, fontWeight: 600 }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      外卖订单数
                    </span>
                  }
                  value={deliverySummary.totalOrders}
                  prefix={
                    <ShoppingCartOutlined
                      style={{ color: 'rgba(255,255,255,0.85)' }}
                    />
                  }
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      线下订单数
                    </span>
                  }
                  value={offlineSummary.totalOrders}
                  prefix={
                    <ShoppingCartOutlined
                      style={{ color: 'rgba(255,255,255,0.85)' }}
                    />
                  }
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
            </div>
          </Card>

          {/* 顾客人数维度 */}
          <Card
            title={
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: 'rgba(255,255,255,0.95)',
                }}
              >
                顾客人数
              </span>
            }
            style={{
              borderRadius: 12,
              boxShadow: '0 6px 20px rgba(79, 172, 254, 0.3)',
              background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
              border: 'none',
              flex: '1 1 0',
              minWidth: '240px',
              maxWidth: 'none',
              transition: 'all 0.3s ease',
              cursor: 'pointer',
            }}
            bodyStyle={{ padding: '24px 20px' }}
            hoverable
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow =
                '0 8px 24px rgba(79, 172, 254, 0.4)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow =
                '0 6px 20px rgba(79, 172, 254, 0.3)';
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14 }}
                    >
                      总顾客数
                    </span>
                  }
                  value={summary.totalCustomers}
                  prefix={
                    <ShoppingCartOutlined
                      style={{ color: 'rgba(255,255,255,0.9)' }}
                    />
                  }
                  valueStyle={{ color: '#fff', fontSize: 20, fontWeight: 600 }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      外卖顾客数
                    </span>
                  }
                  value={deliverySummary.totalCustomers}
                  prefix={
                    <ShoppingCartOutlined
                      style={{ color: 'rgba(255,255,255,0.85)' }}
                    />
                  }
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      线下顾客数
                    </span>
                  }
                  value={offlineSummary.totalCustomers}
                  prefix={
                    <ShoppingCartOutlined
                      style={{ color: 'rgba(255,255,255,0.85)' }}
                    />
                  }
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
            </div>
          </Card>

          {/* 客单价维度 */}
          <Card
            title={
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: 'rgba(255,255,255,0.95)',
                }}
              >
                客单价
              </span>
            }
            style={{
              borderRadius: 12,
              boxShadow: '0 6px 20px rgba(250, 112, 154, 0.3)',
              background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
              border: 'none',
              flex: '1 1 0',
              minWidth: '240px',
              maxWidth: 'none',
              transition: 'all 0.3s ease',
              cursor: 'pointer',
            }}
            bodyStyle={{ padding: '24px 20px' }}
            hoverable
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow =
                '0 8px 24px rgba(250, 112, 154, 0.4)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow =
                '0 6px 20px rgba(250, 112, 154, 0.3)';
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14 }}
                    >
                      总平均客单价
                    </span>
                  }
                  value={summary.avgOrderValue}
                  precision={2}
                  prefix="￥"
                  valueStyle={{ color: '#fff', fontSize: 20, fontWeight: 600 }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      外卖平均客单价
                    </span>
                  }
                  value={deliverySummary.avgOrderValue}
                  precision={2}
                  prefix="￥"
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      线下平均客单价
                    </span>
                  }
                  value={offlineSummary.avgOrderValue}
                  precision={2}
                  prefix="￥"
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
            </div>
          </Card>

          {/* 进货成本维度 */}
          <Card
            title={
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: 'rgba(255,255,255,0.95)',
                }}
              >
                进货成本
              </span>
            }
            style={{
              borderRadius: 12,
              boxShadow: '0 6px 20px rgba(43, 193, 85, 0.3)',
              background: 'linear-gradient(135deg, #2bc155 0%, #0ba360 100%)',
              border: 'none',
              flex: '1 1 0',
              minWidth: '240px',
              maxWidth: 'none',
              transition: 'all 0.3s ease',
              cursor: 'pointer',
            }}
            bodyStyle={{ padding: '24px 20px' }}
            hoverable
            onMouseEnter={e => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow =
                '0 8px 24px rgba(43, 193, 85, 0.4)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow =
                '0 6px 20px rgba(43, 193, 85, 0.3)';
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14 }}
                    >
                      总进货成本
                    </span>
                  }
                  value={purchaseSummary.total}
                  precision={2}
                  prefix="￥"
                  valueStyle={{ color: '#fff', fontSize: 20, fontWeight: 600 }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      紫燕
                    </span>
                  }
                  value={purchaseSummary.ziyan}
                  precision={2}
                  prefix="￥"
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      快驴
                    </span>
                  }
                  value={purchaseSummary.kuaile}
                  precision={2}
                  prefix="￥"
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
              <div style={{ flex: '1 1 0', minWidth: '120px' }}>
                <Statistic
                  title={
                    <span
                      style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}
                    >
                      线下
                    </span>
                  }
                  value={purchaseSummary.offline}
                  precision={2}
                  prefix="￥"
                  valueStyle={{
                    color: 'rgba(255,255,255,0.95)',
                    fontSize: 18,
                    fontWeight: 500,
                  }}
                />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* 图表展示 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <Card
            title={
              <span style={{ fontSize: 16, fontWeight: 600 }}>
                营业收入趋势
              </span>
            }
            style={{
              borderRadius: 8,
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              height: '100%',
            }}
            bodyStyle={{ padding: '20px' }}
          >
            {chartOption ? (
              <ReactECharts
                option={chartOption}
                style={{ height: 400 }}
                opts={{ renderer: 'svg' }}
              />
            ) : (
              <div
                style={{
                  height: 400,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#8c8c8c',
                }}
              >
                暂无数据
              </div>
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card
            title={
              <span style={{ fontSize: 16, fontWeight: 600 }}>订单数趋势</span>
            }
            style={{
              borderRadius: 8,
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              height: '100%',
            }}
            bodyStyle={{ padding: '20px' }}
          >
            {orderChartOption ? (
              <ReactECharts
                option={orderChartOption}
                style={{ height: 400 }}
                opts={{ renderer: 'svg' }}
              />
            ) : (
              <div
                style={{
                  height: 400,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#8c8c8c',
                }}
              >
                暂无数据
              </div>
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card
            title={
              <span style={{ fontSize: 16, fontWeight: 600 }}>进货统计</span>
            }
            style={{
              borderRadius: 8,
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              height: '100%',
            }}
            bodyStyle={{ padding: '20px' }}
          >
            {purchaseChartOption ? (
              <ReactECharts
                option={purchaseChartOption}
                style={{ height: 400 }}
                opts={{ renderer: 'svg' }}
              />
            ) : (
              <div
                style={{
                  height: 400,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#8c8c8c',
                }}
              >
                暂无数据
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* 数据表格 */}
      <Card
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>详细数据</span>}
        style={{
          borderRadius: 8,
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        }}
        bodyStyle={{ padding: '20px' }}
      >
        <Table
          columns={columns}
          dataSource={groupedData}
          loading={loading}
          rowKey={record => (record as { date: string }).date}
          scroll={{ x: 2000 }}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showTotal: total => `共 ${total} 条记录`,
            pageSizeOptions: ['10', '20', '50', '100'],
            style: { marginTop: 16 },
          }}
          size="middle"
          bordered
          rowClassName={(_record, index) => {
            // 斑马纹：偶数行使用浅灰色背景
            return index % 2 === 1 ? 'table-row-zebra' : '';
          }}
          summary={() => {
            // 计算合计数据（所有平台）
            const totalRevenue = filteredData.reduce(
              (sum, record) => sum + record.revenue,
              0
            );
            const totalOrderCount = filteredData.reduce(
              (sum, record) => sum + record.orderCount,
              0
            );
            const totalCustomerCount = filteredData.reduce(
              (sum, record) => sum + record.customerCount,
              0
            );
            const totalPurchaseCost = purchaseSummary.total;
            const totalProfit = totalRevenue - totalPurchaseCost;

            // 按平台计算合计
            const platformTotals = {
              meituan: { revenue: 0, orderCount: 0, customerCount: 0 },
              elem: { revenue: 0, orderCount: 0, customerCount: 0 },
              jingdong: { revenue: 0, orderCount: 0, customerCount: 0 },
              offline: { revenue: 0, orderCount: 0, customerCount: 0 },
            };

            filteredData.forEach(record => {
              const platform = record.platform;
              // 只处理有效的平台，排除 'all'
              if (
                platform !== 'all' &&
                platformTotals[platform as keyof typeof platformTotals]
              ) {
                const totals =
                  platformTotals[platform as keyof typeof platformTotals];
                totals.revenue += record.revenue;
                totals.orderCount += record.orderCount;
                totals.customerCount += record.customerCount;
              }
            });

            const renderPlatformSummary = (
              platform: 'meituan' | 'elem' | 'jingdong' | 'offline'
            ) => {
              const totals = platformTotals[platform];
              const avgValue =
                totals.orderCount > 0 ? totals.revenue / totals.orderCount : 0;
              return (
                <>
                  <Table.Summary.Cell index={0} align="right">
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#1890ff',
                      }}
                    >
                      {totals.orderCount}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#1890ff',
                      }}
                    >
                      ¥{totals.revenue.toFixed(2)}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#1890ff',
                      }}
                    >
                      {totals.customerCount}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#1890ff',
                      }}
                    >
                      ¥{avgValue.toFixed(2)}
                    </span>
                  </Table.Summary.Cell>
                </>
              );
            };

            // 计算汇总列的极值（用于标红标绿）
            const summaryValues = {
              totalOrderCount: groupedData.map(record => {
                const platforms: Array<
                  'meituan' | 'elem' | 'jingdong' | 'offline'
                > = ['meituan', 'elem', 'jingdong', 'offline'];
                return platforms.reduce((sum, platform) => {
                  const data = record[platform] as StoreDailyData | undefined;
                  return sum + (data?.orderCount || 0);
                }, 0);
              }),
              totalRevenue: groupedData.map(record => {
                const platforms: Array<
                  'meituan' | 'elem' | 'jingdong' | 'offline'
                > = ['meituan', 'elem', 'jingdong', 'offline'];
                return platforms.reduce((sum, platform) => {
                  const data = record[platform] as StoreDailyData | undefined;
                  return sum + (data?.revenue || 0);
                }, 0);
              }),
              totalCustomerCount: groupedData.map(record => {
                const platforms: Array<
                  'meituan' | 'elem' | 'jingdong' | 'offline'
                > = ['meituan', 'elem', 'jingdong', 'offline'];
                return platforms.reduce((sum, platform) => {
                  const data = record[platform] as StoreDailyData | undefined;
                  return sum + (data?.customerCount || 0);
                }, 0);
              }),
            };

            const getSummaryColor = (
              key: 'totalOrderCount' | 'totalRevenue' | 'totalCustomerCount',
              value: number
            ) => {
              const values = summaryValues[key].filter(v => v > 0);
              if (values.length === 0) return '';
              const maxValue = Math.max(...values);
              const minValue = Math.min(...values);
              if (Math.abs(value - maxValue) < 0.01) {
                return '#ff4d4f'; // 红色 - 最大值
              } else if (Math.abs(value - minValue) < 0.01) {
                return '#52c41a'; // 绿色 - 最小值
              }
              return '';
            };

            return (
              <Table.Summary>
                <Table.Summary.Row
                  style={{ background: '#fafafa', fontWeight: 600 }}
                >
                  <Table.Summary.Cell index={0} align="center">
                    <span style={{ fontSize: 14, fontWeight: 600 }}>合计</span>
                  </Table.Summary.Cell>
                  {renderPlatformSummary('meituan')}
                  {renderPlatformSummary('elem')}
                  {renderPlatformSummary('jingdong')}
                  {renderPlatformSummary('offline')}
                  {/* 汇总列合计 */}
                  <Table.Summary.Cell align="right" index={1}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color:
                          getSummaryColor('totalOrderCount', totalOrderCount) ||
                          '#ff4d4f',
                      }}
                    >
                      {totalOrderCount}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell align="right" index={2}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color:
                          getSummaryColor('totalRevenue', totalRevenue) ||
                          '#ff4d4f',
                      }}
                    >
                      ¥{totalRevenue.toFixed(2)}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell align="right" index={3}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color:
                          getSummaryColor(
                            'totalCustomerCount',
                            totalCustomerCount
                          ) || '#ff4d4f',
                      }}
                    >
                      {totalCustomerCount}
                    </span>
                  </Table.Summary.Cell>
                  {/* 进货成本 */}
                  <Table.Summary.Cell align="right" index={4}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#ff4d4f',
                      }}
                    >
                      ¥{totalPurchaseCost.toFixed(2)}
                    </span>
                  </Table.Summary.Cell>
                  {/* 利润 */}
                  <Table.Summary.Cell align="right" index={5}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: totalProfit < 0 ? '#ff4d4f' : '#52c41a',
                      }}
                    >
                      ¥{totalProfit.toFixed(2)}
                    </span>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            );
          }}
        />
      </Card>
    </div>
  );
};

export default StoreDaily;
