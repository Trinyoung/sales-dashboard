import { useState, useEffect } from 'react';
import {
  Card,
  message,
  Typography,
  Space,
  Select,
  Tag,
  Tabs,
  Empty,
} from 'antd';
// import { useNavigate } from 'react-router-dom';
import {
  ShopOutlined,
  EnvironmentOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { useTheme } from '../../../contexts/ThemeContext';
import Logo from '../../../components/Logo';
import { PlaywrightLogin } from '../../../components/PlatformLogin/PlaywrightLogin';
import storeService from '../../store/service';
import { Store } from '../../store/models';

const { Title, Text } = Typography;
const { Option } = Select;
const { TabPane } = Tabs;

const PlatformLoginPage = () => {
  // const navigate = useNavigate();
  const { theme } = useTheme();

  // 检查 Electron API 是否可用
  const isElectronAvailable = !!window.electron?.playwright;

  // 门店相关状态
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStore, setSelectedStore] = useState<string | undefined>(() => {
    // 从 localStorage 读取上次选中的门店
    return localStorage.getItem('selectedStoreId') || undefined;
  });
  const [storesLoading, setStoresLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(''); // 当前激活的平台 Tab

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

  // 平台配置映射（注意：后端使用 eleme，前端平台代码也用 eleme）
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

  // 获取当前门店可用的平台
  const availablePlatforms = currentStore
    ? getAvailablePlatforms(currentStore)
    : [];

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

  // 调试信息
  useEffect(() => {
    console.log('=== Electron API 调试信息 ===');
    console.log('window.electron:', window.electron);
    console.log('window.electron?.playwright:', window.electron?.playwright);
    console.log('isElectronAvailable:', isElectronAvailable);
    console.log('===========================');
  }, [isElectronAvailable]);

  // 组件加载时获取门店列表
  useEffect(() => {
    fetchStores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
            {/* Logo 和标题 */}
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <Logo size={64} />
              <Title
                level={2}
                style={{
                  marginTop: 16,
                  marginBottom: 8,
                  color: theme.colors.text,
                }}
              >
                平台登录
              </Title>
              <Text type="secondary" style={{ fontSize: 14 }}>
                登录各外卖平台账号，以便同步订单数据
              </Text>
              {isElectronAvailable ? (
                <Text type="success" style={{ display: 'block', marginTop: 8 }}>
                  ✓ 当前使用客户端登录（Electron），浏览器将在您的电脑上打开
                </Text>
              ) : (
                <Text type="warning" style={{ display: 'block', marginTop: 8 }}>
                  ⚠ Electron API 不可用，请确保在 Electron 环境中运行
                </Text>
              )}
            </div>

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
                  placeholder="请选择要登录的门店"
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
                              已配置平台:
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

            {/* 平台登录 Tabs */}
            {isElectronAvailable ? (
              currentStore ? (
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
                      {availablePlatforms.map(platform => {
                        // 获取当前平台的 shopId（门店平台代码）
                        const platformKey = platformKeyMap[platform.platform];
                        const shopId =
                          currentStore?.platformCodes?.[platformKey];

                        return (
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
                              <PlaywrightLogin
                                platform={platform.platform}
                                platformName={platform.name}
                                platformColor={platform.color}
                                shopId={shopId}
                                onLoginSuccess={() => {
                                  message.success(
                                    `${platform.name} 登录成功！`
                                  );
                                }}
                              />
                            </div>
                          </TabPane>
                        );
                      })}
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
                          <Text
                            type="secondary"
                            strong
                            style={{ fontSize: 15 }}
                          >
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
                          在上方选择要登录的门店，然后选择对应平台进行登录
                        </Text>
                      </Space>
                    }
                  />
                </Card>
              )
            ) : (
              <Card
                style={{
                  padding: '32px',
                  background: theme.colors.surface,
                  border: `1px dashed ${theme.colors.border}`,
                }}
              >
                <Space
                  direction="vertical"
                  size="middle"
                  style={{ width: '100%' }}
                >
                  <div style={{ textAlign: 'center' }}>
                    <Text
                      type="warning"
                      strong
                      style={{
                        fontSize: 16,
                        display: 'block',
                        marginBottom: 8,
                      }}
                    >
                      ⚠ Electron API 不可用
                    </Text>
                    <Text
                      type="secondary"
                      style={{ fontSize: 14, display: 'block' }}
                    >
                      您当前在浏览器中打开页面，客户端登录功能需要在 Electron
                      应用中运行。
                    </Text>
                  </div>

                  <div
                    style={{
                      padding: '16px',
                      background: theme.colors.background,
                      borderRadius: 8,
                      border: `1px solid ${theme.colors.border}`,
                    }}
                  >
                    <Text
                      strong
                      style={{
                        fontSize: 14,
                        display: 'block',
                        marginBottom: 8,
                      }}
                    >
                      📋 启动 Electron 应用的方法：
                    </Text>
                    <div
                      style={{
                        padding: '12px',
                        background: theme.colors.surface,
                        borderRadius: 6,
                        fontFamily: 'monospace',
                        fontSize: 13,
                        marginTop: 8,
                        border: `1px solid ${theme.colors.border}`,
                      }}
                    >
                      <Text
                        style={{
                          color: theme.colors.text,
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {`cd sales-dashboard
npm run dev`}
                      </Text>
                    </div>
                    <Text
                      type="secondary"
                      style={{ fontSize: 12, display: 'block', marginTop: 8 }}
                    >
                      💡 这将同时启动 Vite 开发服务器和 Electron 应用窗口
                    </Text>
                  </div>

                  <div
                    style={{
                      padding: '16px',
                      background: theme.colors.background,
                      borderRadius: 8,
                      border: `1px solid ${theme.colors.border}`,
                    }}
                  >
                    <Text
                      strong
                      style={{
                        fontSize: 14,
                        display: 'block',
                        marginBottom: 8,
                      }}
                    >
                      🔍 如何确认 Electron 已启动：
                    </Text>
                    <Text
                      type="secondary"
                      style={{
                        fontSize: 13,
                        display: 'block',
                        lineHeight: 1.8,
                      }}
                    >
                      • 应该看到一个独立的 Electron 应用窗口（不是浏览器标签页）
                      <br />
                      • 窗口标题栏应该显示应用名称
                      <br />• 在 Electron 窗口中打开此页面，应该显示"✓
                      当前使用客户端登录"
                    </Text>
                  </div>
                </Space>
              </Card>
            )}
          </Space>
        </Card>
      </div>
    </div>
  );
};

export default PlatformLoginPage;
