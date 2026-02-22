import { useState } from 'react';
import { Form, Input, Button, Card, message, Typography, Space } from 'antd';
import {
  UserOutlined,
  LockOutlined,
  MailOutlined,
  PhoneOutlined,
  UserAddOutlined,
  IdcardOutlined,
} from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import authService from '../service';
import { RegisterParams } from '../models';
import { useTheme } from '../../../contexts/ThemeContext';
import Logo from '../../../components/Logo';

const { Title, Text } = Typography;

const RegisterPage = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { theme } = useTheme();

  const handleSubmit = async (values: RegisterParams) => {
    // 验证密码确认
    if (values.password !== values.confirmPassword) {
      message.error('两次输入的密码不一致');
      return;
    }

    setLoading(true);
    try {
      // 准备发送到后端的参数（不包含 confirmPassword）
      const { confirmPassword, ...registerData } = values;
      const response = await authService.register(registerData);

      if (response.success) {
        message.success('注册成功！请登录');
        // 跳转到登录页
        navigate('/login');
      } else {
        message.error(response.message || '注册失败，请重试');
      }
    } catch (error: any) {
      console.error('注册失败:', error);
      message.error(error.message || '注册失败，请检查网络连接');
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
          maxWidth: 480,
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
              创建账号
            </Title>
            <Text type="secondary" style={{ fontSize: 14 }}>
              加入销售数据分析系统
            </Text>
          </div>

          {/* 注册表单 */}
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
                { max: 20, message: '用户名最多20个字符' },
                {
                  pattern: /^[a-zA-Z0-9_]+$/,
                  message: '用户名只能包含字母、数字和下划线',
                },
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
              name="realName"
              rules={[{ max: 50, message: '真实姓名最多50个字符' }]}
            >
              <Input
                prefix={
                  <IdcardOutlined
                    style={{ color: theme.colors.textSecondary }}
                  />
                }
                placeholder="真实姓名（可选）"
                style={{ borderRadius: 8 }}
              />
            </Form.Item>

            <Form.Item
              name="email"
              rules={[{ type: 'email', message: '请输入有效的邮箱地址' }]}
            >
              <Input
                prefix={
                  <MailOutlined style={{ color: theme.colors.textSecondary }} />
                }
                placeholder="邮箱（可选）"
                style={{ borderRadius: 8 }}
              />
            </Form.Item>

            <Form.Item
              name="phone"
              rules={[
                { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' },
              ]}
            >
              <Input
                prefix={
                  <PhoneOutlined
                    style={{ color: theme.colors.textSecondary }}
                  />
                }
                placeholder="手机号（可选）"
                style={{ borderRadius: 8 }}
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[
                { required: true, message: '请输入密码' },
                { min: 6, message: '密码至少6个字符' },
                { max: 20, message: '密码最多20个字符' },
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

            <Form.Item
              name="confirmPassword"
              dependencies={['password']}
              rules={[
                { required: true, message: '请确认密码' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('两次输入的密码不一致'));
                  },
                }),
              ]}
            >
              <Input.Password
                prefix={
                  <LockOutlined style={{ color: theme.colors.textSecondary }} />
                }
                placeholder="确认密码"
                style={{ borderRadius: 8 }}
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 16 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                icon={<UserAddOutlined />}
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
                注册
              </Button>
            </Form.Item>
          </Form>

          {/* 登录链接 */}
          <div style={{ textAlign: 'center' }}>
            <Text type="secondary" style={{ fontSize: 14 }}>
              已有账号？{' '}
              <Link
                to="/login"
                style={{
                  color: theme.colors.primary,
                  fontWeight: 500,
                  textDecoration: 'none',
                }}
              >
                立即登录
              </Link>
            </Text>
          </div>
        </Space>
      </Card>
    </div>
  );
};

export default RegisterPage;
