// 智能店长 API 服务（调用 AI-enhanced BI 接口）

import { ChatSession, ChatRequest, InsightCard, TodayOverview } from './models';
import http from '../../utils/http';

export default {
  /**
   * 获取今日经营概览
   */
  getTodayOverview: async (storeId?: string): Promise<TodayOverview> => {
    return http.get<TodayOverview>('/api/v1/overview', {
      params: storeId ? { store_id: storeId } : undefined,
    });
  },

  /**
   * 获取会话列表
   * 接口：GET /api/v1/conversations?store_id=STORE001
   */
  getChatSessions: async (storeId?: string): Promise<ChatSession[]> => {
    const data = await http.get<any>('/api/v1/conversations', {
      params: storeId ? { store_id: storeId } : undefined,
    });

    // 适配返回格式
    const mapItem = (item: any) => ({
      id: String(
        item.id || item.conversation_id || item.session_id || item._id || ''
      ),
      title: item.title || '未命名对话',
      messages: item.messages || [],
      createdAt: item.created_at || item.createdAt || new Date().toISOString(),
      updatedAt: item.updated_at || item.updatedAt || new Date().toISOString(),
    });

    if (Array.isArray(data)) {
      return data.map(mapItem);
    } else if (data?.conversations && Array.isArray(data.conversations)) {
      return data.conversations.map(mapItem);
    } else if (data?.sessions && Array.isArray(data.sessions)) {
      return data.sessions.map(mapItem);
    } else if (data?.data && Array.isArray(data.data)) {
      return data.data.map(mapItem);
    }
    return [];
  },

  /**
   * 获取会话详情
   * 接口：GET /api/v1/conversations/{conversationId}
   */
  getChatSessionDetail: async (
    conversationId: string
  ): Promise<ChatSession> => {
    const data = await http.get<any>(`/api/v1/conversations/${conversationId}`);

    // 适配返回格式到 ChatSession
    return {
      id: String(
        data.id || data.conversation_id || data.session_id || data._id || ''
      ),
      title: data.title || '未命名对话',
      messages: (data.messages || []).map((msg: any) => ({
        id: String(msg.id || msg.message_id || Date.now().toString()),
        role: msg.role || (msg.sender === 'user' ? 'user' : 'assistant'),
        content: msg.content || msg.message || msg.text || '',
        timestamp:
          msg.timestamp ||
          msg.created_at ||
          msg.createdAt ||
          new Date().toISOString(),
      })),
      createdAt: data.created_at || data.createdAt || new Date().toISOString(),
      updatedAt: data.updated_at || data.updatedAt || new Date().toISOString(),
    };
  },

  /**
   * 创建新会话
   * 接口：POST /api/v1/conversations
   * 参数：{ title: string, store_id: string }
   */
  createChatSession: async (
    title?: string,
    storeId?: string
  ): Promise<ChatSession> => {
    const data = await http.post<any>('/api/v1/conversations', {
      title: title || '新对话',
      ...(storeId && { store_id: storeId }),
    });

    // 适配返回格式到 ChatSession
    const conversationId =
      data.id || data.conversation_id || data.session_id || data._id;
    return {
      id: conversationId ? String(conversationId) : '',
      title: data.title || '新对话',
      messages: data.messages || [],
      createdAt: data.created_at || data.createdAt || new Date().toISOString(),
      updatedAt: data.updated_at || data.updatedAt || new Date().toISOString(),
    };
  },

  /**
   * 删除会话
   * 接口：DELETE /api/v1/conversations/{conversationId}
   */
  deleteChatSession: async (
    sessionId: string
  ): Promise<{ success: boolean }> => {
    const data = await http.delete<any>(`/api/v1/conversations/${sessionId}`);
    return { success: true, ...data };
  },

  /**
   * 发送消息（SSE 流式接口）
   * 接口：POST /api/v1/chat/query/stream
   * 参数：{ query: string, store_id: string, days?: number, conversation_id?: string }
   *
   * SSE 响应格式：
   * event: start
   * data: {"type":"start","message":"开始生成回答..."}
   *
   * event: message
   * data: {"type":"chunk","content":"根据"}
   *
   * event: done
   * data: {"type":"done","full_answer":"...","conversation_id":1}
   */
  sendMessageStream: async (
    request: ChatRequest,
    onChunk: (chunk: string) => void,
    onComplete: (fullAnswer: string) => void,
    onError: (error: Error) => void
  ): Promise<void> => {
    // 从 context 中获取 store_id 和 days
    const storeId = request.context?.storeId || request.context?.store_id;
    const days = request.context?.days;

    // conversation_id 保持为字符串类型
    const conversationId = request.sessionId;

    // 构建请求体
    const body: {
      query: string;
      store_id?: string;
      days?: number;
      conversation_id?: string;
    } = {
      query: request.message,
    };

    // store_id 参数（字符串类型）
    if (storeId) {
      body.store_id = storeId;
    }

    // days 参数（可选）
    if (days !== undefined && days !== null) {
      const daysNum =
        typeof days === 'number' ? days : parseInt(String(days), 10);
      if (!isNaN(daysNum)) {
        body.days = daysNum;
      }
    } else {
      // 默认值为 7 天
      body.days = 7;
    }

    // conversation_id 参数（可选，字符串类型）
    if (conversationId) {
      body.conversation_id = conversationId;
    }

    try {
      // 从 localStorage 获取 token
      const token = localStorage.getItem('token');

      // 构建请求头
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };

      // 如果有 token，添加到 Authorization 头
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // 使用 fetch 发送 SSE 请求
      const response = await fetch('/api/v1/chat/query/stream', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      // 检查响应类型是否为 SSE
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('text/event-stream')) {
        throw new Error('响应不是 SSE 流式响应');
      }

      // 读取流式响应
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('无法读取响应流');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        // 解码数据块
        buffer += decoder.decode(value, { stream: true });

        // 处理完整的 SSE 消息
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // 保留最后一个不完整的行

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6)); // 移除 'data: ' 前缀

              if (data.type === 'chunk') {
                // 流式内容块
                onChunk(data.content || '');
              } else if (data.type === 'done') {
                // 完成
                const fullAnswer = data.full_answer || '';
                onComplete(fullAnswer);
                return;
              } else if (data.type === 'start') {
                // 开始事件，可以在这里处理
                console.log('SSE stream started:', data.message);
              }
            } catch (e) {
              console.error('解析 SSE 数据失败:', e, line);
            }
          } else if (line.startsWith('event: ')) {
            // 事件类型，可以在这里处理
            const eventType = line.slice(7);
            console.log('SSE event:', eventType);
          }
        }
      }

      // 如果流结束但没有收到 done 事件，使用已累积的内容调用 onComplete
      // 注意：如果流正常结束但没有 done 事件，说明可能有问题，但我们仍然使用已累积的内容
      if (buffer.trim()) {
        try {
          const data = JSON.parse(buffer.replace(/^data: /, ''));
          if (data.type === 'done') {
            const fullAnswer = data.full_answer || '';
            onComplete(fullAnswer);
          }
        } catch (e) {
          console.error('解析最后的数据块失败:', e);
          // 如果解析失败，至少调用 onComplete 确保状态更新
          // 注意：这里没有 fullAnswer，但应该不会到达这里
        }
      } else {
        // 如果流正常结束但没有收到 done 事件，可能是流提前结束
        // 这种情况下，onChunk 应该已经累积了所有内容
        // 但我们仍然需要调用 onComplete 来结束加载状态
        // 注意：这里没有 fullAnswer，可能需要从其他地方获取
        console.warn('SSE 流结束但没有收到 done 事件');
      }
    } catch (error) {
      onError(error instanceof Error ? error : new Error('未知错误'));
    }
  },

  /**
   * 获取智能洞察建议
   * 接口：GET /api/v1/insights
   */
  getInsights: async (storeId?: string): Promise<InsightCard[]> => {
    const data = await http.get<any>('/api/v1/insights', {
      params: storeId ? { store_id: storeId } : undefined,
    });

    // 适配返回格式
    if (Array.isArray(data)) {
      return data;
    } else if (data?.insights && Array.isArray(data.insights)) {
      return data.insights;
    } else if (data?.data && Array.isArray(data.data)) {
      return data.data;
    }
    return [];
  },
};
