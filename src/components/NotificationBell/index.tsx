// 消息提醒组件

import React, { useState, useEffect, useCallback } from 'react';
import {
  Badge,
  Popover,
  List,
  Typography,
  Button,
  Space,
  Empty,
  Tag,
} from 'antd';
import {
  BellOutlined,
  CheckOutlined,
  DeleteOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-cn';
import notificationService from '../../services/notification';
import { Notification, NotificationCount } from '../../types/notification';
import styles from './index.module.css';

dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

const { Text, Paragraph } = Typography;

const NotificationBell: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [count, setCount] = useState<NotificationCount>({
    total: 0,
    unread: 0,
  });
  const [visible, setVisible] = useState(false);

  // 获取类型标签颜色
  const getTypeColor = (
    type?: Notification['notification_type'] | Notification['type']
  ) => {
    const notificationType = type || 'info';
    switch (notificationType) {
      case 'success':
        return 'success';
      case 'warning':
        return 'warning';
      case 'error':
        return 'error';
      default:
        return 'default';
    }
  };

  // 标记为已读
  const handleMarkAsRead = useCallback(async (id: string | number) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications(notificationService.getNotifications());
      setCount(notificationService.getCount());
    } catch (error) {
      console.error('标记已读失败:', error);
    }
  }, []);

  // 标记全部为已读
  const handleMarkAllAsRead = useCallback(async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications(notificationService.getNotifications());
      setCount(notificationService.getCount());
    } catch (error) {
      console.error('标记所有已读失败:', error);
    }
  }, []);

  // 删除消息
  const handleDelete = useCallback((id: string) => {
    notificationService.deleteNotification(id);
    setNotifications(notificationService.getNotifications());
    setCount(notificationService.getCount());
  }, []);

  // 清空所有消息
  const handleClearAll = useCallback(() => {
    notificationService.clearAll();
    setNotifications(notificationService.getNotifications());
    setCount(notificationService.getCount());
  }, []);

  // 点击消息
  const handleNotificationClick = useCallback(
    (notification: Notification) => {
      if (!notification.is_read && !notification.read) {
        handleMarkAsRead(notification.id);
      }
      if (notification.link) {
        window.location.href = notification.link;
      }
    },
    [handleMarkAsRead]
  );

  // 初始化：连接 SSE 和加载消息
  useEffect(() => {
    // 先加载历史通知
    notificationService.loadHistoryNotifications(50).then(() => {
      setNotifications(notificationService.getNotifications());
      setCount(notificationService.getCount());
    });

    // 连接 SSE（使用默认配置：2秒轮询间隔）
    // 已关闭 SSE 连接
    // notificationService.connect({
    //   pollInterval: 2.0,
    // });

    // 初始化消息列表
    setNotifications(notificationService.getNotifications());
    setCount(notificationService.getCount());

    // 监听新消息
    const unsubscribeNotification = notificationService.onNotification(
      notification => {
        setNotifications(notificationService.getNotifications());
        setCount(notificationService.getCount());
      }
    );

    // 监听数量变化
    const unsubscribeCount = notificationService.onCountChange(newCount => {
      setCount(newCount);
    });

    // 清理函数
    return () => {
      unsubscribeNotification();
      unsubscribeCount();
      notificationService.disconnect();
    };
  }, []);

  // 弹窗内容
  const popoverContent = (
    <div className={styles.popoverContent}>
      <div className={styles.popoverHeader}>
        <div className={styles.headerContent}>
          <Text strong>消息通知</Text>
          <Space>
            {count.unread > 0 && (
              <Button
                type="link"
                size="small"
                icon={<CheckOutlined />}
                onClick={handleMarkAllAsRead}
              >
                全部已读
              </Button>
            )}
            {notifications.length > 0 && (
              <Button
                type="link"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={handleClearAll}
              >
                清空
              </Button>
            )}
          </Space>
        </div>
      </div>
      <div className={styles.popoverBody}>
        {notifications.length === 0 ? (
          <Empty
            description="暂无消息"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            className={styles.emptyState}
          />
        ) : (
          <List
            dataSource={notifications}
            renderItem={notification => (
              <List.Item
                className={`${styles.notificationItem} ${!notification.is_read && !notification.read ? styles.unread : ''}`}
                onClick={() => handleNotificationClick(notification)}
              >
                <div className={styles.notificationContent}>
                  <div className={styles.notificationHeader}>
                    <Space>
                      <Tag
                        color={getTypeColor(
                          notification.notification_type || notification.type
                        )}
                        size="small"
                      >
                        {notification.notification_type ||
                          notification.type ||
                          'info'}
                      </Tag>
                      <Text strong className={styles.notificationTitle}>
                        {notification.title}
                      </Text>
                    </Space>
                    <Space>
                      <Text
                        type="secondary"
                        className={styles.notificationTime}
                      >
                        {dayjs(
                          notification.created_at || notification.timestamp
                        ).fromNow()}
                      </Text>
                      <Button
                        type="text"
                        size="small"
                        icon={<CloseOutlined />}
                        className={styles.deleteButton}
                        onClick={e => {
                          e.stopPropagation();
                          handleDelete(notification.id);
                        }}
                      />
                    </Space>
                  </div>
                  <Paragraph
                    className={styles.notificationText}
                    ellipsis={{ rows: 2, expandable: false }}
                  >
                    {notification.message || notification.content}
                  </Paragraph>
                </div>
              </List.Item>
            )}
          />
        )}
      </div>
    </div>
  );

  return (
    <Popover
      content={popoverContent}
      title={null}
      trigger="click"
      placement="bottomRight"
      visible={visible}
      onVisibleChange={setVisible}
      overlayClassName={styles.popover}
      overlayStyle={{ width: '400px' }}
    >
      <Badge count={count.unread} size="small" offset={[-2, 2]}>
        <Button
          type="text"
          icon={<BellOutlined style={{ fontSize: 18 }} />}
          className={styles.bellButton}
          style={{
            height: '100%',
            padding: '0 8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        />
      </Badge>
    </Popover>
  );
};

export default NotificationBell;
