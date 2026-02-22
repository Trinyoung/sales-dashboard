// 1. 这是经营数据的总览页面， 首先页面头部是有两个按钮，一个是导入数据的按钮，一个是录入数据的按钮。
// 2. 点击导入按钮，会有一个弹窗，弹窗会使用antd upload 组件进行上传文件。会显示上传的进度。
// 3. 点击录入数据的按钮，会有弹窗，弹窗内会有一个表单，这个表单内容，会根据之前setting 的进货渠道中支付方式来依次进行表单的填写进货和销售的金额。最后还有一个保存按钮，如果只有一个支付方式，那么就不以支付方式为维度，而是以渠道为维度。
// 4. 按钮之下就是经营数据的汇总列表了。我们会以售货渠道和进货渠道两个维度看来统计金额。我们先调用后端的接口来获取售货渠道和销售渠道，然后再以各种渠道来进行统计，当然如果有支付方式，我们就以当前渠道下的支付方式来统计。

import { Button, Table } from 'antd';
import useChannelGroup from './hook';
import { useEffect, useMemo, useState } from 'react';
import ExcelImporter from '../../../components/ExcelImporter';
import { ExcelImportData } from '../../../types/excel';

const Overview = () => {
  const { fetchChannelGroup, channelGroup } = useChannelGroup();
  const [importModalVisible, setImportModalVisible] = useState(false);

  useEffect(() => {
    fetchChannelGroup();
  }, [fetchChannelGroup]);

  const handleImportSuccess = (data: ExcelImportData[]) => {
    console.log('导入成功，数据：', data);
    // 这里可以调用 API 保存数据，然后刷新列表
    fetchChannelGroup();
  };

  const handleImportError = (error: string) => {
    console.error('导入失败：', error);
  };
  const columns = useMemo(() => {
    return channelGroup.map(curr => ({
      title: curr.type === 'import' ? '进货渠道' : '售货渠道',
      dataIndex: curr.type,
      key: curr.type,
      children: curr.stats.map(stat => ({
        title: stat.isOnline ? '线上' : '线下',
        dataIndex: stat.isOnline,
        children: stat.channels.map(channel => ({
          title: channel.name,
          dataIndex: channel.name,
          children: channel.paymentMethod.map(payment => ({
            title: payment,
            dataIndex: payment,
          })),
        })),
      })),
    }));
  }, [channelGroup]);
  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <Button
          type="primary"
          onClick={() => setImportModalVisible(true)}
          style={{ marginRight: 8 }}
        >
          导入数据
        </Button>
        <Button>录入数据</Button>
      </div>

      <div>
        <Table columns={columns}></Table>
      </div>

      <ExcelImporter
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        onError={handleImportError}
        title="导入经营数据"
      />
    </>
  );
};
export default Overview;
