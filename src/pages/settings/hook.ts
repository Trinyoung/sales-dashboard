import { useState, useCallback } from 'react';
import { message } from 'antd';
import channelService from './service';
import {
  Channel,
  ChannelCreate,
  ChannelUpdate,
  ChannelQuery,
  ChannelType,
} from './model';

interface ApiResponse<T> {
  data: T;
  code: number;
  message: string;
}

export default function useChannels(channelType: ChannelType) {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchChannels = useCallback(
    async (query: ChannelQuery = {}) => {
      try {
        setLoading(true);
        const response = await channelService.getChannels({
          ...query,
          type: channelType,
        });
        console.log(response, 'response ------->');
        setChannels(response);
        setError(null);
      } catch (err: unknown) {
        setError(err instanceof Error ? err : new Error(String(err)));
        message.error('获取渠道列表失败');
      } finally {
        setLoading(false);
      }
    },
    [channelType]
  );

  const createChannel = useCallback(
    async (data: ChannelCreate) => {
      try {
        setLoading(true);
        await channelService.createChannel({ ...data, type: channelType });
        message.success('创建成功');
        fetchChannels();
      } catch (err: unknown) {
        setError(err instanceof Error ? err : new Error(String(err)));
        message.error('创建失败');
      } finally {
        setLoading(false);
      }
    },
    [channelType, fetchChannels]
  );

  const updateChannel = useCallback(
    async (data: ChannelUpdate) => {
      try {
        setLoading(true);
        await channelService.updateChannel(data);
        message.success('更新成功');
        fetchChannels();
      } catch (err: unknown) {
        setError(err instanceof Error ? err : new Error(String(err)));
        message.error('更新失败');
      } finally {
        setLoading(false);
      }
    },
    [fetchChannels]
  );

  const deleteChannel = useCallback(
    async (id: string) => {
      try {
        setLoading(true);
        await channelService.deleteChannel(id);
        message.success('删除成功');
        fetchChannels();
      } catch (err: unknown) {
        setError(err instanceof Error ? err : new Error(String(err)));
        message.error('删除失败');
      } finally {
        setLoading(false);
      }
    },
    [fetchChannels]
  );

  return {
    channels,
    loading,
    error,
    fetchChannels,
    createChannel,
    updateChannel,
    deleteChannel,
  };
}
