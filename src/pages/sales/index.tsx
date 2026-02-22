import SearchFilter from './components/SearchFilter';
import List from './components/List';
import { FilterParams } from './components/SearchFilter/type';
import { Children, useState } from 'react';
import { Tabs } from 'antd';
import type { TabsProps } from 'antd';
import Payment from './payment';
import PeriodSales from './period';
import ProductSales from './product';
import Journal from './journal';

const Sales = () => {
  const items = [
    {
      key: 'Journal',
      label: '流水汇总',
      children: <Journal></Journal>,
    },
    {
      key: 'product',
      label: '商品销售汇总',
    },
    {
      key: 'payment',
      label: '支付方式汇总',
    },
    {
      key: 'period',
      label: '时段销售汇总',
    },
    // {
    //   label: '份数笔数汇总'
    // }
  ];
  return (
    <>
      <Tabs items={items}></Tabs>
    </>
  );
};
export default Sales;
