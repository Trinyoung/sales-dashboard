import React from 'react';
import { Dropdown, Space } from 'antd';
import { BgColorsOutlined } from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemeName } from '../../config/themes';

const ThemeSwitcher: React.FC = () => {
  const { theme, themeName, setTheme, availableThemes } = useTheme();

  const menuItems: MenuProps['items'] = availableThemes.map(t => ({
    key: t.name,
    label: (
      <Space>
        <div
          style={{
            width: 16,
            height: 16,
            borderRadius: 4,
            backgroundColor: t.colors.primary,
            border:
              themeName === t.name
                ? `2px solid ${t.colors.primary}`
                : '1px solid #d9d9d9',
          }}
        />
        <span>{t.displayName}</span>
        {themeName === t.name && (
          <span style={{ color: t.colors.primary }}>✓</span>
        )}
      </Space>
    ),
    onClick: () => setTheme(t.name as ThemeName),
  }));

  return (
    <Dropdown menu={{ items: menuItems }} placement="bottomRight">
      <div
        style={{
          cursor: 'pointer',
          padding: '0 12px',
          height: '100%',
          borderRadius: 6,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          transition: 'background-color 0.2s',
        }}
        onMouseEnter={e => {
          e.currentTarget.style.backgroundColor = theme.colors.hover;
        }}
        onMouseLeave={e => {
          e.currentTarget.style.backgroundColor = 'transparent';
        }}
      >
        <BgColorsOutlined
          style={{ fontSize: 18, color: theme.colors.primary }}
        />
        <span style={{ color: theme.colors.text, fontSize: 14 }}>
          {theme.displayName}
        </span>
      </div>
    </Dropdown>
  );
};

export default ThemeSwitcher;
