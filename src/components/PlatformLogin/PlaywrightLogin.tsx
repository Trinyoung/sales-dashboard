import React, { useState, useEffect } from 'react';
import { Button, Card, message, Space, Typography, Tag, Spin, Form, Input, Select, Divider } from 'antd';
import { UserOutlined, MobileOutlined, CheckCircleOutlined, CloseCircleOutlined, ReloadOutlined, LockOutlined, LogoutOutlined } from '@ant-design/icons';
import { useTheme } from '../../contexts/ThemeContext';

const { Title, Text } = Typography;
const { Option } = Select;

interface PlaywrightLoginProps {
  platform: 'eleme' | 'meituan' | 'jd';
  platformName: string;
  platformColor: string;
  shopId?: string; // 门店平台 ID（饿了么的 shopId，美团的 ePoiId，京东的店铺ID）
  onLoginSuccess?: () => void;
}

/**
 * Playwright 登录组件（支持账号密码和短信验证码登录）
 */
export const PlaywrightLogin: React.FC<PlaywrightLoginProps> = ({
  platform,
  platformName,
  platformColor,
  shopId,
  onLoginSuccess,
}) => {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [loginType, setLoginType] = useState<'password' | 'sms'>('password');
  const [sendingCode, setSendingCode] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [form] = Form.useForm();
  const { theme } = useTheme();

  useEffect(() => {
    // 检查登录状态（当 shopId 改变时也会重新检查）
    checkLoginStatus();

    // 监听登录状态更新
    const statusHandler = (data: any) => {
      if (data.platform === platform) {
        setStatus(data.message);
      }
    };

    const errorHandler = (data: any) => {
      if (data.platform === platform) {
        setStatus(`错误: ${data.error}`);
        setIsLoggingIn(false);
        setSendingCode(false);
        message.error(`登录失败: ${data.error}`);
      }
    };

    // 注册事件监听
    if (window.electron?.playwright) {
      window.electron.playwright.onLoginStatus(statusHandler);
      window.electron.playwright.onLoginError(errorHandler);
    }

    // 清理函数
    return () => {
      if (window.electron?.playwright) {
        window.electron.playwright.removeLoginStatusListener(statusHandler);
        window.electron.playwright.removeLoginErrorListener(errorHandler);
      }
    };
  }, [platform, shopId]); // 当 shopId 改变时重新检查登录状态

  const checkLoginStatus = async () => {
    if (!window.electron?.playwright) {
      console.warn('Electron API 不可用，请确保在 Electron 环境中运行');
      return;
    }

    setCheckingStatus(true);
    try {
      const result = await window.electron.playwright.checkLogin(platform, shopId);
      setIsLoggedIn(result.isLoggedIn);
      if (result.isLoggedIn) {
        setStatus('已登录');
      } else {
        setStatus('未登录');
      }
    } catch (error: any) {
      console.error('检查登录状态失败:', error);
      setStatus('检查状态失败');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSendCode = async () => {
    if (!window.electron?.playwright) {
      message.warning('Electron API 不可用，请确保在 Electron 环境中运行');
      return;
    }

    const mobile = form.getFieldValue('mobile');
    if (!mobile) {
      message.warning('请输入手机号');
      return;
    }

    if (!/^1[3-9]\d{9}$/.test(mobile)) {
      message.warning('请输入正确的手机号');
      return;
    }

    setSendingCode(true);
    setStatus('正在发送验证码...');

    try {
      // 初始化 Playwright（如果还没有）
      const initResult = await window.electron.playwright.initialize();
      if (!initResult.success) {
        message.error(initResult.error || 'Playwright 初始化失败');
        setSendingCode(false);
        return;
      }

      // 发送验证码
      const result = await window.electron.playwright.sendCode(platform, mobile);

      if (result.success) {
        setStatus('验证码发送成功，请查收短信');
        message.success('验证码发送成功，请查收短信');
      } else {
        setStatus('验证码发送失败');
        message.error('验证码发送失败，请重试');
      }
    } catch (error: any) {
      console.error('发送验证码错误:', error);
      setStatus(`发送验证码错误: ${error.message}`);
      message.error(`发送验证码错误: ${error.message}`);
    } finally {
      setSendingCode(false);
    }
  };

  const handleLogin = async (values: any) => {
    if (!window.electron?.playwright) {
      message.warning('Electron API 不可用，请确保在 Electron 环境中运行');
      return;
    }

    setIsLoggingIn(true);
    setStatus('正在打开登录页面...');

    try {
      // 初始化 Playwright（如果还没有）
      const initResult = await window.electron.playwright.initialize();
      if (!initResult.success) {
        message.error(initResult.error || 'Playwright 初始化失败');
        setIsLoggingIn(false);
        return;
      }

      // 开始登录
      const result = await window.electron.playwright.login({
        platform,
        loginType,
        ...values,
      });

      if (result.success) {
        setIsLoggedIn(true);
        setStatus('登录成功！');
        message.success(`${platformName} 登录成功！`);
        form.resetFields();
        onLoginSuccess?.();
      } else {
        setStatus('登录失败');
        message.error('登录失败，请重试');
      }
    } catch (error: any) {
      console.error('登录错误:', error);
      setStatus(`登录错误: ${error.message}`);
      message.error(`登录错误: ${error.message}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (!window.electron?.playwright) {
      message.warning('Electron API 不可用，请确保在 Electron 环境中运行');
      return;
    }

    setLoggingOut(true);
    setStatus('正在退出登录...');

    try {
      const result = await window.electron.playwright.logout(platform);

      if (result.success) {
        setIsLoggedIn(false);
        setStatus('已退出登录');
        message.success(`${platformName} 已退出登录`);
        form.resetFields();
      } else {
        setStatus(`退出登录失败: ${result.error || '未知错误'}`);
        message.error(`退出登录失败: ${result.error || '未知错误'}`);
      }
    } catch (error: any) {
      console.error('退出登录错误:', error);
      setStatus(`退出登录错误: ${error.message}`);
      message.error(`退出登录错误: ${error.message}`);
    } finally {
      setLoggingOut(false);
      // 退出后重新检查登录状态
      checkLoginStatus();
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space>
            <Title level={5} style={{ margin: 0 }}>
              {platformName} 登录（客户端）
            </Title>
            {checkingStatus ? (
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
            {isLoggedIn && (
              <Button
                size="small"
                danger
                icon={<LogoutOutlined />}
                onClick={handleLogout}
                loading={loggingOut}
              >
                退出登录
              </Button>
            )}
            <Button
              size="small"
              icon={<ReloadOutlined />}
              onClick={checkLoginStatus}
              loading={checkingStatus}
            >
              刷新状态
            </Button>
          </Space>
        </div>

        {status && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 4,
              backgroundColor: theme.colors.surface,
              border: `1px solid ${theme.colors.border}`,
            }}
          >
            <Text type="secondary" style={{ fontSize: 13 }}>
              {status}
            </Text>
          </div>
        )}

        <Form
          form={form}
          layout="vertical"
          onFinish={handleLogin}
          autoComplete="off"
        >
            <Form.Item
              name="loginType"
              initialValue="password"
              style={{ marginBottom: 16 }}
            >
              <Select
                size="large"
                onChange={(value) => {
                  setLoginType(value);
                  form.resetFields(['username', 'password', 'mobile', 'code']);
                }}
              >
                <Option value="password">
                  <Space>
                    <UserOutlined />
                    <span>账号密码登录</span>
                  </Space>
                </Option>
                <Option value="sms">
                  <Space>
                    <MobileOutlined />
                    <span>短信验证码登录</span>
                  </Space>
                </Option>
              </Select>
            </Form.Item>

            {loginType === 'password' ? (
              <>
                <Form.Item
                  name="username"
                  rules={[{ required: true, message: '请输入账号' }]}
                >
                  <Input
                    prefix={<UserOutlined />}
                    placeholder="请输入账号"
                    size="large"
                  />
                </Form.Item>
                <Form.Item
                  name="password"
                  rules={[{ required: true, message: '请输入密码' }]}
                >
                  <Input.Password
                    prefix={<LockOutlined />}
                    placeholder="请输入密码"
                    size="large"
                  />
                </Form.Item>
              </>
            ) : (
              <>
                <Form.Item
                  name="mobile"
                  rules={[
                    { required: true, message: '请输入手机号' },
                    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号' },
                  ]}
                >
                  <Input
                    prefix={<MobileOutlined />}
                    placeholder="请输入手机号"
                    size="large"
                  />
                </Form.Item>
                <Form.Item
                  name="code"
                  rules={[{ required: true, message: '请输入验证码' }]}
                >
                  <Space.Compact style={{ width: '100%' }}>
                    <Input
                      placeholder="请输入验证码"
                      size="large"
                      style={{ flex: 1 }}
                    />
                    <Button
                      size="large"
                      onClick={handleSendCode}
                      loading={sendingCode}
                      disabled={sendingCode}
                    >
                      获取验证码
                    </Button>
                  </Space.Compact>
                </Form.Item>
              </>
            )}

            <Form.Item style={{ marginBottom: 0 }}>
          <Button
            type="primary"
                htmlType="submit"
            loading={isLoggingIn}
            block
                size="large"
            style={{
              background: platformColor,
              borderColor: platformColor,
            }}
          >
                {isLoggingIn ? '登录中...' : `登录 ${platformName}`}
          </Button>
            </Form.Item>
          </Form>
      </Space>
    </Card>
  );
};
