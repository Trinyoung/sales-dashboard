import {
  Form,
  Input,
  InputNumber,
  Select,
  Cascader,
  Checkbox,
  Radio,
  TreeSelect,
  DatePicker,
  Row,
  Col,
  Button,
} from 'antd';
import { FC, useEffect, useMemo } from 'react';
import { FilterParams, FormItem } from './type';
import dayjs from 'dayjs';
import cls from './style.module.less';
const SearchFilter: FC<FilterParams> = ({
  handleSubmit,
  handleReset,
  filterItems,
  children,
  confirmText,
  resetText,
  layout,
  buttonLayout,
  formProps,
  initHandle,
  onChange,
  initialValues,
}) => {
  const Layout = {
    xxl: 6,
    xl: 8,
    lg: 8,
    md: 12,
    sm: 12,
    xs: 24,
  };
  const ButtonLayOut = useMemo(() => {
    return {
      xxl: { span: 6, offset: (3 - ((filterItems?.length ?? 0) % 4)) * 6 },
      xl: { span: 8, offset: (2 - ((filterItems?.length ?? 0) % 3)) * 8 },
      lg: { span: 8, offset: (2 - ((filterItems?.length ?? 0) % 3)) * 8 },
      md: { span: 12, offset: (1 - ((filterItems?.length ?? 0) % 2)) * 12 },
      sm: { span: 12, offset: (1 - ((filterItems?.length ?? 0) % 2)) * 12 },
      xs: { span: 18 },
    };
  }, [filterItems?.length]);

  const [form] = Form.useForm();
  useEffect(() => {
    initHandle?.(form);
  }, [form]);
  const ItemTypes: Record<FormItem, React.ComponentType<any>> = useMemo(
    () => ({
      Select,
      DatePicker,
      RangePicker: DatePicker.RangePicker,
      InputNumber,
      Input,
      Cascader,
      Checkbox,
      TreeSelect,
      Radio,
      TextArea: Input.TextArea,
      TimePicker: DatePicker.TimePicker,
    }),
    []
  );
  const defaultOptions = useMemo(() => {
    const map = new Map();
    Object.keys(ItemTypes).forEach(item => {
      if (item === 'RangePicker') {
        map.set(item, {
          format: 'YYYY-MM-DD HH:mm:ss',
          showTime: {
            hideDisabledOptions: true,
            defaultValue: [
              dayjs('00:00:00', 'HH:mm:ss'),
              dayjs('23:59:59', 'HH:mm:ss'),
            ],
          },
        });
      }
      if (item === 'TextArea') {
        map.set(item, {
          // rows: 2,
          // minRows: 2, maxRows: 6,
          allowClear: true,
        });
      }
    });
    return map;
  }, []);
  const handleResetServ = () => {
    form.resetFields();
    if (handleReset) {
      handleReset(form.getFieldsValue());
    } else {
      handleSubmit?.(form.getFieldsValue());
    }
  };

  const filterEles = useMemo(
    () =>
      filterItems?.map(ele => {
        const { type, ...rest } = ele;
        return {
          ...rest,
          type,
          Dom: ItemTypes[type],
          children: ele.children,
        };
      }),
    [filterItems]
  );
  return (
    <div className={cls.container}>
      <Form
        onFinish={handleSubmit}
        form={form}
        initialValues={initialValues}
        onValuesChange={(changedValues, allValues) => {
          onChange?.(changedValues, allValues, form);
        }}
        {...formProps}
      >
        <Row gutter={20}>
          {filterEles?.map((item, index) => (
            <Col key={index} {...(item.layout ?? layout ?? Layout)}>
              <Form.Item label={item.label} name={item.name}>
                {item.children ? (
                  item.children
                ) : (
                  <item.Dom
                    allowClear={true}
                    {...defaultOptions.get(item.type)}
                    {...item.options}
                  ></item.Dom>
                )}
              </Form.Item>
            </Col>
          ))}
          {children}
          <Col {...(buttonLayout ?? ButtonLayOut)}>
            <Form.Item style={{ textAlign: 'right' }}>
              <Button htmlType="button" onClick={handleResetServ}>
                {resetText ?? '重置'}
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                style={{ marginLeft: '10px' }}
              >
                {confirmText ?? '查询'}
              </Button>
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </div>
  );
};
export default SearchFilter;
