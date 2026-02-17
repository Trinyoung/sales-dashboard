# 美团订单同步服务使用说明

## 📋 概述

美团订单同步服务 (`meituan-sync.service.ts`) 实现了美团平台的订单数据获取和同步功能。

## 🎯 核心功能

### 1. 订单数据获取
- ✅ 拦截订单API响应
- ✅ 自动设置日期范围
- ✅ 处理分页（最多20页）
- ✅ 订单去重

### 2. 订单数据格式化
- ✅ 解析 `commonInfo` 和 `orderInfo`（支持JSON字符串和对象）
- ✅ 提取订单ID、门店信息、金额、时间等关键字段
- ✅ 保留完整原始数据

### 3. 数据上传
- ✅ 批量上传到后端（每批500条）
- ✅ 自动重试机制（最多3次）
- ✅ 进度事件通知

## 🔧 API拦截逻辑

拦截以下API路径的响应：
- `/orderList`
- `/order/history`
- `/order/query`
- `/order/list`
- `/gw/api/order`
- `/waimaie/order`
- `/new_fe/order`

从以下路径提取订单数据：
- `data?.data?.orderList`
- `data?.data?.wmOrderList`
- `data?.data?.list`
- `data?.orderList`
- `data?.list`
- `data?.data?.data`
- `data?.data?.records`

## 📊 订单数据格式

### 输入格式（原始数据）

```typescript
{
  commonInfo: string | object,  // JSON字符串或对象
  orderInfo: string | object,   // JSON字符串或对象
  // ... 其他字段
}
```

### 输出格式（格式化后）

```typescript
{
  orderId: string,              // 订单ID
  platform: 'meituan',          // 平台标识
  orderDate: Date,              // 下单时间
  storeId: string,              // 门店ID
  storeName: string,            // 门店名称
  status: string,               // 订单状态
  amount: number,               // 订单金额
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
import { MeituanSyncService } from './meituan-sync.service.js';

// 初始化服务
const playwrightService = new PlaywrightService();
const apiClient = new ApiClientService({
  baseURL: 'http://localhost:3000',
  token: 'your-token',
});
const meituanSync = new MeituanSyncService(playwrightService, apiClient);

// 监听事件
meituanSync.on('status', (data) => {
  console.log(`[${data.platform}] ${data.message}`);
});

meituanSync.on('error', (data) => {
  console.error(`[${data.platform}] 错误: ${data.error}`);
});

// 同步单日订单
const result = await meituanSync.syncOrderByDate('2026-01-19');
console.log(result);

// 同步日期范围订单
const result2 = await meituanSync.syncDateRange('2026-01-01', '2026-01-19');
console.log(result2);
```

### 同步结果格式

```typescript
{
  success: true,
  message: "日期 2026-01-19 的订单同步成功，共 25 条订单，上传 25 条",
  data: {
    date: "2026-01-19",
    orderCount: 25,
    uploadedCount: 25,
    failedCount: 0
  }
}
```

## 🔄 同步流程

```
1. 检查登录状态
   ↓
2. 访问订单管理页面
   ↓
3. 设置日期范围
   ↓
4. 点击查询按钮
   ↓
5. 拦截API响应，提取订单数据
   ↓
6. 处理分页（如果有）
   ↓
7. 订单去重
   ↓
8. 格式化订单数据
   ↓
9. 批量上传到后端
   ↓
10. 返回同步结果
```

## ⚙️ 配置选项

### 重试配置

在构造函数中可以配置重试参数（继承自BaseSyncService）：

```typescript
// 在子类中配置
constructor(...) {
  super(...);
  this.maxRetryCount = 5;      // 最大重试次数（默认3）
  this.retryDelay = 3000;      // 重试延迟（默认2000ms）
}
```

### 分页限制

默认最多翻20页，可在 `handlePagination` 方法中修改 `maxPages` 变量。

## 📝 订单字段提取说明

### 订单ID提取路径（优先级顺序）

1. `commonInfo.wm_order_id_view`
2. `commonInfo.wmOrderViewId`
3. `orderInfo.unifiedOrderInfo.wmOrderViewId`
4. `orderInfo.unifiedOrderInfo.wmOrderId`
5. `order.wmOrderViewId`
6. `order.orderId`
7. `order.id`

### 门店信息提取

- **门店ID**: `commonInfo.wmPoiId` 或 `orderInfo.unifiedOrderInfo.basicVo.wmPoiId`
- **门店名称**: `orderInfo.unifiedOrderInfo.poiName`

### 金额信息提取

- **预计收入**: `orderInfo.chargeInfo.fixedSettlementInfo.settleAmount`
- **顾客实付**: `orderInfo.chargeInfo.fixedSettlementInfo.userPayTotalAmount`

### 时间信息提取

- **下单时间**: `commonInfo.order_time` (Unix时间戳，秒) 或 `orderInfo.unifiedOrderInfo.basicVo.orderTime`

## ⚠️ 注意事项

1. **登录状态**
   - 同步前会自动检查登录状态
   - 如果未登录，会返回错误提示

2. **日期格式**
   - 日期格式：`YYYY-MM-DD`（例如：`2026-01-19`）
   - 开始日期和结束日期可以相同（单日同步）

3. **分页处理**
   - 默认最多处理20页
   - 如果订单数量超过20页，可能需要多次同步

4. **订单去重**
   - 根据订单ID自动去重
   - 没有ID的订单会保留（用于调试）

5. **错误处理**
   - 单条订单格式化失败不影响其他订单
   - 单批上传失败不影响其他批次
   - 所有错误都会通过 `error` 事件通知

## 🐛 调试技巧

### 查看拦截的API

监听 `status` 事件，可以看到拦截到的API URL：

```typescript
meituanSync.on('status', (data) => {
  if (data.message.includes('拦截到订单API')) {
    console.log('API URL:', data.message);
  }
});
```

### 查看订单数据

格式化后的订单数据包含完整的 `orderData` 字段，可以查看原始数据：

```typescript
const result = await meituanSync.syncOrderByDate('2026-01-19');
// result.data 包含同步结果
// 上传的订单数据在 orderData 字段中
```

## 📚 参考文档

- [基础同步服务文档](./README.md)
- [美团登录服务文档](../login/README.md)
- [后端实现参考](../../../../data-analyzer-backend/src/meituan-sync/services/meituan-playwright-sync.service.ts)

---

**创建时间：** 2026-01-19  
**版本：** 1.0.0
