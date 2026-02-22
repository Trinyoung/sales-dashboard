import { FC, useEffect } from 'react';
import { Table } from 'antd';
import { ColumnType, TablePaginationConfig, TableProps } from 'antd/es/table';
import { TableRowSelection } from 'antd/es/table/interface';
// import useRowSelection from '@/hooks/useRowSelection'
interface ListParams {
  pagination?: false | TablePaginationConfig;
  result?: PaginationResult<any>;
  columns: ColumnType<any>[];
  onPageChange?: (
    pagination: { current: number; pageSize: number },
    filters?: any,
    sorter?: any
  ) => void;
  total?: number;
  rowSelection?: TableRowSelection<any>;
  rowKey?: string;
  onSelectionChange?: (
    selectedRowKeys: React.Key[],
    selectedRows: any[]
  ) => void;
  tableProps?: TableProps<any>;
  loading?: boolean;
}
const List: FC<ListParams> = ({
  result,
  columns,
  pagination,
  onPageChange,
  rowSelection,
  rowKey,
  tableProps,
  loading,
}) => {
  const defaultProps = {
    dataSource: result?.result || result?.records || result?.list || [],
    columns: columns,
    loading: loading,
    pagination:
      pagination === false
        ? false
        : {
            current: 1,
            pageSize: 10,
            showQuickJumper: true,
            showTotal: () => `共${result?.total || 0}条`,
            total: Number(result?.total || 0) || 0,
            onChange: (current: number, size: number) => {
              onPageChange?.({ current, pageSize: size });
            },
            ...pagination,
          },
    rowSelection: {},
  };
  useEffect(() => {
    console.log(pagination, pagination);
  }, [pagination]);
  return (
    <>
      <Table
        {...defaultProps}
        columns={columns}
        scroll={{ x: 'max-content' }}
        rowSelection={rowSelection}
        rowKey={rowKey}
        {...tableProps}
      ></Table>
    </>
  );
};
export default List;
