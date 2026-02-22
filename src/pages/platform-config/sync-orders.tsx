import { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Button,
  message,
  Select,
  DatePicker,
  Space,
  Typography,
  Progress,
  Table,
  Tag,
  Alert,
  Spin,
} from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import syncService from './sync-service';
import { PlatformType } from './model';
import { SyncOrderParams, PlatformConfigInfo } from './sync-model';
import { useTheme } from '../../contexts/ThemeContext';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { Text, Title } = Typography;

// 平台配置信息
const platformInfo = {
  [PlatformType.Meituan]: {
    label: '美团',
    color: '#ff6b6b',
    icon: '🍔',
  },
  [PlatformType.Eleme]: {
    label: '饿了么',
    color: '#1890ff',
    icon: '🍜',
  },
  [PlatformType.JD]: {
    label: '京东',
    color: '#fa541c',
    icon: '📦',
  },
};

interface SyncTask {
  id: string;
  platform: PlatformType;
  startDate: string;
  endDate: string;
  status: 'pending' | 'syncing' | 'success' | 'failed';
  progress?: number;
  message?: string;
  result?: {
    totalSynced: number;
    failedCount?: number;
  };
}

const SyncOrdersPage = () => {
  const [form] = Form.useForm();
  const { theme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [platformConfigs, setPlatformConfigs] = useState<PlatformConfigInfo[]>(
    []
  );
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [syncTasks, setSyncTasks] = useState<SyncTask[]>([]);
  const [selectedPlatform, setSelectedPlatform] = useState<
    PlatformType | undefined
  >();

  // 获取平台配置列表
  const fetchPlatformConfigs = async () => {
    setLoadingConfigs(true);
    try {
      const response = await syncService.getPlatformConfigs();
      if (response.success && response.data) {
        setPlatformConfigs(response.data);
        // 默认选择第一个有配置的平台
        const firstWithConfig = response.data.find(config => config.hasConfig);
        if (firstWithConfig) {
          setSelectedPlatform(firstWithConfig.platform);
          form.setFieldsValue({ platform: firstWithConfig.platform });
        }
      }
    } catch (error) {
      console.error('获取平台配置失败:', error);
      message.error('获取平台配置失败');
    } finally {
      setLoadingConfigs(false);
    }
  };

  useEffect(() => {
    fetchPlatformConfigs();
    // 设置默认日期范围：2025年12月1日到2026年1月4日
    form.setFieldsValue({
      dateRange: [dayjs('2025-12-01'), dayjs('2026-01-04')],
    });
  }, []);

  // 处理同步
  const handleSync = async (values: {
    platform: PlatformType;
    dateRange: [Dayjs, Dayjs];
    configName?: string;
  }) => {
    if (
      !values.platform ||
      !values.dateRange ||
      !values.dateRange[0] ||
      !values.dateRange[1]
    ) {
      message.warning('请选择平台和日期范围');
      return;
    }

    const startDate = values.dateRange[0].format('YYYY-MM-DD');
    const endDate = values.dateRange[1].format('YYYY-MM-DD');

    // 检查选中的平台是否有配置
    const platformConfig = platformConfigs.find(
      config => config.platform === values.platform
    );
    if (!platformConfig || !platformConfig.hasConfig) {
      message.error(`请先配置${platformInfo[values.platform].label}平台的参数`);
      return;
    }

    // 创建同步任务
    const taskId = `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newTask: SyncTask = {
      id: taskId,
      platform: values.platform,
      startDate,
      endDate,
      status: 'pending',
    };

    setSyncTasks(prev => [newTask, ...prev]);
    setLoading(true);

    try {
      // 更新任务状态为同步中
      setSyncTasks(prev =>
        prev.map(task =>
          task.id === taskId
            ? { ...task, status: 'syncing', progress: 0 }
            : task
        )
      );

      const params: SyncOrderParams = {
        platform: values.platform,
        startDate,
        endDate,
        configName: values.configName || platformConfig.configName,
      };

      const response = await syncService.syncOrders(params);

      if (response.success) {
        setSyncTasks(prev =>
          prev.map(task =>
            task.id === taskId
              ? {
                  ...task,
                  status: 'success',
                  progress: 100,
                  message: response.message || '同步成功',
                  result: response.data,
                }
              : task
          )
        );
        message.success(`${platformInfo[values.platform].label}订单同步成功！`);
        // 刷新平台配置列表（更新最后同步时间）
        fetchPlatformConfigs();
      } else {
        throw new Error(response.message || '同步失败');
      }
    } catch (error: any) {
      console.error('同步失败:', error);
      setSyncTasks(prev =>
        prev.map(task =>
          task.id === taskId
            ? {
                ...task,
                status: 'failed',
                message:
                  error.message || '同步失败，请检查网络连接或联系管理员',
              }
            : task
        )
      );
      message.error(error.message || '同步失败');
    } finally {
      setLoading(false);
    }
  };

  // 同步任务表格列
  const taskColumns = [
    {
      title: '平台',
      dataIndex: 'platform',
      key: 'platform',
      width: 100,
      render: (platform: PlatformType) => {
        const info = platformInfo[platform];
        return (
          <Space>
            <span style={{ fontSize: 18 }}>{info.icon}</span>
            <span style={{ color: info.color, fontWeight: 500 }}>
              {info.label}
            </span>
          </Space>
        );
      },
    },
    {
      title: '日期范围',
      key: 'dateRange',
      render: (_: any, record: SyncTask) => (
        <Text>
          {record.startDate} 至 {record.endDate}
        </Text>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: SyncTask['status']) => {
        const statusMap = {
          pending: {
            color: 'default',
            text: '等待中',
            icon: <InfoCircleOutlined />,
          },
          syncing: {
            color: 'processing',
            text: '同步中',
            icon: <SyncOutlined spin />,
          },
          success: {
            color: 'success',
            text: '成功',
            icon: <CheckCircleOutlined />,
          },
          failed: {
            color: 'error',
            text: '失败',
            icon: <CloseCircleOutlined />,
          },
        };
        const statusInfo = statusMap[status];
        return (
          <Tag color={statusInfo.color} icon={statusInfo.icon}>
            {statusInfo.text}
          </Tag>
        );
      },
    },
    {
      title: '进度',
      key: 'progress',
      width: 150,
      render: (_: any, record: SyncTask) => {
        if (record.status === 'syncing' && record.progress !== undefined) {
          return <Progress percent={record.progress} size="small" />;
        }
        if (record.status === 'success') {
          return <Progress percent={100} status="success" size="small" />;
        }
        return '-';
      },
    },
    {
      title: '结果',
      key: 'result',
      render: (_: any, record: SyncTask) => {
        if (record.status === 'success' && record.result) {
          return (
            <Text type="success">
              成功同步 {record.result.totalSynced} 条订单
              {record.result.failedCount !== undefined &&
                record.result.failedCount > 0 && (
                  <Text type="danger">
                    ，失败 {record.result.failedCount} 条
                  </Text>
                )}
            </Text>
          );
        }
        if (record.status === 'failed') {
          return <Text type="danger">{record.message || '同步失败'}</Text>;
        }
        return '-';
      },
    },
  ];

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 8px' }}>
      <Title level={4} style={{ marginBottom: 24 }}>
        订单数据同步
      </Title>

      {/* 提示信息 */}
      <Alert
        message="订单同步说明"
        description="从数据库获取已配置的平台参数，同步指定日期范围内的订单数据。请确保已配置对应平台的参数。"
        type="info"
        showIcon
        style={{ marginBottom: 24 }}
      />

      {/* 同步表单 */}
      <Card
        style={{
          marginBottom: 24,
          borderRadius: 12,
          boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
          border: `1px solid ${theme.colors.border}`,
        }}
        bodyStyle={{ padding: '24px' }}
      >
        <Spin spinning={loadingConfigs}>
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSync}
            initialValues={{
              dateRange: [dayjs('2025-12-01'), dayjs('2026-01-04')],
            }}
          >
            <Form.Item
              label={<Text strong>选择平台</Text>}
              name="platform"
              rules={[{ required: true, message: '请选择平台' }]}
            >
              <Select
                placeholder="选择要同步的平台"
                size="large"
                onChange={value => setSelectedPlatform(value)}
                style={{ width: '100%' }}
              >
                {platformConfigs.map(config => {
                  const info = platformInfo[config.platform];
                  return (
                    <Option key={config.platform} value={config.platform}>
                      <Space>
                        <span style={{ fontSize: 18 }}>{info.icon}</span>
                        <span style={{ color: info.color, fontWeight: 500 }}>
                          {info.label}
                        </span>
                        {!config.hasConfig && (
                          <Tag color="warning" size="small">
                            未配置
                          </Tag>
                        )}
                        {config.hasConfig && config.lastSyncTime && (
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            最后同步:{' '}
                            {dayjs(config.lastSyncTime).format(
                              'YYYY-MM-DD HH:mm'
                            )}
                          </Text>
                        )}
                      </Space>
                    </Option>
                  );
                })}
              </Select>
            </Form.Item>

            <Form.Item
              label={<Text strong>日期范围</Text>}
              name="dateRange"
              rules={[{ required: true, message: '请选择日期范围' }]}
            >
              <RangePicker
                size="large"
                style={{ width: '100%' }}
                format="YYYY-MM-DD"
                disabledDate={current => {
                  // 不能选择未来日期
                  return current && current > dayjs().endOf('day');
                }}
              />
            </Form.Item>

            {selectedPlatform && (
              <Form.Item
                label={<Text strong>配置名称（可选）</Text>}
                name="configName"
                tooltip="如果不填写，将使用该平台的默认配置"
              >
                <Select
                  placeholder="选择配置名称（可选）"
                  size="large"
                  allowClear
                  style={{ width: '100%' }}
                >
                  {platformConfigs
                    .filter(
                      config =>
                        config.platform === selectedPlatform && config.hasConfig
                    )
                    .map(config => (
                      <Option key={config.configName} value={config.configName}>
                        {config.configName}
                      </Option>
                    ))}
                </Select>
              </Form.Item>
            )}

            <Form.Item style={{ marginTop: 24 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                icon={<SyncOutlined />}
                size="large"
                block
                disabled={
                  selectedPlatform
                    ? !platformConfigs.find(
                        c => c.platform === selectedPlatform
                      )?.hasConfig
                    : false
                }
                style={{
                  height: 48,
                  borderRadius: 8,
                  fontSize: 15,
                  fontWeight: 500,
                }}
              >
                开始同步
              </Button>
            </Form.Item>
          </Form>
        </Spin>
      </Card>

      {/* 同步任务列表 */}
      {syncTasks.length > 0 && (
        <Card
          style={{
            borderRadius: 12,
            boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
            border: `1px solid ${theme.colors.border}`,
          }}
          bodyStyle={{ padding: '24px' }}
        >
          <Title level={5} style={{ marginBottom: 16 }}>
            同步任务记录
          </Title>
          <Table
            columns={taskColumns}
            dataSource={syncTasks}
            rowKey="id"
            pagination={false}
            size="middle"
          />
        </Card>
      )}
    </div>
  );
};

export default SyncOrdersPage;
