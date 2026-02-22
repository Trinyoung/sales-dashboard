// 美团外卖订单实时监控组件
import React, { useState } from 'react';
import {
  Table,
  Button,
  Card,
  Space,
  Tag,
  message,
  Statistic,
  Row,
  Col,
} from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useMeituanOrders } from '../../hooks/useMeituanOrders';
import {
  MeituanOrder,
  MeituanOrderStatus,
  MeituanPaymentStatus,
} from '../../types/meituan';
import type { ColumnsType } from 'antd/es/table';

// 订单状态映射
const statusMap: Record<MeituanOrderStatus, { text: string; color: string }> = {
  [MeituanOrderStatus.CREATED]: { text: '已创建', color: 'default' },
  [MeituanOrderStatus.CONFIRMED]: { text: '已确认', color: 'processing' },
  [MeituanOrderStatus.PREPARING]: { text: '备餐中', color: 'warning' },
  [MeituanOrderStatus.READY]: { text: '已备好', color: 'success' },
  [MeituanOrderStatus.DELIVERING]: { text: '配送中', color: 'processing' },
  [MeituanOrderStatus.COMPLETED]: { text: '已完成', color: 'success' },
  [MeituanOrderStatus.CANCELLED]: { text: '已取消', color: 'error' },
  [MeituanOrderStatus.REFUNDED]: { text: '已退款', color: 'error' },
};

// 支付状态映射
const paymentStatusMap: Record<
  MeituanPaymentStatus,
  { text: string; color: string }
> = {
  [MeituanPaymentStatus.UNPAID]: { text: '未支付', color: 'warning' },
  [MeituanPaymentStatus.PAID]: { text: '已支付', color: 'success' },
  [MeituanPaymentStatus.REFUNDING]: { text: '退款中', color: 'processing' },
  [MeituanPaymentStatus.REFUNDED]: { text: '已退款', color: 'error' },
};

// 格式化金额（分转元）
const formatAmount = (amount: number) => {
  return `¥${(amount / 100).toFixed(2)}`;
};

// 格式化时间
const formatTime = (timeStr: string) => {
  return new Date(timeStr).toLocaleString('zh-CN');
};

const MeituanOrders: React.FC = () => {
  const [newOrderCount, setNewOrderCount] = useState(0);

  const {
    orders,
    loading,
    error,
    startPolling,
    stopPolling,
    refresh,
    isPolling,
  } = useMeituanOrders(
    {
      pageSize: 50,
    },
    {
      interval: 5000, // 每5秒轮询一次
      autoStart: false,
      onNewOrder: order => {
        setNewOrderCount(prev => prev + 1);
        message.success(`新订单：${order.orderNo}`);
      },
      onOrderUpdate: order => {
        const statusInfo = statusMap[order.status];
        message.info(`订单 ${order.orderNo} 状态更新为：${statusInfo.text}`);
      },
      onError: error => {
        message.error(`获取订单失败：${error.message}`);
      },
    }
  );

  // 计算统计数据
  const stats = {
    total: orders.length,
    totalAmount: orders.reduce((sum, order) => sum + order.amount.actualPay, 0),
    todayOrders: orders.filter(order => {
      const orderDate = new Date(order.createTime).toDateString();
      const today = new Date().toDateString();
      return orderDate === today;
    }).length,
    pendingOrders: orders.filter(
      order =>
        order.status < MeituanOrderStatus.COMPLETED &&
        order.status !== MeituanOrderStatus.CANCELLED
    ).length,
  };

  // 表格列定义
  const columns: ColumnsType<MeituanOrder> = [
    {
      title: '订单号',
      dataIndex: 'orderNo',
      key: 'orderNo',
      width: 150,
      fixed: 'left',
    },
    {
      title: '店铺名称',
      dataIndex: 'shopName',
      key: 'shopName',
      width: 120,
    },
    {
      title: '订单状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: MeituanOrderStatus) => {
        const statusInfo = statusMap[status];
        return <Tag color={statusInfo.color}>{statusInfo.text}</Tag>;
      },
    },
    {
      title: '支付状态',
      dataIndex: 'paymentStatus',
      key: 'paymentStatus',
      width: 100,
      render: (paymentStatus: MeituanPaymentStatus) => {
        const paymentInfo = paymentStatusMap[paymentStatus];
        return <Tag color={paymentInfo.color}>{paymentInfo.text}</Tag>;
      },
    },
    {
      title: '商品信息',
      key: 'items',
      width: 200,
      render: (_, record) => (
        <div>
          {record.items.map((item, index) => (
            <div key={index} style={{ marginBottom: 4 }}>
              {item.name} × {item.quantity}
            </div>
          ))}
        </div>
      ),
    },
    {
      title: '收货地址',
      key: 'address',
      width: 200,
      render: (_, record) => (
        <div>
          <div>
            {record.address.name} {record.address.phone}
          </div>
          <div style={{ fontSize: 12, color: '#999' }}>
            {record.address.address}
          </div>
        </div>
      ),
    },
    {
      title: '订单金额',
      dataIndex: 'amount',
      key: 'amount',
      width: 120,
      render: amount => (
        <div>
          <div>实付：{formatAmount(amount.actualPay)}</div>
          <div style={{ fontSize: 12, color: '#999' }}>
            总价：{formatAmount(amount.totalPrice)}
          </div>
        </div>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 160,
      render: (time: string) => formatTime(time),
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      fixed: 'right',
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            size="small"
            onClick={() => {
              // 查看订单详情
              message.info(`查看订单详情：${record.orderNo}`);
            }}
          >
            详情
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <Card>
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Statistic title="总订单数" value={stats.total} />
          </Col>
          <Col span={6}>
            <Statistic
              title="总金额"
              value={formatAmount(stats.totalAmount)}
              prefix="¥"
            />
          </Col>
          <Col span={6}>
            <Statistic title="今日订单" value={stats.todayOrders} />
          </Col>
          <Col span={6}>
            <Statistic title="待处理订单" value={stats.pendingOrders} />
          </Col>
        </Row>

        <Space style={{ marginBottom: 16 }}>
          {isPolling ? (
            <Button
              type="primary"
              icon={<PauseCircleOutlined />}
              onClick={stopPolling}
            >
              停止监控
            </Button>
          ) : (
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={startPolling}
            >
              开始监控
            </Button>
          )}
          <Button icon={<ReloadOutlined />} onClick={refresh} loading={loading}>
            刷新
          </Button>
          {newOrderCount > 0 && <Tag color="red">新订单：{newOrderCount}</Tag>}
        </Space>

        {error && (
          <div style={{ marginBottom: 16, color: 'red' }}>
            错误：{error.message}
          </div>
        )}

        <Table
          columns={columns}
          dataSource={orders}
          loading={loading}
          rowKey="orderId"
          scroll={{ x: 1500 }}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showTotal: total => `共 ${total} 条订单`,
          }}
        />
      </Card>
    </div>
  );
};

export default MeituanOrders;
