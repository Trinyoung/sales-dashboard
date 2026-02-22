// 门店管理页面

import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  Space,
  Typography,
  message,
  Popconfirm,
  Row,
  Col,
  Tag,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import useStores from './hook';
import {
  Store,
  StoreCreate,
  StoreUpdate,
  StorePlatformCodes,
  PLATFORM_NAMES,
  Platform,
} from './models';

const { Title } = Typography;
const { TextArea } = Input;

// 门店表单组件
const StoreForm: React.FC<{
  visible: boolean;
  onCancel: () => void;
  onSubmit: (values: StoreCreate | StoreUpdate) => Promise<void>;
  initialValues?: Store;
}> = ({ visible, onCancel, onSubmit, initialValues }) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      if (initialValues) {
        // 将对象格式的 platformCodes 转换为表单需要的格式
        const platformCodesArray = [
          {
            platform: 'meituan',
            code: initialValues.platformCodes?.meituan || '',
          },
          { platform: 'elem', code: initialValues.platformCodes?.eleme || '' }, // 注意：前端用 elem，后端用 eleme
          { platform: 'jd', code: initialValues.platformCodes?.jd || '' },
          {
            platform: 'offline',
            code: initialValues.platformCodes?.offline || '',
          },
        ];
        form.setFieldsValue({
          storeName: initialValues.storeName,
          address: initialValues.address,
          storeCode: initialValues.storeCode || '',
          platformCodes: platformCodesArray,
        });
      } else {
        form.resetFields();
        // 初始化平台代码
        form.setFieldsValue({
          platformCodes: [
            { platform: 'meituan', code: '' },
            { platform: 'elem', code: '' },
            { platform: 'jd', code: '' },
            { platform: 'offline', code: '' },
          ],
        });
      }
    }
  }, [visible, initialValues, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      // 将表单的平台代码数组转换为后端需要的对象格式
      const platformCodes: StorePlatformCodes = {};
      values.platformCodes.forEach(
        (pc: { platform: Platform; code: string }) => {
          if (pc.code.trim() !== '') {
            // 注意：elem 在前端，但后端使用 eleme
            const platformKey = pc.platform === 'elem' ? 'eleme' : pc.platform;
            platformCodes[platformKey as keyof StorePlatformCodes] =
              pc.code.trim();
          }
        }
      );

      const submitData = {
        storeName: values.storeName,
        address: values.address,
        storeCode: values.storeCode || undefined,
        platformCodes,
      };

      if (initialValues?._id) {
        await onSubmit({
          ...submitData,
          _id: initialValues._id,
        } as StoreUpdate);
      } else {
        await onSubmit(submitData as StoreCreate);
      }

      form.resetFields();
      onCancel();
    } catch (error) {
      console.error('表单验证失败:', error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={initialValues ? '编辑门店' : '创建门店'}
      open={visible}
      onCancel={onCancel}
      onOk={handleSubmit}
      confirmLoading={submitting}
      width={600}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          platformCodes: [
            { platform: 'meituan', code: '' },
            { platform: 'elem', code: '' },
            { platform: 'jd', code: '' },
            { platform: 'offline', code: '' },
          ],
        }}
      >
        <Form.Item
          name="storeName"
          label="门店名称"
          rules={[{ required: true, message: '请输入门店名称' }]}
        >
          <Input placeholder="请输入门店名称" />
        </Form.Item>

        <Form.Item
          name="address"
          label="门店地址"
          rules={[{ required: true, message: '请输入门店地址' }]}
        >
          <TextArea rows={2} placeholder="请输入门店地址" />
        </Form.Item>

        <Form.Item name="storeCode" label="门店代码">
          <Input placeholder="请输入门店代码（可选）" />
        </Form.Item>

        <Form.Item name="platformCodes" label="平台代码">
          <Form.List name="platformCodes">
            {fields => (
              <>
                {fields.map(({ key, name, ...restField }) => {
                  const platform = form.getFieldValue([
                    'platformCodes',
                    name,
                    'platform',
                  ]) as Platform;
                  return (
                    <Form.Item
                      key={key}
                      {...restField}
                      name={[name, 'platform']}
                      style={{ display: 'none' }}
                    >
                      <Input />
                    </Form.Item>
                  );
                })}
                <Space
                  direction="vertical"
                  style={{ width: '100%' }}
                  size="middle"
                >
                  {fields.map(({ key, name, ...restField }) => {
                    const platform = form.getFieldValue([
                      'platformCodes',
                      name,
                      'platform',
                    ]) as Platform;
                    return (
                      <Row key={key} gutter={16}>
                        <Col span={6}>
                          <Input
                            value={PLATFORM_NAMES[platform]}
                            disabled
                            style={{ background: '#f5f5f5' }}
                          />
                        </Col>
                        <Col span={18}>
                          <Form.Item
                            {...restField}
                            name={[name, 'code']}
                            noStyle
                          >
                            <Input
                              placeholder={`请输入${PLATFORM_NAMES[platform]}平台代码`}
                            />
                          </Form.Item>
                        </Col>
                      </Row>
                    );
                  })}
                </Space>
              </>
            )}
          </Form.List>
        </Form.Item>
      </Form>
    </Modal>
  );
};

const StoreManagement: React.FC = () => {
  const {
    stores,
    loading,
    fetchStores,
    createStore,
    updateStore,
    deleteStore,
  } = useStores();
  const [formVisible, setFormVisible] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | undefined>();

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  const handleCreate = () => {
    setEditingStore(undefined);
    setFormVisible(true);
  };

  const handleEdit = (store: Store) => {
    setEditingStore(store);
    setFormVisible(true);
  };

  const handleDelete = async (id: string) => {
    await deleteStore(id);
  };

  const handleSubmit = async (values: StoreCreate | StoreUpdate) => {
    if (editingStore) {
      await updateStore(values as StoreUpdate);
    } else {
      await createStore(values as StoreCreate);
    }
    setFormVisible(false);
    setEditingStore(undefined);
  };

  const columns: ColumnsType<Store> = [
    {
      title: '门店名称',
      dataIndex: 'storeName',
      key: 'storeName',
      width: 200,
    },
    {
      title: '门店地址',
      dataIndex: 'address',
      key: 'address',
      width: 200,
      ellipsis: true,
    },
    {
      title: '门店代码',
      dataIndex: 'storeCode',
      key: 'storeCode',
      width: 120,
    },
    {
      title: '平台代码',
      key: 'platformCodes',
      width: 300,
      render: (_: any, record: Store) => {
        if (
          !record.platformCodes ||
          Object.keys(record.platformCodes).length === 0
        ) {
          return <span style={{ color: '#8c8c8c' }}>暂无</span>;
        }
        return (
          <Space wrap>
            {record.platformCodes.meituan && (
              <Tag color="blue">
                {PLATFORM_NAMES.meituan}: {record.platformCodes.meituan}
              </Tag>
            )}
            {record.platformCodes.eleme && (
              <Tag color="blue">
                {PLATFORM_NAMES.elem}: {record.platformCodes.eleme}
              </Tag>
            )}
            {record.platformCodes.jd && (
              <Tag color="blue">
                {PLATFORM_NAMES.jd}: {record.platformCodes.jd}
              </Tag>
            )}
            {record.platformCodes.offline && (
              <Tag color="blue">
                {PLATFORM_NAMES.offline}: {record.platformCodes.offline}
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      fixed: 'right',
      render: (_: any, record: Store) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个门店吗？"
            onConfirm={() => handleDelete(record._id!)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0, color: '#262626' }}>
          门店管理
        </Title>
      </div>

      {/* 操作栏 */}
      <Card
        style={{
          marginBottom: 16,
          borderRadius: 8,
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        }}
      >
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            创建门店
          </Button>
        </Space>
      </Card>

      {/* 门店列表 */}
      <Card
        style={{
          borderRadius: 8,
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        }}
        bodyStyle={{ padding: '20px' }}
      >
        <Table
          columns={columns}
          dataSource={stores}
          loading={loading}
          rowKey="_id"
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showTotal: total => `共 ${total} 条记录`,
            pageSizeOptions: ['10', '20', '50', '100'],
          }}
          scroll={{ x: 1000 }}
          size="middle"
          bordered
        />
      </Card>

      {/* 创建/编辑表单 */}
      <StoreForm
        visible={formVisible}
        onCancel={() => {
          setFormVisible(false);
          setEditingStore(undefined);
        }}
        onSubmit={handleSubmit}
        initialValues={editingStore}
      />
    </div>
  );
};

export default StoreManagement;
