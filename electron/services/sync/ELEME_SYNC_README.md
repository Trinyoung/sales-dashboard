# 饿了么订单同步服务使用说明

## 📋 概述

饿了么订单同步服务 (`eleme-sync.service.ts`) 实现饿了么平台的订单获取与同步，**实现依据见项目根目录 `docs/PLATFORM_CONFIGURATION.md`「饿了么平台」章节**。

**两种获取方式**（按文档「可直接调用」实现）：

1. **直接请求**（推荐）：若已配置 `shopId`（如环境变量 `ELEME_SHOP_ID`），则按文档构造请求头/请求体直接 POST 订单接口，**不打开浏览器窗口**，节省性能。
2. **页面拦截**：未配置 `shopId` 或直接请求失败时，打开订单管理页面并拦截 `queryAllOrders` 请求，作为回退方案。

## 🎯 核心功能

### 1. 订单数据获取

- ✅ **直接请求订单接口**（配置 `shopId` 时）：按文档构造 POST，带 Cookie/请求头/请求体，不打开页面
- ✅ **页面拦截**（回退）：拦截 `/fulfill/weborder/queryAllOrders`，改写 `params.condition`
- ✅ **时间跨度限制：最近 30 天**（超出会校验报错）
- ✅ 单次请求 `limit` 设为 1000（文档建议 1000 或更大）
- ✅ 订单去重

### 2. 订单数据格式化

- ✅ 解析订单ID（支持多种路径）
- ✅ 解析时间（处理北京时间转换）
- ✅ 提取门店信息、金额、状态等关键字段
- ✅ 保留完整原始数据

### 3. 数据上传

- ✅ 批量上传到后端（每批500条）
- ✅ 自动重试机制（最多3次）
- ✅ 进度事件通知

## 🔧 直接请求模式（推荐）

当配置了 **shopId**（平台配置或环境变量 `ELEME_SHOP_ID`）时，同步会**直接请求订单接口**，不打开浏览器页面：

- **接口地址**: `https://app-api.shop.ele.me/fulfill/weborder/queryAllOrders/?method=OrderWebService.queryAllOrders`
- **请求方法**: POST，Content-Type: `application/json;charset=UTF-8`
- **请求头**（与文档一致）：`authority`、`x-shard: shopid={shopId}`、`x-eleme-requestid`、`user-agent`、`origin`、`referer`、`cookie`（从登录上下文获取）
- **请求体**（与文档一致）：`service`、`method`、`params`（shopId、condition、allOrderQueryType）、`id`、`metas`（appVersion、appName、ksid、shopId）、`ncp`
- **Cookie**：从当前平台的浏览器上下文（登录后）读取，仅用于鉴权，不打开新页面

未配置 `shopId` 或直接请求失败（如未登录、接口异常）时，会自动回退到「打开订单管理页面并拦截请求」的方式。

## 🔧 页面拦截逻辑（回退）

实现依据：`docs/PLATFORM_CONFIGURATION.md` 中「订单查询」小节。

### 订单接口（文档约定）

- **接口地址**: `https://app-api.shop.ele.me/fulfill/weborder/queryAllOrders/?method=OrderWebService.queryAllOrders`
- **请求方法**: POST，Content-Type: `application/json;charset=UTF-8`
- **订单管理页面**（回退时打开）: `https://napos-order-pc.faas.ele.me/`

### 拦截的请求路径

- `**/fulfill/weborder/queryAllOrders**`（与文档一致）

### 订单数据提取路径（优先级顺序）

1. `data?.result?.orders` - 饿了么实际返回格式
2. `data?.result?.data` - 兼容 data 格式
3. `data?.result?.list` - 兼容 list 格式
4. `data?.data` - 兼容直接 data
5. `data?.orders` - 兼容直接 orders

### 请求参数修改（对齐文档请求体）

通过 `page.route()` 在请求发出前改写 `params.condition` 与 `allOrderQueryType`，保留页面原有的 `shopId`、`metas` 等：

```typescript
// 日期格式与文档一致：2026-01-27T00:00:00 / 2026-01-28T23:59:59
body.params.condition.beginTime = `${startDate}T00:00:00`;
body.params.condition.endTime = `${endDate}T23:59:59`;
body.params.condition.offset = 0;
body.params.condition.limit = 1000; // 文档建议 1000 或更大
body.params.allOrderQueryType = body.params.allOrderQueryType ?? 'ALL';
```

## 📊 订单数据格式

### 输入格式（原始数据）

```typescript
{
  orderIdView: {
    orderId: string
  },
  activeTime: string,  // "2026-01-12T19:54:47" (北京时间)
  settlementInfo: {
    customerPaidInfo: { total: number },
    expectedIncomeInfo: { total: number },
    subTotalFeeInfo: { total: number }
  },
  shopId: number,
  shopName: string,
  status: string,
  // ... 其他字段
}
```

### 输出格式（格式化后）

```typescript
{
  orderId: string,              // 订单ID
  platform: 'eleme',            // 平台标识
  orderDate: Date,              // 下单时间（已转换为UTC）
  storeId: string,              // 门店ID
  storeName: string,            // 门店名称
  status: string,               // 订单状态
  amount: number,               // 订单金额（商家优惠后）
  actualAmount: number,         // 顾客实付金额
  expectedIncome: number,        // 预计收入
  orderData: any,               // 完整原始数据
}
```

## 🎯 使用示例

### 基本用法

```typescript
import { PlaywrightService } from '../playwright.service.js';
import { ApiClientService } from '../api-client.service.js';
import { ElemeSyncService } from './eleme-sync.service.js';

// 初始化服务
const playwrightService = new PlaywrightService();
const apiClient = new ApiClientService({
  baseURL: 'http://localhost:3000',
  token: 'your-token',
});
const elemeSync = new ElemeSyncService(playwrightService, apiClient);

// 监听事件
elemeSync.on('status', data => {
  console.log(`[${data.platform}] ${data.message}`);
});

elemeSync.on('error', data => {
  console.error(`[${data.platform}] 错误: ${data.error}`);
});

// 同步单日订单
const result = await elemeSync.syncOrderByDate('2026-01-19');
console.log(result);

// 同步日期范围订单
const result2 = await elemeSync.syncDateRange('2026-01-01', '2026-01-19');
console.log(result2);
```

## 🔄 同步流程

```
1. 设置请求拦截器（修改日期参数）
   ↓
2. 设置响应拦截器（提取订单数据）
   ↓
3. 访问订单管理页面
   ↓
4. 检查登录状态
   ↓
5. 页面自动触发API请求（已拦截并修改参数）
   ↓
6. 拦截API响应，提取订单数据
   ↓
7. 订单去重
   ↓
8. 格式化订单数据
   ↓
9. 批量上传到后端
   ↓
10. 返回同步结果
```

## ⚙️ 特殊处理

### 1. 时间格式处理

饿了么使用北京时间格式（无时区标识）：

- 格式：`"2026-01-12T19:54:47"`
- 处理：转换为UTC时间存储（减去8小时）

```typescript
// 将北京时间转换为UTC时间
const beijingTimestamp = Date.UTC(year, month, day, hour, minute, second);
return new Date(beijingTimestamp - 8 * 60 * 60 * 1000);
```

### 2. 日期范围限制（文档约定）

- **最近 30 天**：`syncDateRange(startDate, endDate)` 会校验 `(endDate - startDate) ≤ 30` 天，超出会抛出明确错误。

### 3. 分页与 limit（文档约定）

- 文档建议 `limit` 设为 1000 或更大，争取一次性获取数据；当前实现使用 `limit: 1000`。
- 若单日/区间订单超过 1000 条，可考虑后续按日期拆段或支持分页（当前为单次请求）。

### 4. 请求拦截

使用 `page.route()` 在请求发送前修改参数：

- 修改 `params.condition` 的日期与分页：`beginTime`, `endTime`, `offset`, `limit`
- 确保 `params.allOrderQueryType` 为 `'ALL'`（与文档一致）

## 📝 订单字段提取说明

### 订单ID提取路径（优先级顺序）

1. `order.orderIdView?.orderId`
2. `order.orderIdViewId`
3. `order.orderId`
4. `order.id`
5. `order.orderSn`

### 时间信息提取

- **下单时间**: `order.activeTime` 或 `order.createTime` 或 `order.orderTime`
- **格式**: `"2026-01-12T19:54:47"` (北京时间)
- **处理**: 转换为UTC时间

### 金额信息提取

- **预计收入**: `order.settlementInfo.expectedIncomeInfo.total`
- **顾客实付**: `order.settlementInfo.customerPaidInfo.total`
- **订单金额**: `order.settlementInfo.subTotalFeeInfo.total`

### 门店信息提取

- **门店ID**: `order.shopId` 或 `order.metas.shopId` 或 `order.params.shopId`
- **门店名称**: `order.shopName` 或 `order.storeName`

## ⚠️ 注意事项

1. **直接请求模式（推荐）**
   - 设置环境变量 `ELEME_SHOP_ID` 为你的门店 ID（数字），即可启用直接请求订单接口，**不打开浏览器窗口**
   - 仍需先通过浏览器完成一次登录，Cookie 会保存在上下文中供直接请求使用
   - 若未设置 `ELEME_SHOP_ID` 或直接请求失败，会自动回退为打开订单管理页面并拦截请求

2. **登录状态**
   - 同步前会自动检查登录状态
   - 如果未登录，会返回错误提示

3. **日期格式**
   - 日期格式：`YYYY-MM-DD`（例如：`2026-01-19`）
   - 开始日期和结束日期可以相同（单日同步）

4. **时间处理**
   - 饿了么返回的时间是北京时间（无时区标识）
   - 代码会自动转换为UTC时间存储

5. **日期与分页限制**
   - 日期范围不得超过 **最近 30 天**（与文档一致）
   - 单次请求 `limit` 为 1000；若订单超过 1000 条，可能需要按日期拆段或扩展分页逻辑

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
elemeSync.on('status', data => {
  if (data.message.includes('拦截到订单API')) {
    console.log('API URL:', data.message);
  }
});
```

### 查看响应结构

如果第一次请求没有获取到订单，会输出响应结构：

```typescript
elemeSync.on('status', data => {
  if (data.message.includes('响应结构')) {
    console.log('响应结构:', data.message);
  }
});
```

### 查看订单数据

格式化后的订单数据包含完整的 `orderData` 字段，可以查看原始数据：

```typescript
const result = await elemeSync.syncOrderByDate('2026-01-19');
// result.data 包含同步结果
// 上传的订单数据在 orderData 字段中
```

## 📚 参考文档

- **平台配置与接口说明（必读）**: 项目根目录 `docs/PLATFORM_CONFIGURATION.md` —「饿了么平台」章节（订单查询、请求体、30 天限制等）
- [基础同步服务文档](./README.md)
- [饿了么登录服务文档](../login/README.md)

---

**创建时间：** 2026-01-19  
**版本：** 1.0.0
