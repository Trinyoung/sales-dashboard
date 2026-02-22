// 订单分析页面

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Card,
  Row,
  Col,
  Select,
  DatePicker,
  Button,
  Table,
  Statistic,
  message,
  Tabs,
  Modal,
  Descriptions,
  Space,
  Tag,
  Divider,
  Typography,
  Spin,
} from 'antd';
import {
  ReloadOutlined,
  ShoppingCartOutlined,
  ClockCircleOutlined,
  BarChartOutlined,
  EyeOutlined,
  EnvironmentOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import ReactECharts from 'echarts-for-react';
import orderService from './service';
import {
  Platform,
  PLATFORM_NAMES,
  PLATFORM_CONFIG,
  OrderQueryParams,
  OrderStatsParams,
  Order,
  DayOfWeekStats,
  HourStats,
  // PlatformStats,
  DAY_NAMES,
  getHourRange,
  RawOrder,
  RawStatsItem,
  // RawPlatformStatsItem,
  ApiError,
  OrderItem,
} from './models';
import type { ColumnsType } from 'antd/es/table';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { TabPane } = Tabs;
const { Text } = Typography;

// 平台选项
const PLATFORM_OPTIONS: Array<{ label: string; value: Platform }> = [
  { label: '全部平台', value: 'all' },
  { label: PLATFORM_NAMES.meituan, value: 'meituan' },
  { label: PLATFORM_NAMES.eleme, value: 'eleme' },
  { label: PLATFORM_NAMES.jd, value: 'jd' },
  // { label: PLATFORM_NAMES.taobao, value: 'taobao' },
];

const OrderAnalysis: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [dayOfWeekStats, setDayOfWeekStats] = useState<DayOfWeekStats[]>([]);
  const [hourStats, setHourStats] = useState<HourStats[]>([]);
  // const [platformStats, setPlatformStats] = useState<PlatformStats[]>([]);
  const [summaryData, setSummaryData] = useState<{
    totalCount: number;
    totalAmount: number;
    totalActualAmount: number;
    platformCounts?: Record<
      string,
      {
        count: number;
        amount: number;
        actualAmount: number;
      }
    >;
  } | null>(null);

  const [platform, setPlatform] = useState<Platform>('all');
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
    dayjs().subtract(30, 'day'),
    dayjs(),
  ]);

  // 订单详情 Modal 状态
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // 获取订单列表
  const fetchOrders = useCallback(async () => {
    if (!dateRange[0] || !dateRange[1]) {
      return;
    }

    setLoading(true);
    try {
      const params: OrderQueryParams = {
        platform: platform === 'all' ? undefined : platform,
        startDate: dateRange[0].format('YYYY-MM-DD'),
        endDate: dateRange[1].format('YYYY-MM-DD'),
        page,
        pageSize,
      };
      const response = await orderService.queryOrders(params);
      console.log('订单列表响应:', response);
      console.log('订单列表响应类型:', typeof response);
      console.log('订单列表响应是否为数组:', Array.isArray(response));

      // 处理不同的响应格式
      let orderList: RawOrder[] = [];
      let orderTotal = 0;
      let currentPage = page;
      let currentPageSize = pageSize;

      if (Array.isArray(response)) {
        // 如果直接返回数组
        console.log('响应是数组，长度:', response.length);
        orderList = response;
        orderTotal = response.length;
      } else if (response && typeof response === 'object') {
        console.log('响应是对象，keys:', Object.keys(response));

        // 优先处理新格式: { orders: [], pagination: { page, pageSize, total, totalPages, platformCounts } }
        if (response.orders && Array.isArray(response.orders)) {
          orderList = response.orders;
          if (response.pagination) {
            const pagination = response.pagination;
            orderTotal = parseInt(String(pagination.total)) || orderList.length;
            currentPage = parseInt(String(pagination.page)) || page;
            currentPageSize = parseInt(String(pagination.pageSize)) || pageSize;
            console.log('从pagination中提取分页信息:', {
              total: orderTotal,
              page: currentPage,
              pageSize: currentPageSize,
            });
          } else {
            orderTotal = orderList.length;
          }
        } else if (response.success && response.data) {
          // 处理 { success: true, data: { result: [], total: number } } 格式
          const data = response.data;
          console.log('data keys:', Object.keys(data));

          // 检查是否有 pagination
          if (data.pagination) {
            orderList =
              data.orders || data.result || data.list || data.records || [];
            const pagination = data.pagination;
            orderTotal =
              parseInt(String(pagination.total)) ||
              data.total ||
              orderList.length;
            currentPage = parseInt(String(pagination.page)) || page;
            currentPageSize = parseInt(String(pagination.pageSize)) || pageSize;
          } else {
            orderList =
              data.result || data.list || data.records || data.orders || [];
            orderTotal = data.total || data.count || orderList.length;
          }
          console.log('从data中提取的订单列表长度:', orderList.length);
        } else {
          // 尝试多种可能的字段名
          const dataArray =
            response.orders ||
            response.result ||
            response.data ||
            response.list ||
            response.records ||
            [];
          console.log(
            '尝试从response直接提取，dataArray类型:',
            Array.isArray(dataArray),
            '长度:',
            Array.isArray(dataArray) ? dataArray.length : 'N/A'
          );
          if (Array.isArray(dataArray)) {
            orderList = dataArray;
            // 检查是否有 pagination
            if (response.pagination) {
              const pagination = response.pagination;
              orderTotal =
                parseInt(String(pagination.total)) ||
                response.total ||
                dataArray.length;
              currentPage = parseInt(String(pagination.page)) || page;
              currentPageSize =
                parseInt(String(pagination.pageSize)) || pageSize;
            } else {
              orderTotal = response.total || response.count || dataArray.length;
            }
          }
        }
      }

      console.log('最终提取的订单列表长度:', orderList.length);
      console.log('最终提取的订单总数:', orderTotal);
      console.log('分页信息:', {
        page: currentPage,
        pageSize: currentPageSize,
        total: orderTotal,
      });

      // 同步分页状态（如果接口返回的分页信息与当前状态不一致）
      if (currentPage !== page) {
        setPage(currentPage);
      }
      if (currentPageSize !== pageSize) {
        setPageSize(currentPageSize);
      }

      // 数据标准化：统一字段名，确保每个订单都有必要的字段
      console.log('开始数据标准化，原始订单数量:', orderList.length);
      const normalizedOrders: Order[] = orderList.map(
        (order: RawOrder, index: number) => {
          // 统一ID字段
          const id =
            order._id ||
            order.id ||
            order.orderId ||
            order.order_id ||
            `order-${page}-${index}`;

          // 统一平台字段（支持platform直接是中文名称的情况）
          let platformValue =
            order.platform || order.platform_type || 'unknown';
          let platformName = order.platformName || order.platform_name;

          // 如果platform直接是中文名称（如"饿了么"），直接使用
          if (
            platformValue &&
            typeof platformValue === 'string' &&
            ![
              'meituan',
              'eleme',
              'elem',
              'jd',
              'jingdong',
              'taobao',
              'all',
            ].includes(platformValue)
          ) {
            platformName = platformValue;
            // 尝试反向映射中文名称到平台代码
            const platformMap: Record<string, Platform | string> = {
              美团: 'meituan',
              饿了么: 'eleme',
              京东: 'jd',
              淘宝: 'taobao',
            };
            platformValue = platformMap[platformValue] || platformValue;
          } else {
            platformName =
              platformName ||
              PLATFORM_NAMES[platformValue as Platform] ||
              platformValue;
          }

          // 统一订单号
          const orderNo =
            order.orderNo ||
            order.order_no ||
            order.orderNumber ||
            order.order_number ||
            order.orderId ||
            order.order_id ||
            '-';

          // 统一金额字段（可能以分为单位，需要转换为元）
          // 注意：根据新数据结构，可能没有订单金额字段，只有paymentAmount
          let amount =
            order.amount ||
            order.totalAmount ||
            order.total_amount ||
            order.price ||
            order.orderAmount ||
            order.order_amount ||
            0;
          if (typeof amount === 'string') {
            amount = parseFloat(amount) || 0;
          }
          if (typeof amount === 'number' && amount > 10000) {
            // 如果金额很大，可能是以分为单位，转换为元
            amount = amount / 100;
          }

          // 统一时间字段（优先使用orderTime）
          const createTime =
            order.orderTime ||
            order.order_time ||
            order.createTime ||
            order.create_time ||
            order.createdAt ||
            order.created_at ||
            '';

          // 统一状态字段（支持status是字符串的情况，如"VALID"）
          const status =
            order.status || order.orderStatus || order.order_status || '';
          let statusName =
            order.statusName ||
            order.status_name ||
            order.statusText ||
            order.status_text;
          // 如果status是字符串且没有statusName，直接使用status
          if (!statusName && status && typeof status === 'string') {
            statusName = status;
          } else if (!statusName && status !== undefined && status !== null) {
            statusName = `状态${status}`;
          }

          // 统一配送时长（可能是秒，需要转换为分钟）
          let deliveryTime =
            order.deliveryTime ||
            order.delivery_time ||
            order.deliveryDuration ||
            order.delivery_duration ||
            0;
          if (typeof deliveryTime === 'string') {
            deliveryTime = parseFloat(deliveryTime) || 0;
          }
          if (typeof deliveryTime === 'number' && deliveryTime > 1000) {
            // 如果数值很大，可能是以秒为单位，转换为分钟
            deliveryTime = Math.round(deliveryTime / 60);
          }

          // 统一实收金额字段（paymentAmount 是支付金额/实收金额）
          let actualAmount =
            order.paymentAmount ||
            order.actualAmount ||
            order.actual_amount ||
            order.paidAmount ||
            order.paid_amount ||
            amount;
          if (typeof actualAmount === 'string') {
            actualAmount = parseFloat(actualAmount) || amount;
          }
          if (typeof actualAmount === 'number' && actualAmount > 10000) {
            actualAmount = actualAmount / 100;
          }

          // 预期收入
          let expectedIncome =
            order.expectedIncome || order.expected_income || 0;
          if (typeof expectedIncome === 'string') {
            expectedIncome = parseFloat(expectedIncome) || 0;
          }
          if (typeof expectedIncome === 'number' && expectedIncome > 10000) {
            expectedIncome = expectedIncome / 100;
          }

          // 优惠金额
          let discountedAmount =
            order.discountedAmount || order.discounted_amount || 0;
          if (typeof discountedAmount === 'string') {
            discountedAmount = parseFloat(discountedAmount) || 0;
          }
          if (
            typeof discountedAmount === 'number' &&
            discountedAmount > 10000
          ) {
            discountedAmount = discountedAmount / 100;
          }

          // 配送费
          let deliveryFee = order.deliveryFee || order.delivery_fee || 0;
          if (typeof deliveryFee === 'string') {
            deliveryFee = parseFloat(deliveryFee) || 0;
          }
          if (typeof deliveryFee === 'number' && deliveryFee > 10000) {
            deliveryFee = deliveryFee / 100;
          }

          // 商品信息（products 字段）
          const products = order.products || order.items || order.goods || '';

          return {
            _id: id,
            id: id,
            orderId: id,
            orderNo: orderNo,
            platform: platformValue,
            platformName: platformName || order.platform, // 如果platform直接是中文名称，使用它
            shopId: order.shopId || order.shop_id || '',
            shopName:
              order.shopName ||
              order.shop_name ||
              order.storeName ||
              order.store_name ||
              '',
            status: status,
            statusName: statusName || order.status, // 如果status是字符串，直接使用
            createTime: createTime,
            confirmTime:
              order.confirmTime ||
              order.confirm_time ||
              order.confirmedAt ||
              '',
            completeTime:
              order.completeTime ||
              order.complete_time ||
              order.completedAt ||
              '',
            deliveryTime: deliveryTime,
            amount: amount,
            actualAmount: actualAmount,
            expectedIncome: expectedIncome,
            discountedAmount: discountedAmount,
            deliveryFee: deliveryFee,
            products: products,
            items: order.items || order.goods || [],
            address:
              order.address ||
              order.deliveryAddress ||
              order.delivery_address ||
              '',
            customerName:
              order.customerName ||
              order.customer_name ||
              order.userName ||
              order.user_name ||
              '',
            // 保留原始数据
            ...order,
          } as Order;
        }
      );

      console.log('标准化后的订单列表长度:', normalizedOrders.length);
      console.log('标准化后的订单列表示例:', normalizedOrders[0]);
      console.log('设置的total:', orderTotal);

      setOrders(normalizedOrders);
      setTotal(orderTotal);
    } catch (error) {
      console.error('获取订单列表失败:', error);
      const apiError = error as ApiError;
      const errorMessage =
        apiError?.message ||
        apiError?.response?.data?.message ||
        '获取订单列表失败';
      message.error(`获取订单列表失败: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  }, [platform, dateRange, page, pageSize]);

  // 获取周几统计数据
  const fetchDayOfWeekStats = useCallback(async () => {
    if (!dateRange[0] || !dateRange[1]) {
      return;
    }

    try {
      const params: OrderStatsParams = {
        statsType: 'dayOfWeek',
        platform: platform === 'all' ? undefined : platform,
        startDate: dateRange[0].format('YYYY-MM-DD'),
        endDate: dateRange[1].format('YYYY-MM-DD'),
      };
      const response = await orderService.getOrderStats(params);
      console.log('周几统计响应:', response);

      // 处理实际返回格式: { success: true, data: { statsType: "dayOfWeek", stats: {...} } }
      let statsData: RawStatsItem[] = [];

      if (response && typeof response === 'object') {
        // 处理 { success: true, data: { stats: {...} } } 格式
        if (
          'success' in response &&
          response.success &&
          'data' in response &&
          response.data &&
          typeof response.data === 'object' &&
          'stats' in response.data
        ) {
          const stats = response.data.stats as Record<
            string,
            { dayOfWeek?: RawStatsItem[] }
          >;
          const allDays: Record<
            number,
            { count: number; amount: number; actualAmount: number }
          > = {};

          // 合并所有平台的数据
          Object.keys(stats).forEach((platform: string) => {
            const platformData = stats[platform];
            if (
              platformData &&
              platformData.dayOfWeek &&
              Array.isArray(platformData.dayOfWeek)
            ) {
              platformData.dayOfWeek.forEach((item: RawStatsItem) => {
                const dayOfWeek =
                  item.dayOfWeek ?? item.day_of_week ?? item.day ?? 0;
                if (!allDays[dayOfWeek]) {
                  allDays[dayOfWeek] = { count: 0, amount: 0, actualAmount: 0 };
                }
                allDays[dayOfWeek].count += item.count ?? 0;
                allDays[dayOfWeek].amount += item.amount ?? 0;
                allDays[dayOfWeek].actualAmount += item.actualAmount ?? 0;
              });
            }
          });

          // 转换为数组格式
          statsData = Object.keys(allDays).map(day => ({
            dayOfWeek: parseInt(day),
            count: allDays[parseInt(day)].count,
            amount: allDays[parseInt(day)].amount,
            actualAmount: allDays[parseInt(day)].actualAmount,
          }));
        } else if (Array.isArray(response)) {
          statsData = response;
        } else if (response.data && Array.isArray(response.data)) {
          statsData = response.data;
        } else if (response.result && Array.isArray(response.result)) {
          statsData = response.result;
        }
      }

      // 数据标准化
      const normalizedStats = statsData
        .map((item: RawStatsItem) => {
          const dayOfWeek =
            item.dayOfWeek ?? item.day_of_week ?? item.day ?? item.weekday ?? 0;
          return {
            dayOfWeek: dayOfWeek,
            dayName: item.dayName ?? item.day_name ?? DAY_NAMES[dayOfWeek],
            orderCount:
              item.count ??
              item.orderCount ??
              item.order_count ??
              item.orderNum ??
              item.order_num ??
              0,
            totalAmount:
              item.amount ??
              item.totalAmount ??
              item.total_amount ??
              item.revenue ??
              0,
            actualAmount:
              item.actualAmount ??
              item.actual_amount ??
              item.totalAmount ??
              item.amount ??
              0,
            avgAmount: 0, // 将在下面计算
          };
        })
        .map(item => ({
          ...item,
          avgAmount:
            item.orderCount > 0 ? item.totalAmount / item.orderCount : 0,
        }));

      setDayOfWeekStats(normalizedStats);
    } catch (error) {
      console.error('获取周几统计失败:', error);
      const apiError = error as ApiError;
      const errorMessage =
        apiError?.message ||
        apiError?.response?.data?.message ||
        '获取周几统计数据失败';
      message.error(`获取周几统计数据失败: ${errorMessage}`, 3);
    }
  }, [platform, dateRange]);

  // 获取时段统计数据
  const fetchHourStats = useCallback(async () => {
    if (!dateRange[0] || !dateRange[1]) {
      return;
    }

    try {
      const params: OrderStatsParams = {
        statsType: 'hour',
        platform: platform === 'all' ? undefined : platform,
        startDate: dateRange[0].format('YYYY-MM-DD'),
        endDate: dateRange[1].format('YYYY-MM-DD'),
      };
      const response = await orderService.getOrderStats(params);
      console.log('时段统计响应:', response);

      // 处理实际返回格式: { success: true, data: { statsType: "hour", stats: { meituan: { hour: [...] }, eleme: { hour: [...] }, jd: { hour: [...] } } } }
      let statsData: RawStatsItem[] = [];

      if (response && typeof response === 'object') {
        // 处理 { success: true, data: { stats: { meituan: { hour: [...] }, ... } } } 格式
        if (
          'success' in response &&
          response.success &&
          'data' in response &&
          response.data &&
          typeof response.data === 'object' &&
          'stats' in response.data
        ) {
          const stats = response.data.stats as Record<
            string,
            { hour?: RawStatsItem[] }
          >;
          const allHours: Record<
            number,
            { count: number; amount: number; actualAmount: number }
          > = {};

          // 合并所有平台的数据
          Object.keys(stats).forEach((platform: string) => {
            const platformData = stats[platform];
            if (
              platformData &&
              platformData.hour &&
              Array.isArray(platformData.hour)
            ) {
              platformData.hour.forEach((item: RawStatsItem) => {
                const hour = item.hour ?? 0;
                if (!allHours[hour]) {
                  allHours[hour] = { count: 0, amount: 0, actualAmount: 0 };
                }
                allHours[hour].count += item.count ?? 0;
                allHours[hour].amount += item.amount ?? 0;
                allHours[hour].actualAmount += item.actualAmount ?? 0;
              });
            }
          });
          setSummaryData(response.data.summary);
          // 转换为数组格式
          statsData = Object.keys(allHours).map(hour => ({
            hour: parseInt(hour),
            count: allHours[parseInt(hour)].count,
            amount: allHours[parseInt(hour)].amount,
            actualAmount: allHours[parseInt(hour)].actualAmount,
          }));
        } else if (Array.isArray(response)) {
          statsData = response;
        } else if (response.data && Array.isArray(response.data)) {
          statsData = response.data;
        } else if (response.result && Array.isArray(response.result)) {
          statsData = response.result;
        }
      }

      // 数据标准化
      const normalizedStats = statsData
        .map((item: RawStatsItem) => {
          const hour = item.hour ?? item.hourOfDay ?? item.hour_of_day ?? 0;
          return {
            hour: hour,
            hourRange: item.hourRange ?? item.hour_range ?? getHourRange(hour),
            orderCount:
              item.count ??
              item.orderCount ??
              item.order_count ??
              item.orderNum ??
              item.order_num ??
              0,
            totalAmount:
              item.amount ??
              item.totalAmount ??
              item.total_amount ??
              item.revenue ??
              0,
            actualAmount:
              item.actualAmount ??
              item.actual_amount ??
              item.totalAmount ??
              item.amount ??
              0,
            avgAmount: 0, // 将在下面计算
          };
        })
        .map(item => ({
          ...item,
          avgAmount:
            item.orderCount > 0 ? item.totalAmount / item.orderCount : 0,
        }));

      setHourStats(normalizedStats);
    } catch (error) {
      console.error('获取时段统计失败:', error);
      const apiError = error as ApiError;
      const errorMessage =
        apiError?.message ||
        apiError?.response?.data?.message ||
        '获取时段统计数据失败';
      message.error(`获取时段统计数据失败: ${errorMessage}`, 3);
    }
  }, [platform, dateRange]);

  // 获取平台统计数据
  // const fetchPlatformStats = useCallback(async () => {
  //   if (!dateRange[0] || !dateRange[1]) {
  //     return;
  //   }

  //   try {
  //     const params: OrderStatsParams = {
  //       statsType: 'platform',
  //       platform: platform === 'all' ? undefined : platform,
  //       startDate: dateRange[0].format('YYYY-MM-DD'),
  //       endDate: dateRange[1].format('YYYY-MM-DD'),
  //     };
  //     const response = await orderService.getOrderStats(params);
  //     console.log('平台统计响应:', response);

  //     // 处理实际返回格式: { success: true, data: { statsType: "platform", stats: {...}, summary: {...} } }
  //     let statsData: RawPlatformStatsItem[] = [];
  //     let summaryInfo: {
  //       totalCount: number;
  //       totalAmount: number;
  //       totalActualAmount: number;
  //       platformCounts?: Record<string, {
  //         count: number;
  //         amount: number;
  //         actualAmount: number;
  //       }>;
  //     } | null = null;

  //     if (response && typeof response === 'object') {
  //       // 处理 { success: true, data: { summary: { platformCounts: {...} } } } } 格式
  //       if ('success' in response && response.success && 'data' in response && response.data && typeof response.data === 'object') {
  //         const responseData = response.data as {
  //           summary?: {
  //             totalCount?: number;
  //             total_count?: number;
  //             totalAmount?: number;
  //             total_amount?: number;
  //             totalActualAmount?: number;
  //             total_actual_amount?: number;
  //             platformCounts?: Record<string, RawPlatformStatsItem>;
  //           };
  //           stats?: Record<string, {
  //             date?: RawStatsItem[];
  //             hour?: RawStatsItem[];
  //             dayOfWeek?: RawStatsItem[];
  //           }>;
  //         };

  //         // 保存汇总数据
  //         if (responseData.summary) {
  //           // 转换 platformCounts 的类型
  //           const platformCounts: Record<string, {
  //             count: number;
  //             amount: number;
  //             actualAmount: number;
  //           }> | undefined = responseData.summary.platformCounts ?
  //             Object.keys(responseData.summary.platformCounts).reduce((acc, key) => {
  //               const data = responseData.summary!.platformCounts![key];
  //               acc[key] = {
  //                 count: data.count ?? 0,
  //                 amount: data.amount ?? 0,
  //                 actualAmount: data.actualAmount ?? data.actual_amount ?? 0,
  //               };
  //               return acc;
  //             }, {} as Record<string, { count: number; amount: number; actualAmount: number }>)
  //             : undefined;
  //           console.log(responseData.summary, ' responseData.summary is bbbbbb');
  //           summaryInfo = {
  //             totalCount: responseData.summary.totalCount ?? responseData.summary.total_count ?? 0,
  //             totalAmount: responseData.summary.totalAmount ?? responseData.summary.total_amount ?? 0,
  //             totalActualAmount: responseData.summary.totalActualAmount ?? responseData.summary.total_actual_amount ?? responseData.summary.totalAmount ?? 0,
  //             platformCounts,
  //           };
  //           setSummaryData(summaryInfo);
  //         }

  //         if (responseData.summary && responseData.summary.platformCounts) {
  //           // 从 summary.platformCounts 中提取平台统计数据（优先使用这个）
  //           const platformCounts = responseData.summary.platformCounts;
  //           statsData = Object.keys(platformCounts).map((platform: string) => {
  //             const platformData = platformCounts[platform];
  //             return {
  //               platform: platform,
  //               count: platformData.count ?? 0,
  //               amount: platformData.amount ?? 0,
  //               actualAmount: platformData.actualAmount ?? platformData.actual_amount ?? 0,
  //             } as RawPlatformStatsItem;
  //           });
  //         } else if (responseData.stats) {
  //           // 从 stats 中提取平台统计数据（如果 summary.platformCounts 不存在）
  //           const stats = responseData.stats;
  //           statsData = Object.keys(stats).map((platform: string) => {
  //             const platformData = stats[platform];
  //             // 计算该平台的总订单数和总金额
  //             let totalCount = 0;
  //             let totalAmount = 0;
  //             let totalActualAmount = 0;

  //             // 处理 date 数组（按日期统计）
  //             if (platformData.date && Array.isArray(platformData.date)) {
  //               platformData.date.forEach((item: RawStatsItem) => {
  //                 totalCount += item.count ?? 0;
  //                 totalAmount += item.amount ?? 0;
  //                 totalActualAmount += item.actualAmount ?? 0;
  //               });
  //             } else if (platformData.hour && Array.isArray(platformData.hour)) {
  //               platformData.hour.forEach((item: RawStatsItem) => {
  //                 totalCount += item.count ?? 0;
  //                 totalAmount += item.amount ?? 0;
  //                 totalActualAmount += item.actualAmount ?? 0;
  //               });
  //             } else if (platformData.dayOfWeek && Array.isArray(platformData.dayOfWeek)) {
  //               platformData.dayOfWeek.forEach((item: RawStatsItem) => {
  //                 totalCount += item.count ?? 0;
  //                 totalAmount += item.amount ?? 0;
  //                 totalActualAmount += item.actualAmount ?? 0;
  //               });
  //             }

  //             return {
  //               platform: platform,
  //               count: totalCount,
  //               amount: totalAmount,
  //               actualAmount: totalActualAmount,
  //             };
  //           });
  //         }
  //       } else if (Array.isArray(response)) {
  //         statsData = response;
  //       } else if (response.data && Array.isArray(response.data)) {
  //         statsData = response.data;
  //       } else if (response.result && Array.isArray(response.result)) {
  //         statsData = response.result;
  //       }
  //     }

  //     // 数据标准化
  //     const normalizedStats = statsData.map((item: RawPlatformStatsItem) => {
  //       const platformValue = item.platform || item.platform_type || 'unknown';
  //       const orderCount = item.count ?? item.orderCount ?? item.order_count ?? item.orderNum ?? item.order_num ?? 0;
  //       const totalAmount = item.amount ?? item.totalAmount ?? item.total_amount ?? item.revenue ?? 0;
  //       const actualAmount = item.actualAmount ?? item.actual_amount ?? totalAmount;

  //       return {
  //         platform: platformValue as Platform,
  //         platformName: item.platformName || item.platform_name || PLATFORM_NAMES[platformValue as Platform] || String(platformValue),
  //         orderCount: orderCount,
  //         totalAmount: totalAmount,
  //         actualAmount: actualAmount,
  //         avgAmount: orderCount > 0 ? totalAmount / orderCount : 0,
  //         avgDeliveryTime: item.avgDeliveryTime ?? item.avg_delivery_time ?? item.avgDeliveryDuration ?? item.avg_delivery_duration ?? 0,
  //       } as PlatformStats;
  //     });

  //     setPlatformStats(normalizedStats);
  //   } catch (error) {
  //     console.error('获取平台统计失败:', error);
  //     const apiError = error as ApiError;
  //     const errorMessage = apiError?.message || apiError?.response?.data?.message || '获取平台统计数据失败';
  //     message.error(`获取平台统计数据失败: ${errorMessage}`, 3);
  //   }
  // }, [platform, dateRange]);

  // 加载所有数据
  const loadAllData = useCallback(() => {
    if (!dateRange[0] || !dateRange[1]) {
      return;
    }
    fetchOrders();
    fetchDayOfWeekStats();
    fetchHourStats();
    // fetchPlatformStats();
  }, [fetchOrders, fetchDayOfWeekStats, fetchHourStats, dateRange]);

  // 初始化加载 - 使用日期字符串作为依赖，避免数组引用问题
  useEffect(() => {
    if (dateRange[0] && dateRange[1]) {
      loadAllData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    platform,
    dateRange[0]?.format('YYYY-MM-DD'),
    dateRange[1]?.format('YYYY-MM-DD'),
    page,
    pageSize,
  ]);

  // 周几统计图表配置
  const dayOfWeekChartOption = useMemo(() => {
    if (!dayOfWeekStats || dayOfWeekStats.length === 0) {
      return null;
    }

    try {
      // 按周几排序（0-6），处理可能的数据格式差异
      const sortedData = [...dayOfWeekStats]
        .map((item: DayOfWeekStats) => {
          let totalAmount = item.totalAmount;
          let avgAmount = item.avgAmount;

          // 如果金额很大，可能是以分为单位，转换为元
          if (totalAmount > 10000) {
            totalAmount = totalAmount / 100;
          }
          if (avgAmount > 10000) {
            avgAmount = avgAmount / 100;
          }

          return {
            dayOfWeek: item.dayOfWeek,
            dayName: item.dayName,
            orderCount: item.orderCount,
            totalAmount: totalAmount,
            actualAmount: item.actualAmount, // DayOfWeekStats 没有 actualAmount，使用 totalAmount
            avgAmount: avgAmount,
          };
        })
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek);

      return {
        title: {
          text: '订单周分布分析',
          left: 'center',
          textStyle: { fontSize: 16, fontWeight: 600 },
        },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: (
            params: Array<{
              name: string;
              value: number | string;
              data?: { totalAmount?: number; actualAmount?: number };
            }>
          ) => {
            const data = params[0];
            console.log(data, ' data is bbbbbb');
            const totalAmount = data.data?.totalAmount ?? 0;
            const actualAmount = data.data?.actualAmount ?? totalAmount;
            return `${data.name}<br/>订单数: ${data.value}<br/>订单金额: ¥${totalAmount.toFixed(2)}<br/>实收金额: ¥${actualAmount.toFixed(2)}`;
          },
        },
        xAxis: {
          type: 'category' as const,
          data: sortedData.map(item => DAY_NAMES[item.dayOfWeek]),
          axisLabel: { fontSize: 12 },
        },
        yAxis: {
          type: 'value' as const,
          name: '订单数',
          axisLabel: { fontSize: 12 },
        },
        series: [
          {
            name: '订单数',
            type: 'bar',
            data: sortedData.map(item => ({
              value: item.orderCount,
              totalAmount: item.totalAmount,
              actualAmount: item.actualAmount,
            })),
            itemStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: '#667eea' },
                  { offset: 1, color: '#764ba2' },
                ],
              },
            },
            barWidth: '60%',
          },
        ],
        grid: {
          left: '10%',
          right: '10%',
          bottom: '10%',
          top: '15%',
        },
      };
    } catch (error) {
      console.error('生成周几统计图表配置失败:', error);
      return null;
    }
  }, [dayOfWeekStats]);

  // 时段统计图表配置
  const hourChartOption = useMemo(() => {
    if (!hourStats || hourStats.length === 0) {
      return null;
    }

    try {
      // 按小时排序（0-23），过滤营业时间（8:00-23:00），使用已标准化的数据
      const sortedData = [...hourStats]
        .filter(item => item.hour >= 8 && item.hour < 23) // 只显示营业时间：8:00-23:00
        .sort((a, b) => a.hour - b.hour);

      return {
        title: {
          text: '订单时段分布分析',
          left: 'center',
          textStyle: { fontSize: 16, fontWeight: 600 },
        },
        tooltip: {
          trigger: 'axis',
          formatter: (
            params: Array<{
              name: string;
              value: number | string;
              data?: { totalAmount?: number; actualAmount?: number };
            }>
          ) => {
            const data = params[0];
            const totalAmount = data.data?.totalAmount ?? 0;
            const actualAmount = data.data?.actualAmount ?? totalAmount;
            return `${data.name}<br/>订单数: ${data.value}<br/>订单金额: ¥${totalAmount.toFixed(2)}<br/>实收金额: ¥${actualAmount.toFixed(2)}`;
          },
        },
        xAxis: {
          type: 'category' as const,
          data: sortedData.map(
            item => `${String(item.hour).padStart(2, '0')}:00`
          ), // 显示单个时间点，如 "08:00"
          axisLabel: {
            fontSize: 11,
            rotate: 0, // 改为0度，因为时间点更简洁
          },
        },
        yAxis: {
          type: 'value' as const,
          name: '订单数',
          axisLabel: { fontSize: 12 },
        },
        series: [
          {
            name: '订单数',
            type: 'line',
            data: sortedData.map(item => ({
              value: item.orderCount,
              totalAmount: item.totalAmount,
              actualAmount: item.actualAmount,
            })),
            smooth: true,
            lineStyle: {
              color: '#667eea',
              width: 3,
            },
            itemStyle: {
              color: '#667eea',
            },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(102, 126, 234, 0.3)' },
                  { offset: 1, color: 'rgba(102, 126, 234, 0.1)' },
                ],
              },
            },
          },
        ],
        grid: {
          left: '10%',
          right: '10%',
          bottom: '10%',
          top: '15%',
        },
      };
    } catch (error) {
      console.error('生成时段统计图表配置失败:', error);
      return null;
    }
  }, [hourStats]);

  // 平台统计图表配置
  const platformChartOption = useMemo(() => {
    // 使用 summaryData.platformCounts 来生成图表数据
    if (
      !summaryData?.platformCounts ||
      Object.keys(summaryData.platformCounts).length === 0
    ) {
      return null;
    }

    try {
      // 从 summaryData.platformCounts 转换为图表数据格式
      const processedStats = Object.keys(summaryData.platformCounts)
        .filter((platformKey: string) =>
          ['meituan', 'eleme', 'jd'].includes(platformKey)
        )
        .map((platformKey: string) => {
          const platformData = summaryData.platformCounts![platformKey];
          const config =
            PLATFORM_CONFIG[platformKey as Platform] || PLATFORM_CONFIG.all;
          return {
            platform: platformKey,
            platformName: config.name,
            orderCount: platformData.count,
            totalAmount: platformData.amount,
            avgAmount:
              platformData.count > 0
                ? platformData.amount / platformData.count
                : 0,
            avgDeliveryTime: 0, // summaryData 中没有配送时长数据，设为 0
          };
        });

      return {
        title: {
          text: '平台订单统计',
          left: 'center',
          textStyle: { fontSize: 16, fontWeight: 600 },
        },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
        },
        legend: {
          data: ['订单数', '订单金额', '平均配送时长'],
          top: 30,
        },
        xAxis: {
          type: 'category' as const,
          data: processedStats.map(item => item.platformName),
          axisLabel: { fontSize: 12 },
        },
        yAxis: [
          {
            type: 'value' as const,
            name: '订单数/金额',
            position: 'left' as const,
            axisLabel: { fontSize: 12 },
          },
          {
            type: 'value' as const,
            name: '配送时长(分钟)',
            position: 'right' as const,
            axisLabel: { fontSize: 12 },
          },
        ],
        series: [
          {
            name: '订单数',
            type: 'bar',
            data: processedStats.map(item => item.orderCount),
            itemStyle: {
              color: '#667eea',
            },
          },
          {
            name: '订单金额',
            type: 'bar',
            data: processedStats.map(item => item.totalAmount),
            itemStyle: {
              color: '#52c41a',
            },
          },
          {
            name: '平均配送时长',
            type: 'line',
            yAxisIndex: 1,
            data: processedStats.map(item => item.avgDeliveryTime || 0),
            lineStyle: {
              color: '#fa541c',
              width: 3,
            },
            itemStyle: {
              color: '#fa541c',
            },
          },
        ],
        grid: {
          left: '10%',
          right: '10%',
          bottom: '10%',
          top: '20%',
        },
      };
    } catch (error) {
      console.error('生成平台统计图表配置失败:', error);
      return null;
    }
  }, [summaryData]);

  // 平台订单数占比饼状图配置
  const platformOrderCountPieOption = useMemo(() => {
    // 优先使用 summaryData.platformCounts，如果没有则使用 platformStats
    if (summaryData?.platformCounts) {
      try {
        const pieData = Object.keys(summaryData.platformCounts)
          .filter((platformKey: string) =>
            ['meituan', 'eleme', 'jd'].includes(platformKey)
          )
          .map((platformKey: string) => {
            const platformData = summaryData.platformCounts![platformKey];
            const config =
              PLATFORM_CONFIG[platformKey as Platform] || PLATFORM_CONFIG.all;
            return {
              name: config.name,
              value: platformData.count,
              itemStyle: {
                color: config.color,
              },
            };
          });

        if (pieData.length === 0) {
          return null;
        }

        return {
          title: {
            text: '平台订单数占比',
            left: 'center',
            textStyle: { fontSize: 16, fontWeight: 600 },
          },
          tooltip: {
            trigger: 'item' as const,
            formatter: (params: unknown) => {
              const p = params as {
                name: string;
                value: number;
                percent: number;
              };
              return `${p.name}<br/>订单数: ${p.value}<br/>占比: ${p.percent}%`;
            },
          },
          legend: {
            orient: 'vertical' as const,
            left: 'left' as const,
            top: 'middle' as const,
          },
          series: [
            {
              name: '订单数',
              type: 'pie' as const,
              radius: ['40%', '70%'],
              avoidLabelOverlap: false,
              itemStyle: {
                borderRadius: 10,
                borderColor: '#fff',
                borderWidth: 2,
              },
              label: {
                show: true,
                formatter: '{b}\n{c} ({d}%)',
                fontSize: 12,
              },
              emphasis: {
                label: {
                  show: true,
                  fontSize: 14,
                  fontWeight: 700,
                },
              },
              data: pieData,
            },
          ],
        };
      } catch (error) {
        console.error('生成平台订单数占比饼状图配置失败:', error);
        return null;
      }
    }

    // 如果没有 summaryData.platformCounts，返回 null
    return null;
  }, [summaryData]);

  // 平台实际收入占比饼状图配置
  const platformIncomePieOption = useMemo(() => {
    // 优先使用 summaryData.platformCounts，如果没有则使用 platformStats
    if (summaryData?.platformCounts) {
      try {
        const pieData = Object.keys(summaryData.platformCounts)
          .filter((platformKey: string) =>
            ['meituan', 'eleme', 'jd'].includes(platformKey)
          )
          .map((platformKey: string) => {
            const platformData = summaryData.platformCounts![platformKey];
            const config =
              PLATFORM_CONFIG[platformKey as Platform] || PLATFORM_CONFIG.all;
            return {
              name: config.name,
              value: platformData.actualAmount,
              itemStyle: {
                color: config.color,
              },
            };
          });

        if (pieData.length === 0) {
          return null;
        }

        return {
          title: {
            text: '平台实际收入占比',
            left: 'center',
            textStyle: { fontSize: 16, fontWeight: 600 },
          },
          tooltip: {
            trigger: 'item' as const,
            formatter: (params: unknown) => {
              const p = params as {
                name: string;
                value: number;
                percent: number;
              };
              return `${p.name}<br/>实际收入: ¥${p.value.toFixed(2)}<br/>占比: ${p.percent}%`;
            },
          },
          legend: {
            orient: 'vertical' as const,
            left: 'left' as const,
            top: 'middle' as const,
          },
          series: [
            {
              name: '实际收入',
              type: 'pie' as const,
              radius: ['40%', '70%'],
              avoidLabelOverlap: false,
              itemStyle: {
                borderRadius: 10,
                borderColor: '#fff',
                borderWidth: 2,
              },
              label: {
                show: true,
                formatter: (params: unknown) => {
                  const p = params as {
                    name: string;
                    value: number;
                    percent: number;
                  };
                  return `${p.name}\n¥${p.value.toFixed(2)}\n(${p.percent}%)`;
                },
                fontSize: 12,
              },
              emphasis: {
                label: {
                  show: true,
                  fontSize: 14,
                  fontWeight: 700,
                },
              },
              data: pieData,
            },
          ],
        };
      } catch (error) {
        console.error('生成平台实际收入占比饼状图配置失败:', error);
        return null;
      }
    }

    // 如果没有 summaryData.platformCounts，返回 null
    return null;
  }, [summaryData]);

  // 订单表格列定义 - 根据接口返回的字段定义表头
  const orderColumns: ColumnsType<Order> = [
    {
      title: '订单编号',
      dataIndex: 'daySeq',
      key: 'daySeq',
      width: 60,
      fixed: 'left',
      render: (_value: string | undefined, record: Order) => {
        return (
          <span style={{ fontSize: '16px', fontWeight: 600, color: '#667eea' }}>
            #{record.daySeq}
          </span>
        );
      },
    },
    {
      title: '订单平台',
      dataIndex: 'platformName',
      key: 'platform',
      width: 120,
      render: (value: string | undefined, record: Order) => {
        // 确定平台代码
        let platformCode: Platform = 'all';

        // 获取平台标识（优先使用platform字段，其次使用platformName）
        const platformValue =
          typeof record.platform === 'string'
            ? record.platform
            : record.platformName || value;

        if (platformValue) {
          const platformStr = String(platformValue).toLowerCase();

          // 处理中文名称
          if (platformValue === '美团' || platformStr === 'meituan') {
            platformCode = 'meituan';
          } else if (
            platformValue === '饿了么' ||
            platformStr === 'eleme' ||
            platformStr === 'elem'
          ) {
            platformCode = 'eleme';
          } else if (
            platformValue === '京东' ||
            platformStr === 'jd' ||
            platformStr === 'jingdong'
          ) {
            platformCode = 'jd';
          } else if (
            ['meituan', 'eleme', 'elem', 'jd', 'jingdong'].includes(platformStr)
          ) {
            platformCode = platformStr as Platform;
          }
        }

        // 如果platformCode仍然是'all'，尝试从value（platformName）判断
        if (platformCode === 'all' && value) {
          const nameStr = String(value);
          if (nameStr === '美团') {
            platformCode = 'meituan';
          } else if (nameStr === '饿了么') {
            platformCode = 'eleme';
          } else if (nameStr === '京东') {
            platformCode = 'jd';
          }
        }

        // 获取平台配置
        const config = PLATFORM_CONFIG[platformCode] || PLATFORM_CONFIG.all;
        const platformName = value || config.name || '-';

        return (
          <Tag
            color={config.color}
            style={{
              margin: 0,
              border: `1px solid ${config.color}`,
              background: config.bgColor,
              color: config.color,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontWeight: 500,
              borderRadius: '4px',
            }}
          >
            <span style={{ fontSize: '14px', lineHeight: 1 }}>
              {config.icon}
            </span>
            <span>{platformName}</span>
          </Tag>
        );
      },
    },
    {
      title: '订单状态',
      dataIndex: 'statusName',
      key: 'status',
      width: 100,
      render: (value: string | undefined, record: Order) => {
        // 如果status是字符串（如"VALID"），直接使用
        if (typeof record.status === 'string') {
          return record.status;
        }
        const statusName = value || record.statusName;
        if (statusName) return statusName;
        if (record.status !== undefined && record.status !== null)
          return `状态${record.status}`;
        return '-';
      },
    },
    {
      title: '支付金额',
      dataIndex: 'actualAmount',
      key: 'paymentAmount',
      width: 110,
      align: 'right',
      render: (value: number | string | undefined, record: Order) => {
        const amount = record.actualAmount || value || 0;
        const numValue =
          typeof amount === 'number' ? amount : parseFloat(String(amount || 0));
        const finalAmount = numValue > 10000 ? numValue / 100 : numValue;
        return `¥${finalAmount.toFixed(2)}`;
      },
    },
    {
      title: '预期收入',
      dataIndex: 'expectedIncome',
      key: 'expectedIncome',
      width: 110,
      align: 'right',
      render: (value: number | string | undefined, record: Order) => {
        const income = value || record.expectedIncome || 0;
        const numValue =
          typeof income === 'number' ? income : parseFloat(String(income || 0));
        const finalAmount = numValue > 10000 ? numValue / 100 : numValue;
        return `¥${finalAmount.toFixed(2)}`;
      },
    },
    {
      title: '优惠金额',
      dataIndex: 'discountedAmount',
      key: 'discountedAmount',
      width: 110,
      align: 'right',
      render: (value: number | string | undefined, record: Order) => {
        const amount = value || record.discountedAmount || 0;
        const numValue =
          typeof amount === 'number' ? amount : parseFloat(String(amount || 0));
        const finalAmount = numValue > 10000 ? numValue / 100 : numValue;
        return `¥${finalAmount.toFixed(2)}`;
      },
    },
    {
      title: '配送费',
      dataIndex: 'deliveryFee',
      key: 'deliveryFee',
      width: 100,
      align: 'right',
      render: (value: number | string | undefined, record: Order) => {
        const fee = value || record.deliveryFee || 0;
        const numValue =
          typeof fee === 'number' ? fee : parseFloat(String(fee || 0));
        const finalAmount = numValue > 10000 ? numValue / 100 : numValue;
        return `¥${finalAmount.toFixed(2)}`;
      },
    },
    {
      title: '商品信息',
      dataIndex: 'productStatistics',
      key: 'productStatistics',
      width: 300,
      ellipsis: {
        showTitle: false,
      },
      render: (value: string | OrderItem[] | undefined, record: Order) => {
        const products = value || record.productStatistics || '';
        if (typeof products === 'string') {
          return products || '-';
        }
      },
    },
    {
      title: '下单时间',
      dataIndex: 'createTime',
      key: 'orderTime',
      width: 160,
      render: (value: string | undefined, record: Order) => {
        const time = value || record.createTime || '';
        if (!time) return '-';
        try {
          return dayjs(time).format('YYYY-MM-DD HH:mm:ss');
        } catch {
          return String(time);
        }
      },
    },
    {
      title: '配送时长',
      dataIndex: 'deliveryTime',
      key: 'deliveryTime',
      width: 100,
      align: 'right',
      render: (value: number | null | undefined, record: Order) => {
        const time = value || record.deliveryTime;
        if (!time || time === null || time === 0) return '-';
        const numValue =
          typeof time === 'number' ? time : parseFloat(String(time || 0));
        const minutes = numValue > 1000 ? Math.round(numValue / 60) : numValue;
        return minutes > 0 ? `${minutes}分钟` : '-';
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      fixed: 'right',
      render: (_: unknown, record: Order) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={async () => {
            // 先显示列表中的订单数据
            setSelectedOrder(record);
            setDetailModalVisible(true);
            setDetailLoading(true);

            try {
              // 获取订单编号和平台
              const orderId =
                record.orderNo || record.orderId || record.id || '';
              let orderPlatform: string =
                typeof record.platform === 'string'
                  ? record.platform
                  : 'unknown';

              // 如果平台是中文名称，转换为平台代码
              if (
                typeof orderPlatform === 'string' &&
                !['meituan', 'eleme', 'elem', 'jd', 'jingdong'].includes(
                  orderPlatform
                )
              ) {
                const platformMap: Record<string, string> = {
                  美团: 'meituan',
                  饿了么: 'eleme',
                  京东: 'jd',
                };
                orderPlatform = platformMap[orderPlatform] || orderPlatform;
              }

              // 调用详情接口
              const detailResponse = await orderService.getOrderDetail(
                orderId,
                orderPlatform
              );

              // 处理响应数据
              let detailData = detailResponse;
              if (detailResponse && typeof detailResponse === 'object') {
                if (detailResponse.success && detailResponse.data) {
                  detailData = detailResponse.data;
                } else if (detailResponse.data) {
                  detailData = detailResponse.data;
                }
              }

              // 合并原始数据和详情数据
              setSelectedOrder({
                ...record,
                ...detailData,
              });
            } catch (error) {
              console.error('获取订单详情失败:', error);
              const apiError = error as ApiError;
              const errorMessage =
                apiError?.message ||
                apiError?.response?.data?.message ||
                '获取订单详情失败';
              message.warning(
                `获取订单详情失败: ${errorMessage}，已显示列表数据`,
                4
              );
              // 如果获取详情失败，继续显示列表中的数据
            } finally {
              setDetailLoading(false);
            }
          }}
        >
          查看详情
        </Button>
      ),
    },
  ];

  // 计算汇总数据（优先使用API返回的summary数据，否则从订单列表计算）
  const summary = useMemo(() => {
    try {
      // 如果API返回了汇总数据，优先使用
      if (summaryData) {
        const avgAmount =
          summaryData.totalCount > 0
            ? summaryData.totalAmount / summaryData.totalCount
            : 0;

        // 从订单列表计算平均配送时长
        const deliveryTimes = orders
          .map((order: Order) => {
            const time = order.deliveryTime;
            let numTime = typeof time === 'number' ? time : 0;
            // 如果数值很大，可能是秒，转换为分钟
            if (numTime > 1000) {
              numTime = Math.round(numTime / 60);
            }
            return numTime;
          })
          .filter((time: number) => time > 0);
        const avgDeliveryTime =
          deliveryTimes.length > 0
            ? deliveryTimes.reduce(
                (sum: number, time: number) => sum + time,
                0
              ) / deliveryTimes.length
            : 0;

        return {
          totalOrders: summaryData.totalCount,
          currentPageOrders: orders.length,
          totalAmount: summaryData.totalAmount,
          totalActualAmount: summaryData.totalActualAmount,
          avgAmount,
          avgDeliveryTime,
        };
      }

      // 如果没有API汇总数据，从订单列表计算
      const totalAmount = orders.reduce((sum, order: Order) => {
        const amount =
          typeof order.amount === 'number'
            ? order.amount
            : parseFloat(String(order.amount || 0));
        return sum + amount;
      }, 0);
      const avgAmount = orders.length > 0 ? totalAmount / orders.length : 0;

      const deliveryTimes = orders
        .map((order: Order) => {
          const time = order.deliveryTime;
          let numTime = typeof time === 'number' ? time : 0;
          // 如果数值很大，可能是秒，转换为分钟
          if (numTime > 1000) {
            numTime = Math.round(numTime / 60);
          }
          return numTime;
        })
        .filter((time: number) => time > 0);
      const avgDeliveryTime =
        deliveryTimes.length > 0
          ? deliveryTimes.reduce((sum: number, time: number) => sum + time, 0) /
            deliveryTimes.length
          : 0;

      return {
        totalOrders: total,
        currentPageOrders: orders.length,
        totalAmount,
        totalActualAmount: totalAmount, // 如果没有实际金额数据，使用总金额
        avgAmount,
        avgDeliveryTime,
      };
    } catch (error) {
      console.error('计算汇总数据失败:', error);
      return {
        totalOrders: 0,
        currentPageOrders: 0,
        totalAmount: 0,
        totalActualAmount: 0,
        avgAmount: 0,
        avgDeliveryTime: 0,
      };
    }
  }, [orders, total, summaryData]);

  return (
    <div style={{ padding: '0 8px' }}>
      {/* 筛选器 */}
      <Card
        style={{
          marginBottom: 24,
          borderRadius: 12,
          boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
        }}
        bodyStyle={{ padding: '20px 24px' }}
      >
        <Row gutter={16} align="middle">
          <Col span={6}>
            <Select
              placeholder="选择平台"
              value={platform}
              onChange={setPlatform}
              style={{ width: '100%' }}
            >
              {PLATFORM_OPTIONS.map(opt => (
                <Option key={opt.value} value={opt.value}>
                  {opt.label}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={10}>
            <RangePicker
              value={dateRange}
              onChange={dates =>
                setDateRange(dates as [Dayjs | null, Dayjs | null])
              }
              style={{ width: '100%' }}
              format="YYYY-MM-DD"
            />
          </Col>
          <Col span={4}>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={loadAllData}
              loading={loading}
              block
            >
              刷新
            </Button>
          </Col>
        </Row>
      </Card>

      {/* 汇总统计 */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总订单数"
              value={summary.totalOrders}
              prefix={<ShoppingCartOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="订单总金额"
              value={summary.totalAmount}
              prefix="¥"
              precision={2}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="实收总金额"
              value={summary.totalActualAmount}
              prefix="¥"
              precision={2}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="平均订单金额"
              value={summary.avgAmount}
              prefix="¥"
              precision={2}
            />
          </Card>
        </Col>
      </Row>
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="平均配送时长"
              value={summary.avgDeliveryTime}
              prefix={<ClockCircleOutlined />}
              suffix="分钟"
              precision={1}
            />
          </Card>
        </Col>
      </Row>

      {/* 图表和表格 */}
      <Tabs defaultActiveKey="charts" size="large">
        <TabPane
          tab={
            <span>
              <BarChartOutlined />
              数据分析
            </span>
          }
          key="charts"
        >
          <Row gutter={16} style={{ marginBottom: 24 }}>
            <Col xs={24} lg={12}>
              <Card
                style={{
                  borderRadius: 12,
                  boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                }}
                bodyStyle={{ padding: '20px' }}
              >
                {dayOfWeekChartOption ? (
                  <ReactECharts
                    option={dayOfWeekChartOption}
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
                style={{
                  borderRadius: 12,
                  boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                }}
                bodyStyle={{ padding: '20px' }}
              >
                {hourChartOption ? (
                  <ReactECharts
                    option={hourChartOption}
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

          <Row gutter={16}>
            <Col xs={24}>
              <Card
                style={{
                  borderRadius: 12,
                  boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                }}
                bodyStyle={{ padding: '20px' }}
              >
                {platformChartOption ? (
                  <ReactECharts
                    option={platformChartOption}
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

          {/* 平台占比饼状图 */}
          <Row gutter={16} style={{ marginTop: 24 }}>
            <Col xs={24} lg={12}>
              <Card
                style={{
                  borderRadius: 12,
                  boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                }}
                bodyStyle={{ padding: '20px' }}
              >
                {platformOrderCountPieOption ? (
                  <ReactECharts
                    option={platformOrderCountPieOption}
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
                style={{
                  borderRadius: 12,
                  boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                }}
                bodyStyle={{ padding: '20px' }}
              >
                {platformIncomePieOption ? (
                  <ReactECharts
                    option={platformIncomePieOption}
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
        </TabPane>

        <TabPane
          tab={
            <span>
              <ShoppingCartOutlined />
              订单列表
            </span>
          }
          key="orders"
        >
          <Card
            style={{
              borderRadius: 12,
              boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
            }}
            bodyStyle={{ padding: '20px' }}
          >
            <Table
              columns={orderColumns}
              dataSource={orders}
              loading={loading}
              rowKey={(record: Order, index?: number) => {
                // 尝试多种可能的 ID 字段
                return (
                  record._id ||
                  record.id ||
                  record.orderId ||
                  record.orderNo ||
                  `order-${page}-${index || 0}`
                );
              }}
              scroll={{ x: 1400 }}
              pagination={{
                current: page,
                pageSize,
                total,
                showSizeChanger: true,
                showTotal: (total, range) =>
                  `共 ${total} 条，显示 ${range[0]}-${range[1]} 条`,
                pageSizeOptions: ['10', '20', '50', '100'],
                showQuickJumper: true,
                onChange: (newPage, newPageSize) => {
                  setPage(newPage);
                  setPageSize(newPageSize);
                },
                onShowSizeChange: (current, size) => {
                  setPage(1); // 改变每页条数时，重置到第一页
                  setPageSize(size);
                },
              }}
            />
          </Card>
        </TabPane>
      </Tabs>

      {/* 订单详情 Modal */}
      <Modal
        title={
          <Space>
            <ShoppingCartOutlined />
            <span>订单详情</span>
          </Space>
        }
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setSelectedOrder(null);
        }}
        footer={[
          <Button
            key="close"
            onClick={() => {
              setDetailModalVisible(false);
              setSelectedOrder(null);
            }}
          >
            关闭
          </Button>,
        ]}
        width={550}
        destroyOnClose
      >
        {detailLoading ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <Spin size="large" />
            <div style={{ marginTop: 16, color: '#8c8c8c' }}>
              加载订单详情中...
            </div>
          </div>
        ) : (
          selectedOrder &&
          (() => {
            const orderPlatform =
              selectedOrder.platform ||
              selectedOrder.platform_type ||
              'unknown';
            const isJD =
              orderPlatform === 'jd' ||
              orderPlatform === 'jingdong' ||
              selectedOrder.platformName === '京东';

            // 京东订单详情卡片
            if (isJD) {
              const orderNo =
                selectedOrder.orderNo ||
                selectedOrder.order_no ||
                selectedOrder.orderNumber ||
                '-';
              const orderTime =
                selectedOrder.orderTime ||
                selectedOrder.createTime ||
                selectedOrder.create_time ||
                '';
              const status =
                selectedOrder.statusName ||
                (selectedOrder.status &&
                typeof selectedOrder.status === 'string'
                  ? selectedOrder.status
                  : `状态${selectedOrder.status}`) ||
                '-';
              const paymentAmount =
                (selectedOrder.paymentAmount ||
                  selectedOrder.actualAmount ||
                  0) > 10000
                  ? (selectedOrder.paymentAmount ||
                      selectedOrder.actualAmount) / 100
                  : selectedOrder.paymentAmount ||
                    selectedOrder.actualAmount ||
                    0;
              const expectedIncome =
                (selectedOrder.expectedIncome || 0) > 10000
                  ? selectedOrder.expectedIncome / 100
                  : selectedOrder.expectedIncome || 0;
              const discountedAmount =
                (selectedOrder.discountedAmount || 0) > 10000
                  ? selectedOrder.discountedAmount / 100
                  : selectedOrder.discountedAmount || 0;
              const deliveryFee =
                (selectedOrder.deliveryFee || 0) > 10000
                  ? selectedOrder.deliveryFee / 100
                  : selectedOrder.deliveryFee || 0;
              const products =
                selectedOrder.products || selectedOrder.items || '';
              const shopName =
                selectedOrder.shopName ||
                selectedOrder.shop_name ||
                selectedOrder.storeName ||
                '';

              // 计算商品优惠后金额（支付金额 + 优惠金额）
              const amountAfterDiscount = paymentAmount + discountedAmount;
              // 计算佣金（商品优惠后金额 - 配送服务费 - 预计收入）
              const commission =
                amountAfterDiscount - deliveryFee - expectedIncome;

              return (
                <div style={{ padding: '4px 0' }}>
                  {/* 订单头部 */}
                  <Card
                    size="small"
                    style={{
                      marginBottom: 12,
                      background:
                        'linear-gradient(135deg, #e6f7ff 0%, #bae7ff 100%)',
                      border: '1px solid #91d5ff',
                    }}
                    bodyStyle={{ padding: '12px' }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Space>
                        <Text strong style={{ fontSize: 16 }}>
                          #{orderNo}
                        </Text>
                        <Tag color="blue" style={{ margin: 0 }}>
                          京东
                        </Tag>
                      </Space>
                      <Tag
                        color={
                          status === 'VALID' || status === 'SETTLED'
                            ? 'green'
                            : 'default'
                        }
                        style={{ margin: 0 }}
                      >
                        {status}
                      </Tag>
                    </div>
                    {orderTime && (
                      <div
                        style={{ marginTop: 6, color: '#666', fontSize: 12 }}
                      >
                        <ClockCircleOutlined style={{ marginRight: 4 }} />
                        {dayjs(orderTime).format('MM-DD HH:mm')}下单
                      </div>
                    )}
                  </Card>

                  {/* 商品信息 */}
                  <Card
                    size="small"
                    title={
                      <Space size="small">
                        <ShoppingCartOutlined style={{ fontSize: 14 }} />
                        <span style={{ fontSize: 14 }}>商品信息</span>
                      </Space>
                    }
                    style={{ marginBottom: 12 }}
                    bodyStyle={{ padding: '12px' }}
                  >
                    <div
                      style={{
                        padding: '10px',
                        background: '#fafafa',
                        borderRadius: '4px',
                        wordBreak: 'break-word',
                        lineHeight: '1.6',
                        maxHeight: 250,
                        overflowY: 'auto',
                        fontSize: 13,
                      }}
                    >
                      {products
                        ? typeof products === 'string'
                          ? (() => {
                              const productList = products.split(';');
                              return productList.map(
                                (item: string, index: number) => (
                                  <div
                                    key={index}
                                    style={{
                                      marginBottom:
                                        index < productList.length - 1
                                          ? '8px'
                                          : 0,
                                    }}
                                  >
                                    {item.trim()}
                                  </div>
                                )
                              );
                            })()
                          : products
                        : '-'}
                    </div>
                  </Card>

                  {/* 财务明细 */}
                  <Card
                    size="small"
                    title={<span style={{ fontSize: 14 }}>财务明细</span>}
                    style={{ marginBottom: 12 }}
                    bodyStyle={{ padding: '12px' }}
                  >
                    <div style={{ padding: '4px 0' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '6px 0',
                          borderBottom: '1px solid #f0f0f0',
                          fontSize: 13,
                        }}
                      >
                        <Text style={{ fontSize: 13 }}>商品优惠后金额</Text>
                        <Text strong style={{ fontSize: 13 }}>
                          ¥{amountAfterDiscount.toFixed(2)}
                        </Text>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '6px 0',
                          borderBottom: '1px solid #f0f0f0',
                          fontSize: 13,
                        }}
                      >
                        <Text style={{ fontSize: 13 }}>佣金</Text>
                        <Text style={{ color: '#ff4d4f', fontSize: 13 }}>
                          -¥{Math.abs(commission).toFixed(2)}
                        </Text>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '6px 0',
                          borderBottom: '1px solid #f0f0f0',
                          fontSize: 13,
                        }}
                      >
                        <Text style={{ fontSize: 13 }}>配送服务费</Text>
                        <Text style={{ color: '#ff4d4f', fontSize: 13 }}>
                          -¥{deliveryFee.toFixed(2)}
                        </Text>
                      </div>
                      <Divider style={{ margin: '8px 0' }} />
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '6px 0',
                        }}
                      >
                        <Text strong style={{ fontSize: 14 }}>
                          预计收入
                        </Text>
                        <Text strong style={{ fontSize: 16, color: '#52c41a' }}>
                          ¥{expectedIncome.toFixed(2)}
                        </Text>
                      </div>
                      <div
                        style={{
                          marginTop: 6,
                          padding: '6px',
                          background: '#f0f2f5',
                          borderRadius: '4px',
                          fontSize: 11,
                          color: '#8c8c8c',
                        }}
                      >
                        预计收入 = 商品优惠后金额 - 佣金 - 配送服务费
                      </div>
                    </div>
                  </Card>

                  {/* 其他信息 */}
                  <Card
                    size="small"
                    title={<span style={{ fontSize: 14 }}>其他信息</span>}
                    bodyStyle={{ padding: '12px' }}
                  >
                    <Descriptions column={1} size="small" bordered>
                      <Descriptions.Item label="支付金额">
                        <Text strong style={{ color: '#f5222d', fontSize: 16 }}>
                          ¥{paymentAmount.toFixed(2)}
                        </Text>
                      </Descriptions.Item>
                      {discountedAmount > 0 && (
                        <Descriptions.Item label="优惠金额">
                          <Text style={{ color: '#fa8c16' }}>
                            -¥{discountedAmount.toFixed(2)}
                          </Text>
                        </Descriptions.Item>
                      )}
                      {shopName && (
                        <Descriptions.Item label="所属门店">
                          {shopName}
                        </Descriptions.Item>
                      )}
                      {selectedOrder.address && (
                        <Descriptions.Item label="收货地址">
                          <Space>
                            <EnvironmentOutlined />
                            {selectedOrder.address ||
                              selectedOrder.deliveryAddress ||
                              '-'}
                          </Space>
                        </Descriptions.Item>
                      )}
                      {selectedOrder.customerName && (
                        <Descriptions.Item label="客户姓名">
                          {selectedOrder.customerName || '-'}
                        </Descriptions.Item>
                      )}
                      {selectedOrder.deliveryTime &&
                        selectedOrder.deliveryTime !== null &&
                        selectedOrder.deliveryTime !== 0 && (
                          <Descriptions.Item label="配送时长">
                            {selectedOrder.deliveryTime}分钟
                          </Descriptions.Item>
                        )}
                    </Descriptions>
                  </Card>
                </div>
              );
            }

            // 其他平台的默认详情（保持原有样式）
            return (
              <Descriptions bordered column={2} size="small">
                <Descriptions.Item label="订单编号" span={2}>
                  {selectedOrder.orderNo || '-'}
                </Descriptions.Item>

                <Descriptions.Item label="订单平台">
                  {selectedOrder.platformName ||
                    (typeof selectedOrder.platform === 'string' &&
                    !['meituan', 'eleme', 'elem', 'jd'].includes(
                      selectedOrder.platform
                    )
                      ? selectedOrder.platform
                      : PLATFORM_NAMES[selectedOrder.platform as Platform] ||
                        String(selectedOrder.platform)) ||
                    '-'}
                </Descriptions.Item>

                <Descriptions.Item label="订单状态">
                  {selectedOrder.statusName ||
                    (typeof selectedOrder.status === 'string'
                      ? selectedOrder.status
                      : `状态${selectedOrder.status}`) ||
                    '-'}
                </Descriptions.Item>

                <Descriptions.Item label="下单时间">
                  {selectedOrder.orderTime || selectedOrder.createTime || '-'}
                  {selectedOrder.orderTime && (
                    <span style={{ marginLeft: 8, color: '#8c8c8c' }}>
                      (
                      {dayjs(selectedOrder.orderTime).format(
                        'YYYY-MM-DD HH:mm:ss'
                      )}
                      )
                    </span>
                  )}
                </Descriptions.Item>

                <Descriptions.Item label="配送时长">
                  {selectedOrder.deliveryTime &&
                  selectedOrder.deliveryTime !== null &&
                  selectedOrder.deliveryTime !== 0
                    ? `${selectedOrder.deliveryTime}分钟`
                    : '-'}
                </Descriptions.Item>

                <Descriptions.Item label="支付金额" span={1}>
                  <span style={{ color: '#f5222d', fontWeight: 600 }}>
                    {(() => {
                      const amount =
                        selectedOrder.paymentAmount ||
                        selectedOrder.actualAmount ||
                        0;
                      const numValue =
                        typeof amount === 'number'
                          ? amount
                          : parseFloat(String(amount || 0));
                      const finalAmount =
                        numValue > 10000 ? numValue / 100 : numValue;
                      return `¥${finalAmount.toFixed(2)}`;
                    })()}
                  </span>
                </Descriptions.Item>

                <Descriptions.Item label="预期收入" span={1}>
                  <span style={{ color: '#52c41a', fontWeight: 600 }}>
                    {(() => {
                      const income = selectedOrder.expectedIncome || 0;
                      const numValue =
                        typeof income === 'number'
                          ? income
                          : parseFloat(String(income || 0));
                      const finalAmount =
                        numValue > 10000 ? numValue / 100 : numValue;
                      return `¥${finalAmount.toFixed(2)}`;
                    })()}
                  </span>
                </Descriptions.Item>

                <Descriptions.Item label="优惠金额" span={1}>
                  <span style={{ color: '#fa8c16' }}>
                    {(() => {
                      const amount = selectedOrder.discountedAmount || 0;
                      const numValue =
                        typeof amount === 'number'
                          ? amount
                          : parseFloat(String(amount || 0));
                      const finalAmount =
                        numValue > 10000 ? numValue / 100 : numValue;
                      return `¥${finalAmount.toFixed(2)}`;
                    })()}
                  </span>
                </Descriptions.Item>

                <Descriptions.Item label="配送费" span={1}>
                  {(() => {
                    const fee = selectedOrder.deliveryFee || 0;
                    const numValue =
                      typeof fee === 'number'
                        ? fee
                        : parseFloat(String(fee || 0));
                    const finalAmount =
                      numValue > 10000 ? numValue / 100 : numValue;
                    return `¥${finalAmount.toFixed(2)}`;
                  })()}
                </Descriptions.Item>

                <Descriptions.Item label="商品信息" span={2}>
                  <div
                    style={{
                      maxHeight: 200,
                      overflowY: 'auto',
                      padding: '10px',
                      background: '#fafafa',
                      borderRadius: '4px',
                      wordBreak: 'break-word',
                      lineHeight: '1.6',
                      fontSize: 13,
                    }}
                  >
                    {(() => {
                      const products =
                        selectedOrder.products || selectedOrder.items || '';
                      if (!products) return '-';
                      if (typeof products === 'string') {
                        const productList = products.split(';');
                        return productList.map(
                          (item: string, index: number) => (
                            <div
                              key={index}
                              style={{
                                marginBottom:
                                  index < productList.length - 1 ? '8px' : 0,
                              }}
                            >
                              {item.trim()}
                            </div>
                          )
                        );
                      }
                      return products;
                    })()}
                  </div>
                </Descriptions.Item>

                {selectedOrder.shopName && (
                  <Descriptions.Item label="店铺名称" span={2}>
                    {selectedOrder.shopName || '-'}
                  </Descriptions.Item>
                )}

                {selectedOrder.address && (
                  <Descriptions.Item label="收货地址" span={2}>
                    {selectedOrder.address ||
                      selectedOrder.deliveryAddress ||
                      '-'}
                  </Descriptions.Item>
                )}

                {selectedOrder.customerName && (
                  <Descriptions.Item label="客户姓名" span={2}>
                    {selectedOrder.customerName || '-'}
                  </Descriptions.Item>
                )}

                {selectedOrder.confirmTime && (
                  <Descriptions.Item label="确认时间" span={2}>
                    {dayjs(selectedOrder.confirmTime).format(
                      'YYYY-MM-DD HH:mm:ss'
                    )}
                  </Descriptions.Item>
                )}

                {selectedOrder.completeTime && (
                  <Descriptions.Item label="完成时间" span={2}>
                    {dayjs(selectedOrder.completeTime).format(
                      'YYYY-MM-DD HH:mm:ss'
                    )}
                  </Descriptions.Item>
                )}
              </Descriptions>
            );
          })()
        )}
      </Modal>
    </div>
  );
};

export default OrderAnalysis;
