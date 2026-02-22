// 数据导入2页面（AI-enhanced BI）

import React, { useState, useEffect } from 'react';
import {
  Card,
  Upload,
  Button,
  message,
  Space,
  Typography,
  Select,
  Alert,
  Progress,
  Table,
  Tag,
  Divider,
  Row,
  Col,
} from 'antd';
import {
  FileExcelOutlined,
  UploadOutlined,
  InboxOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import type { UploadFile, UploadProps } from 'antd';
import dayjs from 'dayjs';
import service from './service';
import {
  ImportParams,
  ImportResult,
  ImportStatus,
  ImportType,
  Platform,
  IMPORT_TYPE_NAMES,
  PLATFORM_NAMES,
} from './models';
import storeService from '../store/service';
import { Store } from '../store/models';

const { Title, Text, Paragraph } = Typography;
const { Dragger } = Upload;

const DataImport2Page: React.FC = () => {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [storeId, setStoreId] = useState<string>('');
  const [stores, setStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [importStatus, setImportStatus] = useState<ImportStatus>({
    status: 'idle',
  });
  const [importHistory, setImportHistory] = useState<any[]>([]);
  const [importType, setImportType] = useState<ImportType | ''>('');
  const [platform, setPlatform] = useState<Platform | ''>('');
  const [description, setDescription] = useState<string>('');

  // 获取门店列表
  useEffect(() => {
    const fetchStores = async () => {
      try {
        setLoadingStores(true);
        const data = await storeService.getStores();
        setStores(data);
        if (data && data.length > 0) {
          const firstStore = data[0];
          const defaultStoreId = firstStore.storeCode || firstStore._id || '';
          if (defaultStoreId) {
            setStoreId(defaultStoreId);
          }
        }
      } catch (error) {
        console.error('获取门店列表失败:', error);
        message.error('获取门店列表失败');
      } finally {
        setLoadingStores(false);
      }
    };
    fetchStores();
  }, []);

  // 获取导入历史
  const fetchImportHistory = async () => {
    if (!storeId) return;
    try {
      const data = await service.getImportHistory(storeId);
      setImportHistory(data || []);
    } catch (error) {
      console.error('获取导入历史失败:', error);
    }
  };

  useEffect(() => {
    fetchImportHistory();
  }, [storeId]);

  // 处理文件上传
  const handleUpload = async () => {
    if (fileList.length === 0) {
      message.warning('请先选择要上传的文件');
      return;
    }

    if (!storeId) {
      message.warning('请选择门店');
      return;
    }

    if (!importType) {
      message.warning('请选择导入类型');
      return;
    }

    if (!platform) {
      message.warning('请选择平台');
      return;
    }

    const uploadFile = fileList[0];
    const file = uploadFile.originFileObj || (uploadFile as unknown as File);

    if (!file || !(file instanceof File)) {
      message.error('文件不存在或格式错误');
      return;
    }

    setUploading(true);
    setImportStatus({
      status: 'uploading',
      progress: 0,
      message: '正在上传文件...',
    });

    try {
      const params: ImportParams = {
        file: file,
        storeId: storeId,
        importType: importType as ImportType,
        platform: platform as Platform,
        description: description || undefined,
      };

      setImportStatus({
        status: 'processing',
        progress: 50,
        message: '正在处理数据...',
      });

      const result = await service.importData(params);

      if (result.success) {
        setImportStatus({
          status: 'success',
          progress: 100,
          message: `导入成功！成功导入 ${result.importedCount || 0} 条数据${
            result.failedCount ? `，失败 ${result.failedCount} 条` : ''
          }`,
        });
        message.success(
          `导入成功！成功导入 ${result.importedCount || 0} 条数据${
            result.failedCount ? `，失败 ${result.failedCount} 条` : ''
          }`
        );
        setFileList([]);
        setImportType('');
        setPlatform('');
        setDescription('');
        // 刷新导入历史
        fetchImportHistory();
      } else {
        setImportStatus({
          status: 'error',
          message: result.message || '导入失败',
        });
        message.error(result.message || '导入失败');
        if (result.errors && result.errors.length > 0) {
          console.error('导入错误详情：', result.errors);
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '导入失败';
      setImportStatus({
        status: 'error',
        message: errorMessage,
      });
      message.error(errorMessage);
    } finally {
      setUploading(false);
      // 3秒后重置状态
      setTimeout(() => {
        setImportStatus({ status: 'idle' });
      }, 3000);
    }
  };

  const uploadProps: UploadProps = {
    name: 'file',
    multiple: false,
    accept: '.xlsx,.xls,.csv,.json',
    fileList,
    beforeUpload: file => {
      const isValidFormat = ['.xlsx', '.xls', '.csv', '.json'].some(format =>
        file.name.toLowerCase().endsWith(format.toLowerCase())
      );

      if (!isValidFormat) {
        message.error('只能上传 .xlsx、.xls、.csv、.json 格式的文件!');
        return false;
      }

      const isLtMaxSize = file.size! / 1024 / 1024 < 50; // 50MB
      if (!isLtMaxSize) {
        message.error('文件大小不能超过 50MB!');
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

  // 导入历史表格列
  const historyColumns = [
    {
      title: '导入时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string) => dayjs(text).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '文件名',
      dataIndex: 'fileName',
      key: 'fileName',
    },
    {
      title: '导入类型',
      dataIndex: 'importType',
      key: 'importType',
      render: (type: ImportType) => (type ? IMPORT_TYPE_NAMES[type] : '-'),
    },
    {
      title: '平台',
      dataIndex: 'platform',
      key: 'platform',
      render: (platform: Platform) =>
        platform ? PLATFORM_NAMES[platform] : '-',
    },
    {
      title: '导入数量',
      dataIndex: 'importedCount',
      key: 'importedCount',
      render: (count: number) => count || 0,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: Record<string, { color: string; text: string }> = {
          success: { color: 'success', text: '成功' },
          failed: { color: 'error', text: '失败' },
          processing: { color: 'processing', text: '处理中' },
        };
        const statusInfo = statusMap[status] || {
          color: 'default',
          text: status,
        };
        return <Tag color={statusInfo.color}>{statusInfo.text}</Tag>;
      },
    },
  ];

  return (
    <div style={{ padding: '24px', background: '#f0f2f5', minHeight: '100vh' }}>
      <Card
        style={{
          borderRadius: 8,
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        }}
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div>
            <Title level={3} style={{ margin: 0 }}>
              <UploadOutlined style={{ marginRight: '8px' }} />
              数据导入2（AI-enhanced BI）
            </Title>
            <Text type="secondary">使用 AI-enhanced BI 智能导入数据</Text>
          </div>

          <Alert
            message="导入说明"
            description={
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>请先选择门店，再上传数据文件</li>
                <li>支持格式：.xlsx、.xls、.csv、.json</li>
                <li>文件大小：不超过 50MB</li>
                <li>AI-enhanced BI 会自动识别和解析数据格式</li>
                <li>导入前建议先备份数据</li>
              </ul>
            }
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />

          {/* 门店、导入类型、平台选择 */}
          <Row gutter={16}>
            <Col span={8}>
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
                    label: `${store.name}${store.storeCode ? ` (${store.storeCode})` : ''}`,
                  }))}
                />
              </div>
            </Col>
            <Col span={8}>
              <div>
                <Text strong style={{ marginBottom: 8, display: 'block' }}>
                  导入类型 <span style={{ color: '#ff4d4f' }}>*</span>
                </Text>
                <Select
                  value={importType}
                  onChange={value => setImportType(value as ImportType)}
                  placeholder="请选择导入类型"
                  style={{ width: '100%' }}
                  options={[
                    { label: IMPORT_TYPE_NAMES.store, value: 'store' },
                    { label: IMPORT_TYPE_NAMES.purchase, value: 'purchase' },
                    { label: IMPORT_TYPE_NAMES.order, value: 'order' },
                  ]}
                />
              </div>
            </Col>
            <Col span={8}>
              <div>
                <Text strong style={{ marginBottom: 8, display: 'block' }}>
                  选择平台 <span style={{ color: '#ff4d4f' }}>*</span>
                </Text>
                <Select
                  value={platform}
                  onChange={value => setPlatform(value as Platform)}
                  placeholder="请选择平台"
                  style={{ width: '100%' }}
                  options={[
                    { label: PLATFORM_NAMES.meituan, value: 'meituan' },
                    { label: PLATFORM_NAMES.elem, value: 'elem' },
                    { label: PLATFORM_NAMES.jingdong, value: 'jingdong' },
                    { label: PLATFORM_NAMES.offline, value: 'offline' },
                  ]}
                />
              </div>
            </Col>
          </Row>

          {/* 文件上传区域 */}
          <Dragger {...uploadProps} style={{ marginBottom: 16 }}>
            <p className="ant-upload-drag-icon">
              <InboxOutlined style={{ fontSize: 48, color: '#1890ff' }} />
            </p>
            <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
            <p className="ant-upload-hint">
              支持 .xlsx、.xls、.csv、.json 格式，文件大小不超过 50MB
            </p>
          </Dragger>

          {fileList.length > 0 && (
            <div>
              <Space>
                <Text>已选择文件：</Text>
                <Text strong>{fileList[0].name}</Text>
                <Text type="secondary">
                  ({(fileList[0].size! / 1024 / 1024).toFixed(2)} MB)
                </Text>
              </Space>
            </div>
          )}

          {/* 导入状态 */}
          {importStatus.status !== 'idle' && (
            <div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div>
                  <Text strong>导入状态：</Text>
                  {importStatus.status === 'success' && (
                    <Tag icon={<CheckCircleOutlined />} color="success">
                      成功
                    </Tag>
                  )}
                  {importStatus.status === 'error' && (
                    <Tag icon={<CloseCircleOutlined />} color="error">
                      失败
                    </Tag>
                  )}
                  {(importStatus.status === 'uploading' ||
                    importStatus.status === 'processing') && (
                    <Tag color="processing">处理中</Tag>
                  )}
                </div>
                {importStatus.progress !== undefined && (
                  <Progress
                    percent={importStatus.progress}
                    status={
                      importStatus.status === 'error'
                        ? 'exception'
                        : importStatus.status === 'success'
                          ? 'success'
                          : 'active'
                    }
                  />
                )}
                {importStatus.message && (
                  <Text type="secondary">{importStatus.message}</Text>
                )}
              </Space>
            </div>
          )}

          {/* 上传按钮 */}
          <Button
            type="primary"
            icon={<UploadOutlined />}
            onClick={handleUpload}
            loading={uploading}
            disabled={
              fileList.length === 0 || !storeId || !importType || !platform
            }
            size="large"
            block
          >
            {uploading ? '正在导入...' : '开始导入'}
          </Button>
        </Space>
      </Card>

      {/* 导入历史 */}
      {importHistory.length > 0 && (
        <Card
          title="导入历史"
          style={{
            marginTop: '24px',
            borderRadius: 8,
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          }}
        >
          <Table
            columns={historyColumns}
            dataSource={importHistory}
            rowKey="id"
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: total => `共 ${total} 条记录`,
            }}
          />
        </Card>
      )}
    </div>
  );
};

export default DataImport2Page;
