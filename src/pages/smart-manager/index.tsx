// 智能店长页面

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Card,
  List,
  Input,
  Button,
  Avatar,
  Space,
  Typography,
  Empty,
  Spin,
  message,
  Select,
  Divider,
  Dropdown,
  Modal,
} from 'antd';
import {
  SendOutlined,
  PlusOutlined,
  DeleteOutlined,
  RobotOutlined,
  UserOutlined,
  BulbOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  CloseCircleOutlined,
  MoreOutlined,
  EditOutlined,
  ShareAltOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import dayjs from 'dayjs';
import smartManagerService from './service';
import { ChatSession, ChatMessage, InsightCard, TodayOverview } from './models';
import storeService from '../store/service';
import { Store } from '../store/models';
import styles from './index.module.css';

const { TextArea } = Input;
const { Title, Text, Paragraph } = Typography;
const { Option } = Select;

const SmartManagerPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(
    null
  );
  const [messageInput, setMessageInput] = useState('');
  const [insights, setInsights] = useState<InsightCard[]>([]);
  const [overview, setOverview] = useState<TodayOverview | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [hoveredSessionId, setHoveredSessionId] = useState<string | null>(null);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(
    null
  );
  const [newTitle, setNewTitle] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // 获取门店列表
  useEffect(() => {
    const fetchStores = async () => {
      try {
        const storeData = await storeService.getStores();
        setStores(storeData);
        if (storeData && storeData.length > 0) {
          const firstStore = storeData[0];
          const defaultStoreId = firstStore.storeCode || firstStore._id || '';
          if (defaultStoreId) {
            setSelectedStoreId(defaultStoreId);
          }
        }
      } catch (error) {
        console.error('获取门店列表失败:', error);
      }
    };
    fetchStores();
  }, []);

  // 获取会话列表
  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      const data = await smartManagerService.getChatSessions(selectedStoreId);
      setSessions(data || []);
      if (data && data.length > 0 && !currentSession) {
        // 自动加载第一个会话的详情
        const firstSession = data[0];
        try {
          const detail = await smartManagerService.getChatSessionDetail(
            firstSession.id
          );
          setCurrentSession(detail);
        } catch (error) {
          console.error('获取会话详情失败:', error);
          setCurrentSession(firstSession);
        }
      }
    } catch (error) {
      console.error('获取会话列表失败:', error);
    } finally {
      setLoading(false);
    }
  }, [currentSession, selectedStoreId]);

  // 加载会话详情
  const loadSessionDetail = useCallback(async (sessionId: string) => {
    try {
      setLoading(true);
      const detail = await smartManagerService.getChatSessionDetail(sessionId);
      setCurrentSession(detail);
      // 更新会话列表中的会话信息
      setSessions(prev => prev.map(s => (s.id === sessionId ? detail : s)));
    } catch (error) {
      console.error('获取会话详情失败:', error);
      message.error('获取会话详情失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 获取今日概览
  const fetchOverview = useCallback(async () => {
    if (!selectedStoreId) return;
    try {
      const data = await smartManagerService.getTodayOverview(selectedStoreId);
      setOverview(data);
    } catch (error) {
      console.error('获取今日概览失败:', error);
    }
  }, [selectedStoreId]);

  // 获取智能洞察
  const fetchInsights = useCallback(async () => {
    if (!selectedStoreId) return;
    try {
      const data = await smartManagerService.getInsights(selectedStoreId);
      setInsights(data || []);
    } catch (error) {
      console.error('获取智能洞察失败:', error);
    }
  }, [selectedStoreId]);

  // 初始加载
  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    fetchOverview();
    fetchInsights();
  }, [fetchOverview, fetchInsights]);

  // 滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [currentSession?.messages]);

  // 创建新会话
  const handleCreateSession = async () => {
    try {
      const newSession = await smartManagerService.createChatSession(
        '新对话',
        selectedStoreId
      );
      setSessions(prev => [newSession, ...prev]);
      setCurrentSession(newSession);
      message.success('新会话已创建');
    } catch (error) {
      console.error('创建会话失败:', error);
      message.error('创建会话失败');
    }
  };

  // 删除会话
  const handleDeleteSession = async (sessionId: string) => {
    try {
      await smartManagerService.deleteChatSession(sessionId);
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      if (currentSession?.id === sessionId) {
        const remaining = sessions.filter(s => s.id !== sessionId);
        setCurrentSession(remaining.length > 0 ? remaining[0] : null);
      }
      message.success('会话已删除');
    } catch (error) {
      console.error('删除会话失败:', error);
      message.error('删除会话失败');
    }
  };

  // 重命名会话
  const handleRenameSession = async (sessionId: string, newTitle: string) => {
    try {
      // TODO: 调用后端接口更新会话标题
      // await smartManagerService.updateChatSession(sessionId, { title: newTitle });
      setSessions(prev =>
        prev.map(s => (s.id === sessionId ? { ...s, title: newTitle } : s))
      );
      if (currentSession?.id === sessionId) {
        setCurrentSession({ ...currentSession, title: newTitle });
      }
      message.success('会话已重命名');
      setRenameModalVisible(false);
      setRenamingSessionId(null);
      setNewTitle('');
    } catch (error) {
      console.error('重命名会话失败:', error);
      message.error('重命名会话失败');
    }
  };

  // 发送消息
  const handleSendMessage = async () => {
    if (!messageInput.trim()) {
      return;
    }

    if (!currentSession) {
      // 如果没有当前会话，先创建一个
      try {
        const newSession = await smartManagerService.createChatSession(
          '新对话',
          selectedStoreId
        );
        setSessions(prev => [newSession, ...prev]);
        setCurrentSession(newSession);
      } catch {
        message.error('创建会话失败');
        return;
      }
    }

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: messageInput,
      timestamp: new Date().toISOString(),
    };

    // 添加用户消息到当前会话
    const updatedSession = {
      ...currentSession!,
      messages: [...currentSession!.messages, userMessage],
    };
    setCurrentSession(updatedSession);
    setSessions(prev =>
      prev.map(s => (s.id === updatedSession.id ? updatedSession : s))
    );

    setMessageInput('');
    setSending(true);

    // 创建临时的 AI 消息，用于流式更新
    const aiMessageId = (Date.now() + 1).toString();
    const aiMessage: ChatMessage = {
      id: aiMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
    };

    // 先添加空的 AI 消息
    const sessionWithEmptyAi = {
      ...updatedSession,
      messages: [...updatedSession.messages, aiMessage],
    };
    setCurrentSession(sessionWithEmptyAi);
    setSessions(prev =>
      prev.map(s => (s.id === sessionWithEmptyAi.id ? sessionWithEmptyAi : s))
    );

    try {
      // 调用 SSE 流式接口
      let accumulatedContent = '';
      const sessionId = updatedSession.id; // 保存会话ID，避免闭包问题

      await smartManagerService.sendMessageStream(
        {
          message: messageInput,
          sessionId: currentSession!.id,
          context: {
            storeId: selectedStoreId,
            overview,
          },
        },
        // onChunk: 接收到流式数据块时更新消息内容
        (chunk: string) => {
          accumulatedContent += chunk;
          // 实时更新消息内容
          setCurrentSession(prev => {
            if (!prev || prev.id !== sessionId) return prev;
            return {
              ...prev,
              messages: prev.messages.map(msg =>
                msg.id === aiMessageId
                  ? { ...msg, content: accumulatedContent }
                  : msg
              ),
            };
          });
          setSessions(prev =>
            prev.map(s =>
              s.id === sessionId
                ? {
                    ...s,
                    messages: s.messages.map(msg =>
                      msg.id === aiMessageId
                        ? { ...msg, content: accumulatedContent }
                        : msg
                    ),
                  }
                : s
            )
          );
        },
        // onComplete: 流式响应完成
        (fullAnswer: string) => {
          // 使用函数式更新，确保获取最新的状态
          setCurrentSession(prev => {
            if (!prev || prev.id !== sessionId) return prev;
            return {
              ...prev,
              messages: prev.messages.map(msg =>
                msg.id === aiMessageId
                  ? { ...msg, content: fullAnswer || accumulatedContent }
                  : msg
              ),
            };
          });

          setSessions(prev =>
            prev.map(s =>
              s.id === sessionId
                ? {
                    ...s,
                    messages: s.messages.map(msg =>
                      msg.id === aiMessageId
                        ? { ...msg, content: fullAnswer || accumulatedContent }
                        : msg
                    ),
                  }
                : s
            )
          );

          setSending(false);
        },
        // onError: 错误处理
        (error: Error) => {
          console.error('发送消息失败:', error);
          message.error('发送消息失败，请稍后重试');

          // 移除失败的消息
          setCurrentSession(prev => {
            if (!prev) return prev;
            return {
              ...prev,
              messages: prev.messages.filter(msg => msg.id !== aiMessageId),
            };
          });
          setSessions(prev =>
            prev.map(s =>
              s.id === updatedSession.id
                ? {
                    ...s,
                    messages: s.messages.filter(msg => msg.id !== aiMessageId),
                  }
                : s
            )
          );

          setSending(false);
        }
      );
    } catch (error) {
      console.error('发送消息失败:', error);
      message.error('发送消息失败，请稍后重试');

      // 移除失败的消息
      setCurrentSession(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          messages: prev.messages.filter(msg => msg.id !== aiMessageId),
        };
      });
      setSessions(prev =>
        prev.map(s =>
          s.id === updatedSession.id
            ? {
                ...s,
                messages: s.messages.filter(msg => msg.id !== aiMessageId),
              }
            : s
        )
      );

      setSending(false);
    }
  };

  // 获取洞察图标
  const getInsightIcon = (type: InsightCard['type']) => {
    switch (type) {
      case 'warning':
        return <WarningOutlined className={styles.insightIconWarning} />;
      case 'success':
        return <CheckCircleOutlined className={styles.insightIconSuccess} />;
      case 'error':
        return <CloseCircleOutlined className={styles.insightIconError} />;
      default:
        return <InfoCircleOutlined className={styles.insightIconInfo} />;
    }
  };

  // 获取洞察颜色
  const getInsightColor = (type: InsightCard['type']) => {
    switch (type) {
      case 'warning':
        return '#fff7e6';
      case 'success':
        return '#f6ffed';
      case 'error':
        return '#fff1f0';
      default:
        return '#e6f7ff';
    }
  };

  return (
    <div className={styles.pageContainer}>
      {/* 顶部标题和门店选择 */}
      <Card className={styles.topCard}>
        <Space className={styles.topCardHeader}>
          <Title level={3} className={styles.title}>
            <RobotOutlined className={styles.titleIcon} />
            智能店长（今日经营概览）
          </Title>
          <Select
            value={selectedStoreId}
            onChange={setSelectedStoreId}
            className={styles.storeSelect}
            placeholder="选择门店"
          >
            {stores.map(store => (
              <Option
                key={store.storeCode || store._id}
                value={store.storeCode || store._id}
              >
                {store.storeName}
              </Option>
            ))}
          </Select>
        </Space>
        {overview && (
          <div className={styles.overviewContainer}>
            <div className={styles.overviewItem}>
              <Text type="secondary">今日营收</Text>
              <div className={styles.overviewValueRevenue}>
                ¥
                {overview.revenue.toLocaleString('zh-CN', {
                  minimumFractionDigits: 2,
                })}
              </div>
            </div>
            <div className={styles.overviewItem}>
              <Text type="secondary">今日订单</Text>
              <div className={styles.overviewValue}>{overview.orders} 单</div>
            </div>
            <div className={styles.overviewItem}>
              <Text type="secondary">客流量</Text>
              <div className={styles.overviewValue}>
                {overview.customers} 人
              </div>
            </div>
            <div className={styles.overviewItem}>
              <Text type="secondary">平均客单价</Text>
              <div className={styles.overviewValue}>
                ¥{overview.avgOrderValue.toFixed(2)}
              </div>
            </div>
            <div className={styles.overviewItem}>
              <Text type="secondary">今日利润</Text>
              <div className={styles.overviewValueProfit}>
                ¥
                {overview.profit.toLocaleString('zh-CN', {
                  minimumFractionDigits: 2,
                })}
              </div>
            </div>
            <div className={styles.overviewItem}>
              <Text type="secondary">毛利率</Text>
              <div className={styles.overviewValue}>
                {(overview.profitRate * 100).toFixed(2)}%
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* 三列布局 */}
      <div className={styles.threeColumnLayout}>
        {/* 左侧：会话列表 */}
        <Card
          title={
            <Space>
              <span>会话列表</span>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                size="small"
                onClick={handleCreateSession}
              >
                新建
              </Button>
            </Space>
          }
          className={styles.sessionCard}
          bodyStyle={{
            padding: 0,
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            className={`${styles.sessionListScrollContainer} ${styles.sessionListContainer}`}
          >
            <List
              loading={loading}
              dataSource={sessions}
              renderItem={session => {
                const isSelected = currentSession?.id === session.id;
                const isHovered = hoveredSessionId === session.id;
                const showActions = isSelected || isHovered;

                // 操作菜单
                const menuItems: MenuProps['items'] = [
                  {
                    key: 'rename',
                    label: '重命名',
                    icon: <EditOutlined />,
                    onClick: () => {
                      setRenamingSessionId(session.id);
                      setNewTitle(session.title);
                      setRenameModalVisible(true);
                    },
                  },
                  {
                    key: 'archive',
                    label: '归档',
                    icon: <InboxOutlined />,
                    onClick: () => {
                      // TODO: 调用后端接口归档会话
                      message.info('归档功能待实现');
                    },
                  },
                  {
                    key: 'share',
                    label: '分享',
                    icon: <ShareAltOutlined />,
                    onClick: async () => {
                      try {
                        const shareUrl = `${window.location.origin}/smart-manager?session=${session.id}`;
                        await navigator.clipboard.writeText(shareUrl);
                        message.success('分享链接已复制到剪贴板');
                      } catch (error) {
                        console.error('分享会话失败:', error);
                        message.error('分享会话失败');
                      }
                    },
                  },
                  {
                    type: 'divider',
                  },
                  {
                    key: 'delete',
                    label: '删除',
                    icon: <DeleteOutlined />,
                    danger: true,
                    onClick: () => {
                      handleDeleteSession(session.id);
                    },
                  },
                ];

                return (
                  <div
                    key={session.id}
                    className={`${styles.sessionItem} ${isSelected ? styles.sessionItemSelected : ''}`}
                    onClick={() => loadSessionDetail(session.id)}
                    onMouseEnter={() => setHoveredSessionId(session.id)}
                    onMouseLeave={() => setHoveredSessionId(null)}
                  >
                    <div className={styles.sessionItemContent}>
                      <Text
                        ellipsis
                        className={
                          isSelected
                            ? styles.sessionItemTextSelected
                            : styles.sessionItemText
                        }
                      >
                        {session.title}
                      </Text>
                      {showActions && (
                        <Dropdown
                          menu={{ items: menuItems }}
                          trigger={['click']}
                          placement="bottomRight"
                        >
                          <Button
                            type="text"
                            icon={<MoreOutlined />}
                            size="small"
                            className={styles.sessionItemActions}
                            onClick={e => e.stopPropagation()}
                          />
                        </Dropdown>
                      )}
                    </div>
                  </div>
                );
              }}
              locale={{ emptyText: <Empty description="暂无会话" /> }}
            />
          </div>
        </Card>

        {/* 中间：对话区 */}
        <Card
          title="对话区"
          className={styles.chatCard}
          bodyStyle={{
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          <div
            ref={chatContainerRef}
            className={`${styles.chatScrollContainer} ${styles.chatContainer}`}
          >
            {currentSession && currentSession.messages.length > 0 ? (
              <Space
                direction="vertical"
                size="large"
                className={styles.messagesSpace}
              >
                {currentSession.messages.map((message, index) => {
                  // 检查是否是最后一条消息且正在发送中且内容为空
                  const isLastMessage =
                    index === currentSession.messages.length - 1;
                  const isEmptyAndSending =
                    isLastMessage &&
                    sending &&
                    message.role === 'assistant' &&
                    !message.content.trim();

                  return (
                    <div
                      key={message.id}
                      className={`${styles.messageItem} ${message.role === 'user' ? styles.messageItemUser : styles.messageItemAssistant}`}
                    >
                      <div
                        className={`${styles.messageBubble} ${message.role === 'user' ? styles.messageBubbleUser : styles.messageBubbleAssistant}`}
                      >
                        <Avatar
                          icon={
                            message.role === 'user' ? (
                              <UserOutlined />
                            ) : (
                              <RobotOutlined />
                            )
                          }
                          size={40}
                          className={`${styles.messageAvatar} ${message.role === 'user' ? styles.messageAvatarUser : styles.messageAvatarAssistant}`}
                        />
                        <Card
                          size="small"
                          className={`${styles.messageCard} ${message.role === 'user' ? styles.messageCardUser : styles.messageCardAssistant}`}
                          bodyStyle={{
                            padding: '12px',
                            color: message.role === 'user' ? '#fff' : '#000',
                          }}
                        >
                          {isEmptyAndSending ? (
                            // 如果消息为空且正在发送，显示加载动画
                            <Spin size="small" />
                          ) : (
                            <>
                              <Paragraph
                                className={`${styles.messageContent} ${message.role === 'user' ? styles.messageContentUser : styles.messageContentAssistant}`}
                              >
                                {message.content}
                              </Paragraph>
                              <Text
                                type="secondary"
                                className={`${styles.messageTime} ${message.role === 'user' ? styles.messageTimeUser : ''}`}
                              >
                                {dayjs(message.timestamp).format('HH:mm:ss')}
                              </Text>
                            </>
                          )}
                        </Card>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </Space>
            ) : (
              <Empty
                description="开始对话吧！"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                className={styles.emptyState}
              />
            )}
          </div>
          <Divider className={styles.chatDivider} />
          <div className={styles.inputContainer}>
            <Space.Compact className={styles.inputWrapper}>
              <TextArea
                value={messageInput}
                onChange={e => setMessageInput(e.target.value)}
                placeholder="输入您的问题..."
                autoSize={{ minRows: 1, maxRows: 4 }}
                onPressEnter={e => {
                  if (e.shiftKey) {
                    return;
                  }
                  e.preventDefault();
                  handleSendMessage();
                }}
                disabled={sending}
              />
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={handleSendMessage}
                loading={sending}
                disabled={!messageInput.trim()}
                className={styles.sendButton}
              >
                发送
              </Button>
            </Space.Compact>
          </div>
        </Card>

        {/* 右侧：智能洞察建议卡片 */}
        <Card
          title={
            <Space>
              <BulbOutlined />
              <span>智能洞察</span>
            </Space>
          }
          className={styles.insightCard}
          bodyStyle={{
            padding: 0,
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            className={`${styles.insightScrollContainer} ${styles.insightContainer}`}
          >
            {insights.length > 0 ? (
              <Space
                direction="vertical"
                size="middle"
                className={styles.insightSpace}
              >
                {insights
                  .sort((a, b) => a.priority - b.priority)
                  .map(insight => (
                    <Card
                      key={insight.id}
                      size="small"
                      className={styles.insightItemCard}
                      style={{
                        backgroundColor: getInsightColor(insight.type),
                      }}
                    >
                      <Space
                        direction="vertical"
                        size="small"
                        className={styles.insightItemSpace}
                      >
                        <Space>
                          <span
                            className={
                              styles[
                                `insightIcon${insight.type.charAt(0).toUpperCase() + insight.type.slice(1)}`
                              ]
                            }
                          >
                            {getInsightIcon(insight.type)}
                          </span>
                          <Text strong>{insight.title}</Text>
                        </Space>
                        <Paragraph className={styles.insightDescription}>
                          {insight.description}
                        </Paragraph>
                        {insight.action && (
                          <Button
                            type="link"
                            size="small"
                            className={styles.insightActionButton}
                          >
                            {insight.action}
                          </Button>
                        )}
                      </Space>
                    </Card>
                  ))}
              </Space>
            ) : (
              <Empty
                description="暂无洞察建议"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                className={styles.emptyStateInsight}
              />
            )}
          </div>
        </Card>
      </div>

      {/* 重命名对话框 */}
      <Modal
        title="重命名会话"
        open={renameModalVisible}
        onOk={() => {
          if (renamingSessionId && newTitle.trim()) {
            handleRenameSession(renamingSessionId, newTitle.trim());
          }
        }}
        onCancel={() => {
          setRenameModalVisible(false);
          setRenamingSessionId(null);
          setNewTitle('');
        }}
        okText="确定"
        cancelText="取消"
      >
        <Input
          value={newTitle}
          onChange={e => setNewTitle(e.target.value)}
          placeholder="请输入新标题"
          onPressEnter={() => {
            if (renamingSessionId && newTitle.trim()) {
              handleRenameSession(renamingSessionId, newTitle.trim());
            }
          }}
          autoFocus
        />
      </Modal>
    </div>
  );
};

export default SmartManagerPage;
