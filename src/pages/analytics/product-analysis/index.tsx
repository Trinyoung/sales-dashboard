// 商品分析页面

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Card,
  Table,
  Row,
  Col,
  Select,
  DatePicker,
  Input,
  Button,
  message,
  Space,
  Tag,
  Statistic,
} from 'antd';
import {
  ReloadOutlined,
  ShoppingCartOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import type { ColumnsType } from 'antd/es/table';
import productAnalysisService from './service';
import {
  ProductStatistics,
  ProductStatisticsSummary,
  ProductAnalysisQuery,
} from './models';
import storeService from '../../store/service';
import { Store } from '../../store/models';
import channelService from '../../settings/service';
import { ChannelType, Channel } from '../../settings/model';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { Search } = Input;

const ProductAnalysisPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ProductStatistics[]>([]);
  const [summary, setSummary] = useState<ProductStatisticsSummary | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
    dayjs().subtract(30, 'day'),
    dayjs(),
  ]);
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('');

  // 获取门店列表
  useEffect(() => {
    const fetchStores = async () => {
      try {
        const storeData = await storeService.getStores();
        setStores(storeData);
        if (storeData && storeData.length > 0) {
          const firstStore = storeData[0];
          const defaultStoreId = firstStore.storeCode || firstStore._id || '';
          if (defaultStoreId) {
            setSelectedStoreId(defaultStoreId);
          }
        }
      } catch (error) {
        console.error('获取门店列表失败:', error);
        message.error('获取门店列表失败');
      }
    };
    fetchStores();
  }, []);

  // 获取进货渠道列表
  useEffect(() => {
    const fetchChannels = async () => {
      try {
        const channelData = await channelService.getChannels({
          type: ChannelType.Import,
        });
        setChannels(channelData);
      } catch (error) {
        console.error('获取进货渠道列表失败:', error);
        // 不显示错误，因为可能没有这个接口
      }
    };
    fetchChannels();
  }, []);

  // 获取商品分析数据
  const fetchData = useCallback(async () => {
    if (!selectedStoreId) {
      message.warning('请先选择门店');
      return;
    }

    try {
      setLoading(true);

      const startDate = dateRange[0]?.format('YYYY-MM-DD');
      const endDate = dateRange[1]?.format('YYYY-MM-DD');

      if (!startDate || !endDate) {
        message.warning('请选择日期范围');
        return;
      }

      // 调用新的商品采购统计接口
      const response = await productAnalysisService.getProductStatistics({
        storeId: selectedStoreId,
        startDate,
        endDate,
        productName: searchKeyword || undefined,
        channelId: selectedChannelId || undefined,
      });

      // 应用前端搜索过滤（如果后端不支持）
      let filteredData = response.data || [];
      if (searchKeyword && searchKeyword.trim()) {
        const keyword = searchKeyword.toLowerCase();
        filteredData = filteredData.filter(
          item =>
            item.productName.toLowerCase().includes(keyword) ||
            item.productCode.toLowerCase().includes(keyword)
        );
      }

      setData(filteredData);
      setSummary(response.summary || null);
    } catch (error) {
      console.error('获取商品分析数据失败:', error);
      message.error('获取商品分析数据失败');
      setData([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [selectedStoreId, dateRange, searchKeyword, selectedChannelId]);

  // 初始加载数据
  useEffect(() => {
    if (selectedStoreId) {
      fetchData();
    }
  }, [selectedStoreId, fetchData]);

  // 使用 API 返回的汇总数据，如果没有则计算
  const displaySummary = useMemo(() => {
    if (summary) {
      return {
        totalProducts: summary.productCount,
        totalQuantity: summary.totalQuantity,
        totalAmount: summary.totalWholesaleAmount,
        totalFreightAmount: summary.totalFreightAmount,
        totalStoreAmount: summary.totalStoreAmount,
        overallAvgPrice: summary.overallAvgPrice,
      };
    }
    // 如果没有汇总数据，从前端计算
    return {
      totalProducts: data.length,
      totalQuantity: data.reduce((sum, item) => sum + item.totalQuantity, 0),
      totalAmount: data.reduce(
        (sum, item) => sum + item.totalWholesaleAmount,
        0
      ),
      totalFreightAmount: data.reduce(
        (sum, item) => sum + item.totalFreightAmount,
        0
      ),
      totalStoreAmount: data.reduce(
        (sum, item) => sum + item.totalStoreAmount,
        0
      ),
      overallAvgPrice: 0,
    };
  }, [summary, data]);

  // 表格列定义
  const columns: ColumnsType<ProductStatistics> = [
    {
      title: '商品名称',
      dataIndex: 'productName',
      key: 'productName',
      width: 200,
      fixed: 'left',
      ellipsis: true,
    },
    {
      title: '商品编码',
      dataIndex: 'productCode',
      key: 'productCode',
      width: 120,
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (category: string) => <Tag color="blue">{category}</Tag>,
    },
    {
      title: '单位',
      dataIndex: 'unit',
      key: 'unit',
      width: 80,
      render: (unit: string) => unit || '-',
    },
    {
      title: '采购次数',
      dataIndex: 'purchaseCount',
      key: 'purchaseCount',
      width: 100,
      align: 'right',
      sorter: (a, b) => a.purchaseCount - b.purchaseCount,
    },
    {
      title: '总数量',
      dataIndex: 'totalQuantity',
      key: 'totalQuantity',
      width: 120,
      align: 'right',
      render: (value: number, record: ProductStatistics) => {
        const unit = record.unit || '';
        return `${value?.toLocaleString('zh-CN', { maximumFractionDigits: 3 })} ${unit}`;
      },
      sorter: (a, b) => a.totalQuantity - b.totalQuantity,
    },
    {
      title: '总批发金额',
      dataIndex: 'totalWholesaleAmount',
      key: 'totalWholesaleAmount',
      width: 130,
      align: 'right',
      render: (value: number) =>
        `¥${value?.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      sorter: (a, b) => a.totalWholesaleAmount - b.totalWholesaleAmount,
    },
    {
      title: '总门店金额',
      dataIndex: 'totalStoreAmount',
      key: 'totalStoreAmount',
      width: 130,
      align: 'right',
      render: (value: number) =>
        value > 0
          ? `¥${value?.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : '-',
      sorter: (a, b) => a.totalStoreAmount - b.totalStoreAmount,
    },
    {
      title: '总运费',
      dataIndex: 'totalFreightAmount',
      key: 'totalFreightAmount',
      width: 110,
      align: 'right',
      render: (value: number) =>
        value > 0
          ? `¥${value?.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : '-',
      sorter: (a, b) => a.totalFreightAmount - b.totalFreightAmount,
    },
    {
      title: '平均批发价',
      dataIndex: 'avgWholesalePrice',
      key: 'avgWholesalePrice',
      width: 120,
      align: 'right',
      render: (value: number) =>
        `¥${value?.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      sorter: (a, b) => a.avgWholesalePrice - b.avgWholesalePrice,
    },
    {
      title: '最高批发价',
      dataIndex: 'maxWholesalePrice',
      key: 'maxWholesalePrice',
      width: 120,
      align: 'right',
      render: (value: number) =>
        `¥${value?.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      sorter: (a, b) => a.maxWholesalePrice - b.maxWholesalePrice,
    },
    {
      title: '最低批发价',
      dataIndex: 'minWholesalePrice',
      key: 'minWholesalePrice',
      width: 120,
      align: 'right',
      render: (value: number) =>
        `¥${value?.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      sorter: (a, b) => a.minWholesalePrice - b.minWholesalePrice,
    },
    {
      title: '平均价格',
      dataIndex: 'avgPrice',
      key: 'avgPrice',
      width: 120,
      align: 'right',
      render: (value: number) =>
        `¥${value?.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      sorter: (a, b) => a.avgPrice - b.avgPrice,
    },
    {
      title: '最后采购日期',
      dataIndex: 'lastPurchaseDate',
      key: 'lastPurchaseDate',
      width: 120,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD'),
      sorter: (a, b) =>
        dayjs(a.lastPurchaseDate).unix() - dayjs(b.lastPurchaseDate).unix(),
    },
  ];

  return (
    <div style={{ padding: '24px', background: '#f0f2f5', minHeight: '100vh' }}>
      <Card
        title={
          <Space>
            <ShoppingCartOutlined />
            <span>商品分析</span>
          </Space>
        }
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={fetchData}
            loading={loading}
          >
            刷新
          </Button>
        }
      >
        {/* 筛选条件 */}
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Select
              placeholder="选择门店"
              value={selectedStoreId}
              onChange={setSelectedStoreId}
              style={{ width: '100%' }}
              allowClear
            >
              {stores.map(store => (
                <Option
                  key={store.storeCode || store._id}
                  value={store.storeCode || store._id}
                >
                  {store.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={8}>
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
            <Select
              placeholder="选择渠道"
              value={selectedChannelId}
              onChange={setSelectedChannelId}
              style={{ width: '100%' }}
              allowClear
            >
              {channels.map(channel => (
                <Option key={channel._id} value={channel._id}>
                  {channel.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={6}>
            <Search
              placeholder="搜索商品名称"
              value={searchKeyword}
              onChange={e => setSearchKeyword(e.target.value)}
              onSearch={fetchData}
              enterButton={<SearchOutlined />}
              allowClear
            />
          </Col>
        </Row>

        {/* 汇总统计 */}
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={4}>
            <Card>
              <Statistic
                title="商品总数"
                value={displaySummary.totalProducts}
                prefix={<ShoppingCartOutlined />}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card>
              <Statistic
                title="总采购次数"
                value={summary?.totalPurchaseCount || 0}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card>
              <Statistic
                title="总数量"
                value={displaySummary.totalQuantity}
                precision={2}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card>
              <Statistic
                title="总批发金额"
                value={displaySummary.totalAmount}
                prefix="¥"
                precision={2}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card>
              <Statistic
                title="总门店金额"
                value={displaySummary.totalStoreAmount}
                prefix="¥"
                precision={2}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card>
              <Statistic
                title="总运费"
                value={displaySummary.totalFreightAmount}
                prefix="¥"
                precision={2}
              />
            </Card>
          </Col>
        </Row>

        {/* 商品列表表格 */}
        <Table
          columns={columns}
          dataSource={data}
          loading={loading}
          rowKey={record => `${record.productCode}-${record.productName}`}
          scroll={{ x: 1800 }}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showTotal: total => `共 ${total} 条记录`,
          }}
        />
      </Card>
    </div>
  );
};

export default ProductAnalysisPage;
