import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Button,
  DatePicker,
  message,
  Space,
  Typography,
  Tag,
  Spin,
  Alert,
  Input,
} from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  CopyOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useTheme } from '../../contexts/ThemeContext';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

interface PlatformSyncCardProps {
  platform: 'eleme' | 'meituan' | 'jd';
  platformName: string;
  platformColor: string;
  onSyncSuccess?: () => void;
}

/**
 * 平台订单同步卡片组件
 */
export const PlatformSyncCard: React.FC<PlatformSyncCardProps> = ({
  platform,
  platformName,
  platformColor,
  onSyncSuccess,
}) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checkingLogin, setCheckingLogin] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<
    'idle' | 'syncing' | 'success' | 'error'
  >('idle');
  const [syncResult, setSyncResult] = useState<{
    orderCount?: number;
    uploadedCount?: number;
    failedCount?: number;
  } | null>(null);
  const [dateMode, setDateMode] = useState<'single' | 'range'>('range');
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
    dayjs(),
    dayjs(),
  ]);
  const [jdStationNo, setJdStationNoState] = useState<string>('');
  const [jdStationNoInput, setJdStationNoInput] = useState<string>('');
  const [curlCommands, setCurlCommands] = useState<{
    count?: string;
    list?: string;
  }>({});
  const { theme } = useTheme();

  const checkLoginStatus = useCallback(async () => {
    if (!window.electron?.playwright) {
      console.warn('Electron API 不可用，请确保在 Electron 环境中运行');
      return;
    }

    setCheckingLogin(true);
    try {
      const result = await window.electron.playwright.checkSyncLogin(platform);
      setIsLoggedIn(result.isLoggedIn);
    } catch (error) {
      console.error('检查登录状态失败:', error);
    } finally {
      setCheckingLogin(false);
    }
  }, [platform]);

  useEffect(() => {
    // 检查登录状态
    checkLoginStatus();

    // 监听同步状态更新
    const statusHandler = (data: {
      platform: string;
      message: string;
      data?: { type?: string; curlType?: string; command?: string };
    }) => {
      if (data.platform === platform) {
        setSyncProgress(data.message);

        // 处理 curl 命令
        if (data.data?.type === 'curl' && data.data?.command) {
          setCurlCommands(prev => ({
            ...prev,
            [data.data.curlType]: data.data.command,
          }));
        }
      }
    };

    const errorHandler = (data: { platform: string; error: string }) => {
      if (data.platform === platform) {
        setSyncStatus('error');
        setSyncProgress(`错误: ${data.error}`);
        message.error(`${platformName} 同步失败: ${data.error}`);
      }
    };

    // 注册事件监听
    if (window.electron?.playwright) {
      window.electron.playwright.onSyncStatus(statusHandler);
      window.electron.playwright.onSyncError(errorHandler);
    }

    // 清理函数
    return () => {
      if (window.electron?.playwright) {
        window.electron.playwright.removeSyncStatusListener(statusHandler);
        window.electron.playwright.removeSyncErrorListener(errorHandler);
      }
    };
  }, [platform, platformName, checkLoginStatus]);

  const handleSync = async () => {
    if (!window.electron?.playwright) {
      message.warning('Electron API 不可用，请确保在 Electron 环境中运行');
      return;
    }

    if (!isLoggedIn) {
      message.warning(`请先登录 ${platformName}`);
      return;
    }

    setSyncing(true);
    setSyncStatus('syncing');
    setSyncProgress('开始同步...');
    setSyncResult(null);
    setCurlCommands({});

    try {
      let result: {
        success: boolean;
        message?: string;
        data?: {
          orderCount?: number;
          uploadedCount?: number;
          failedCount?: number;
        };
      };

      if (dateMode === 'single') {
        if (!selectedDate) {
          message.warning('请选择日期');
          setSyncing(false);
          setSyncStatus('idle');
          return;
        }

        result = await window.electron.playwright.syncOrders({
          platform,
          date: selectedDate.format('YYYY-MM-DD'),
        });
      } else {
        if (!dateRange[0] || !dateRange[1]) {
          message.warning('请选择日期范围');
          setSyncing(false);
          setSyncStatus('idle');
          return;
        }

        result = await window.electron.playwright.syncDateRange({
          platform,
          date: dateRange[0].format('YYYY-MM-DD'),
          endDate: dateRange[1].format('YYYY-MM-DD'),
        });
      }

      if (result.success) {
        setSyncStatus('success');
        setSyncResult(result.data);
        message.success(`${platformName} 订单同步成功！`);
        onSyncSuccess?.();
      } else {
        setSyncStatus('error');
        message.error(result.message || '同步失败');
      }
    } catch (error) {
      console.error('同步错误:', error);
      setSyncStatus('error');
      setSyncProgress(
        `同步错误: ${error instanceof Error ? error.message : '未知错误'}`
      );
      message.error(
        `同步错误: ${error instanceof Error ? error.message : '未知错误'}`
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Card
      style={{
        marginBottom: 16,
        border: `1px solid ${isLoggedIn ? platformColor : theme.colors.border}`,
        borderRadius: 8,
      }}
    >
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        {/* 标题和状态 */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Space>
            <Title level={5} style={{ margin: 0 }}>
              {platformName} 订单同步
            </Title>
            {checkingLogin ? (
              <Spin size="small" />
            ) : isLoggedIn ? (
              <Tag color="success" icon={<CheckCircleOutlined />}>
                已登录
              </Tag>
            ) : (
              <Tag color="default" icon={<CloseCircleOutlined />}>
                未登录
              </Tag>
            )}
          </Space>
          <Space>
            {platform === 'jd' &&
              isLoggedIn &&
              window.electron?.playwright?.getJdOrderCurl && (
                <Button
                  size="small"
                  icon={<CopyOutlined />}
                  onClick={async () => {
                    try {
                      const res = await window.electron!.playwright!
                        .getJdOrderCurl!({
                        date:
                          selectedDate?.format('YYYY-MM-DD') ||
                          dayjs().format('YYYY-MM-DD'),
                      });
                      if (res.success && res.curl) {
                        await navigator.clipboard.writeText(res.curl);
                        message.success(
                          `已复制 curl 到剪贴板（${res.cookieCount} 个 Cookie），可粘贴到 Postman 的 Import → Raw text 中测试`
                        );
                      } else {
                        message.error(res.error || '获取失败');
                      }
                    } catch (e) {
                      message.error(
                        e instanceof Error ? e.message : '复制失败'
                      );
                    }
                  }}
                >
                  复制 curl
                </Button>
              )}
            <Button
              size="small"
              icon={<ReloadOutlined />}
              onClick={checkLoginStatus}
              loading={checkingLogin}
            >
              刷新状态
            </Button>
          </Space>
        </div>

        {/* 登录提示 */}
        {!isLoggedIn && (
          <Alert
            message={`请先登录 ${platformName}`}
            type="warning"
            showIcon
            style={{ marginBottom: 8 }}
          />
        )}

        {/* 京东：门店 ID 配置（启用直接 API 同步，无需打开浏览器） */}
        {platform === 'jd' && (
          <div>
            <Text
              type="secondary"
              style={{ fontSize: 12, display: 'block', marginBottom: 4 }}
            >
              门店 ID（配置后可直接调用接口同步，无需打开浏览器）
            </Text>
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder="如 15863649"
                value={jdStationNoInput}
                onChange={e => setJdStationNoInput(e.target.value)}
                onPressEnter={async () => {
                  if (window.electron?.playwright?.setJdStationNo) {
                    await window.electron.playwright.setJdStationNo(
                      jdStationNoInput
                    );
                    setJdStationNoState(jdStationNoInput);
                    message.success('门店 ID 已保存');
                  }
                }}
              />
              <Button
                type="primary"
                onClick={async () => {
                  if (window.electron?.playwright?.setJdStationNo) {
                    await window.electron.playwright.setJdStationNo(
                      jdStationNoInput
                    );
                    setJdStationNoState(jdStationNoInput);
                    message.success('门店 ID 已保存');
                  }
                }}
              >
                保存
              </Button>
            </Space.Compact>
            {jdStationNo && (
              <Text
                type="secondary"
                style={{ fontSize: 12, marginTop: 4, display: 'block' }}
              >
                已配置：{jdStationNo}，同步时将优先使用直接接口
              </Text>
            )}
          </div>
        )}

        {/* 日期选择 */}
        <div>
          <Space direction="vertical" style={{ width: '100%' }}>
            <Space>
              <Button
                size="small"
                type={dateMode === 'single' ? 'primary' : 'default'}
                onClick={() => setDateMode('single')}
              >
                单日同步
              </Button>
              <Button
                size="small"
                type={dateMode === 'range' ? 'primary' : 'default'}
                onClick={() => setDateMode('range')}
              >
                日期范围
              </Button>
            </Space>

            {dateMode === 'single' ? (
              <DatePicker
                value={selectedDate}
                onChange={date => setSelectedDate(date)}
                format="YYYY-MM-DD"
                style={{ width: '100%' }}
                disabledDate={current =>
                  current && current > dayjs().endOf('day')
                }
              />
            ) : (
              <RangePicker
                value={dateRange as [Dayjs, Dayjs]}
                onChange={dates => {
                  if (dates) {
                    const start = dates[0];
                    const end = dates[1];

                    // 根据平台设置最大天数限制
                    let maxDays = 30; // 饿了么默认30天
                    if (platform === 'meituan') {
                      maxDays = 7;
                    } else if (platform === 'jd') {
                      maxDays = 10;
                    }

                    const diffDays = end.diff(start, 'day');
                    if (diffDays > maxDays) {
                      message.warning(
                        `${platformName} 最多只能选择 ${maxDays} 天`
                      );
                      // 自动调整为最大天数
                      const adjustedEnd = start.add(maxDays, 'day');
                      setDateRange([start, adjustedEnd]);
                    } else {
                      setDateRange([start, end]);
                    }
                  } else {
                    setDateRange([null, null]);
                  }
                }}
                format="YYYY-MM-DD"
                style={{ width: '100%' }}
                disabledDate={current => {
                  // 不能选择未来日期
                  if (current && current > dayjs().endOf('day')) {
                    return true;
                  }

                  // 根据平台设置日期范围限制
                  let maxDays = 30; // 饿了么默认30天
                  if (platform === 'meituan') {
                    maxDays = 7;
                  } else if (platform === 'jd') {
                    maxDays = 10;
                  }

                  // 计算最早可选日期
                  const earliestDate = dayjs()
                    .subtract(maxDays - 1, 'day')
                    .startOf('day');
                  if (current && current < earliestDate) {
                    return true;
                  }

                  return false;
                }}
              />
            )}
          </Space>
        </div>

        {/* 同步进度 */}
        {syncProgress && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 4,
              backgroundColor: theme.colors.surface,
              border: `1px solid ${theme.colors.border}`,
            }}
          >
            <Text type="secondary" style={{ fontSize: 13 }}>
              {syncProgress}
            </Text>
          </div>
        )}

        {/* 同步结果 */}
        {syncResult && syncStatus === 'success' && (
          <div>
            <Text type="success">
              ✅ 同步成功：共 {syncResult.orderCount} 条订单，上传{' '}
              {syncResult.uploadedCount} 条
              {syncResult.failedCount
                ? `，失败 ${syncResult.failedCount} 条`
                : ''}
            </Text>
          </div>
        )}

        {/* CURL 命令显示 */}
        {(curlCommands.count || curlCommands.list) && (
          <div style={{ marginTop: 16 }}>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              CURL 命令（可复制到 Postman 测试）
            </Text>

            {curlCommands.count && (
              <Card
                size="small"
                style={{
                  marginBottom: 8,
                  border: `1px solid ${theme.colors.border}`,
                  borderRadius: 8,
                }}
              >
                <div style={{ marginBottom: 8 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    订单计数接口
                  </Text>
                </div>
                <div
                  style={{
                    padding: 12,
                    backgroundColor: theme.colors.surface,
                    borderRadius: 4,
                    border: `1px solid ${theme.colors.border}`,
                    fontFamily: 'monospace',
                    fontSize: 12,
                    whiteSpace: 'pre-wrap',
                    overflow: 'auto',
                    maxHeight: 200,
                  }}
                >
                  {curlCommands.count}
                </div>
                <Button
                  size="small"
                  icon={<CopyOutlined />}
                  onClick={async () => {
                    if (curlCommands.count) {
                      await navigator.clipboard.writeText(curlCommands.count);
                      message.success('订单计数接口 curl 已复制');
                    }
                  }}
                  style={{ marginTop: 8, float: 'right' }}
                >
                  复制
                </Button>
              </Card>
            )}

            {curlCommands.list && (
              <Card
                size="small"
                style={{
                  marginBottom: 8,
                  border: `1px solid ${theme.colors.border}`,
                  borderRadius: 8,
                }}
              >
                <div style={{ marginBottom: 8 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    订单列表接口
                  </Text>
                </div>
                <div
                  style={{
                    padding: 12,
                    backgroundColor: theme.colors.surface,
                    borderRadius: 4,
                    border: `1px solid ${theme.colors.border}`,
                    fontFamily: 'monospace',
                    fontSize: 12,
                    whiteSpace: 'pre-wrap',
                    overflow: 'auto',
                    maxHeight: 200,
                  }}
                >
                  {curlCommands.list}
                </div>
                <Button
                  size="small"
                  icon={<CopyOutlined />}
                  onClick={async () => {
                    if (curlCommands.list) {
                      await navigator.clipboard.writeText(curlCommands.list);
                      message.success('订单列表接口 curl 已复制');
                    }
                  }}
                  style={{ marginTop: 8, float: 'right' }}
                >
                  复制
                </Button>
              </Card>
            )}
          </div>
        )}

        {/* 同步按钮 */}
        <Button
          type="primary"
          icon={<SyncOutlined />}
          onClick={handleSync}
          loading={syncing}
          disabled={!isLoggedIn}
          block
          style={{
            background: isLoggedIn ? platformColor : undefined,
            borderColor: isLoggedIn ? platformColor : undefined,
          }}
        >
          {syncing ? '同步中...' : `同步 ${platformName} 订单`}
        </Button>
      </Space>
    </Card>
  );
};
