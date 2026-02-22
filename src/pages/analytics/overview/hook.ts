import { useCallback, useState } from 'react';
import { message } from 'antd';
import service from './service';
import { ChannelGroup } from './models';

export default function useOverview() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const [channelGroup, setChannelGroup] = useState<ChannelGroup[]>([]);
  const fetchChannelGroup = useCallback(async () => {
    try {
      setLoading(true);
      // const response = await channelService.getChannels({ ...query, type: channelType });
      // console.log(response, 'response ------->')
      // setChannels((response));
      const response = await service.groupChannels();
      console.log(response, 'response ====>');
      setChannelGroup(response);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err : new Error(String(err)));
      message.error('获取渠道列表失败');
    } finally {
      setLoading(false);
    }
  }, []);
  return {
    loading,
    error,
    fetchChannelGroup,
    channelGroup,
  };
}
