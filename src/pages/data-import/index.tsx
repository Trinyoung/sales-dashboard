// 数据导入和录入页面

import React, { useState, useEffect } from 'react';
import {
  Card,
  Tabs,
  Upload,
  Button,
  message,
  Space,
  Typography,
  Select,
  Alert,
  Form,
  DatePicker,
  InputNumber,
  Row,
  Col,
  Divider,
} from 'antd';
import {
  FileExcelOutlined,
  DownloadOutlined,
  UploadOutlined,
  PlusOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import type { UploadFile, UploadProps } from 'antd';
import { Platform, PLATFORM_NAMES } from '../analytics/store-daily/models';
import dayjs, { Dayjs } from 'dayjs';
import service from './service';
import purchaseService from './purchase-service';
import channelService from '../settings/service';
import { ChannelType } from '../settings/model';
import storeMetricsService from './store-metrics-service';
import storeService from '../store/service';
import { ImportParams, PlatformImportConfig } from './models';
import {
  PurchaseChannel,
  PurchaseDataForm,
  PurchaseDataItem,
} from './purchase-models';
import {
  StoreMetricsDataForm,
  StoreMetricsDataItem,
} from './store-metrics-models';
import { Store } from '../store/models';

const { TabPane } = Tabs;
const { Text, Title } = Typography;
const { Dragger } = Upload;

// 平台选项（排除'all'）
const PLATFORM_OPTIONS: Array<{ label: string; value: Platform }> = [
  { label: PLATFORM_NAMES.meituan, value: 'meituan' },
  { label: PLATFORM_NAMES.elem, value: 'elem' },
  { label: PLATFORM_NAMES.jingdong, value: 'jingdong' },
  { label: PLATFORM_NAMES.offline, value: 'offline' },
];

// 平台导入配置
const PLATFORM_CONFIGS: PlatformImportConfig[] = [
  {
    platform: 'meituan',
    platformName: PLATFORM_NAMES.meituan,
    description: '导入美团外卖平台的营业数据，支持订单、营业额等数据',
    supportedFormats: ['.xlsx', '.xls', '.csv'],
    maxFileSize: 10,
  },
  {
    platform: 'elem',
    platformName: PLATFORM_NAMES.elem,
    description: '导入饿了么平台的营业数据，支持订单、营业额等数据',
    supportedFormats: ['.xlsx', '.xls', '.csv'],
    maxFileSize: 10,
  },
  {
    platform: 'jingdong',
    platformName: PLATFORM_NAMES.jingdong,
    description: '导入京东平台的营业数据，支持订单、营业额等数据',
    supportedFormats: ['.xlsx', '.xls', '.csv'],
    maxFileSize: 10,
  },
  {
    platform: 'offline',
    platformName: PLATFORM_NAMES.offline,
    description: '导入线下门店的营业数据，支持订单、营业额等数据',
    supportedFormats: ['.xlsx', '.xls', '.csv'],
    maxFileSize: 10,
  },
];

// 通用门店和平台选择组件
const StoreAndPlatformSelector: React.FC<{
  storeId: string;
  platform: Platform | '';
  onStoreChange: (value: string) => void;
  onPlatformChange: (value: Platform) => void;
  stores: Store[];
  loadingStores: boolean;
}> = ({
  storeId,
  platform,
  onStoreChange,
  onPlatformChange,
  stores,
  loadingStores,
}) => {
  return (
    <Row gutter={16} style={{ marginBottom: 24 }}>
      <Col span={12}>
        <div>
          <Text strong style={{ marginBottom: 8, display: 'block' }}>
            选择门店 <span style={{ color: '#ff4d4f' }}>*</span>
          </Text>
          <Select
            value={storeId}
            onChange={onStoreChange}
            placeholder="请选择门店"
            style={{ width: '100%' }}
            loading={loadingStores}
            showSearch
            filterOption={(input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
            options={stores.map(store => ({
              value: store.storeCode || store._id || '',
              label: `${store.storeName}${store.storeCode ? ` (${store.storeCode})` : ''}`,
            }))}
          />
        </div>
      </Col>
      <Col span={12}>
        <div>
          <Text strong style={{ marginBottom: 8, display: 'block' }}>
            选择平台 <span style={{ color: '#ff4d4f' }}>*</span>
          </Text>
          <Select
            value={platform}
            onChange={onPlatformChange}
            placeholder="请选择平台"
            style={{ width: '100%' }}
            options={PLATFORM_OPTIONS}
          />
        </div>
      </Col>
    </Row>
  );
};

// 门店经营数据导入组件
const StoreMetricsImport: React.FC = () => {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [storeId, setStoreId] = useState<string>('');
  const [platform, setPlatform] = useState<Platform | ''>('');
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);

  // 获取门店列表
  useEffect(() => {
    const fetchStores = async () => {
      try {
        setLoadingStores(true);
        const data = await storeService.getStores();
        setStores(data);
      } catch (error) {
        console.error('获取门店列表失败:', error);
        message.error('获取门店列表失败');
      } finally {
        setLoadingStores(false);
      }
    };
    fetchStores();
  }, []);

  const handleUpload = async () => {
    if (fileList.length === 0) {
      message.warning('请先选择要上传的文件');
      return;
    }

    if (!storeId) {
      message.warning('请选择门店');
      return;
    }

    if (!platform || platform === 'all') {
      message.warning('请选择平台');
      return;
    }

    const uploadFile = fileList[0];
    const file = uploadFile.originFileObj || (uploadFile as unknown as File);

    if (!file) {
      message.error('文件不存在');
      return;
    }

    if (!(file instanceof File)) {
      message.error('文件格式错误，请重新选择文件');
      return;
    }

    setUploading(true);

    try {
      const params: ImportParams = {
        platform: platform as Platform,
        file: file as File,
        storeId: storeId,
      };

      const result = await service.importPlatformData(params);

      if (result.success) {
        message.success(
          `导入成功！成功导入 ${result.importedCount || 0} 条数据${
            result.failedCount ? `，失败 ${result.failedCount} 条` : ''
          }`
        );
        setFileList([]);
      } else {
        message.error(result.message || '导入失败');
        if (result.errors && result.errors.length > 0) {
          console.error('导入错误详情：', result.errors);
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '导入失败';
      message.error(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  const config = platform
    ? PLATFORM_CONFIGS.find(c => c.platform === platform)
    : null;

  const uploadProps: UploadProps = {
    name: 'file',
    multiple: false,
    accept: config?.supportedFormats.join(',') || '.xlsx,.xls,.csv',
    fileList,
    beforeUpload: file => {
      if (!config) {
        message.warning('请先选择平台');
        return false;
      }

      const isValidFormat = config.supportedFormats.some(format =>
        file.name.toLowerCase().endsWith(format.toLowerCase())
      );

      if (!isValidFormat) {
        message.error(
          `只能上传 ${config.supportedFormats.join('、')} 格式的文件!`
        );
        return false;
      }

      const isLtMaxSize = file.size! / 1024 / 1024 < config.maxFileSize;
      if (!isLtMaxSize) {
        message.error(`文件大小不能超过 ${config.maxFileSize}MB!`);
        return Upload.LIST_IGNORE;
      }

      const fileItem: UploadFile = {
        uid: `-${Date.now()}`,
        name: file.name,
        status: 'done',
        originFileObj: file,
      };
      setFileList([fileItem]);
      return false;
    },
    onRemove: () => {
      setFileList([]);
    },
  };

  return (
    <Card
      style={{
        borderRadius: 8,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      }}
    >
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <div>
          <Title level={4}>门店经营数据导入</Title>
          <Text type="secondary">导入各平台的营业数据文件</Text>
        </div>

        <Alert
          message="导入说明"
          description={
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              <li>请先选择门店和平台，再上传文件</li>
              <li>支持格式：.xlsx、.xls、.csv</li>
              <li>文件大小：不超过 10MB</li>
              <li>
                请确保 Excel
                文件格式正确，包含必要的列（日期、订单数、营业额等）
              </li>
              <li>导入前建议先备份数据</li>
            </ul>
          }
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />

        <StoreAndPlatformSelector
          storeId={storeId}
          platform={platform}
          onStoreChange={setStoreId}
          onPlatformChange={setPlatform}
          stores={stores}
          loadingStores={loadingStores}
        />

        {config && (
          <>
            <Dragger {...uploadProps} style={{ marginBottom: 16 }}>
              <p className="ant-upload-drag-icon">
                <FileExcelOutlined style={{ fontSize: 48, color: '#1890ff' }} />
              </p>
              <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
              <p className="ant-upload-hint">
                支持 {config.supportedFormats.join('、')} 格式，文件大小不超过{' '}
                {config.maxFileSize}MB
              </p>
            </Dragger>

            {fileList.length > 0 && (
              <div>
                <Text>已选择文件：</Text>
                <Text strong>{fileList[0].name}</Text>
                <Text type="secondary" style={{ marginLeft: 8 }}>
                  ({(fileList[0].size! / 1024 / 1024).toFixed(2)} MB)
                </Text>
              </div>
            )}

            <Space>
              <Button
                type="primary"
                icon={<UploadOutlined />}
                onClick={handleUpload}
                loading={uploading}
                disabled={fileList.length === 0 || !storeId || !platform}
                size="large"
              >
                {uploading ? '导入中...' : '开始导入'}
              </Button>
              <Button
                icon={<DownloadOutlined />}
                onClick={() => {
                  message.info('模板下载功能开发中...');
                }}
              >
                下载模板
              </Button>
            </Space>
          </>
        )}

        {!platform && (
          <Alert
            message="提示"
            description="请先选择平台以继续"
            type="warning"
            showIcon
          />
        )}
      </Space>
    </Card>
  );
};

// 门店经营数据录入组件
const StoreMetricsEntry: React.FC = () => {
  const [form] = Form.useForm<StoreMetricsDataForm>();
  const [submitting, setSubmitting] = useState(false);
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);

  // 获取门店列表
  useEffect(() => {
    const fetchStores = async () => {
      try {
        setLoadingStores(true);
        const data = await storeService.getStores();
        setStores(data);
      } catch (error) {
        console.error('获取门店列表失败:', error);
        message.error('获取门店列表失败');
      } finally {
        setLoadingStores(false);
      }
    };
    fetchStores();
  }, []);

  const handleSubmit = async (values: StoreMetricsDataForm) => {
    if (!values.storeId) {
      message.warning('请选择门店');
      return;
    }

    if (!values.platform || values.platform === 'all') {
      message.warning('请选择平台');
      return;
    }

    if (!values.items || values.items.length === 0) {
      message.warning('请至少添加一条数据');
      return;
    }

    // 验证数据并转换日期格式
    const processedItems: StoreMetricsDataItem[] = [];
    for (const item of values.items) {
      if (!item.date) {
        message.warning('请填写所有日期的数据');
        return;
      }
      if (
        (item.revenue ?? 0) < 0 ||
        (item.orderCount ?? 0) < 0 ||
        (item.customerCount ?? 0) < 0
      ) {
        message.warning('营业收入、单数、顾客数不能为负数');
        return;
      }

      // 转换日期格式（Dayjs对象转为字符串）
      const dateStr = dayjs.isDayjs(item.date)
        ? item.date.format('YYYY-MM-DD')
        : String(item.date);

      // 计算客单价（如果未填写或营业收入/单数有变化）
      const revenue = item.revenue ?? 0;
      const orderCount = item.orderCount ?? 0;
      let avgOrderValue = item.avgOrderValue ?? 0;
      if (orderCount > 0 && revenue > 0) {
        avgOrderValue = revenue / orderCount;
      }

      processedItems.push({
        date: dateStr,
        revenue: revenue,
        orderCount: orderCount,
        customerCount: item.customerCount ?? 0,
        avgOrderValue: avgOrderValue,
      });
    }

    setSubmitting(true);
    try {
      const submitData = {
        storeId: values.storeId,
        platform: values.platform,
        items: processedItems,
      };

      const result =
        await storeMetricsService.submitStoreMetricsData(submitData);

      if (result.success) {
        message.success('门店经营数据录入成功！');
        form.resetFields();
        form.setFieldsValue({
          items: [{}],
        });
      } else {
        message.error(result.message || '录入失败');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '录入失败';
      message.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card
      style={{
        borderRadius: 8,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          items: [{}],
        }}
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div>
            <Title level={4}>门店经营数据录入</Title>
            <Text type="secondary">按日期录入各平台的经营数据</Text>
          </div>

          <Alert
            message="录入说明"
            description={
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>请先选择门店和平台</li>
                <li>可以添加多天的数据，点击"添加数据"按钮增加新的日期数据</li>
                <li>填写日期、营业收入、单数、顾客数等信息</li>
                <li>客单价会自动计算（营业收入/单数），也可以手动填写</li>
              </ul>
            }
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="选择门店"
                name="storeId"
                rules={[{ required: true, message: '请选择门店' }]}
              >
                <Select
                  placeholder="请选择门店"
                  loading={loadingStores}
                  showSearch
                  filterOption={(input, option) =>
                    (option?.label ?? '')
                      .toLowerCase()
                      .includes(input.toLowerCase())
                  }
                  options={stores.map(store => ({
                    value: store.storeCode || store._id || '',
                    label: `${store.storeName}${store.storeCode ? ` (${store.storeCode})` : ''}`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="选择平台"
                name="platform"
                rules={[{ required: true, message: '请选择平台' }]}
              >
                <Select placeholder="请选择平台" options={PLATFORM_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left">经营数据</Divider>

          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <Card
                    key={key}
                    size="small"
                    title={`数据项 ${name + 1}`}
                    style={{ marginBottom: 16 }}
                    extra={
                      fields.length > 1 ? (
                        <Button
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => remove(name)}
                        >
                          删除
                        </Button>
                      ) : null
                    }
                  >
                    <Row gutter={16}>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'date']}
                          label="日期"
                          rules={[{ required: true, message: '请选择日期' }]}
                        >
                          <DatePicker
                            format="YYYY-MM-DD"
                            style={{ width: '100%' }}
                            placeholder="选择日期"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'revenue']}
                          label="营业收入（元）"
                          rules={[
                            { required: true, message: '请输入营业收入' },
                            {
                              type: 'number',
                              min: 0,
                              message: '金额不能为负数',
                            },
                          ]}
                        >
                          <InputNumber
                            style={{ width: '100%' }}
                            placeholder="请输入营业收入"
                            precision={2}
                            min={0}
                            prefix="￥"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'orderCount']}
                          label="单数"
                          rules={[
                            { required: true, message: '请输入单数' },
                            {
                              type: 'number',
                              min: 0,
                              message: '单数不能为负数',
                            },
                          ]}
                        >
                          <InputNumber
                            style={{ width: '100%' }}
                            placeholder="请输入单数"
                            precision={0}
                            min={0}
                          />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'customerCount']}
                          label="顾客数"
                          rules={[
                            { required: true, message: '请输入顾客数' },
                            {
                              type: 'number',
                              min: 0,
                              message: '顾客数不能为负数',
                            },
                          ]}
                        >
                          <InputNumber
                            style={{ width: '100%' }}
                            placeholder="请输入顾客数"
                            precision={0}
                            min={0}
                          />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={16}>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'avgOrderValue']}
                          label="客单价（元）"
                          rules={[
                            {
                              type: 'number',
                              min: 0,
                              message: '客单价不能为负数',
                            },
                          ]}
                          dependencies={[
                            ['items', name, 'revenue'],
                            ['items', name, 'orderCount'],
                          ]}
                        >
                          {({ getFieldValue, setFieldValue }) => {
                            const revenue = getFieldValue([
                              'items',
                              name,
                              'revenue',
                            ]);
                            const orderCount = getFieldValue([
                              'items',
                              name,
                              'orderCount',
                            ]);
                            const currentAvgOrderValue = getFieldValue([
                              'items',
                              name,
                              'avgOrderValue',
                            ]);

                            // 当营业收入和单数都有值且单数大于0时，自动计算客单价
                            if (revenue && orderCount && orderCount > 0) {
                              const calculatedValue = revenue / orderCount;
                              // 只有当计算值与当前值不同时才更新（避免循环更新）
                              if (
                                Math.abs(
                                  calculatedValue - (currentAvgOrderValue || 0)
                                ) > 0.01
                              ) {
                                setTimeout(() => {
                                  setFieldValue(
                                    ['items', name, 'avgOrderValue'],
                                    calculatedValue
                                  );
                                }, 0);
                              }
                            }

                            return (
                              <InputNumber
                                style={{ width: '100%' }}
                                placeholder="自动计算或手动输入"
                                precision={2}
                                min={0}
                                prefix="￥"
                              />
                            );
                          }}
                        </Form.Item>
                      </Col>
                    </Row>
                  </Card>
                ))}
                <Form.Item>
                  <Button
                    type="dashed"
                    onClick={() => add()}
                    block
                    icon={<PlusOutlined />}
                  >
                    添加数据
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>

          <Form.Item>
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                loading={submitting}
                size="large"
              >
                {submitting ? '提交中...' : '提交数据'}
              </Button>
              <Button
                onClick={() => {
                  form.resetFields();
                  form.setFieldsValue({
                    items: [{}],
                  });
                }}
              >
                重置
              </Button>
            </Space>
          </Form.Item>
        </Space>
      </Form>
    </Card>
  );
};

// 进货数据导入组件
const PurchaseImport: React.FC = () => {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [storeId, setStoreId] = useState<string>('');
  const [channelId, setChannelId] = useState<string>('');
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [channels, setChannels] = useState<PurchaseChannel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);

  // 获取门店列表
  useEffect(() => {
    const fetchStores = async () => {
      try {
        setLoadingStores(true);
        const data = await storeService.getStores();
        setStores(data);
      } catch (error) {
        console.error('获取门店列表失败:', error);
        message.error('获取门店列表失败');
      } finally {
        setLoadingStores(false);
      }
    };
    fetchStores();
  }, []);

  // 获取进货渠道列表
  useEffect(() => {
    const fetchChannels = async () => {
      try {
        setLoadingChannels(true);
        const data = await channelService.getChannels({
          type: ChannelType.Import,
        });
        setChannels(data);
      } catch (error) {
        console.error('获取进货渠道列表失败:', error);
        message.error('获取进货渠道列表失败');
      } finally {
        setLoadingChannels(false);
      }
    };
    fetchChannels();
  }, []);

  const handleUpload = async () => {
    if (fileList.length === 0) {
      message.warning('请先选择要上传的文件');
      return;
    }

    if (!storeId) {
      message.warning('请选择门店');
      return;
    }

    if (!channelId) {
      message.warning('请选择进货渠道');
      return;
    }

    const uploadFile = fileList[0];
    const file = uploadFile.originFileObj || (uploadFile as unknown as File);

    if (!file) {
      message.error('文件不存在');
      return;
    }

    if (!(file instanceof File)) {
      message.error('文件格式错误，请重新选择文件');
      return;
    }

    setUploading(true);

    try {
      const params = {
        file: file as File,
        storeId: storeId,
        channelId: channelId,
      };

      const result = await purchaseService.importPurchaseData(params);

      if (result.success) {
        message.success(
          `导入成功！成功导入 ${result.importedCount || 0} 条数据${
            result.failedCount ? `，失败 ${result.failedCount} 条` : ''
          }`
        );
        setFileList([]);
      } else {
        message.error(result.message || '导入失败');
        if (result.errors && result.errors.length > 0) {
          console.error('导入错误详情：', result.errors);
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '导入失败';
      message.error(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  const uploadProps: UploadProps = {
    name: 'file',
    multiple: false,
    accept: '.xlsx,.xls,.csv',
    fileList,
    beforeUpload: file => {
      const isValidFormat = ['.xlsx', '.xls', '.csv'].some(format =>
        file.name.toLowerCase().endsWith(format.toLowerCase())
      );

      if (!isValidFormat) {
        message.error('只能上传 .xlsx、.xls、.csv 格式的文件!');
        return false;
      }

      const isLtMaxSize = file.size! / 1024 / 1024 < 10;
      if (!isLtMaxSize) {
        message.error('文件大小不能超过 10MB!');
        return Upload.LIST_IGNORE;
      }

      const fileItem: UploadFile = {
        uid: `-${Date.now()}`,
        name: file.name,
        status: 'done',
        originFileObj: file,
      };
      setFileList([fileItem]);
      return false;
    },
    onRemove: () => {
      setFileList([]);
    },
  };

  return (
    <Card
      style={{
        borderRadius: 8,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      }}
    >
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <div>
          <Title level={4}>进货数据导入</Title>
          <Text type="secondary">导入进货数据文件</Text>
        </div>

        <Alert
          message="导入说明"
          description={
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              <li>请先选择门店和进货渠道，再上传文件</li>
              <li>支持格式：.xlsx、.xls、.csv</li>
              <li>文件大小：不超过 10MB</li>
              <li>请确保 Excel 文件格式正确，包含必要的列（日期、金额等）</li>
              <li>导入前建议先备份数据</li>
            </ul>
          }
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />

        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={12}>
            <div>
              <Text strong style={{ marginBottom: 8, display: 'block' }}>
                选择门店 <span style={{ color: '#ff4d4f' }}>*</span>
              </Text>
              <Select
                value={storeId}
                onChange={setStoreId}
                placeholder="请选择门店"
                style={{ width: '100%' }}
                loading={loadingStores}
                showSearch
                filterOption={(input, option) =>
                  (option?.label ?? '')
                    .toLowerCase()
                    .includes(input.toLowerCase())
                }
                options={stores.map(store => ({
                  value: store.storeCode || store._id || '',
                  label: `${store.storeName}${store.storeCode ? ` (${store.storeCode})` : ''}`,
                }))}
              />
            </div>
          </Col>
          <Col span={12}>
            <div>
              <Text strong style={{ marginBottom: 8, display: 'block' }}>
                选择进货渠道 <span style={{ color: '#ff4d4f' }}>*</span>
              </Text>
              <Select
                value={channelId}
                onChange={setChannelId}
                placeholder="请选择进货渠道"
                style={{ width: '100%' }}
                loading={loadingChannels}
                showSearch
                filterOption={(input, option) =>
                  (option?.label ?? '')
                    .toLowerCase()
                    .includes(input.toLowerCase())
                }
                options={channels.map(channel => ({
                  value: channel._id,
                  label: channel.name,
                }))}
              />
            </div>
          </Col>
        </Row>

        <Dragger {...uploadProps} style={{ marginBottom: 16 }}>
          <p className="ant-upload-drag-icon">
            <FileExcelOutlined style={{ fontSize: 48, color: '#1890ff' }} />
          </p>
          <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
          <p className="ant-upload-hint">
            支持 .xlsx、.xls、.csv 格式，文件大小不超过 10MB
          </p>
        </Dragger>

        {fileList.length > 0 && (
          <div>
            <Text>已选择文件：</Text>
            <Text strong>{fileList[0].name}</Text>
            <Text type="secondary" style={{ marginLeft: 8 }}>
              ({(fileList[0].size! / 1024 / 1024).toFixed(2)} MB)
            </Text>
          </div>
        )}

        <Space>
          <Button
            type="primary"
            icon={<UploadOutlined />}
            onClick={handleUpload}
            loading={uploading}
            disabled={fileList.length === 0 || !storeId || !channelId}
            size="large"
          >
            {uploading ? '导入中...' : '开始导入'}
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => {
              message.info('模板下载功能开发中...');
            }}
          >
            下载模板
          </Button>
        </Space>
      </Space>
    </Card>
  );
};

// 进货数据录入组件
const PurchaseDataEntry: React.FC = () => {
  const [form] = Form.useForm<PurchaseDataForm>();
  const [submitting, setSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [channels, setChannels] = useState<PurchaseChannel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);

  // 获取门店列表
  useEffect(() => {
    const fetchStores = async () => {
      try {
        setLoadingStores(true);
        const data = await storeService.getStores();
        setStores(data);
      } catch (error) {
        console.error('获取门店列表失败:', error);
        message.error('获取门店列表失败');
      } finally {
        setLoadingStores(false);
      }
    };
    fetchStores();
  }, []);

  // 获取进货渠道列表
  useEffect(() => {
    const fetchChannels = async () => {
      try {
        setLoadingChannels(true);
        const data = await channelService.getChannels({
          type: ChannelType.Import,
        });
        setChannels(data);
      } catch (error) {
        console.error('获取进货渠道列表失败:', error);
        message.error('获取进货渠道列表失败');
      } finally {
        setLoadingChannels(false);
      }
    };
    fetchChannels();
  }, []);

  const handleSubmit = async (values: PurchaseDataForm) => {
    if (!selectedDate) {
      message.warning('请选择日期');
      return;
    }

    if (!values.storeId) {
      message.warning('请选择门店');
      return;
    }

    if (!values.items || values.items.length === 0) {
      message.warning('请至少添加一条进货渠道数据');
      return;
    }

    setSubmitting(true);
    try {
      const submitData = {
        date: selectedDate.format('YYYY-MM-DD'),
        storeId: values.storeId,
        items: values.items || [],
      };

      const result = await purchaseService.submitPurchaseData(submitData);

      if (result.success) {
        message.success('进货数据录入成功！');
        form.resetFields();
        form.setFieldsValue({
          items: [],
        });
        setSelectedDate(dayjs());
      } else {
        message.error(result.message || '录入失败');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '录入失败';
      message.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card
      style={{
        borderRadius: 8,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          items: [],
        }}
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div>
            <Title level={4}>进货数据录入</Title>
            <Text type="secondary">按日期录入各渠道的进货数据</Text>
          </div>

          <Alert
            message="录入说明"
            description={
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>请先选择门店</li>
                <li>选择要录入的日期</li>
                <li>选择进货渠道并填写各渠道的进货金额</li>
                <li>可以添加备注信息</li>
                <li>同一天的数据可以多次录入，系统会自动累加</li>
              </ul>
            }
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />

          <Row gutter={16} style={{ marginBottom: 24 }}>
            <Col span={12}>
              <Form.Item
                label="选择门店"
                name="storeId"
                rules={[{ required: true, message: '请选择门店' }]}
              >
                <Select
                  placeholder="请选择门店"
                  loading={loadingStores}
                  showSearch
                  filterOption={(input, option) =>
                    (option?.label ?? '')
                      .toLowerCase()
                      .includes(input.toLowerCase())
                  }
                  options={stores.map(store => ({
                    value: store.storeCode || store._id || '',
                    label: `${store.storeName}${store.storeCode ? ` (${store.storeCode})` : ''}`,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="选择日期" required>
                <DatePicker
                  value={selectedDate}
                  onChange={date => setSelectedDate(date)}
                  format="YYYY-MM-DD"
                  style={{ width: '100%' }}
                  placeholder="选择日期"
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left">进货渠道数据</Divider>

          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => {
                  const channelId = form.getFieldValue([
                    'items',
                    name,
                    'channel',
                  ]);
                  const channel = channels.find(c => c._id === channelId);
                  const channelName = channel ? channel.name : '进货渠道';

                  return (
                    <Card
                      key={key}
                      size="small"
                      title={channelName}
                      style={{ marginBottom: 16 }}
                      extra={
                        fields.length > 1 ? (
                          <Button
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                            onClick={() => remove(name)}
                          >
                            删除
                          </Button>
                        ) : null
                      }
                    >
                      <Row gutter={16}>
                        <Col span={6}>
                          <Form.Item
                            {...restField}
                            name={[name, 'channel']}
                            label="渠道"
                            rules={[{ required: true, message: '请选择渠道' }]}
                          >
                            <Select
                              placeholder="选择渠道"
                              loading={loadingChannels}
                              showSearch
                              filterOption={(input, option) =>
                                (option?.label ?? '')
                                  .toLowerCase()
                                  .includes(input.toLowerCase())
                              }
                              onChange={value => {
                                const selectedChannel = channels.find(
                                  c => c._id === value
                                );
                                form.setFieldValue(
                                  ['items', name, 'channelName'],
                                  selectedChannel?.name || ''
                                );
                              }}
                              options={channels.map(ch => ({
                                value: ch._id,
                                label: ch.name,
                              }))}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={6}>
                          <Form.Item
                            {...restField}
                            name={[name, 'amount']}
                            label="进货金额（元）"
                            rules={[
                              { required: true, message: '请输入进货金额' },
                              {
                                type: 'number',
                                min: 0,
                                message: '金额不能为负数',
                              },
                            ]}
                          >
                            <InputNumber
                              style={{ width: '100%' }}
                              placeholder="请输入金额"
                              precision={2}
                              min={0}
                              prefix="￥"
                            />
                          </Form.Item>
                        </Col>
                        <Col span={6}>
                          <Form.Item
                            {...restField}
                            name={[name, 'quantity']}
                            label="进货数量（可选）"
                          >
                            <InputNumber
                              style={{ width: '100%' }}
                              placeholder="请输入数量"
                              precision={0}
                              min={0}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={6}>
                          <Form.Item
                            {...restField}
                            name={[name, 'remark']}
                            label="备注（可选）"
                          >
                            <Input placeholder="请输入备注" allowClear />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Card>
                  );
                })}
                <Form.Item>
                  <Button
                    type="dashed"
                    onClick={() => add()}
                    block
                    icon={<PlusOutlined />}
                  >
                    添加渠道
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>

          <Form.Item>
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                loading={submitting}
                size="large"
              >
                {submitting ? '提交中...' : '提交数据'}
              </Button>
              <Button
                onClick={() => {
                  form.resetFields();
                  form.setFieldsValue({
                    items: [],
                  });
                  setSelectedDate(dayjs());
                }}
              >
                重置
              </Button>
            </Space>
          </Form.Item>
        </Space>
      </Form>
    </Card>
  );
};

// 订单数据导入组件
const OrderImport: React.FC = () => {
  return (
    <Card
      style={{
        borderRadius: 8,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      }}
    >
      <Alert
        message="功能开发中"
        description="订单数据导入功能正在开发中，敬请期待。"
        type="info"
        showIcon
      />
    </Card>
  );
};

// 订单数据录入组件
const OrderEntry: React.FC = () => {
  return (
    <Card
      style={{
        borderRadius: 8,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      }}
    >
      <Alert
        message="功能开发中"
        description="订单数据录入功能正在开发中，敬请期待。"
        type="info"
        showIcon
      />
    </Card>
  );
};

const DataImport: React.FC = () => {
  return (
    <div>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0, color: '#262626' }}>
          数据导入与录入
        </Title>
        <Text type="secondary" style={{ fontSize: 14 }}>
          支持导入和录入各类型的数据，包括门店经营、进货、订单等
        </Text>
      </div>

      {/* 主标签页：门店经营、进货、订单 */}
      <Card
        style={{
          borderRadius: 8,
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        }}
        bodyStyle={{ padding: 0 }}
      >
        <Tabs
          defaultActiveKey="store-metrics"
          type="card"
          size="large"
          style={{ padding: '0 24px' }}
        >
          {/* 门店经营标签页 */}
          <TabPane tab="门店经营" key="store-metrics">
            <div style={{ padding: '24px' }}>
              <Card
                style={{
                  borderRadius: 8,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                }}
                bodyStyle={{ padding: 0 }}
              >
                <Tabs
                  defaultActiveKey="import"
                  type="card"
                  size="middle"
                  style={{ padding: '0 24px' }}
                >
                  <TabPane tab="导入" key="import">
                    <div style={{ padding: '24px' }}>
                      <StoreMetricsImport />
                    </div>
                  </TabPane>
                  <TabPane tab="录入" key="entry">
                    <div style={{ padding: '24px' }}>
                      <StoreMetricsEntry />
                    </div>
                  </TabPane>
                </Tabs>
              </Card>
            </div>
          </TabPane>

          {/* 进货标签页 */}
          <TabPane tab="进货" key="purchase">
            <div style={{ padding: '24px' }}>
              <Card
                style={{
                  borderRadius: 8,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                }}
                bodyStyle={{ padding: 0 }}
              >
                <Tabs
                  defaultActiveKey="import"
                  type="card"
                  size="middle"
                  style={{ padding: '0 24px' }}
                >
                  <TabPane tab="导入" key="import">
                    <div style={{ padding: '24px' }}>
                      <PurchaseImport />
                    </div>
                  </TabPane>
                  <TabPane tab="录入" key="entry">
                    <div style={{ padding: '24px' }}>
                      <PurchaseDataEntry />
                    </div>
                  </TabPane>
                </Tabs>
              </Card>
            </div>
          </TabPane>

          {/* 订单标签页 */}
          <TabPane tab="订单" key="order">
            <div style={{ padding: '24px' }}>
              <Card
                style={{
                  borderRadius: 8,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                }}
                bodyStyle={{ padding: 0 }}
              >
                <Tabs
                  defaultActiveKey="import"
                  type="card"
                  size="middle"
                  style={{ padding: '0 24px' }}
                >
                  <TabPane tab="导入" key="import">
                    <div style={{ padding: '24px' }}>
                      <OrderImport />
                    </div>
                  </TabPane>
                  <TabPane tab="录入" key="entry">
                    <div style={{ padding: '24px' }}>
                      <OrderEntry />
                    </div>
                  </TabPane>
                </Tabs>
              </Card>
            </div>
          </TabPane>
        </Tabs>
      </Card>
    </div>
  );
};

export default DataImport;
