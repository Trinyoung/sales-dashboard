import { useState, useEffect } from 'react';
import { Avatar, Dropdown, message, Modal } from 'antd';
import {
  UserOutlined,
  LogoutOutlined,
  SettingOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext';
import { UserInfo } from '../../pages/auth/models';
import authService from '../../pages/auth/service';

const UserAvatar = () => {
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const navigate = useNavigate();
  const { theme } = useTheme();
  const [modal, contextHolder] = Modal.useModal();

  // 从 localStorage 读取用户信息
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setUserInfo(user);
      } catch (error) {
        console.error('解析用户信息失败:', error);
      }
    }
  }, []);

  // 处理退出登录
  const handleLogout = () => {
    console.log('handleLogout 被调用');
    // 使用 setTimeout 确保 Dropdown 关闭后再显示 Modal
    setTimeout(() => {
      modal.confirm({
        title: (
          <div
            style={{ fontSize: 20, fontWeight: 600, color: theme.colors.text }}
          >
            确认退出
          </div>
        ),
        content: (
          <div
            style={{
              fontSize: 15,
              color: theme.colors.textSecondary,
              marginTop: 8,
            }}
          >
            确定要退出登录吗？退出后需要重新登录才能访问系统。
          </div>
        ),
        okText: '确定退出',
        cancelText: '取消',
        okButtonProps: {
          danger: true,
          size: 'large',
          style: {
            height: 40,
            borderRadius: 8,
            fontWeight: 500,
          },
        },
        cancelButtonProps: {
          size: 'large',
          style: {
            height: 40,
            borderRadius: 8,
          },
        },
        width: 480,
        centered: true,
        zIndex: 2000,
        maskClosable: true,
        style: {
          borderRadius: 12,
        },
        styles: {
          content: {
            padding: '24px',
          },
          body: {
            padding: '20px 0',
          },
        },
        onOk: async () => {
          console.log('Modal onOk 被调用，开始退出登录流程');
          try {
            // 调用登出接口
            console.log('准备调用登出接口');
            await authService.logout();
            console.log('登出接口调用成功');
          } catch (error) {
            console.error('登出接口调用失败:', error);
            // 即使接口调用失败，也继续执行退出逻辑
          }

          console.log('开始清除本地存储');
          // 清除本地存储
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          console.log('本地存储已清除');

          // 清除用户状态，触发组件重新渲染
          setUserInfo(null);
          console.log('用户状态已清除');

          // 显示成功消息
          message.success('已退出登录');

          // 跳转到登录页（使用 replace 替换历史记录，避免后退）
          console.log('准备跳转到登录页');
          setTimeout(() => {
            navigate('/login', { replace: true });
          }, 100);
        },
        onCancel: () => {
          console.log('用户取消了退出登录');
        },
      });
    }, 100);
  };

  // 获取用户头像显示内容
  const getAvatarContent = () => {
    if (userInfo?.avatar) {
      return <Avatar src={userInfo.avatar} size={36} />;
    }
    // 如果没有头像，显示用户名首字母
    const firstChar = userInfo?.username?.charAt(0)?.toUpperCase() || 'U';
    return (
      <Avatar
        size={36}
        style={{
          backgroundColor: theme.colors.primary,
          color: '#fff',
          fontSize: 16,
          fontWeight: 600,
        }}
      >
        {firstChar}
      </Avatar>
    );
  };

  // 下拉菜单配置
  const menuItems = [
    {
      key: 'user-info',
      label: (
        <div
          style={{
            padding: '8px 0',
            borderBottom: `1px solid ${theme.colors.border}`,
          }}
        >
          <div
            style={{
              fontWeight: 600,
              color: theme.colors.text,
              marginBottom: 4,
            }}
          >
            {userInfo?.realName || userInfo?.username || '用户'}
          </div>
          {userInfo?.email && (
            <div style={{ fontSize: 12, color: theme.colors.textSecondary }}>
              {userInfo.email}
            </div>
          )}
        </div>
      ),
      disabled: true,
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: '个人资料',
      onClick: () => {
        message.info('个人资料功能开发中');
      },
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: '账户设置',
      onClick: () => {
        navigate('/settings');
      },
    },
    {
      type: 'divider' as const,
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      danger: true,
      onClick: e => {
        e?.domEvent?.stopPropagation();
        handleLogout();
      },
    },
  ];

  if (!userInfo) {
    // 如果没有用户信息，显示登录按钮
    return (
      <div
        onClick={() => navigate('/login')}
        style={{
          cursor: 'pointer',
          padding: '0 16px',
          height: '100%',
          borderRadius: 8,
          background: theme.colors.primary,
          color: '#fff',
          fontSize: 14,
          fontWeight: 500,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          transition: 'all 0.3s',
        }}
        onMouseEnter={e => {
          e.currentTarget.style.opacity = '0.8';
        }}
        onMouseLeave={e => {
          e.currentTarget.style.opacity = '1';
        }}
      >
        <UserSwitchOutlined />
        登录
      </div>
    );
  }

  return (
    <>
      {contextHolder}
      <Dropdown
        menu={{ items: menuItems }}
        placement="bottomRight"
        trigger={['click']}
      >
        <div
          style={{
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '0 12px',
            height: '100%',
            borderRadius: 8,
            transition: 'background 0.3s',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = theme.colors.hover;
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent';
          }}
        >
          {getAvatarContent()}
          <span
            style={{
              color: theme.colors.text,
              fontSize: 14,
              fontWeight: 500,
              maxWidth: 100,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {userInfo.realName || userInfo.username}
          </span>
        </div>
      </Dropdown>
    </>
  );
};

export default UserAvatar;
