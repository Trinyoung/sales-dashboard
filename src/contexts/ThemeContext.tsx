import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import {
  Theme,
  ThemeName,
  getTheme,
  defaultTheme,
  themes,
} from '../config/themes';

interface ThemeContextType {
  theme: Theme;
  themeName: ThemeName;
  setTheme: (themeName: ThemeName) => void;
  availableThemes: Theme[];
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'app-theme';

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [themeName, setThemeName] = useState<ThemeName>(() => {
    // 从 localStorage 读取保存的主题
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as ThemeName;
    return savedTheme && Object.keys(themes).includes(savedTheme)
      ? savedTheme
      : defaultTheme;
  });

  const [theme, setThemeState] = useState<Theme>(() => getTheme(themeName));

  // 当主题名称改变时，更新主题对象
  useEffect(() => {
    const newTheme = getTheme(themeName);
    setThemeState(newTheme);

    // 保存到 localStorage
    localStorage.setItem(THEME_STORAGE_KEY, themeName);

    // 应用主题到 document
    document.documentElement.setAttribute('data-theme', themeName);

    // 如果是暗色主题，添加 dark class
    if (themeName === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    // 应用 CSS 变量
    const root = document.documentElement;
    root.style.setProperty('--color-primary', newTheme.colors.primary);
    root.style.setProperty('--color-secondary', newTheme.colors.secondary);
    root.style.setProperty('--color-background', newTheme.colors.background);
    root.style.setProperty('--color-surface', newTheme.colors.surface);
    root.style.setProperty('--color-text', newTheme.colors.text);
    root.style.setProperty(
      '--color-text-secondary',
      newTheme.colors.textSecondary
    );
    root.style.setProperty('--color-border', newTheme.colors.border);
    root.style.setProperty('--color-hover', newTheme.colors.hover);
    root.style.setProperty('--color-active', newTheme.colors.active);
  }, [themeName]);

  const setTheme = (newThemeName: ThemeName) => {
    setThemeName(newThemeName);
  };

  // 获取所有可用主题
  const availableThemes: Theme[] = [
    getTheme('light'),
    getTheme('dark'),
    getTheme('blue'),
    getTheme('green'),
    getTheme('purple'),
    getTheme('orange'),
  ];

  return (
    <ThemeContext.Provider
      value={{
        theme,
        themeName,
        setTheme,
        availableThemes,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
