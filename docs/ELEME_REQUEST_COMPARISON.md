# 饿了么订单接口请求对比

## 📊 Postman 请求 vs 我们的实现

### 完整对比表

| 字段                         | Postman 实际请求                          | 原实现               | 新实现（已修复）            | 来源/生成方式            |
| ---------------------------- | ----------------------------------------- | -------------------- | --------------------------- | ------------------------ | ------------- | ----------- |
| **请求头**                   |
| `authority`                  | `app-api.shop.ele.me`                     | ✅ 相同              | ✅ 相同                     | 固定值                   |
| `accept`                     | `application/json, text/plain, */*`       | ❌ 缺失              | ✅ 已添加                   | 固定值                   |
| **`bx-et`**                  | `e92JbJxou...`                            | ❌ **缺失**          | ✅ **已添加**（从页面提取） | localStorage/Cookie      |
| `x-shard`                    | `shopid=527005321`                        | ✅ 相同              | ✅ 相同                     | 配置 `shopId`            |
| `x-eleme-requestid`          | `UUID                                     | 时间戳`              | ✅ 相同                     | ✅ 相同                  | `randomUUID() | Date.now()` |
| `user-agent`                 | `Rajax/1 PC/1 Windows/10.0_x64...`        | ✅ 相同              | ✅ 相同                     | 固定值                   |
| `content-type`               | `application/json;charset=UTF-8`          | ✅ 相同              | ✅ 相同                     | 固定值                   |
| `origin`                     | `https://melody.shop.ele.me`              | ❌ `napos-order-pc`  | ✅ **已修正**               | 固定值                   |
| `referer`                    | `melody.shop.ele.me/app/query?shopId=...` | ❌ `napos-order-pc/` | ✅ **已修正**               | 动态拼接                 |
| `sec-fetch-*`                | 浏览器自动                                | ❌ 缺失              | ✅ 已添加                   | 固定值                   |
| `accept-language`            | `zh-CN`                                   | ❌ 缺失              | ✅ 已添加                   | 固定值                   |
| `cookie`                     | 自动携带                                  | ✅ 从上下文提取      | ✅ 从上下文提取             | Cookie 上下文            |
| **请求体**                   |
| `service`                    | `OrderWebService`                         | ✅ 相同              | ✅ 相同                     | 固定值                   |
| `method`                     | `queryAllOrders`                          | ✅ 相同              | ✅ 相同                     | 固定值                   |
| `params.shopId`              | `527005321`                               | ✅ 相同              | ✅ 相同                     | 配置 `shopId`            |
| `params.condition.offset`    | `0`                                       | ✅ 相同              | ✅ 相同                     | 固定值                   |
| `params.condition.limit`     | `20`                                      | ⚠️ `1000`            | ⚠️ `1000`                   | 可配置（文档建议 1000+） |
| `params.condition.beginTime` | `2026-01-29T00:00:00`                     | ✅ 相同              | ✅ 相同                     | 参数 `startDate`         |
| `params.condition.endTime`   | `2026-01-30T23:59:59`                     | ✅ 相同              | ✅ 相同                     | 参数 `endDate`           |
| `params.allOrderQueryType`   | `ALL`                                     | ✅ 相同              | ✅ 相同                     | 固定值                   |
| `id`                         | `UUID                                     | 时间戳`              | ✅ 相同                     | ✅ 相同                  | `randomUUID() | Date.now()` |
| `metas.appVersion`           | `1.0.0`                                   | ✅ 相同              | ✅ 相同                     | 固定值                   |
| `metas.appName`              | `melody`                                  | ✅ 相同              | ✅ 相同                     | 固定值                   |
| **`metas.ksid`**             | `NTE0OWM...`                              | ✅ 从 Cookie 提取    | ✅ 从 Cookie 提取           | Cookie `ksid`            |
| `metas.shopId`               | `527005321`                               | ✅ 相同              | ✅ 相同                     | 配置 `shopId`            |
| `ncp`                        | `2.0.0`                                   | ✅ 相同              | ✅ 相同                     | 固定值                   |

---

## 🔑 关键改进点

### 1. ✅ 添加 `bx-et` 风控 token

**最重要的修复！** 这是饿了么的风控机制，缺失会导致接口调用失败。

**提取逻辑**：

```typescript
// 1. 尝试从页面 window 对象
window.bxEt || window._bx_et;

// 2. 尝试从 localStorage
localStorage.getItem('bx-et');
localStorage.getItem('bx_et');

// 3. 尝试从 sessionStorage
sessionStorage.getItem('bx-et');
sessionStorage.getItem('bx_et');
```

**调试日志**：

- ✅ `找到 BX 风控相关 Cookie` - 列出所有 bx 相关 Cookie
- ✅ `从页面提取到 bx-et` - 成功提取
- ⚠️ `未从页面提取到 bx-et` - 需要检查登录状态

### 2. ✅ 修正 `origin` 和 `referer`

| 字段      | 原值                                  | 新值                                                   |
| --------- | ------------------------------------- | ------------------------------------------------------ |
| `origin`  | `https://napos-order-pc.faas.ele.me`  | `https://melody.shop.ele.me`                           |
| `referer` | `https://napos-order-pc.faas.ele.me/` | `https://melody.shop.ele.me/app/query?shopId={shopId}` |

**原因**：Postman 请求显示实际使用的是 `melody.shop.ele.me` 域名。

### 3. ✅ 添加浏览器安全头

```typescript
'sec-fetch-site': 'same-site'
'sec-fetch-mode': 'cors'
'sec-fetch-dest': 'empty'
'accept-language': 'zh-CN'
```

这些是现代浏览器自动添加的安全相关头，有助于接口通过风控检查。

---

## 🔍 Cookie 到请求的映射关系

### 从 Cookie 提取并放入请求的字段

| Cookie 名称  | 在请求中的位置             | 提取方式                    |
| ------------ | -------------------------- | --------------------------- |
| `USERID`     | `cookie` 头                | 直接拼接                    |
| `SID`        | `cookie` 头                | 直接拼接                    |
| `ELEME_KEY`  | `cookie` 头                | 直接拼接                    |
| `ksid`       | `cookie` 头 + `metas.ksid` | 直接拼接 + 单独提取         |
| `ubt_ssid`   | `cookie` 头                | 直接拼接                    |
| `track_id`   | `cookie` 头                | 直接拼接                    |
| `_tb_token_` | `cookie` 头                | 直接拼接                    |
| `cookie2`    | `cookie` 头                | 直接拼接                    |
| （bx 相关）  | `bx-et` 头                 | 从 localStorage/Cookie 提取 |

**重要说明**：

- ✅ `ksid` 既要在 `cookie` 头中，又要单独放入 `metas.ksid`
- ✅ 其他 Cookie 只需要在 `cookie` 头中
- ✅ `bx-et` 不是 Cookie，而是单独的请求头，需要从页面中提取

---

## 🐛 调试输出

运行订单同步时，会看到以下关键日志：

### 成功情况

```
[ElemeSyncService] 饿了么 Cookie 列表: USERID, SID, ELEME_KEY, ksid, ubt_ssid, ...
[ElemeSyncService] 🔍 找到 BX 风控相关 Cookie:
   - bx_ua: MDAwMDA...
   - _m_h5_tk: abc123...
[ElemeSyncService] ✅ 从页面提取到 bx-et: e92JbJxou...
[ElemeSyncService] ✅ 已添加 bx-et 到请求头
[ElemeSyncService] 请求头: {
  "authority": "app-api.shop.ele.me",
  "bx-et": "e92JbJxou...",
  "x-shard": "shopid=527005321",
  ...
}
```

### 失败情况（缺少 bx-et）

```
[ElemeSyncService] ⚠️ 未找到 BX 风控相关 Cookie
[ElemeSyncService] ⚠️ 未从页面提取到 bx-et，接口可能失败（风控）
[ElemeSyncService] ⚠️ 未添加 bx-et，接口可能被风控拦截
```

**解决方案**：

1. 确保已完成饿了么登录
2. 登录后等待几秒，让风控 SDK 初始化
3. 重新运行同步

---

## ✅ 测试清单

### 测试 1：检查 Cookie

```javascript
window.electron.playwright.checkPlatformCookies('eleme').then(result => {
  console.log('Cookie 数量:', result.platformCookies?.length);
  console.log('关键 Cookie:', result.keyCheck);
});
```

### 测试 2：运行订单同步

观察日志中的：

- ✅ `找到 BX 风控相关 Cookie`
- ✅ `从页面提取到 bx-et`
- ✅ `已添加 bx-et 到请求头`
- ✅ `接口响应状态: 200 OK`

### 测试 3：对比请求头

如果仍然失败，复制日志中的「请求头」，与 Postman 请求对比，找出差异。

---

## 📝 总结

### 修复的问题

1. ✅ **添加 `bx-et` 风控 token**（最关键）
2. ✅ 修正 `origin` 和 `referer`
3. ✅ 添加浏览器安全头
4. ✅ 添加详细的调试日志

### 仍然保留的差异

- `limit`: Postman 用 20，我们用 1000（文档建议，一次性获取更多数据）

### 下一步

重新启动应用后：

1. 先运行 `checkPlatformCookies('eleme')` 确认 Cookie 存在
2. 运行订单同步，观察是否成功提取 `bx-et`
3. 如果成功提取 `bx-et`，接口调用应该能成功
4. 如果未能提取 `bx-et`，会自动回退到页面拦截方式
