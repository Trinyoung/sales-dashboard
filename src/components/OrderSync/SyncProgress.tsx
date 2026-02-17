import React from 'react';
import { Progress, Typography, Space } from 'antd';
import { useTheme } from '../../contexts/ThemeContext';

const { Text } = Typography;

interface SyncProgressProps {
  platform: 'eleme' | 'meituan' | 'jd';
  message: string;
  progress?: number;
}

/**
 * 同步进度显示组件
 */
export const SyncProgress: React.FC<SyncProgressProps> = ({
  platform,
  message,
  progress,
}) => {
  const { theme } = useTheme();

  // 从消息中提取进度信息
  const extractProgress = (msg: string): number | undefined => {
    // 尝试从消息中提取百分比
    const percentMatch = msg.match(/(\d+)%/);
    if (percentMatch) {
      return parseInt(percentMatch[1], 10);
    }
    
    // 尝试从消息中提取分数（如 "10/100"）
    const fractionMatch = msg.match(/(\d+)\/(\d+)/);
    if (fractionMatch) {
      const current = parseInt(fractionMatch[1], 10);
      const total = parseInt(fractionMatch[2], 10);
      return Math.round((current / total) * 100);
    }
    
    return progress;
  };

  const progressValue = extractProgress(message);

  return (
    <div
      style={{
        padding: '12px',
        borderRadius: 4,
        backgroundColor: theme.colors.surface,
        border: `1px solid ${theme.colors.border}`,
      }}
    >
      <Space direction="vertical" size="small" style={{ width: '100%' }}>
        <Text type="secondary" style={{ fontSize: 13 }}>
          {message}
        </Text>
        {progressValue !== undefined && (
          <Progress
            percent={progressValue}
            status="active"
            showInfo={true}
            strokeColor={{
              '0%': '#108ee9',
              '100%': '#87d068',
            }}
          />
        )}
      </Space>
    </div>
  );
};
