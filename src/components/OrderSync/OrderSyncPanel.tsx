import React, { useState, useEffect } from 'react';
import {
  Card,
  Typography,
  Space,
  Select,
  Tag,
  message,
  Empty,
  Tabs,
  Switch,
  TimePicker,
  Button,
} from 'antd';
import {
  SyncOutlined,
  ShopOutlined,
  EnvironmentOutlined,
  InfoCircleOutlined,
  ClockCircleOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { PlatformSyncCard } from './PlatformSyncCard';
import { useTheme } from '../../contexts/ThemeContext';
import storeService from '../../pages/store/service';
import { Store } from '../../pages/store/models';

const { Title, Text } = Typography;
const { Option } = Select;
const { TabPane } = Tabs;

/**
 * 订单同步面板组件
 */
export const OrderSyncPanel: React.FC = () => {
  const { theme } = useTheme();

  // 门店相关状态
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStore, setSelectedStore] = useState<string | undefined>(() => {
    // 从 localStorage 读取上次选中的门店
    return localStorage.getItem('selectedStoreId') || undefined;
  });
  const [storesLoading, setStoresLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(''); // 当前激活的平台 Tab

  // 定时同步任务状态
  const [schedulerEnabled, setSchedulerEnabled] = useState(false);
  const [schedulerTime, setSchedulerTime] = useState(
    dayjs().hour(22).minute(30)
  );
  const [schedulerStatus, setSchedulerStatus] = useState<{
    enabled: boolean;
    nextRunAt: string | null;
    lastRunAt: string | null;
    includeJd?: boolean;
  } | null>(null);
  const [schedulerRunning, setSchedulerRunning] = useState(false);

  // 获取门店列表
  const fetchStores = async () => {
    setStoresLoading(true);
    try {
      const response = await storeService.getStores();
      setStores(response);

      // 如果有上次选中的门店，但门店列表中不存在了，清除选择
      if (selectedStore && !response.find(s => s._id === selectedStore)) {
        setSelectedStore(undefined);
        localStorage.removeItem('selectedStoreId');
      }
    } catch (error) {
      console.error('获取门店列表失败:', error);
      message.error('获取门店列表失败');
    } finally {
      setStoresLoading(false);
    }
  };

  // 平台配置列表（必须在 getAvailablePlatforms 之前定义）
  const platforms = [
    {
      platform: 'meituan' as const,
      name: '美团',
      color: '#ff6b6b',
      icon: '🍔',
    },
    {
      platform: 'eleme' as const,
      name: '饿了么',
      color: '#1890ff',
      icon: '🍜',
    },
    {
      platform: 'jd' as const,
      name: '京东',
      color: '#fa541c',
      icon: '📦',
    },
  ];

  // 平台配置映射
  const platformKeyMap: Record<string, 'meituan' | 'eleme' | 'jd'> = {
    meituan: 'meituan',
    eleme: 'eleme',
    jd: 'jd',
  };

  // 根据门店的 platformCodes 获取可用的平台列表
  const getAvailablePlatforms = (store: Store) => {
    if (!store.platformCodes) return [];

    return platforms.filter(p => {
      const key = platformKeyMap[p.platform];
      return store.platformCodes[key]; // 检查该平台是否有配置
    });
  };

  // 处理门店选择
  const handleStoreChange = (storeId: string) => {
    setSelectedStore(storeId);
    // 保存到 localStorage
    localStorage.setItem('selectedStoreId', storeId);

    // 切换门店时，重置 Tab 为该门店的第一个可用平台
    const store = stores.find(s => s._id === storeId);
    if (store?.platformCodes) {
      const availablePlatforms = getAvailablePlatforms(store);
      if (availablePlatforms.length > 0) {
        setActiveTab(availablePlatforms[0].platform);
      }
    }

    message.success('门店已切换');
  };

  // 获取当前选中的门店信息
  const currentStore = stores.find(s => s._id === selectedStore);

  // 获取当前门店可用的平台
  const availablePlatforms = currentStore
    ? getAvailablePlatforms(currentStore)
    : [];

  // 获取定时任务状态
  const fetchSchedulerStatus = async () => {
    if (!window.electron?.playwright?.schedulerGetStatus) return;
    try {
      const status = await window.electron.playwright.schedulerGetStatus();
      setSchedulerStatus(status || null);
      if (status) setSchedulerEnabled(status.enabled);
    } catch (e) {
      console.error('获取定时任务状态失败:', e);
    }
  };

  // 组件加载时获取门店列表和定时任务状态
  useEffect(() => {
    fetchStores();
    fetchSchedulerStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 定时刷新定时任务状态
  useEffect(() => {
    const timer = setInterval(fetchSchedulerStatus, 10000);
    return () => clearInterval(timer);
  }, []);

  // 当门店加载或改变时，设置默认激活的 Tab
  useEffect(() => {
    if (currentStore && availablePlatforms.length > 0) {
      // 如果当前激活的 Tab 不在可用平台中，切换到第一个可用平台
      if (
        !activeTab ||
        !availablePlatforms.find(p => p.platform === activeTab)
      ) {
        setActiveTab(availablePlatforms[0].platform);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStore, availablePlatforms.length, activeTab]);

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: '24px',
        background: theme.colors.background,
      }}
    >
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <Card
          style={{
            borderRadius: 16,
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
            border: `1px solid ${theme.colors.border}`,
            background: theme.colors.surface,
          }}
          bodyStyle={{ padding: '40px' }}
        >
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            {/* 标题和说明 */}
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <Title
                level={2}
                style={{
                  marginTop: 0,
                  marginBottom: 8,
                  color: theme.colors.text,
                }}
              >
                <SyncOutlined /> 订单同步
              </Title>
              <Text type="secondary" style={{ fontSize: 14 }}>
                使用客户端同步功能，从各平台获取订单数据并上传到服务器
              </Text>
              <br />
              <Text type="secondary" style={{ fontSize: 14 }}>
                请先选择门店，确保已登录对应平台，然后选择日期进行同步
              </Text>
            </div>

            {/* 定时同步任务卡片 */}
            {window.electron?.playwright?.schedulerGetStatus && (
              <Card
                style={{
                  borderRadius: 12,
                  boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                  border: `1px solid ${theme.colors.border}`,
                  background:
                    'linear-gradient(135deg, rgba(82, 196, 26, 0.05) 0%, rgba(24, 144, 255, 0.05) 100%)',
                }}
                bodyStyle={{ padding: '24px' }}
              >
                <Space
                  direction="vertical"
                  size="middle"
                  style={{ width: '100%' }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 12 }}
                  >
                    <ClockCircleOutlined
                      style={{ fontSize: 18, color: theme.colors.primary }}
                    />
                    <Text strong style={{ fontSize: 15 }}>
                      定时同步任务
                    </Text>
                  </div>
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    每天在指定时间自动同步当日订单。京东接口易触发 601
                    风控，可单独关闭以降低事故风险。
                  </Text>
                  <Space wrap>
                    <Space>
                      <Text>启用</Text>
                      <Switch
                        checked={schedulerEnabled}
                        onChange={async checked => {
                          if (!window.electron?.playwright?.schedulerSetConfig)
                            return;
                          try {
                            await window.electron.playwright.schedulerSetConfig(
                              {
                                enabled: checked,
                                time: schedulerTime.format('HH:mm'),
                                includeJd: schedulerStatus?.includeJd !== false,
                              }
                            );
                            setSchedulerEnabled(checked);
                            message.success(
                              checked ? '定时任务已启用' : '定时任务已停止'
                            );
                            fetchSchedulerStatus();
                          } catch (e: any) {
                            message.error(e?.message || '操作失败');
                          }
                        }}
                      />
                    </Space>
                    <Space>
                      <Text>含京东</Text>
                      <Switch
                        checked={schedulerStatus?.includeJd !== false}
                        onChange={async checked => {
                          if (!window.electron?.playwright?.schedulerSetConfig)
                            return;
                          try {
                            await window.electron.playwright.schedulerSetConfig(
                              {
                                includeJd: checked,
                                time: schedulerTime.format('HH:mm'),
                                enabled: schedulerEnabled,
                              }
                            );
                            message.success(
                              checked
                                ? '定时任务将同步京东订单'
                                : '已关闭京东定时同步（规避 601 风控）'
                            );
                            fetchSchedulerStatus();
                          } catch (e: any) {
                            message.error(e?.message || '操作失败');
                          }
                        }}
                      />
                    </Space>
                    <Space>
                      <Text>执行时间</Text>
                      <TimePicker
                        value={schedulerTime}
                        format="HH:mm"
                        onChange={(_, timeStr) => {
                          const [h, m] = (timeStr || '22:30')
                            .split(':')
                            .map(Number);
                          const newTime = dayjs().hour(h).minute(m);
                          setSchedulerTime(newTime);
                          if (
                            schedulerEnabled &&
                            window.electron?.playwright?.schedulerSetConfig
                          ) {
                            window.electron.playwright.schedulerSetConfig({
                              time: newTime.format('HH:mm'),
                              includeJd: schedulerStatus?.includeJd !== false,
                            });
                          }
                        }}
                        minuteStep={5}
                      />
                    </Space>
                    <Button
                      type="default"
                      icon={<PlayCircleOutlined />}
                      loading={schedulerRunning}
                      onClick={async () => {
                        if (!window.electron?.playwright?.schedulerRunNow)
                          return;
                        setSchedulerRunning(true);
                        try {
                          const { results } =
                            await window.electron.playwright.schedulerRunNow();
                          const successCount = Object.values(
                            results || {}
                          ).filter((r: any) => r?.success).length;
                          message.success(
                            `定时同步完成: ${successCount}/3 平台成功`
                          );
                          fetchSchedulerStatus();
                        } catch (e: any) {
                          message.error(e?.message || '执行失败');
                        } finally {
                          setSchedulerRunning(false);
                        }
                      }}
                    >
                      立即执行
                    </Button>
                  </Space>
                  {schedulerStatus && (
                    <div
                      style={{
                        fontSize: 12,
                        color: theme.colors.textSecondary,
                      }}
                    >
                      {schedulerStatus.nextRunAt && (
                        <div>
                          下次执行:{' '}
                          {dayjs(schedulerStatus.nextRunAt).format(
                            'YYYY-MM-DD HH:mm'
                          )}
                        </div>
                      )}
                      {schedulerStatus.lastRunAt && (
                        <div>
                          上次执行:{' '}
                          {dayjs(schedulerStatus.lastRunAt).format(
                            'YYYY-MM-DD HH:mm'
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </Space>
              </Card>
            )}

            {/* 门店选择卡片 */}
            <Card
              style={{
                borderRadius: 12,
                boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                border: `1px solid ${theme.colors.border}`,
                background:
                  'linear-gradient(135deg, rgba(24, 144, 255, 0.05) 0%, rgba(114, 46, 209, 0.05) 100%)',
              }}
              bodyStyle={{ padding: '24px' }}
            >
              <Space
                direction="vertical"
                size="middle"
                style={{ width: '100%' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <ShopOutlined
                    style={{ fontSize: 18, color: theme.colors.primary }}
                  />
                  <Text strong style={{ fontSize: 15 }}>
                    选择门店
                  </Text>
                </div>
                <Select
                  value={selectedStore}
                  onChange={handleStoreChange}
                  placeholder="请选择要同步订单的门店"
                  style={{ width: '100%' }}
                  size="large"
                  loading={storesLoading}
                  notFoundContent={
                    storesLoading
                      ? '加载中...'
                      : '暂无门店数据，请先在门店管理中添加门店'
                  }
                  optionLabelProp="label"
                >
                  {stores.map(store => (
                    <Option
                      key={store._id}
                      value={store._id!}
                      label={store.storeName}
                    >
                      <Space
                        direction="vertical"
                        size={2}
                        style={{ width: '100%' }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <ShopOutlined
                            style={{ color: theme.colors.primary }}
                          />
                          <Text strong>{store.storeName}</Text>
                        </div>
                        <div style={{ paddingLeft: 22 }}>
                          <Space size={4}>
                            <EnvironmentOutlined
                              style={{
                                fontSize: 12,
                                color: theme.colors.textSecondary,
                              }}
                            />
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              {store.address}
                            </Text>
                          </Space>
                        </div>
                        {store.storeCode && (
                          <div style={{ paddingLeft: 22 }}>
                            <Tag
                              color="blue"
                              style={{ fontSize: 11, margin: 0 }}
                            >
                              编号: {store.storeCode}
                            </Tag>
                          </div>
                        )}
                      </Space>
                    </Option>
                  ))}
                </Select>
                {currentStore && (
                  <div
                    style={{
                      padding: '12px 16px',
                      borderRadius: 8,
                      backgroundColor: 'rgba(24, 144, 255, 0.08)',
                      border: '1px solid rgba(24, 144, 255, 0.2)',
                    }}
                  >
                    <Space
                      direction="vertical"
                      size={8}
                      style={{ width: '100%' }}
                    >
                      <Space
                        style={{
                          width: '100%',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Space>
                          <InfoCircleOutlined
                            style={{ color: theme.colors.primary }}
                          />
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            当前门店:{' '}
                            <Text strong style={{ color: theme.colors.text }}>
                              {currentStore.storeName}
                            </Text>
                          </Text>
                        </Space>
                      </Space>
                      <Space
                        style={{
                          fontSize: 12,
                          color: theme.colors.textSecondary,
                        }}
                      >
                        <EnvironmentOutlined />
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {currentStore.address}
                        </Text>
                      </Space>
                      {currentStore.platformCodes &&
                        Object.keys(currentStore.platformCodes).length > 0 && (
                          <div>
                            <Text
                              type="secondary"
                              style={{
                                fontSize: 12,
                                display: 'block',
                                marginBottom: 4,
                              }}
                            >
                              可同步平台:
                            </Text>
                            <Space size={4} wrap>
                              {currentStore.platformCodes.meituan && (
                                <Tag color="red" style={{ fontSize: 11 }}>
                                  美团
                                </Tag>
                              )}
                              {currentStore.platformCodes.eleme && (
                                <Tag color="blue" style={{ fontSize: 11 }}>
                                  饿了么
                                </Tag>
                              )}
                              {currentStore.platformCodes.jd && (
                                <Tag color="orange" style={{ fontSize: 11 }}>
                                  京东
                                </Tag>
                              )}
                            </Space>
                          </div>
                        )}
                    </Space>
                  </div>
                )}
              </Space>
            </Card>

            {/* 平台同步 Tabs */}
            {currentStore ? (
              availablePlatforms.length > 0 ? (
                <Card
                  style={{
                    borderRadius: 12,
                    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                    border: `1px solid ${theme.colors.border}`,
                  }}
                  bodyStyle={{ padding: 0 }}
                >
                  <Tabs
                    activeKey={activeTab}
                    onChange={setActiveTab}
                    type="card"
                    size="large"
                    style={{ margin: 0 }}
                  >
                    {availablePlatforms.map(platform => (
                      <TabPane
                        tab={
                          <Space>
                            <span style={{ fontSize: 18 }}>
                              {platform.icon}
                            </span>
                            <span style={{ fontWeight: 500 }}>
                              {platform.name}
                            </span>
                          </Space>
                        }
                        key={platform.platform}
                      >
                        <div style={{ padding: '24px' }}>
                          <PlatformSyncCard
                            platform={platform.platform}
                            platformName={platform.name}
                            platformColor={platform.color}
                            onSyncSuccess={() => {
                              // 可以在这里添加同步成功后的回调，比如刷新订单列表
                              console.log(`${platform.name} 订单同步成功`);
                              message.success(
                                `${platform.name} 订单同步成功！`
                              );
                            }}
                          />
                        </div>
                      </TabPane>
                    ))}
                  </Tabs>
                </Card>
              ) : (
                <Card
                  style={{
                    borderRadius: 12,
                    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                    border: `1px dashed ${theme.colors.border}`,
                  }}
                  bodyStyle={{ padding: '40px' }}
                >
                  <Empty
                    description={
                      <Space direction="vertical" size="small">
                        <Text type="secondary" strong style={{ fontSize: 15 }}>
                          当前门店未配置任何平台
                        </Text>
                        <Text type="secondary" style={{ fontSize: 13 }}>
                          请在门店管理中为「{currentStore.storeName}
                          」配置平台信息
                        </Text>
                      </Space>
                    }
                  />
                </Card>
              )
            ) : (
              <Card
                style={{
                  borderRadius: 12,
                  boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                  border: `1px dashed ${theme.colors.border}`,
                }}
                bodyStyle={{ padding: '40px' }}
              >
                <Empty
                  description={
                    <Space direction="vertical" size="small">
                      <Text type="secondary" strong style={{ fontSize: 15 }}>
                        请先选择门店
                      </Text>
                      <Text type="secondary" style={{ fontSize: 13 }}>
                        在上方选择要同步订单的门店，然后选择对应平台进行同步
                      </Text>
                    </Space>
                  }
                />
              </Card>
            )}
          </Space>
        </Card>
      </div>
    </div>
  );
};
