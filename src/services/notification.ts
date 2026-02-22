// 消息通知服务（SSE）
// 基于 AI-enhanced BI 项目的通知接口文档

import { Notification, NotificationCount } from '../types/notification';
import http from '../utils/http';

interface SSEConnectionOptions {
  pollInterval?: number; // 轮询间隔（秒），默认 2.0，范围 0.5-10.0
  lastNotificationId?: number | string; // 最后接收到的通知ID，用于增量推送
  timeout?: number; // 超时时间（秒），默认不超时，最小 10.0
}

class NotificationService {
  private eventSource: EventSource | null = null;
  private listeners: Set<(notification: Notification) => void> = new Set();
  private countListeners: Set<(count: NotificationCount) => void> = new Set();
  private notifications: Notification[] = [];
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 3000;
  private connected = false;
  private lastNotificationId: number | string | null = null;

  /**
   * 连接 SSE 服务器
   * 使用 /api/v1/notifications/stream 端点（通过代理）
   */
  connect(options: SSEConnectionOptions = {}): void {
    if (this.eventSource) {
      this.disconnect();
    }

    try {
      // 构建 SSE URL，使用 /api/v1 代理到 AI-enhanced BI 服务
      const params = new URLSearchParams();
      if (options.pollInterval !== undefined) {
        params.append('poll_interval', options.pollInterval.toString());
      }
      if (options.lastNotificationId !== undefined) {
        params.append(
          'last_notification_id',
          options.lastNotificationId.toString()
        );
      } else if (this.lastNotificationId !== null) {
        params.append(
          'last_notification_id',
          this.lastNotificationId.toString()
        );
      }
      if (options.timeout !== undefined) {
        params.append('timeout', options.timeout.toString());
      }

      const sseUrl = `/api/v1/notifications/stream${params.toString() ? '?' + params.toString() : ''}`;
      console.log('[NotificationService] 连接 SSE:', sseUrl);
      this.eventSource = new EventSource(sseUrl);

      // 监听 connected 事件
      this.eventSource.addEventListener('connected', event => {
        try {
          const data = JSON.parse(event.data);
          console.log('[NotificationService] 连接成功:', data);
          this.connected = true;
          this.reconnectAttempts = 0;
        } catch (error) {
          console.error(
            '[NotificationService] 解析 connected 事件失败:',
            error
          );
        }
      });

      // 监听 notification 事件（新通知）
      this.eventSource.addEventListener('notification', event => {
        try {
          const data = JSON.parse(event.data);
          console.log('[NotificationService] 收到新通知:', data);

          // 转换为内部通知格式
          const notification: Notification = {
            id: data.id,
            title: data.title,
            message: data.message,
            content: data.message, // 兼容字段
            notification_type: data.notification_type,
            type: data.notification_type, // 兼容字段
            level: data.level,
            metadata: data.metadata,
            is_read: data.is_read || false,
            read: data.is_read || false, // 兼容字段
            read_at: data.read_at,
            created_at: data.created_at,
            timestamp: data.timestamp || data.created_at, // 兼容字段
          };

          // 更新最后接收到的通知ID
          if (
            typeof notification.id === 'number' &&
            (this.lastNotificationId === null ||
              notification.id > Number(this.lastNotificationId))
          ) {
            this.lastNotificationId = notification.id;
          }

          this.notifications.unshift(notification); // 新消息添加到最前面
          this.notifyListeners(notification);
          this.updateCount();
        } catch (error) {
          console.error(
            '[NotificationService] 解析 notification 事件失败:',
            error
          );
        }
      });

      // 监听 heartbeat 事件（心跳）
      this.eventSource.addEventListener('heartbeat', event => {
        try {
          const data = JSON.parse(event.data);
          console.log('[NotificationService] 心跳:', data.timestamp);
          // 心跳用于检测连接是否正常，可以在这里更新连接状态
        } catch (error) {
          console.error(
            '[NotificationService] 解析 heartbeat 事件失败:',
            error
          );
        }
      });

      // 监听 error 事件（SSE 错误事件）
      this.eventSource.addEventListener('error', event => {
        try {
          const data = JSON.parse(event.data);
          console.error('[NotificationService] SSE 错误事件:', data);
        } catch (error) {
          // 如果解析失败，可能是连接错误
          console.error('[NotificationService] SSE 连接错误:', event);
        }
        this.handleReconnect();
      });

      // 监听 timeout 事件
      this.eventSource.addEventListener('timeout', event => {
        try {
          const data = JSON.parse(event.data);
          console.log('[NotificationService] 连接超时:', data);
          this.disconnect();
          // 可以在这里实现重新连接逻辑
          setTimeout(() => {
            this.connect({
              lastNotificationId: this.lastNotificationId || undefined,
            });
          }, 5000);
        } catch (error) {
          console.error('[NotificationService] 解析 timeout 事件失败:', error);
        }
      });

      // 监听原生错误事件（EventSource 的错误）
      this.eventSource.onerror = error => {
        console.error('[NotificationService] EventSource 错误:', error);
        if (this.eventSource?.readyState === EventSource.CLOSED) {
          this.connected = false;
          this.handleReconnect();
        }
      };

      // 监听连接打开
      this.eventSource.onopen = () => {
        console.log('[NotificationService] SSE 连接已打开');
        this.connected = true;
        this.reconnectAttempts = 0;
      };

      this.reconnectAttempts = 0;
    } catch (error) {
      console.error('[NotificationService] 创建 SSE 连接失败:', error);
      this.handleReconnect();
    }
  }

  /**
   * 处理重连逻辑
   */
  private handleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('SSE 重连次数已达上限');
      return;
    }

    this.reconnectAttempts++;
    setTimeout(() => {
      console.log(
        `尝试重连 SSE (${this.reconnectAttempts}/${this.maxReconnectAttempts})`
      );
      this.connect();
    }, this.reconnectDelay);
  }

  /**
   * 断开 SSE 连接
   */
  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  /**
   * 添加消息监听器
   */
  onNotification(callback: (notification: Notification) => void): () => void {
    this.listeners.add(callback);
    // 返回取消监听的函数
    return () => {
      this.listeners.delete(callback);
    };
  }

  /**
   * 添加数量变化监听器
   */
  onCountChange(callback: (count: NotificationCount) => void): () => void {
    this.countListeners.add(callback);
    // 返回取消监听的函数
    return () => {
      this.countListeners.delete(callback);
    };
  }

  /**
   * 通知所有监听器
   */
  private notifyListeners(notification: Notification): void {
    this.listeners.forEach(callback => {
      try {
        callback(notification);
      } catch (error) {
        console.error('通知监听器执行失败:', error);
      }
    });
  }

  /**
   * 更新消息数量并通知监听器
   */
  private updateCount(): void {
    const count: NotificationCount = {
      total: this.notifications.length,
      unread: this.notifications.filter(n => !n.is_read && !n.read).length,
    };
    this.countListeners.forEach(callback => {
      try {
        callback(count);
      } catch (error) {
        console.error('[NotificationService] 数量监听器执行失败:', error);
      }
    });
  }

  /**
   * 获取所有消息
   */
  getNotifications(): Notification[] {
    return [...this.notifications];
  }

  /**
   * 获取消息数量
   */
  getCount(): NotificationCount {
    return {
      total: this.notifications.length,
      unread: this.notifications.filter(n => !n.is_read && !n.read).length,
    };
  }

  /**
   * 标记消息为已读（调用 REST API）
   */
  async markAsRead(id: string | number): Promise<void> {
    try {
      // 调用 REST API 标记为已读
      await http.put(`/api/v1/notifications/${id}/read`);

      // 更新本地状态
      const notification = this.notifications.find(n => n.id === id);
      if (notification) {
        notification.is_read = true;
        notification.read = true; // 兼容字段
        notification.read_at = new Date().toISOString();
        this.updateCount();
      }
    } catch (error) {
      console.error('[NotificationService] 标记已读失败:', error);
      // 即使 API 调用失败，也更新本地状态（乐观更新）
      const notification = this.notifications.find(n => n.id === id);
      if (notification) {
        notification.is_read = true;
        notification.read = true;
        this.updateCount();
      }
      throw error;
    }
  }

  /**
   * 标记所有消息为已读（调用 REST API）
   */
  async markAllAsRead(): Promise<void> {
    try {
      // 调用 REST API 标记所有为已读
      const result = await http.put<{ message: string; count: number }>(
        '/api/v1/notifications/read-all'
      );
      console.log('[NotificationService] 标记所有已读:', result);

      // 更新本地状态
      this.notifications.forEach(n => {
        n.is_read = true;
        n.read = true; // 兼容字段
        n.read_at = new Date().toISOString();
      });
      this.updateCount();
    } catch (error) {
      console.error('[NotificationService] 标记所有已读失败:', error);
      // 即使 API 调用失败，也更新本地状态（乐观更新）
      this.notifications.forEach(n => {
        n.is_read = true;
        n.read = true;
      });
      this.updateCount();
      throw error;
    }
  }

  /**
   * 获取通知列表（REST API）
   */
  async fetchNotifications(
    options: {
      limit?: number;
      offset?: number;
      notification_type?: 'info' | 'warning' | 'error' | 'success';
      is_read?: boolean;
    } = {}
  ): Promise<Notification[]> {
    try {
      const params = new URLSearchParams();
      if (options.limit !== undefined) {
        params.append('limit', options.limit.toString());
      }
      if (options.offset !== undefined) {
        params.append('offset', options.offset.toString());
      }
      if (options.notification_type) {
        params.append('notification_type', options.notification_type);
      }
      if (options.is_read !== undefined) {
        params.append('is_read', options.is_read.toString());
      }

      const url = `/api/v1/notifications${params.toString() ? '?' + params.toString() : ''}`;
      const notifications = await http.get<Notification[]>(url);

      // 处理 metadata（REST API 返回的是字符串，需要解析）
      return notifications.map((n: any) => ({
        ...n,
        metadata:
          typeof n.metadata === 'string' ? JSON.parse(n.metadata) : n.metadata,
        content: n.message || n.content, // 兼容字段
        type: n.notification_type || n.type, // 兼容字段
        read: n.is_read || n.read, // 兼容字段
        timestamp: n.created_at || n.timestamp, // 兼容字段
      }));
    } catch (error) {
      console.error('[NotificationService] 获取通知列表失败:', error);
      throw error;
    }
  }

  /**
   * 获取未读通知（REST API）
   */
  async fetchUnreadNotifications(limit: number = 50): Promise<Notification[]> {
    try {
      const url = `/api/v1/notifications/unread?limit=${limit}`;
      const notifications = await http.get<Notification[]>(url);

      // 处理 metadata
      return notifications.map((n: any) => ({
        ...n,
        metadata:
          typeof n.metadata === 'string' ? JSON.parse(n.metadata) : n.metadata,
        content: n.message || n.content,
        type: n.notification_type || n.type,
        read: n.is_read || n.read,
        timestamp: n.created_at || n.timestamp,
      }));
    } catch (error) {
      console.error('[NotificationService] 获取未读通知失败:', error);
      throw error;
    }
  }

  /**
   * 加载历史通知并合并到本地列表
   */
  async loadHistoryNotifications(limit: number = 50): Promise<void> {
    try {
      const historyNotifications = await this.fetchNotifications({ limit });

      // 合并历史通知到本地列表（去重）
      const existingIds = new Set(this.notifications.map(n => n.id));
      const newNotifications = historyNotifications.filter(
        n => !existingIds.has(n.id)
      );

      this.notifications = [...newNotifications, ...this.notifications];
      this.updateCount();
    } catch (error) {
      console.error('[NotificationService] 加载历史通知失败:', error);
    }
  }

  /**
   * 删除消息
   */
  deleteNotification(id: string): void {
    this.notifications = this.notifications.filter(n => n.id !== id);
    this.updateCount();
  }

  /**
   * 清空所有消息
   */
  clearAll(): void {
    this.notifications = [];
    this.updateCount();
  }

  /**
   * 获取未读消息数量
   */
  getUnreadCount(): number {
    return this.notifications.filter(n => !n.is_read && !n.read).length;
  }

  /**
   * 获取连接状态
   */
  isConnected(): boolean {
    return this.connected && this.eventSource?.readyState === EventSource.OPEN;
  }
}

// 导出单例
export default new NotificationService();
