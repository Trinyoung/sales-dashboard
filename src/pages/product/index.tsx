import { Table, message } from 'antd';
import { useState, useEffect, useCallback } from 'react';
import type { Product } from './model';
import { get } from '../../utils/request';

interface ProductApiResponse {
  result?: Product[];
  list?: Product[];
  total?: number;
}

export default function Product() {
  const [data, setData] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Record<string, string>>({});
  
  // 商品管理页面， 主要功能是管理商品新建、编辑、删除、查询等操作。
  // 该页面主要的是列表展示数据。列表中包含商品的名称、编码、条形码、价格、库存、销售数量、销售金额、进货数量、进货金额、利润、毛利率等。
  
  const columns = [
    {
      title: '商品名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '商品编码',
      dataIndex: 'code',
      key: 'code',
    },
    {
      title: '条形码',
      dataIndex: 'barcode',
      key: 'barcode',
    },
    {
      title: '价格',
      dataIndex: 'price',
      key: 'price',
      render: (value: number) => value ? `¥${value.toFixed(2)}` : '-',
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
    },
    {
      title: '销售数量',
      dataIndex: 'salesQuantity',
      key: 'salesQuantity',
    },
    {
      title: '销售金额',
      dataIndex: 'salesAmount',
      key: 'salesAmount',
      render: (value: number) => value ? `¥${value.toFixed(2)}` : '-',
    },
    {
      title: '进货数量',
      dataIndex: 'purchaseQuantity',
      key: 'purchaseQuantity',
    },
    {
      title: '进货金额',
      dataIndex: 'purchaseAmount',
      key: 'purchaseAmount',
      render: (value: number) => value ? `¥${value.toFixed(2)}` : '-',
    },
    {
      title: '利润',
      dataIndex: 'profit',
      key: 'profit',
      render: (value: number) => value ? `¥${value.toFixed(2)}` : '-',
    },
    {
      title: '毛利率',
      dataIndex: 'profitRate',
      key: 'profitRate',
      render: (value: number) => value ? `${(value * 100).toFixed(2)}%` : '-',
    },
  ];
  
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      // 根据测试，接口返回的是数组格式 []
      const result = await get<Product[] | ProductApiResponse>('/product', { 
        params: { 
          page: String(page), 
          pageSize: String(pageSize), 
          ...(search && { search }), 
          ...(Object.keys(sort).length > 0 && { sort: JSON.stringify(sort) })
        } 
      });
      
      // 处理不同的返回格式
      if (Array.isArray(result)) {
        // 如果返回的是数组
        setData(result);
        setTotal(result.length);
      } else if (result && 'result' in result && Array.isArray(result.result)) {
        // 如果返回的是 { result, total } 格式
    setData(result.result);
        setTotal(result.total || 0);
      } else if (result && 'list' in result && Array.isArray(result.list)) {
        // 如果返回的是 { list, total } 格式
        setData(result.list);
        setTotal(result.total || 0);
      } else {
        setData([]);
        setTotal(0);
      }
    } catch (error) {
      console.error('获取商品数据失败:', error);
      message.error('获取商品数据失败');
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, sort]);

  // 初始加载数据
  useEffect(() => {
    fetchData();
  }, [fetchData]);
  
  return (
    <div style={{ padding: '24px', background: '#f0f2f5', minHeight: '100vh' }}>
      <Table 
        dataSource={data} 
        columns={columns} 
        loading={loading}
        rowKey="_id"
        pagination={{ 
          pageSize, 
          total, 
          current: page, 
          showSizeChanger: true,
          showTotal: (total) => `共 ${total} 条记录`,
          onChange: (newPage, newPageSize) => {
            setPage(newPage);
            setPageSize(newPageSize);
          }
        }}
      />
    </div>
  );
}
