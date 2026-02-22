import { useState } from 'react';
import { Form, Input, Button, Card, message, Typography, Space } from 'antd';
import { UserOutlined, LockOutlined, LoginOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import authService from '../service';
import { LoginParams } from '../models';
import { useTheme } from '../../../contexts/ThemeContext';
import Logo from '../../../components/Logo';

const { Title, Text } = Typography;

const LoginPage = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { theme } = useTheme();

  const handleSubmit = async (values: LoginParams) => {
    setLoading(true);
    try {
      const response = await authService.login(values);

      if (response.success) {
        // 获取 token，优先使用 access_token，如果没有则使用 token
        let token: string | undefined;

        if (response.data) {
          // 从 data 中获取 token
          token = response.data.access_token || response.data.token;
        } else {
          // 从根级别获取 token（兼容不同的响应格式）
          token = response.access_token || response.token;
        }

        // 保存 token 到 localStorage
        if (token) {
          localStorage.setItem('token', token);
          console.log('Token 已保存到 localStorage');
        } else {
          console.warn('登录响应中未找到 token 或 access_token');
        }

        // 保存用户信息
        if (response.data?.user) {
          localStorage.setItem('user', JSON.stringify(response.data.user));
        }

        message.success('登录成功！');
        // 跳转到首页
        navigate('/sales');
      } else {
        message.error(response.message || '登录失败，请检查用户名和密码');
      }
    } catch (error: any) {
      console.error('登录失败:', error);
      message.error(error.message || '登录失败，请检查网络连接');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: `linear-gradient(135deg, ${theme.colors.primary}15 0%, ${theme.colors.secondary}15 100%)`,
        padding: '20px',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 420,
          borderRadius: 16,
          boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
          border: `1px solid ${theme.colors.border}`,
          background: theme.colors.surface,
        }}
        bodyStyle={{ padding: '40px' }}
      >
        <Space
          direction="vertical"
          size="large"
          style={{ width: '100%', textAlign: 'center' }}
        >
          {/* Logo 和标题 */}
          <div>
            <Logo size={64} />
            <Title
              level={2}
              style={{
                marginTop: 16,
                marginBottom: 8,
                color: theme.colors.text,
              }}
            >
              欢迎登录
            </Title>
            <Text type="secondary" style={{ fontSize: 14 }}>
              销售数据分析系统
            </Text>
          </div>

          {/* 登录表单 */}
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            size="large"
            autoComplete="off"
          >
            <Form.Item
              name="username"
              rules={[
                { required: true, message: '请输入用户名' },
                { min: 3, message: '用户名至少3个字符' },
              ]}
            >
              <Input
                prefix={
                  <UserOutlined style={{ color: theme.colors.textSecondary }} />
                }
                placeholder="用户名"
                style={{ borderRadius: 8 }}
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[
                { required: true, message: '请输入密码' },
                { min: 6, message: '密码至少6个字符' },
              ]}
            >
              <Input.Password
                prefix={
                  <LockOutlined style={{ color: theme.colors.textSecondary }} />
                }
                placeholder="密码"
                style={{ borderRadius: 8 }}
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 16 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                icon={<LoginOutlined />}
                block
                style={{
                  height: 48,
                  borderRadius: 8,
                  fontSize: 16,
                  fontWeight: 500,
                  background: `linear-gradient(135deg, ${theme.colors.primary} 0%, ${theme.colors.secondary} 100%)`,
                  border: 'none',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                }}
              >
                登录
              </Button>
            </Form.Item>
          </Form>

          {/* 注册链接 */}
          <div style={{ textAlign: 'center' }}>
            <Text type="secondary" style={{ fontSize: 14 }}>
              还没有账号？{' '}
              <Link
                to="/register"
                style={{
                  color: theme.colors.primary,
                  fontWeight: 500,
                  textDecoration: 'none',
                }}
              >
                立即注册
              </Link>
            </Text>
          </div>
        </Space>
      </Card>
    </div>
  );
};

export default LoginPage;
