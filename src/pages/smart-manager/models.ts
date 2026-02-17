// 智能店长相关数据模型

// 会话消息
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

// 会话
export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

// 智能洞察建议
export interface InsightCard {
  id: string;
  type: 'warning' | 'success' | 'info' | 'error';
  title: string;
  description: string;
  action?: string;
  data?: Record<string, any>;
  priority: number; // 优先级，数字越小优先级越高
}

// 今日经营概览
export interface TodayOverview {
  revenue: number;           // 今日营收
  orders: number;            // 今日订单数
  customers: number;          // 今日客流量
  avgOrderValue: number;      // 平均客单价
  purchaseCost: number;       // 今日进货成本
  profit: number;            // 今日利润
  profitRate: number;        // 毛利率
}

// AI 对话请求
export interface ChatRequest {
  message: string;
  sessionId?: string;
  context?: Record<string, any>;
}

// AI 对话响应
export interface ChatResponse {
  message: string;
  sessionId: string;
  insights?: InsightCard[];
}
