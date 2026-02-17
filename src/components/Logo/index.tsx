// Logo 组件
// 支持两种方式：
// 1. 使用图片文件：将logo图片放在 public/logo.png，组件会自动使用
// 2. 使用SVG：如果没有图片文件，会显示默认的SVG logo

import React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
  src?: string; // 自定义logo图片路径
}

const Logo: React.FC<LogoProps> = ({ size = 32, className, src }) => {
  // 优先使用传入的src，其次使用public目录下的logo文件
  const logoPath = src || '/logo.png';
  
  // 尝试使用图片，如果失败则使用SVG
  const [imageError, setImageError] = React.useState(false);

  // 如果使用图片且没有错误
  if (!imageError) {
    return (
      <img
        src={logoPath}
        alt="Logo"
        width={size}
        height={size}
        className={className}
        style={{
          objectFit: 'contain',
          display: 'block',
          borderRadius: '12%', // 添加圆角，使用百分比以适应不同尺寸
        }}
        onError={() => {
          // 如果图片加载失败，切换到SVG
          setImageError(true);
        }}
      />
    );
  }

  // 默认SVG logo
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* 背景圆形 */}
      <circle cx="32" cy="32" r="30" fill="url(#gradient1)" opacity="0.1" />
      
      {/* 数据柱状图 */}
      <rect x="12" y="40" width="6" height="12" rx="2" fill="url(#gradient1)" />
      <rect x="20" y="32" width="6" height="20" rx="2" fill="url(#gradient1)" />
      <rect x="28" y="24" width="6" height="28" rx="2" fill="url(#gradient2)" />
      <rect x="36" y="28" width="6" height="24" rx="2" fill="url(#gradient2)" />
      <rect x="44" y="36" width="6" height="16" rx="2" fill="url(#gradient2)" />
      
      {/* 折线图 */}
      <path
        d="M 12 48 L 20 40 L 28 32 L 36 36 L 44 44"
        stroke="url(#gradient2)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      
      {/* 数据点 */}
      <circle cx="12" cy="48" r="2.5" fill="url(#gradient2)" />
      <circle cx="20" cy="40" r="2.5" fill="url(#gradient2)" />
      <circle cx="28" cy="32" r="2.5" fill="url(#gradient2)" />
      <circle cx="36" cy="36" r="2.5" fill="url(#gradient2)" />
      <circle cx="44" cy="44" r="2.5" fill="url(#gradient2)" />
      
      {/* 渐变定义 */}
      <defs>
        <linearGradient id="gradient1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#667eea" />
          <stop offset="100%" stopColor="#764ba2" />
        </linearGradient>
        <linearGradient id="gradient2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#764ba2" />
          <stop offset="100%" stopColor="#667eea" />
        </linearGradient>
      </defs>
    </svg>
  );
};

export default Logo;
