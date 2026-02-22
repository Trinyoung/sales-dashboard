import { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  message,
  Select,
  Typography,
  Tag,
  Space,
  Divider,
  Tabs,
  Radio,
  Badge,
  Row,
  Col,
} from 'antd';
import {
  CheckCircleOutlined,
  ApiOutlined,
  InfoCircleOutlined,
  LoginOutlined,
  UserOutlined,
  LockOutlined,
  PhoneOutlined,
  SafetyOutlined,
  MobileOutlined,
  AppstoreOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import platformService, { PlatformStatus } from './service';
import { PlatformConfig, PlatformType } from './model';
import { useTheme } from '../../contexts/ThemeContext';
import { PLATFORM_CONFIG } from '../analytics/order-analysis/models';
import { PlaywrightLogin } from '../../components/PlatformLogin/PlaywrightLogin';

const { TextArea } = Input;
const { Text, Paragraph } = Typography;
const { Option } = Select;
const { TabPane } = Tabs;

// 登录方式
type LoginType = 'qrcode' | 'password' | 'sms' | 'cookie';

// 平台类型映射
const platformTypeMap: Record<PlatformType, 'eleme' | 'meituan' | 'jd'> = {
  [PlatformType.Meituan]: 'meituan',
  [PlatformType.Eleme]: 'eleme',
  [PlatformType.JD]: 'jd',
};

// 平台配置信息
const platformInfo = {
  [PlatformType.Meituan]: {
    label: '美团',
    color: '#ff6b6b',
    bgColor: 'rgba(255, 107, 107, 0.1)',
    api: '/meituan-sync/config',
    placeholder: '请粘贴从美团平台获取的 curl 命令...',
    icon: '🍔',
  },
  [PlatformType.Eleme]: {
    label: '饿了么',
    color: '#1890ff',
    bgColor: 'rgba(24, 144, 255, 0.1)',
    api: '/eleme-sync/config',
    placeholder: '请粘贴从饿了么平台获取的 curl 命令...',
    icon: '🍜',
  },
  [PlatformType.JD]: {
    label: '京东',
    color: '#fa541c',
    bgColor: 'rgba(250, 84, 28, 0.1)',
    api: '/jd-sync/config',
    placeholder: '请粘贴从京东平台获取的 curl 命令...',
    icon: '📦',
  },
};

const PlatformConfigPage = () => {
  const [form] = Form.useForm();
  const [loginForm] = Form.useForm();
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformType>(
    PlatformType.Meituan
  );
  const [loading, setLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState<Record<string, boolean>>({});
  const [loginType, setLoginType] = useState<LoginType>(
    window.electron?.playwright ? 'password' : 'qrcode'
  );
  const [smsCodeCountdown, setSmsCodeCountdown] = useState(0);
  const [sendingCode, setSendingCode] = useState(false);
  const [activeTab, setActiveTab] = useState('login');
  const [platformStatus, setPlatformStatus] = useState<PlatformStatus[]>([]);
  const [qrcodeUrl, setQrcodeUrl] = useState<string>('');
  const { theme } = useTheme();

  // 获取平台登录状态（使用 Electron IPC）
  const fetchPlatformStatus = async () => {
    if (!window.electron?.playwright) {
      // 如果 Electron API 不可用，尝试使用后端 API
      try {
        const response = await platformService.getPlatformStatus();
        setPlatformStatus(response.platforms || []);
      } catch (error) {
        console.error('获取平台状态失败:', error);
      }
      return;
    }

    try {
      // 使用 Electron IPC 检查每个平台的登录状态
      const platforms: PlatformStatus[] = [];
      for (const [platformType, platformKey] of Object.entries(
        platformTypeMap
      )) {
        try {
          const result = await window.electron.playwright.checkLogin(
            platformKey as 'eleme' | 'meituan' | 'jd'
          );
          platforms.push({
            platform: platformKey as 'eleme' | 'meituan' | 'jd',
            loginStatus: result.isLoggedIn,
          });
        } catch (error) {
          console.error(`检查 ${platformKey} 登录状态失败:`, error);
          platforms.push({
            platform: platformKey as 'eleme' | 'meituan' | 'jd',
            loginStatus: false,
          });
        }
      }
      setPlatformStatus(platforms);
    } catch (error) {
      console.error('获取平台状态失败:', error);
    }
  };

  // 组件加载时获取状态
  useEffect(() => {
    fetchPlatformStatus();
    // 每30秒刷新一次状态
    const interval = setInterval(fetchPlatformStatus, 30000);

    // 监听 Electron IPC 登录状态更新事件
    if (window.electron?.playwright) {
      const statusHandler = (data: any) => {
        // 当收到登录状态更新时，刷新状态
        fetchPlatformStatus();
      };

      window.electron.playwright.onLoginStatus(statusHandler);

      return () => {
        clearInterval(interval);
        if (window.electron?.playwright) {
          window.electron.playwright.removeLoginStatusListener(statusHandler);
        }
      };
    }

    return () => clearInterval(interval);
  }, []);

  // 获取当前平台的登录状态
  const getCurrentPlatformStatus = (): boolean => {
    const platformKey = platformTypeMap[selectedPlatform];
    const status = platformStatus.find(p => p.platform === platformKey);
    return status?.loginStatus || false;
  };

  // 处理表单提交
  const handleSubmit = async (values: PlatformConfig) => {
    setLoading(true);
    try {
      let result;
      switch (selectedPlatform) {
        case PlatformType.Meituan:
          result = await platformService.configMeituan(values);
          break;
        case PlatformType.Eleme:
          result = await platformService.configEleme(values);
          break;
        case PlatformType.JD:
          result = await platformService.configJD(values);
          break;
        default:
          throw new Error('未知的平台类型');
      }
      message.success(`${platformInfo[selectedPlatform].label}平台配置成功！`);
      // 清空表单
      form.resetFields(['curlCommand']);
    } catch (error) {
      console.error('配置失败:', error);
      message.error(
        `${platformInfo[selectedPlatform].label}平台配置失败，请检查网络连接或联系管理员`
      );
    } finally {
      setLoading(false);
    }
  };

  // 平台切换时清空 curl 命令
  const handlePlatformChange = (platform: PlatformType) => {
    setSelectedPlatform(platform);
    form.setFieldsValue({ curlCommand: '' });
  };

  // 发送验证码（优先使用 Electron IPC，否则使用后端 API）
  const handleSendSmsCode = async () => {
    // 如果正在发送或倒计时中，直接返回
    if (sendingCode || smsCodeCountdown > 0) {
      return;
    }

    try {
      const mobile = loginForm.getFieldValue('mobile');
      if (!mobile) {
        message.error('请先输入手机号');
        return;
      }

      // 验证手机号格式
      const phoneRegex = /^1[3-9]\d{9}$/;
      if (!phoneRegex.test(mobile)) {
        message.error('请输入正确的手机号');
        return;
      }

      // 立即设置发送状态，防止重复点击
      setSendingCode(true);

      // 如果 Electron API 可用，使用 Electron IPC
      if (window.electron?.playwright) {
        // 初始化 Playwright（如果还没有）
        const initResult = await window.electron.playwright.initialize();
        if (!initResult.success) {
          message.error(initResult.error || 'Playwright 初始化失败');
          setSendingCode(false);
          return;
        }

        // 调用 Electron IPC 发送验证码
        const platformKey = platformTypeMap[selectedPlatform];
        const result = await window.electron.playwright.sendCode(
          platformKey as 'eleme' | 'meituan' | 'jd',
          mobile
        );

        if (result.success) {
          message.success('验证码已发送，请查收');

          // 发送成功后才开始倒计时
          setSmsCodeCountdown(70);
          const timer = setInterval(() => {
            setSmsCodeCountdown(prev => {
              if (prev <= 1) {
                clearInterval(timer);
                setSendingCode(false);
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
        } else {
          message.error('发送验证码失败，请重试');
          setSmsCodeCountdown(0);
          setSendingCode(false);
        }
      } else {
        // Electron API 不可用，使用后端 API
        const platformKey = platformTypeMap[selectedPlatform];
        const response = await platformService.sendVerificationCode({
          platform: platformKey,
          mobile: mobile,
        });

        if (response.success) {
          message.success('验证码已发送，请查收');

          // 发送成功后才开始倒计时
          setSmsCodeCountdown(70);
          const timer = setInterval(() => {
            setSmsCodeCountdown(prev => {
              if (prev <= 1) {
                clearInterval(timer);
                setSendingCode(false);
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
        } else {
          const errorMsg = response.message || '发送验证码失败，请重试';
          message.error(errorMsg);
          setSmsCodeCountdown(0);
          setSendingCode(false);
        }
      }
    } catch (error: any) {
      console.error('发送验证码失败:', error);
      const errorMessage =
        error?.message || error?.response?.message || '发送验证码失败，请重试';
      message.error(errorMessage);
      setSmsCodeCountdown(0);
      setSendingCode(false);
    }
  };

  // 处理平台登录（优先使用 Electron IPC，否则使用后端 API）
  const handleLoginSubmit = async (values: any) => {
    const platformKey = platformTypeMap[selectedPlatform];
    setLoginLoading({ ...loginLoading, [platformKey]: true });

    try {
      // 如果 Electron API 可用，使用 Electron IPC
      if (window.electron?.playwright) {
        // Electron 服务只支持 password 和 sms 登录
        if (loginType === 'qrcode' || loginType === 'cookie') {
          message.warning(
            '客户端登录仅支持账号密码和短信验证码登录，请选择其他登录方式'
          );
          setLoginLoading({ ...loginLoading, [platformKey]: false });
          return;
        }

        // 初始化 Playwright（如果还没有）
        const initResult = await window.electron.playwright.initialize();
        if (!initResult.success) {
          message.error(initResult.error || 'Playwright 初始化失败');
          setLoginLoading({ ...loginLoading, [platformKey]: false });
          return;
        }

        // 构建登录参数
        const loginParams: any = {
          platform: platformKey as 'eleme' | 'meituan' | 'jd',
          loginType: loginType as 'password' | 'sms',
        };

        // 根据登录方式处理参数
        if (loginType === 'password') {
          if (!values.username || !values.password) {
            message.error('请输入账号和密码');
            setLoginLoading({ ...loginLoading, [platformKey]: false });
            return;
          }
          loginParams.username = values.username;
          loginParams.password = values.password;
        } else if (loginType === 'sms') {
          if (!values.mobile || !values.code) {
            message.error('请输入手机号和验证码');
            setLoginLoading({ ...loginLoading, [platformKey]: false });
            return;
          }
          loginParams.mobile = values.mobile;
          loginParams.code = values.code;
        }

        // 调用 Electron IPC 登录
        const result = await window.electron.playwright.login(loginParams);

        if (result.success) {
          message.success(`${platformInfo[selectedPlatform].label}登录成功！`);

          // 刷新平台状态
          await fetchPlatformStatus();

          // 清空表单
          loginForm.resetFields();

          // 登录成功后切换到配置标签页
          setActiveTab('config');
        } else {
          message.error('登录失败，请重试');
        }
      } else {
        // Electron API 不可用，使用后端 API
        const loginParams: any = {
          platform: platformKey,
          loginType,
        };

        // 根据登录方式处理参数
        if (loginType === 'password') {
          loginParams.username = values.username;
          loginParams.password = values.password;
        } else if (loginType === 'sms') {
          loginParams.mobile = values.mobile;
          loginParams.code = values.code;
        } else if (loginType === 'cookie') {
          loginParams.cookie = values.cookie;
        }
        // qrcode 登录不需要额外参数

        const response = await platformService.platformLogin(loginParams);

        if (response.success) {
          message.success(`${platformInfo[selectedPlatform].label}登录成功！`);

          // 如果有二维码，保存并显示
          if (response.qrcode) {
            setQrcodeUrl(response.qrcode);
          }

          // 刷新平台状态
          await fetchPlatformStatus();

          // 登录成功后切换到配置标签页
          setActiveTab('config');
        } else {
          message.error(response.message || '登录失败');
        }
      }
    } catch (error: any) {
      console.error('登录失败:', error);
      const errorMessage =
        error?.message ||
        error?.response?.message ||
        '登录失败，请检查网络连接';
      message.error(errorMessage);
    } finally {
      setLoginLoading({ ...loginLoading, [platformKey]: false });
    }
  };

  const currentPlatform = platformInfo[selectedPlatform];
  const platformConfig =
    PLATFORM_CONFIG[selectedPlatform] || PLATFORM_CONFIG.all;

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '0 8px' }}>
      {/* 平台选择卡片 - 在所有标签页顶部显示 */}
      <Card
        style={{
          marginBottom: 24,
          borderRadius: 12,
          boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
          border: `1px solid ${theme.colors.border}`,
        }}
        bodyStyle={{ padding: '20px 24px' }}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ApiOutlined
              style={{ fontSize: 18, color: theme.colors.primary }}
            />
            <Text strong style={{ fontSize: 15 }}>
              选择平台
            </Text>
          </div>
          <Select
            value={selectedPlatform}
            onChange={handlePlatformChange}
            style={{ width: '100%' }}
            size="large"
          >
            <Option value={PlatformType.Meituan}>
              <Space>
                <span style={{ fontSize: 18 }}>
                  {platformInfo[PlatformType.Meituan].icon}
                </span>
                <span
                  style={{
                    color: platformInfo[PlatformType.Meituan].color,
                    fontWeight: 500,
                  }}
                >
                  {platformInfo[PlatformType.Meituan].label}
                </span>
              </Space>
            </Option>
            <Option value={PlatformType.Eleme}>
              <Space>
                <span style={{ fontSize: 18 }}>
                  {platformInfo[PlatformType.Eleme].icon}
                </span>
                <span
                  style={{
                    color: platformInfo[PlatformType.Eleme].color,
                    fontWeight: 500,
                  }}
                >
                  {platformInfo[PlatformType.Eleme].label}
                </span>
              </Space>
            </Option>
            <Option value={PlatformType.JD}>
              <Space>
                <span style={{ fontSize: 18 }}>
                  {platformInfo[PlatformType.JD].icon}
                </span>
                <span
                  style={{
                    color: platformInfo[PlatformType.JD].color,
                    fontWeight: 500,
                  }}
                >
                  {platformInfo[PlatformType.JD].label}
                </span>
              </Space>
            </Option>
          </Select>
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 8,
              backgroundColor: currentPlatform.bgColor,
              border: `1px solid ${currentPlatform.color}20`,
            }}
          >
            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
              <Space>
                <InfoCircleOutlined style={{ color: currentPlatform.color }} />
                <Text type="secondary" style={{ fontSize: 13 }}>
                  当前平台:{' '}
                  <Text strong style={{ color: currentPlatform.color }}>
                    {currentPlatform.label}
                  </Text>
                </Text>
              </Space>
              <Badge
                status={getCurrentPlatformStatus() ? 'success' : 'error'}
                text={getCurrentPlatformStatus() ? '已登录' : '未登录'}
              />
            </Space>
          </div>
        </Space>
      </Card>

      {/* 使用 Tabs 切换登录和配置 */}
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
          style={{ padding: '0 24px' }}
        >
          <TabPane
            tab={
              <Space>
                <LoginOutlined />
                <span>平台登录</span>
              </Space>
            }
            key="login"
          >
            <div style={{ padding: '32px' }}>
              <Paragraph
                type="secondary"
                style={{
                  marginBottom: 24,
                  fontSize: 14,
                  lineHeight: 1.6,
                }}
              >
                请先登录各平台账号，然后才能进行接口配置。
                {window.electron?.playwright ? (
                  <Text
                    type="success"
                    style={{ display: 'block', marginTop: 8 }}
                  >
                    ✓ 当前使用客户端登录（Electron），浏览器将在您的电脑上打开
                  </Text>
                ) : (
                  <Text
                    type="warning"
                    style={{ display: 'block', marginTop: 8 }}
                  >
                    ⚠ 当前使用后端API登录，浏览器将在服务器端打开
                  </Text>
                )}
              </Paragraph>

              {/* 三个平台的客户端登录组件（独立入口） */}
              {window.electron?.playwright ? (
                <Space
                  direction="vertical"
                  size="large"
                  style={{ width: '100%' }}
                >
                  {[
                    {
                      type: PlatformType.Meituan,
                      key: 'meituan' as const,
                      name: '美团',
                      color: '#ff6b6b',
                    },
                    {
                      type: PlatformType.Eleme,
                      key: 'eleme' as const,
                      name: '饿了么',
                      color: '#1890ff',
                    },
                    {
                      type: PlatformType.JD,
                      key: 'jd' as const,
                      name: '京东',
                      color: '#fa541c',
                    },
                  ].map(platform => (
                    <PlaywrightLogin
                      key={platform.key}
                      platform={platform.key}
                      platformName={platform.name}
                      platformColor={platform.color}
                      onLoginSuccess={() => {
                        fetchPlatformStatus();
                      }}
                    />
                  ))}
                </Space>
              ) : (
                <>
                  {/* 非 Electron 环境：使用平台选择器 + 登录表单 */}
                  <Paragraph
                    type="secondary"
                    style={{
                      marginBottom: 16,
                      fontSize: 14,
                    }}
                  >
                    请先选择平台，然后使用下方表单登录。
                  </Paragraph>

                  {/* 登录表单 */}
                  <Form
                    form={loginForm}
                    layout="vertical"
                    onFinish={handleLoginSubmit}
                    size="large"
                    autoComplete="off"
                    initialValues={{
                      loginType: window.electron?.playwright
                        ? 'password'
                        : 'qrcode',
                    }}
                  >
                    <Form.Item
                      name="loginType"
                      label={
                        <Text strong style={{ fontSize: 14 }}>
                          登录方式
                        </Text>
                      }
                      style={{ marginBottom: 24 }}
                    >
                      <Select
                        size="large"
                        onChange={value => {
                          setLoginType(value);
                          loginForm.resetFields([
                            'username',
                            'password',
                            'mobile',
                            'code',
                            'cookie',
                          ]);
                        }}
                      >
                        {window.electron?.playwright ? (
                          <>
                            <Option value="password">
                              <Space>
                                <UserOutlined />
                                <span>账号密码登录（客户端）</span>
                              </Space>
                            </Option>
                            <Option value="sms">
                              <Space>
                                <MobileOutlined />
                                <span>短信验证码登录（客户端）</span>
                              </Space>
                            </Option>
                          </>
                        ) : (
                          <>
                            <Option value="qrcode">
                              <Space>
                                <AppstoreOutlined />
                                <span>扫码登录（后端API）</span>
                              </Space>
                            </Option>
                            <Option value="password">
                              <Space>
                                <UserOutlined />
                                <span>账号密码（后端API）</span>
                              </Space>
                            </Option>
                            <Option value="sms">
                              <Space>
                                <MobileOutlined />
                                <span>短信验证码（后端API）</span>
                              </Space>
                            </Option>
                            <Option value="cookie">
                              <Space>
                                <FileTextOutlined />
                                <span>Cookie自动登录（后端API）</span>
                              </Space>
                            </Option>
                          </>
                        )}
                      </Select>
                    </Form.Item>

                    <Form.Item
                      shouldUpdate={(prev, cur) =>
                        prev.loginType !== cur.loginType
                      }
                      noStyle
                    >
                      {({ getFieldValue }) => {
                        const currentLoginType =
                          getFieldValue('loginType') || loginType;

                        // Electron 环境下不支持扫码和 Cookie 登录
                        if (
                          window.electron?.playwright &&
                          (currentLoginType === 'qrcode' ||
                            currentLoginType === 'cookie')
                        ) {
                          return (
                            <div
                              style={{ textAlign: 'center', padding: '40px 0' }}
                            >
                              <Text type="warning">
                                客户端登录仅支持账号密码和短信验证码登录，请选择其他登录方式
                              </Text>
                            </div>
                          );
                        }

                        // 非 Electron 环境下的扫码登录（后端API）
                        if (
                          currentLoginType === 'qrcode' &&
                          !window.electron?.playwright
                        ) {
                          return (
                            <div
                              style={{ textAlign: 'center', padding: '40px 0' }}
                            >
                              {qrcodeUrl ? (
                                <div>
                                  <img
                                    src={qrcodeUrl}
                                    alt="登录二维码"
                                    style={{
                                      maxWidth: '100%',
                                      maxHeight: 300,
                                      border: `2px solid ${theme.colors.border}`,
                                      borderRadius: 8,
                                    }}
                                  />
                                  <div style={{ marginTop: 16 }}>
                                    <Text type="secondary">
                                      请使用手机扫描二维码登录
                                    </Text>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <AppstoreOutlined
                                    style={{
                                      fontSize: 64,
                                      color: theme.colors.textSecondary,
                                    }}
                                  />
                                  <div style={{ marginTop: 16 }}>
                                    <Text type="secondary">
                                      点击登录按钮获取二维码
                                    </Text>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        }

                        if (currentLoginType === 'password') {
                          return (
                            <>
                              <Form.Item
                                name="username"
                                label={
                                  <Text strong style={{ fontSize: 14 }}>
                                    账号
                                  </Text>
                                }
                                rules={[
                                  { required: true, message: '请输入账号' },
                                  { min: 3, message: '账号至少3个字符' },
                                ]}
                              >
                                <Input
                                  prefix={
                                    <UserOutlined
                                      style={{
                                        color: theme.colors.textSecondary,
                                      }}
                                    />
                                  }
                                  placeholder="手机号或账号"
                                  style={{ borderRadius: 8 }}
                                />
                              </Form.Item>

                              <Form.Item
                                name="password"
                                label={
                                  <Text strong style={{ fontSize: 14 }}>
                                    密码
                                  </Text>
                                }
                                rules={[
                                  { required: true, message: '请输入密码' },
                                  { min: 6, message: '密码至少6个字符' },
                                ]}
                              >
                                <Input.Password
                                  prefix={
                                    <LockOutlined
                                      style={{
                                        color: theme.colors.textSecondary,
                                      }}
                                    />
                                  }
                                  placeholder="请输入密码"
                                  style={{ borderRadius: 8 }}
                                />
                              </Form.Item>
                            </>
                          );
                        }

                        if (currentLoginType === 'sms') {
                          return (
                            <>
                              <Form.Item
                                name="mobile"
                                label={
                                  <Text strong style={{ fontSize: 14 }}>
                                    手机号
                                  </Text>
                                }
                                rules={[
                                  { required: true, message: '请输入手机号' },
                                  {
                                    pattern: /^1[3-9]\d{9}$/,
                                    message: '请输入正确的手机号',
                                  },
                                ]}
                              >
                                <Input
                                  prefix={
                                    <PhoneOutlined
                                      style={{
                                        color: theme.colors.textSecondary,
                                      }}
                                    />
                                  }
                                  placeholder="请输入手机号"
                                  style={{ borderRadius: 8 }}
                                  maxLength={11}
                                />
                              </Form.Item>

                              {/* <Form.Item
                            name="code"
                            label={<Text strong style={{ fontSize: 14 }}>验证码</Text>}
                            validateTrigger={['onChange', 'onBlur']}
                            rules={[
                              {
                                validator: (_, value) => {
                                  // 检查是否为空（包括 undefined, null, 空字符串和只包含空白字符的字符串）
                                  if (!value || (typeof value === 'string' && value.trim() === '')) {
                                    return Promise.reject(new Error('请输入验证码'));
                                  }
                                  
                                  // 确保值是字符串类型
                                  const codeValue = String(value).trim();
                                  
                                  // 检查长度
                                  if (codeValue.length !== 6) {
                                    return Promise.reject(new Error('验证码必须为6位'));
                                  }
                                  
                                  // 检查格式（必须为6位数字）
                                  if (!/^\d{6}$/.test(codeValue)) {
                                    return Promise.reject(new Error('验证码必须为6位数字'));
                                  }
                                  
                                  return Promise.resolve();
                                },
                              },
                            ]}
                          >
                            <Input.Group compact>
                              <Input
                                prefix={<SafetyOutlined style={{ color: theme.colors.textSecondary }} />}
                                placeholder="请输入6位验证码"
                                style={{ borderRadius: '8px 0 0 8px', flex: 1 }}
                                maxLength={6}
                                type="text"
                                inputMode="numeric"
                              />
                              <Button
                                onClick={handleSendSmsCode}
                                disabled={sendingCode || smsCodeCountdown > 0}
                                loading={sendingCode}
                                style={{
                                  borderRadius: '0 8px 8px 0',
                                  borderLeft: 'none',
                                  minWidth: 120,
                                }}
                              >
                                {sendingCode ? '发送中...' : smsCodeCountdown > 0 ? `${smsCodeCountdown}秒` : '获取验证码'}
                              </Button>
                            </Input.Group>
                          </Form.Item> */}
                              <Form.Item
                                label={
                                  <Text strong style={{ fontSize: 14 }}>
                                    验证码
                                  </Text>
                                }
                                required
                              >
                                <Row gutter={8}>
                                  <Col span={12}>
                                    <Form.Item
                                      name="code"
                                      noStyle
                                      rules={[
                                        {
                                          validator: (_, value) => {
                                            // 检查是否为空（包括 undefined, null, 空字符串和只包含空白字符的字符串）
                                            if (
                                              !value ||
                                              (typeof value === 'string' &&
                                                value.trim() === '')
                                            ) {
                                              return Promise.reject(
                                                new Error('请输入验证码')
                                              );
                                            }

                                            // 确保值是字符串类型
                                            const codeValue =
                                              String(value).trim();

                                            // 检查长度
                                            if (codeValue.length !== 6) {
                                              return Promise.reject(
                                                new Error('验证码必须为6位')
                                              );
                                            }

                                            // 检查格式（必须为6位数字）
                                            if (!/^\d{6}$/.test(codeValue)) {
                                              return Promise.reject(
                                                new Error('验证码必须为6位数字')
                                              );
                                            }

                                            return Promise.resolve();
                                          },
                                        },
                                      ]}
                                    >
                                      <Input />
                                    </Form.Item>
                                  </Col>
                                  <Col span={12}>
                                    <Button
                                      onClick={handleSendSmsCode}
                                      disabled={
                                        sendingCode || smsCodeCountdown > 0
                                      }
                                      loading={sendingCode}
                                    >
                                      {sendingCode
                                        ? '发送中...'
                                        : smsCodeCountdown > 0
                                          ? `${smsCodeCountdown}秒`
                                          : '获取验证码'}
                                    </Button>
                                  </Col>
                                </Row>
                              </Form.Item>
                            </>
                          );
                        }

                        // Cookie 登录（仅后端API支持）
                        if (
                          currentLoginType === 'cookie' &&
                          !window.electron?.playwright
                        ) {
                          return (
                            <Form.Item
                              name="cookie"
                              label={
                                <Text strong style={{ fontSize: 14 }}>
                                  Cookie
                                </Text>
                              }
                              rules={[
                                { required: true, message: '请输入Cookie' },
                              ]}
                            >
                              <Input.TextArea
                                placeholder="请输入Cookie字符串"
                                rows={4}
                                style={{
                                  borderRadius: 8,
                                  fontFamily: 'monospace',
                                  fontSize: 12,
                                }}
                              />
                            </Form.Item>
                          );
                        }

                        // Electron 环境下不支持 Cookie 登录
                        if (
                          currentLoginType === 'cookie' &&
                          window.electron?.playwright
                        ) {
                          return (
                            <div
                              style={{ textAlign: 'center', padding: '40px 0' }}
                            >
                              <Text type="warning">
                                客户端登录不支持 Cookie
                                登录，请使用账号密码或短信验证码登录
                              </Text>
                            </div>
                          );
                        }

                        return null;
                      }}
                    </Form.Item>

                    <Form.Item style={{ marginTop: 24, marginBottom: 16 }}>
                      <Button
                        type="primary"
                        htmlType="submit"
                        loading={
                          loginLoading[platformTypeMap[selectedPlatform]]
                        }
                        icon={<LoginOutlined />}
                        block
                        style={{
                          height: 48,
                          borderRadius: 8,
                          fontSize: 16,
                          fontWeight: 500,
                          background: `linear-gradient(135deg, ${platformConfig.color} 0%, ${platformConfig.color}dd 100%)`,
                          border: 'none',
                          boxShadow: `0 4px 12px ${platformConfig.bgColor}`,
                        }}
                      >
                        立即登录
                      </Button>
                    </Form.Item>
                  </Form>
                </>
              )}
            </div>
          </TabPane>

          <TabPane
            tab={
              <Space>
                <ApiOutlined />
                <span>接口配置</span>
              </Space>
            }
            key="config"
          >
            <div style={{ padding: '32px' }}>
              <Paragraph
                type="secondary"
                style={{
                  marginBottom: 24,
                  fontSize: 14,
                  lineHeight: 1.6,
                }}
              >
                配置 {currentPlatform.label}{' '}
                平台的订单获取接口参数。请从平台获取 curl 命令并粘贴到输入框中。
              </Paragraph>

              <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
                initialValues={{ name: 'default' }}
                size="large"
              >
                <Form.Item
                  label={
                    <Text strong style={{ fontSize: 14 }}>
                      配置名称
                    </Text>
                  }
                  name="name"
                  rules={[{ required: true, message: '请输入配置名称' }]}
                  style={{ marginBottom: 24 }}
                >
                  <Input
                    placeholder="例如: default"
                    style={{ borderRadius: 8 }}
                  />
                </Form.Item>

                <Form.Item
                  label={
                    <Text strong style={{ fontSize: 14 }}>
                      Curl 命令
                    </Text>
                  }
                  name="curlCommand"
                  rules={[{ required: true, message: '请输入 curl 命令' }]}
                  style={{ marginBottom: 32 }}
                >
                  <TextArea
                    rows={10}
                    placeholder={currentPlatform.placeholder}
                    style={{
                      fontFamily: 'monospace',
                      fontSize: 13,
                      borderRadius: 8,
                      lineHeight: 1.6,
                    }}
                  />
                </Form.Item>

                <Divider style={{ margin: '24px 0' }} />

                <Form.Item style={{ marginBottom: 0 }}>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={loading}
                    icon={<CheckCircleOutlined />}
                    size="large"
                    block
                    style={{
                      height: 48,
                      borderRadius: 8,
                      fontSize: 15,
                      fontWeight: 500,
                      boxShadow: '0 2px 8px rgba(24, 144, 255, 0.3)',
                    }}
                  >
                    保存配置
                  </Button>
                </Form.Item>
              </Form>
            </div>
          </TabPane>
        </Tabs>
      </Card>
    </div>
  );
};

export default PlatformConfigPage;
