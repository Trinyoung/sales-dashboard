// 消息通知类型定义（基于 AI-enhanced BI 项目的通知接口）

export interface NotificationMetadata {
  platform?: 'meituan' | 'eleme';
  shop_id?: string;
  shop_name?: string;
  store_id?: number;
  store_name?: string;
  sync_dates?: string[];
  error_type?: 'token_expired' | 'sync_failure' | 'sync_success';
  success_count?: number;
}

export interface Notification {
  id: number | string;
  title: string;
  message: string; // 使用 message 而不是 content，与文档保持一致
  content?: string; // 保留 content 作为兼容字段
  notification_type: 'info' | 'warning' | 'error' | 'success';
  type?: 'info' | 'warning' | 'error' | 'success'; // 兼容字段
  level: 'info' | 'warning' | 'error';
  metadata?: NotificationMetadata;
  is_read: boolean;
  read?: boolean; // 兼容字段
  read_at?: string | null;
  created_at: string;
  timestamp?: string; // 兼容字段
  link?: string; // 可选的消息链接
}

export interface NotificationCount {
  total: number;
  unread: number;
}

// SSE 事件类型
export interface SSEConnectedEvent {
  type: 'connected';
  message: string;
  timestamp: string;
}

export interface SSEHeartbeatEvent {
  type: 'heartbeat';
  timestamp: string;
}

export interface SSEErrorEvent {
  type: 'error';
  message: string;
}

export interface SSETimeoutEvent {
  type: 'timeout';
  message: string;
}

