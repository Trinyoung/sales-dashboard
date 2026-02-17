# 京东订单同步服务使用说明

## 📋 概述

京东订单同步服务 (`jd-sync.service.ts`) 实现了京东到家平台的订单数据获取和同步功能。

## 🎯 核心功能

### 1. 订单数据获取
- ✅ 拦截订单API响应（多个可能的API路径）
- ✅ 智能日期选择（今日订单使用快捷页面，其他日期使用日期选择器）
- ✅ 处理分页（最多20页）
- ✅ 订单去重

### 2. 订单数据格式化
- ✅ 解析订单ID（从 `basicVo` 中提取）
- ✅ 解析时间（从 `overviewVo.orderDescList` 中解析，格式："01-15 19:41下单"）
- ✅ 解析金额（去除¥符号，转换为数字）
- ✅ 提取门店信息、状态等关键字段
- ✅ 保留完整原始数据

### 3. 数据上传
- ✅ 批量上传到后端（每批500条）
- ✅ 自动重试机制（最多3次）
- ✅ 进度事件通知

## 🔧 API拦截逻辑

### 拦截的API路径（扩展匹配）

- `OrderListQuery`
- `orderList`
- `/order/list`
- `/order/query`
- `pcAllOrderListQuery`
- `pcTodayOrderListQuery`
- `/gw/order`
- `api.m.jd.com`
- `shop.jd.com/api`
- `store.jddj.com/api`
- `jddj.com/api/order`
- `/api/lsp-store`
- `/lsp/order`
- `daojia`
- `sff.jddj.com/api`
- `dsm.o2o.order.cater.pcAllOrderListQuery` ⭐ 实际API

### 订单数据提取路径（优先级顺序）

1. `data?.result?.orderPage?.resultList` - 京东实际返回格式
2. `data?.result?.orderPage?.list`
3. `data?.result?.orderList`
4. `data?.result?.list`
5. `data?.data?.orderList`
6. `data?.data?.list`
7. `data?.orderList`
8. `data?.list`

## 📊 订单数据格式

### 输入格式（原始数据）

```typescript
{
  basicVo: {
    orderId: string,        // 订单ID
    orderNo: string,        // 订单序号（如"8号单"）
    stationNo: string,      // 门店ID
    stationName: string,    // 门店名称
    orderStatusText: string, // 订单状态文本
    orderStatus: number,    // 订单状态码
  },
  feeVo: {
    discountedPrice: string,  // "¥14.78" - 商品优惠后金额
    estimatedAmount: string,  // "¥14.78" - 预计收入
    feeDetailVoList: Array,    // 费用明细列表
  },
  overviewVo: {
    orderDescList: Array,   // ["01-15 19:41下单", ...]
  },
  // ... 其他字段
}
```

### 输出格式（格式化后）

```typescript
{
  orderId: string,              // 订单ID
  platform: 'jd',               // 平台标识
  orderDate: Date,              // 下单时间（已转换为UTC）
  storeId: string,              // 门店ID
  storeName: string,            // 门店名称
  status: string,               // 订单状态
  amount: number,               // 订单金额（商品优惠后）
  actualAmount: number,         // 预计收入
  expectedIncome: number,        // 预计收入
  orderData: any,               // 完整原始数据
}
```

## 🎯 使用示例

### 基本用法

```typescript
import { PlaywrightService } from '../playwright.service.js';
import { ApiClientService } from '../api-client.service.js';
import { JdSyncService } from './jd-sync.service.js';

// 初始化服务
const playwrightService = new PlaywrightService();
const apiClient = new ApiClientService({
  baseURL: 'http://localhost:3000',
  token: 'your-token',
});
const jdSync = new JdSyncService(playwrightService, apiClient);

// 监听事件
jdSync.on('status', (data) => {
  console.log(`[${data.platform}] ${data.message}`);
});

jdSync.on('error', (data) => {
  console.error(`[${data.platform}] 错误: ${data.error}`);
});

// 同步单日订单
const result = await jdSync.syncOrderByDate('2026-01-19');
console.log(result);

// 同步日期范围订单
const result2 = await jdSync.syncDateRange('2026-01-01', '2026-01-19');
console.log(result2);
```

## 🔄 同步流程

```
1. 检查登录状态
   ↓
2. 根据日期选择页面
   ├─ 今日订单 → /plus/order/index（快捷页面）
   └─ 其他日期 → /plus/order/all（需要选择日期）
   ↓
3. 关闭弹窗（如果有）
   ↓
4. 设置日期范围（如果不是今日订单）
   ├─ 优先使用快捷按钮（今日/昨日）
   └─ 备用：日期输入框
   ↓
5. 点击查询按钮（如果不是今日订单）
   ↓
6. 拦截API响应，提取订单数据
   ↓
7. 处理分页（如果有）
   ↓
8. 订单去重
   ↓
9. 格式化订单数据
   ↓
10. 批量上传到后端
   ↓
11. 返回同步结果
```

## ⚙️ 特殊处理

### 1. 今日订单优化

- 今日订单直接访问 `/plus/order/index` 页面
- 无需选择日期，页面自动加载今日订单
- 简化操作流程，提高效率

### 2. 日期选择策略

**优先级顺序：**
1. 快捷按钮（今日/昨日）- 最可靠
2. 日期输入框 - 通用方式
3. JavaScript直接设置 - 备用方式

**日期输入框处理：**
- 输入完成后按 `Enter` 关闭日历
- 点击页面其他地方关闭日历
- 按 `ESC` 确保日历关闭

### 3. 时间格式处理

京东时间格式特殊：
- 格式：`"01-15 19:41下单"`（从 `overviewVo.orderDescList` 中提取）
- 处理：解析月-日 时:分，结合年份转换为UTC时间

```typescript
// 解析时间字符串
const match = desc.match(/(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
// 转换为UTC时间（减去8小时）
const beijingTimestamp = Date.UTC(year, month - 1, day, hour, minute, 0);
return new Date(beijingTimestamp - 8 * 60 * 60 * 1000);
```

### 4. 金额格式处理

京东金额格式：
- 格式：`"¥14.78"`（带¥符号）
- 处理：去除¥符号和逗号，转换为数字

```typescript
const parseAmount = (amountStr: string | number | undefined): number => {
  if (!amountStr) return 0;
  if (typeof amountStr === 'number') return amountStr;
  const cleaned = amountStr.toString().replace(/[¥￥,\s]/g, '');
  return parseFloat(cleaned) || 0;
};
```

## 📝 订单字段提取说明

### 订单ID提取路径（优先级顺序）

1. `order.basicVo.orderId`
2. `order.basicVo.orderNo`
3. `order.basicVo.jdOrderId`
4. `order.orderId`
5. `order.orderNo`
6. `order.id`

### 时间信息提取

- **下单时间**: 从 `order.overviewVo.orderDescList` 中查找包含"下单"的条目
- **格式**: `"01-15 19:41下单"` 或 `"01-15 19:41"`
- **处理**: 解析月-日 时:分，转换为UTC时间

### 金额信息提取

- **订单金额**: `order.feeVo.discountedPrice`（商品优惠后金额）
- **预计收入**: `order.feeVo.estimatedAmount`
- **处理**: 去除¥符号，转换为数字

### 门店信息提取

- **门店ID**: `order.basicVo.stationNo` 或 `order.basicVo.storeId`
- **门店名称**: `order.basicVo.stationName` 或 `order.basicVo.storeName`

### 订单状态提取

- **状态文本**: `order.basicVo.orderStatusText`
- **状态码**: `order.basicVo.orderStatus`

## ⚠️ 注意事项

1. **登录状态**
   - 同步前会自动检查登录状态
   - 如果未登录，会返回错误提示

2. **日期格式**
   - 日期格式：`YYYY-MM-DD`（例如：`2026-01-19`）
   - 开始日期和结束日期可以相同（单日同步）

3. **今日订单优化**
   - 今日订单使用快捷页面，无需选择日期
   - 其他日期需要选择日期范围

4. **时间处理**
   - 京东时间格式特殊，需要从描述文本中解析
   - 时间已转换为UTC时间存储

5. **金额处理**
   - 京东金额带¥符号，需要解析
   - 支持数字和字符串两种格式

6. **订单去重**
   - 根据订单ID自动去重
   - 没有ID的订单会保留（用于调试）

7. **错误处理**
   - 单条订单格式化失败不影响其他订单
   - 单批上传失败不影响其他批次
   - 所有错误都会通过 `error` 事件通知

## 🐛 调试技巧

### 查看拦截的API

监听 `status` 事件，可以看到拦截到的API URL：

```typescript
jdSync.on('status', (data) => {
  if (data.message.includes('拦截到订单API')) {
    console.log('API URL:', data.message);
  }
});
```

### 查看响应结构

如果第一次请求没有获取到订单，会输出响应结构：

```typescript
jdSync.on('status', (data) => {
  if (data.message.includes('响应结构')) {
    console.log('响应结构:', data.message);
  }
});
```

### 查看订单数据

格式化后的订单数据包含完整的 `orderData` 字段，可以查看原始数据：

```typescript
const result = await jdSync.syncOrderByDate('2026-01-19');
// result.data 包含同步结果
// 上传的订单数据在 orderData 字段中
```

## 📚 参考文档

- [基础同步服务文档](./README.md)
- [京东登录服务文档](../login/README.md)
- [后端实现参考](../../../../data-analyzer-backend/src/jd-sync/services/jd-playwright-sync.service.ts)

---

**创建时间：** 2026-01-19  
**版本：** 1.0.0
