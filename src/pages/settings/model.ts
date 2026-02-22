export enum ChannelType {
  Sales = 'sales',
  Import = 'import',
}

export enum PaymentMethod {
  Cash = 1,
  WeChat = 2,
  Alipay = 3,
  BankCard = 4,
  Other = 5,
}

export interface Channel {
  _id: string;
  name: string;
  type: ChannelType;
  isOnline: boolean;
  paymentMethod: number[];
  createdAt: string;
  updatedAt: string;
}

export interface ChannelList {
  channels: Channel[];
}

export interface ChannelCreate {
  name: string;
  type: ChannelType;
  isOnline: boolean;
  paymentMethod: number[];
}

export interface ChannelUpdate {
  _id: string;
  name?: string;
  type?: ChannelType;
  isOnline?: boolean;
  paymentMethod?: number[];
}

export interface ChannelQuery {
  type?: ChannelType;
  _id?: string;
  name?: string;
  isOnline?: boolean;
  paymentMethod?: number[];
  createdAt?: string;
  updatedAt?: string;
  page?: number;
  pageSize?: number;
}
