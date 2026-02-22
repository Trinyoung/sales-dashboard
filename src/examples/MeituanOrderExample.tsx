// 美团外卖订单获取功能使用示例

import React from 'react';
import { initMeituanService } from '../services/meituan';
import { useMeituanOrders } from '../hooks/useMeituanOrders';
import { Button, List, Card, Tag } from 'antd';

/**
 * 示例 1: 初始化服务
 * 在应用启动时调用
 */
export function initExample() {
  // 在实际应用中，这些配置应该从环境变量或配置文件读取
  initMeituanService({
    appKey: process.env.VITE_MEITUAN_APP_KEY || 'YOUR_APP_KEY',
    appSecret: process.env.VITE_MEITUAN_APP_SECRET || 'YOUR_APP_SECRET',
    baseUrl: 'https://openapi.waimai.meituan.com',
    timeout: 5000,
  });
}

/**
 * 示例 2: 使用 Hook 获取订单数据
 */
export function OrderListExample() {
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
      pageSize: 20,
      // startTime: '1640000000', // 可选：开始时间戳
      // endTime: '1640096000',   // 可选：结束时间戳
    },
    {
      interval: 5000, // 每5秒轮询一次
      autoStart: false,
      onNewOrder: order => {
        console.log('收到新订单：', order.orderNo);
        // 可以在这里显示通知、播放提示音等
      },
      onOrderUpdate: order => {
        console.log('订单状态更新：', order.orderNo, order.status);
      },
      onError: error => {
        console.error('获取订单失败：', error);
      },
    }
  );

  return (
    <Card title="美团外卖订单监控">
      <div style={{ marginBottom: 16 }}>
        <Button
          type="primary"
          onClick={isPolling ? stopPolling : startPolling}
          style={{ marginRight: 8 }}
        >
          {isPolling ? '停止监控' : '开始监控'}
        </Button>
        <Button onClick={refresh} loading={loading}>
          刷新
        </Button>
      </div>

      {error && (
        <div style={{ color: 'red', marginBottom: 16 }}>
          错误：{error.message}
        </div>
      )}

      <List
        loading={loading}
        dataSource={orders}
        renderItem={order => (
          <List.Item>
            <div>
              <div>
                <strong>订单号：</strong>
                {order.orderNo}
                <Tag color="blue" style={{ marginLeft: 8 }}>
                  {order.status}
                </Tag>
              </div>
              <div>
                <strong>店铺：</strong>
                {order.shopName}
              </div>
              <div>
                <strong>金额：</strong>¥
                {(order.amount.actualPay / 100).toFixed(2)}
              </div>
              <div>
                <strong>时间：</strong>
                {new Date(order.createTime).toLocaleString()}
              </div>
            </div>
          </List.Item>
        )}
      />
    </Card>
  );
}

/**
 * 示例 3: 直接使用服务类
 */
export async function directServiceExample() {
  const { getMeituanService } = await import('../services/meituan');

  try {
    const service = getMeituanService();

    // 获取订单列表
    const ordersResponse = await service.getOrders({
      page: 1,
      pageSize: 50,
      startTime: Math.floor(Date.now() / 1000 - 86400).toString(), // 最近24小时
      endTime: Math.floor(Date.now() / 1000).toString(),
    });

    console.log('订单列表：', ordersResponse.orders);
    console.log('总数：', ordersResponse.total);

    // 获取订单详情
    if (ordersResponse.orders.length > 0) {
      const orderDetail = await service.getOrderById(
        ordersResponse.orders[0].orderId
      );
      console.log('订单详情：', orderDetail);
    }

    // 获取店铺列表
    const shops = await service.getShops();
    console.log('店铺列表：', shops);
  } catch (error) {
    console.error('操作失败：', error);
  }
}
