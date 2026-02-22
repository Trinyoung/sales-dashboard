// 主题配置
export type ThemeName =
  | 'light'
  | 'dark'
  | 'blue'
  | 'green'
  | 'purple'
  | 'orange';

export interface Theme {
  name: ThemeName;
  displayName: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
    border: string;
    hover: string;
    active: string;
  };
  antdTheme?: {
    token?: {
      colorPrimary?: string;
      colorBgContainer?: string;
      colorBgBase?: string;
      colorText?: string;
      colorTextSecondary?: string;
      colorBorder?: string;
    };
    components?: {
      Menu?: {
        darkItemBg?: string;
        darkSubMenuItemBg?: string;
      };
      Layout?: {
        bodyBg?: string;
        headerBg?: string;
        siderBg?: string;
      };
    };
  };
}

// 定义所有主题
export const themes: Record<ThemeName, Theme> = {
  light: {
    name: 'light',
    displayName: '浅色',
    colors: {
      primary: '#3b82f6',
      secondary: '#64748b',
      background: '#ffffff',
      surface: '#f8fafc',
      text: '#1e293b',
      textSecondary: '#64748b',
      border: '#e2e8f0',
      hover: '#f1f5f9',
      active: '#e2e8f0',
    },
    antdTheme: {
      token: {
        colorPrimary: '#3b82f6',
        colorBgContainer: '#ffffff',
        colorBgBase: '#f8fafc',
        colorText: '#1e293b',
        colorTextSecondary: '#64748b',
        colorBorder: '#e2e8f0',
      },
    },
  },
  dark: {
    name: 'dark',
    displayName: '深色',
    colors: {
      primary: '#60a5fa',
      secondary: '#94a3b8',
      background: '#0f172a',
      surface: '#1e293b',
      text: '#f1f5f9',
      textSecondary: '#94a3b8',
      border: '#334155',
      hover: '#334155',
      active: '#475569',
    },
    antdTheme: {
      token: {
        colorPrimary: '#60a5fa',
        colorBgContainer: '#1e293b',
        colorBgBase: '#0f172a',
        colorText: '#f1f5f9',
        colorTextSecondary: '#94a3b8',
        colorBorder: '#334155',
      },
      components: {
        Menu: {
          darkItemBg: '#1e293b',
          darkSubMenuItemBg: '#334155',
        },
        Layout: {
          bodyBg: '#0f172a',
          headerBg: '#1e293b',
          siderBg: '#1e293b',
        },
      },
    },
  },
  blue: {
    name: 'blue',
    displayName: '蓝色',
    colors: {
      primary: '#3b82f6',
      secondary: '#60a5fa',
      background: '#eff6ff',
      surface: '#dbeafe',
      text: '#1e3a8a',
      textSecondary: '#3b82f6',
      border: '#93c5fd',
      hover: '#dbeafe',
      active: '#bfdbfe',
    },
    antdTheme: {
      token: {
        colorPrimary: '#3b82f6',
        colorBgContainer: '#ffffff',
        colorBgBase: '#eff6ff',
        colorText: '#1e3a8a',
        colorTextSecondary: '#3b82f6',
        colorBorder: '#93c5fd',
      },
    },
  },
  green: {
    name: 'green',
    displayName: '绿色',
    colors: {
      primary: '#10b981',
      secondary: '#34d399',
      background: '#ecfdf5',
      surface: '#d1fae5',
      text: '#065f46',
      textSecondary: '#10b981',
      border: '#6ee7b7',
      hover: '#d1fae5',
      active: '#a7f3d0',
    },
    antdTheme: {
      token: {
        colorPrimary: '#10b981',
        colorBgContainer: '#ffffff',
        colorBgBase: '#ecfdf5',
        colorText: '#065f46',
        colorTextSecondary: '#10b981',
        colorBorder: '#6ee7b7',
      },
    },
  },
  purple: {
    name: 'purple',
    displayName: '紫色',
    colors: {
      primary: '#8b5cf6',
      secondary: '#a78bfa',
      background: '#f5f3ff',
      surface: '#ede9fe',
      text: '#4c1d95',
      textSecondary: '#8b5cf6',
      border: '#c4b5fd',
      hover: '#ede9fe',
      active: '#ddd6fe',
    },
    antdTheme: {
      token: {
        colorPrimary: '#8b5cf6',
        colorBgContainer: '#ffffff',
        colorBgBase: '#f5f3ff',
        colorText: '#4c1d95',
        colorTextSecondary: '#8b5cf6',
        colorBorder: '#c4b5fd',
      },
    },
  },
  orange: {
    name: 'orange',
    displayName: '橙色',
    colors: {
      primary: '#f97316',
      secondary: '#fb923c',
      background: '#fff7ed',
      surface: '#ffedd5',
      text: '#9a3412',
      textSecondary: '#f97316',
      border: '#fdba74',
      hover: '#ffedd5',
      active: '#fed7aa',
    },
    antdTheme: {
      token: {
        colorPrimary: '#f97316',
        colorBgContainer: '#ffffff',
        colorBgBase: '#fff7ed',
        colorText: '#9a3412',
        colorTextSecondary: '#f97316',
        colorBorder: '#fdba74',
      },
    },
  },
};

// 获取主题
export const getTheme = (themeName: ThemeName): Theme => {
  return themes[themeName] || themes.light;
};

// 默认主题
export const defaultTheme: ThemeName = 'light';
