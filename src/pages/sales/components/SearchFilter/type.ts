import { ReactElement } from 'react';
import {
  CascaderProps,
  CheckboxProps,
  ColProps,
  DatePickerProps,
  FormInstance,
  FormProps,
  InputNumberProps,
  InputProps,
  SelectProps,
  TimePickerProps,
  TreeSelectProps,
} from 'antd';
import { RadioProps } from 'antd/lib';
import { TextAreaProps } from 'antd/es/input';
import { RangePickerProps } from 'antd/es/date-picker';
export interface FilterParams {
  handleSubmit: (params: any) => void;
  handleReset?: (params: any) => void;
  initHandle?: (form: FormInstance<any>) => void;
  onChange?: (
    changedValues: any,
    allValues: any,
    form: FormInstance<any>
  ) => void;
  confirmText?: string;
  resetText?: string;
  filterItems?: FilterItem[];
  children?: ReactElement;
  layout?: ColProps;
  buttonLayout?: ColProps;
  formProps?: FormProps<any>;
  initialValues?: object;
}
export interface FilterItem {
  label?: string;
  name?: string;
  tip?: string;
  type: FormItem;
  children?: ReactElement | ReactElement[];
  options?: FormOption[keyof FormOption];
  layout?: ColProps;
}
type FormOption = {
  Radio: RadioProps;
  Checkbox: CheckboxProps;
  Input: InputProps;
  TextArea: TextAreaProps;
  Select: SelectProps;
  DatePicker: DatePickerProps;
  InputNumber: InputNumberProps;
  Cascader: CascaderProps;
  TreeSelect: TreeSelectProps;
  TimePicker: TimePickerProps;
  RangePicker: RangePickerProps; // 这里需要你根据antd的版本来确定
};
export type FormItem =
  | 'Radio'
  | 'Checkbox'
  | 'Input'
  | 'Select'
  | 'DatePicker'
  | 'InputNumber'
  | 'Cascader'
  | 'TreeSelect'
  | 'TimePicker'
  | 'TextArea'
  | 'RangePicker';
