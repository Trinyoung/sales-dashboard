import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { Layout, Menu, ConfigProvider, message } from 'antd';
import {
  PieChartOutlined,
  TableOutlined,
  SettingOutlined,
  ShopOutlined,
  UploadOutlined,
  HomeOutlined,
  ShoppingCartOutlined,
  RobotOutlined,
  ApiOutlined,
  BarChartOutlined,
  LoginOutlined,
  SyncOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import { useEffect, useState } from 'react';
import Settings from './pages/settings';
import SalesList from './pages/sales';
import Analytics from './pages/analytics/overview';
import StoreDaily from './pages/analytics/store-daily';
import ProductAnalysis from './pages/analytics/product-analysis';
import DataImport from './pages/data-import';
import DataImport2 from './pages/data-import-2';
import StoreManagement from './pages/store';
import SmartManager from './pages/smart-manager';
import PlatformConfig from './pages/platform-config';
import OrderAnalysis from './pages/analytics/order-analysis';
import OrderSyncPage from './pages/order-sync';
import LoginPage from './pages/auth/login';
import RegisterPage from './pages/auth/register';
import PlatformLoginPage from './pages/auth/platform-login';
import Logo from './components/Logo';
import NotificationBell from './components/NotificationBell';
import ThemeSwitcher from './components/ThemeSwitcher';
import UserAvatar from './components/UserAvatar';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import zhCN from 'antd/lib/locale/zh_CN';

import './App.css';
const { Header, Content, Sider } = Layout;

// 配置全局 message 设置
message.config({
  top: 24,
  duration: 3,
  maxCount: 3,
  rtl: false,
});

// 菜单配置
const menuItems = [
  {
    key: '/sales',
    icon: <TableOutlined />,
    label: '销售流水',
  },
  {
    key: '/analytics',
    icon: <PieChartOutlined />,
    label: '数据分析',
  },
  {
    key: '/analytics/store-daily',
    icon: <ShopOutlined />,
    label: '门店数据分析',
  },
  {
    key: '/analytics/product-analysis',
    icon: <ShoppingCartOutlined />,
    label: '商品分析',
  },
  {
    key: '/analytics/order-analysis',
    icon: <BarChartOutlined />,
    label: '订单分析',
  },
  {
    key: '/smart-manager',
    icon: <RobotOutlined />,
    label: '智能店长',
  },
  {
    key: '/store',
    icon: <HomeOutlined />,
    label: '门店管理',
  },
  {
    key: '/data-import',
    icon: <UploadOutlined />,
    label: '数据导入',
  },
  {
    key: '/data-import-2',
    icon: <UploadOutlined />,
    label: '数据导入2',
  },
  {
    key: '/settings',
    icon: <SettingOutlined />,
    label: '设置',
  },
  {
    key: '/platform-config',
    icon: <ApiOutlined />,
    label: '平台配置',
  },
  {
    key: '/platform-login',
    icon: <SafetyOutlined />,
    label: '平台登录',
  },
  {
    key: '/order-sync',
    icon: <SyncOutlined />,
    label: '订单同步',
  },
];

// 菜单组件（需要在 Router 内部使用 hooks）
function AppMenu() {
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  // 根据当前路径设置选中的菜单项
  useEffect(() => {
    const path = location.pathname;
    // 按 key 长度降序排序，优先匹配更长的路径（如 /analytics/store-daily 优先于 /analytics）
    const sortedItems = [...menuItems].sort(
      (a, b) => b.key.length - a.key.length
    );
    // 找到匹配的菜单项
    const matchedKey =
      sortedItems.find(item => path.startsWith(item.key))?.key || path;
    setSelectedKeys([matchedKey]);
  }, [location.pathname]);

  // 处理菜单点击
  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
    setSelectedKeys([key]);
  };

  const { theme } = useTheme();

  return (
    <Menu
      theme={theme.name === 'dark' ? 'dark' : 'light'}
      mode="inline"
      selectedKeys={selectedKeys}
      onClick={handleMenuClick}
      items={menuItems}
    />
  );
}

// 内部应用组件，可以使用 useTheme hook
function AppContent() {
  const [collapsed, setCollapsed] = useState(false);
  const { theme } = useTheme();

  // 侧边栏宽度：展开时 200px，折叠时 80px
  const siderWidth = collapsed ? 80 : 200;

  return (
    <Router>
      <ConfigProvider
        theme={{
          token: theme.antdTheme?.token || {},
          components: {
            ...theme.antdTheme?.components,
            Radio: {
              buttonSolidCheckedBg: theme.colors.primary,
              dotSize: 8,
            },
            Table: {
              headerBorderRadius: 8,
            },
            Message: {
              zIndexPopup: 10100,
            },
          },
        }}
        locale={zhCN}
      >
        <Routes>
          {/* 认证相关路由 - 不显示布局 */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* 业务路由 - 显示完整布局 */}
          <Route
            path="*"
            element={
              <Layout style={{ minHeight: '100vh', width: '100vw' }}>
                {/* 侧边栏菜单 - 固定 */}
                <Sider
                  collapsible
                  collapsed={collapsed}
                  onCollapse={setCollapsed}
                  theme={theme.name === 'dark' ? 'dark' : 'light'}
                  style={{
                    position: 'fixed',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    height: '100vh',
                    overflow: 'auto',
                    zIndex: 1000,
                    backgroundColor:
                      theme.name === 'dark' ? theme.colors.surface : undefined,
                  }}
                >
                  <div className="demo-logo-vertical">
                    <Logo size={collapsed ? 32 : 40} />
                    {!collapsed && (
                      <span
                        style={{
                          color: '#ffffff',
                          fontSize: '16px',
                          fontWeight: 700,
                          marginLeft: '12px',
                          whiteSpace: 'nowrap',
                          textShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
                        }}
                      >
                        销售分析
                      </span>
                    )}
                  </div>
                  <AppMenu />
                </Sider>

                {/* 主要内容区域 */}
                <Layout
                  style={{
                    marginLeft: siderWidth,
                    transition: 'margin-left 0.2s',
                    width: `calc(100vw - ${siderWidth}px)`,
                    minHeight: '100vh',
                    backgroundColor: theme.colors.background,
                  }}
                >
                  {/* 顶部导航栏 - 固定 */}
                  <Header
                    style={{
                      position: 'fixed',
                      top: 0,
                      right: 0,
                      left: siderWidth,
                      width: `calc(100vw - ${siderWidth}px)`,
                      background: theme.colors.surface,
                      zIndex: 999,
                      transition: 'left 0.2s, width 0.2s',
                    }}
                    className="app-header"
                  >
                    <div className="app-header-content">
                      <Logo size={36} className="app-logo" />
                      <span
                        className="app-title"
                        style={{ color: theme.colors.text }}
                      >
                        销售数据分析系统
                      </span>
                    </div>
                    <div className="app-header-actions">
                      <ThemeSwitcher />
                      <NotificationBell />
                      <UserAvatar />
                    </div>
                  </Header>

                  {/* 内容区域 */}
                  <Content
                    style={{
                      marginTop: 72,
                      padding: '24px',
                      background: theme.colors.background,
                      minHeight: 'calc(100vh - 72px)',
                      width: '100%',
                      maxWidth: '100%',
                      boxSizing: 'border-box',
                      overflowX: 'hidden',
                      overflowY: 'auto',
                    }}
                  >
                    <Routes>
                      <Route path="/" element={<Navigate to="/sales" />} />
                      <Route path="/sales" element={<SalesList />} />
                      <Route path="/analytics" element={<Analytics />} />
                      <Route
                        path="/analytics/store-daily"
                        element={<StoreDaily />}
                      />
                      <Route
                        path="/analytics/product-analysis"
                        element={<ProductAnalysis />}
                      />
                      <Route
                        path="/analytics/order-analysis"
                        element={<OrderAnalysis />}
                      />
                      <Route path="/smart-manager" element={<SmartManager />} />
                      <Route path="/store" element={<StoreManagement />} />
                      <Route path="/data-import" element={<DataImport />} />
                      <Route path="/data-import-2" element={<DataImport2 />} />
                      <Route path="/settings" element={<Settings />} />
                      <Route
                        path="/platform-config"
                        element={<PlatformConfig />}
                      />
                      <Route
                        path="/platform-login"
                        element={<PlatformLoginPage />}
                      />
                      <Route path="/order-sync" element={<OrderSyncPage />} />
                    </Routes>
                  </Content>
                </Layout>
              </Layout>
            }
          />
        </Routes>
      </ConfigProvider>
    </Router>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
// http://localhost:5173/settings
