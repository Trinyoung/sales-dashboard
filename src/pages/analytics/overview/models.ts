export interface ChannelGroup {
  stats: {
    isOnline: boolean;
    count: number;
    channels: Channel[];
  }[];
  type: ChannelType;
}

export type ChannelType = 'import' | 'sales';

export type PaymentMethod = 1 | 2 | 3 | 4 | 5;

export interface Channel {
  _id: string;
  // type: string;
  name: string;
  isDeleted: boolean;
  isOnline: boolean;
  paymentMethod: number[];
  createdAt: string;
  // __v: number;
}


