# 基础同步服务实现说明

## 📋 概述

基础同步服务 (`base-sync.service.ts`) 提供了订单同步的通用功能框架，包括：
- 订单数据上传到后端
- 错误处理和重试机制
- 进度事件通知
- 批量上传支持

## 🏗️ 架构设计

```
BaseSyncService (抽象类)
├── syncOrderByDate()          # 同步单日订单
├── syncDateRange()            # 同步日期范围订单
├── uploadOrders()             # 批量上传订单（通用）
├── checkLoginStatus()         # 检查登录状态（抽象方法）
├── fetchOrders()              # 获取订单数据（抽象方法）
└── formatOrders()            # 格式化订单数据（抽象方法）
```

## 🔧 核心功能

### 1. 同步流程

```typescript
syncDateRange(startDate, endDate)
  ↓
检查登录状态
  ↓
获取订单数据（子类实现）
  ↓
格式化订单数据（子类实现）
  ↓
批量上传订单（通用方法）
  ↓
返回同步结果
```

### 2. 重试机制

- **最大重试次数**：3次（可配置）
- **重试延迟**：2秒（可配置）
- **错误处理**：每次重试都会记录错误信息

### 3. 批量上传

- **批次大小**：每批500条订单
- **自动分批**：订单数量超过500条时自动分批上传
- **进度通知**：每批上传完成后发送进度事件
- **容错处理**：单批失败不影响其他批次

## 📝 抽象方法说明

子类必须实现以下抽象方法：

### 1. `checkLoginStatus(): Promise<boolean>`

检查平台登录状态。

```typescript
async checkLoginStatus(): Promise<boolean> {
  // 实现登录状态检查逻辑
  // 返回 true 表示已登录，false 表示未登录
}
```

### 2. `fetchOrders(startDate: string, endDate: string): Promise<any[]>`

获取订单数据。子类需要实现：
- 打开订单页面
- 拦截API响应
- 提取订单数据
- 处理分页（如果需要）

```typescript
protected async fetchOrders(startDate: string, endDate: string): Promise<any[]> {
  // 实现订单数据获取逻辑
  // 返回原始订单数据数组
}
```

### 3. `formatOrders(orders: any[], date: string): Promise<any[]>`

格式化订单数据。子类需要实现：
- 将平台特定的订单格式转换为统一格式
- 验证数据完整性
- 处理数据转换错误

```typescript
protected async formatOrders(orders: any[], date: string): Promise<any[]> {
  // 实现订单数据格式化逻辑
  // 返回格式化后的订单数据数组
}
```

## 🎯 使用示例

### 创建子类

```typescript
import { BaseSyncService } from './base-sync.service.js';
import type { IPlaywrightService, IApiClientService, Platform } from '../types.js';

export class MeituanSyncService extends BaseSyncService {
  constructor(
    playwrightService: IPlaywrightService,
    apiClient: IApiClientService
  ) {
    super(playwrightService, apiClient, 'meituan');
  }

  async checkLoginStatus(): Promise<boolean> {
    // 实现美团登录状态检查
  }

  protected async fetchOrders(startDate: string, endDate: string): Promise<any[]> {
    // 实现美团订单数据获取
  }

  protected async formatOrders(orders: any[], date: string): Promise<any[]> {
    // 实现美团订单数据格式化
  }
}
```

### 使用同步服务

```typescript
// 初始化服务
const playwrightService = new PlaywrightService();
const apiClient = new ApiClientService({ baseURL: 'http://localhost:3000', token: 'xxx' });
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

## 📊 事件说明

### status 事件

同步过程中的状态更新。

```typescript
{
  platform: 'eleme' | 'meituan' | 'jd';
  message: string; // 状态消息
}
```

**触发时机：**
- 开始同步
- 检查登录状态
- 获取订单数据
- 上传订单进度
- 同步完成

### error 事件

同步过程中的错误信息。

```typescript
{
  platform: 'eleme' | 'meituan' | 'jd';
  error: string; // 错误消息
}
```

**触发时机：**
- 登录状态检查失败
- 获取订单数据失败
- 上传订单失败
- 重试失败

## 🔄 同步结果格式

```typescript
interface SyncResult {
  success: boolean;           // 是否成功
  message: string;            // 结果消息
  data?: {
    date: string;             // 日期
    orderCount: number;       // 订单总数
    uploadedCount: number;    // 上传成功数
    failedCount?: number;      // 上传失败数
  };
}
```

## ⚙️ 配置选项

### 重试配置

```typescript
// 在子类构造函数中配置
constructor(...) {
  super(...);
  this.maxRetryCount = 5;      // 最大重试次数（默认3）
  this.retryDelay = 3000;      // 重试延迟（默认2000ms）
}
```

### 批量上传配置

批量上传的批次大小在 `uploadOrders` 方法中硬编码为500条。如需修改，可以在子类中重写该方法。

## 🛠️ 工具方法

基础服务提供了以下工具方法供子类使用：

### `delay(ms: number): Promise<void>`

延迟执行。

```typescript
await this.delay(2000); // 延迟2秒
```

### `getPlatformConfig(): PlatformConfig | undefined`

获取平台配置。

```typescript
const config = this.getPlatformConfig();
console.log(config?.loginUrl);
```

### `getContext(headless?: boolean): Promise<BrowserContext>`

获取浏览器上下文。

```typescript
const context = await this.getContext(false); // 显示浏览器
```

### `createPage(headless?: boolean): Promise<Page>`

创建新页面。

```typescript
const page = await this.createPage(false);
```

### `waitForPageLoad(page: Page, timeout?: number): Promise<void>`

等待页面加载完成。

```typescript
await this.waitForPageLoad(page, 30000);
```

### `safeExecute<T>(operation, errorMessage): Promise<T | null>`

安全执行操作，自动处理错误。

```typescript
const result = await this.safeExecute(
  async () => await page.click('button'),
  '点击按钮失败'
);
```

## 📋 实现检查清单

创建子类同步服务时，需要实现：

- [ ] `checkLoginStatus()` - 检查登录状态
- [ ] `fetchOrders()` - 获取订单数据
- [ ] `formatOrders()` - 格式化订单数据
- [ ] 错误处理逻辑
- [ ] 事件通知（使用 `this.emit()`）

## 🎯 下一步

1. ✅ 创建基础同步服务（已完成）
2. ⏭️ 创建美团订单同步服务
3. ⏭️ 创建饿了么订单同步服务
4. ⏭️ 创建京东订单同步服务

---

**创建时间：** 2026-01-19  
**版本：** 1.0.0
