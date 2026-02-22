import { Tabs } from 'antd';
import Channels from './channels';
import { useEffect, useState } from 'react';
import { ChannelType } from './model';
import PlatformConfig from '../platform-config';
import SyncOrdersPage from '../platform-config/sync-orders';

const Settings = () => {
  // const [form] = Form.useForm();
  //   建立一个表单，包含进货的渠道和售货的渠道，进货和售货都分为线上和线下,
  const [tab, setTab] = useState<string>(ChannelType.Import);

  useEffect(() => {
    // setTab(ChannelType.Import)
    console.log(tab, 'tab is bbbb');
  }, [tab]);

  return (
    <>
      <Tabs activeKey={tab} onChange={key => setTab(key)}>
        <Tabs.TabPane tab="进货渠道" key={ChannelType.Import}>
          <Channels channelType={ChannelType.Import} />
        </Tabs.TabPane>
        <Tabs.TabPane tab="售货渠道" key={ChannelType.Sales}>
          <Channels channelType={ChannelType.Sales} />
        </Tabs.TabPane>
        <Tabs.TabPane tab="平台配置" key="platform-config">
          <PlatformConfig />
        </Tabs.TabPane>
        <Tabs.TabPane tab="订单同步" key="order-sync">
          <SyncOrdersPage />
        </Tabs.TabPane>
      </Tabs>
    </>
  );
};

export default Settings;
