// api 文件，创建渠道，获取渠道等接口调用

import { get } from '../../../utils/request';
import { ChannelGroup } from './models';
// import { Channel, ChannelCreate, ChannelUpdate, ChannelQuery } from './model'

export default {
  // getChannels: (query: ChannelQuery) => {
  //   return get<Channel[], ChannelQuery>('/channels', { params: query as Record<string, string> });
  // },

  // createChannel: (data: ChannelCreate) => {
  //   return post<boolean, ChannelCreate>('/channels', data);
  // },

  // updateChannel: (data: ChannelUpdate) => {
  //   return patch<boolean, ChannelUpdate>(`/channels/${data._id}`, data);
  // },

  // deleteChannel: (id: string) => {
  //   return del<boolean>(`/channels/${id}`);
  // }
  groupChannels: () => {
    return get<ChannelGroup[]>('/channels/group');
  },
};
