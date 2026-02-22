import SearchFilter from './components/SearchFilter';
import List from './components/List';
import { FilterParams } from './components/SearchFilter/type';
import { useState } from 'react';
import { get } from '../../utils/request';

interface SalesRecord {
  _id: string;
  businessDate: string;
  receivable: number;
  received: number;
}

interface QueryParams {
  dateRange?: [string, string];
  [key: string]: string | [string, string] | undefined;
}

interface ApiResponse {
  result: SalesRecord[];
  total: number;
}

const Journal = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ApiResponse>({ result: [], total: 0 });

  const fetchData = async (params: QueryParams) => {
    setLoading(true);
    try {
      // 转换日期范围参数为字符串
      const queryParams: Record<string, string> = {};
      Object.entries(params).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          queryParams[`${key}Start`] = value[0];
          queryParams[`${key}End`] = value[1];
        } else if (value !== undefined) {
          queryParams[key] = value;
        }
      });

      const result = await get<ApiResponse>('/api/sales/journal', {
        params: queryParams,
      });
      setData(result);
    } catch (error) {
      console.error('获取数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const searchFilterProps: FilterParams = {
    handleSubmit(val) {
      fetchData(val);
    },
    filterItems: [
      {
        type: 'RangePicker',
        label: '业务日期',
        name: 'dateRange',
        options: {
          format: 'YYYY-MM-DD',
        },
      },
    ],
  };

  const columns = [
    {
      dataIndex: '_id',
      title: '销售时间',
      key: '_id',
    },
    {
      dataIndex: 'businessDate',
      title: '业务时间',
    },
    {
      dataIndex: 'receivable',
      title: '应收',
    },
    {
      dataIndex: 'received',
      title: '实收',
    },
  ];

  return (
    <>
      <SearchFilter {...searchFilterProps}></SearchFilter>
      <List
        tableProps={{
          bordered: true,
        }}
        loading={loading}
        columns={columns}
        result={data}
      ></List>
    </>
  );
};

export default Journal;
