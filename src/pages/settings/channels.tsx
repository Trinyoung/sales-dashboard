// 进货渠道新建以及展示
import {
  Form,
  Input,
  Button,
  Table,
  TableColumnsType,
  Modal,
  Checkbox,
  message,
} from 'antd';
import { useEffect, useState } from 'react';
import { Select } from 'antd';
import useChannels from './hook';
import { Channel, ChannelType } from './model';
import dayjs from 'dayjs';
import { paymentMethodMap } from './constant';

interface ChannelsProps {
  channelType: ChannelType;
}

const Channels: React.FC<ChannelsProps> = ({ channelType }) => {
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const [isUpdate, setIsUpdate] = useState(false);
  const [updateObj, setUpdateObj] = useState<Channel>();
  const {
    channels,
    fetchChannels,
    createChannel,
    updateChannel,
    deleteChannel,
  } = useChannels(channelType);
  const [modal, contextHolder] = Modal.useModal();

  useEffect(() => {
    console.log(channels, 'channels is show');
  }, [channels]);
  const handleDelete = (id: string) => {
    console.log('进行删除吗？-----');
    modal.confirm({
      title: '确认删除',
      content: '删除后不可恢复，确定要删除吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: async () => {
        try {
          await deleteChannel(id);
          message.success('删除成功');
        } catch (err: unknown) {
          console.error('删除失败:', err);
          message.error('删除失败');
        }
      },
    });
  };

  const columns: TableColumnsType<Channel> = [
    {
      title: '渠道名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '是否为线上',
      dataIndex: 'isOnline',
      key: 'isOnline',
      render(value) {
        return value ? '是' : '否';
      },
    },
    {
      title: '支付方式',
      dataIndex: 'paymentMethod',
      key: 'paymentMethod',
      render(value) {
        return value
          .map(
            (item: number) =>
              paymentMethodMap[item as keyof typeof paymentMethodMap]
          )
          .join('、');
      },
    },
    {
      title: '新建日期',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render(value) {
        return dayjs(value).format('YYYY-MM-DD HH:mm:ss');
      },
    },
    {
      title: '操作',
      dataIndex: 'action',
      key: 'action',
      render: (_, record) => (
        <>
          <Button
            type="link"
            onClick={() => {
              setOpen(true);
              setUpdateObj(record);
              setIsUpdate(true);
              form.setFieldsValue(record);
            }}
          >
            编辑
          </Button>
          <Button type="link" danger onClick={() => handleDelete(record._id)}>
            删除
          </Button>
        </>
      ),
    },
  ];

  useEffect(() => {
    fetchChannels();
  }, [channelType, fetchChannels]);

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          marginBottom: 10,
        }}
      >
        <Button
          type="primary"
          onClick={() => {
            setOpen(true);
            setIsUpdate(false);
            form.resetFields();
          }}
        >
          新建 {channelType === ChannelType.Sales ? '销售' : '进货'}渠道
        </Button>
      </div>

      <Table dataSource={channels} columns={columns} bordered rowKey="_id" />
      {contextHolder}
      <Modal
        title={isUpdate ? '编辑渠道' : '新建渠道'}
        open={open}
        onCancel={() => {
          setOpen(false);
          form.resetFields();
        }}
        onOk={() => {
          form.submit();
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setOpen(false);
              form.resetFields();
            }}
          >
            取消
          </Button>,
          <Button
            key="submit"
            type="primary"
            onClick={() => {
              form.submit();
            }}
          >
            保存
          </Button>,
        ]}
      >
        <Form
          form={form}
          onFinish={values => {
            if (!isUpdate) {
              createChannel(values);
            } else {
              updateChannel({ ...updateObj, ...values });
            }
            setOpen(false);
            form.resetFields();
          }}
        >
          <Form.Item
            label="渠道名称"
            name="name"
            rules={[{ required: true, message: '请输入渠道名称' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            label="是否为线上"
            name="isOnline"
            initialValue={false}
            rules={[{ required: true, message: '请选择是否为线上' }]}
          >
            <Select>
              <Select.Option value={true}>是</Select.Option>
              <Select.Option value={false}>否</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            label="支付方式"
            name="paymentMethod"
            initialValue={[1, 2, 3, 4, 5]}
            rules={[{ required: true, message: '请选择支付方式' }]}
          >
            <Checkbox.Group>
              <Checkbox value={1}>现金</Checkbox>
              <Checkbox value={2}>微信</Checkbox>
              <Checkbox value={3}>支付宝</Checkbox>
              <Checkbox value={4}>银行卡</Checkbox>
              <Checkbox value={5}>其他</Checkbox>
            </Checkbox.Group>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Channels;
