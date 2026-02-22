# 饿了么 `bx-et` 风控分析

## 问题发现

用户提供的 Postman 请求包含一个关键的 `bx-et` 请求头：

```
bx-et: e92JbJxouZbolX8ZiTCcx_WYueImJ8EPDzr6K20kOrUYky3nr4q7JXaaWDcSKaPv9y4pEXsz-pFYoP354vD3kvZgWDxlIsqz4vkCSGXGIYrzNNG1DOYi7MHZdNbGIqPTRlx4qTDvSi6wd_O6XdeTw06toh2HNxJ7eFAzD1JBpZmvS2BZkp9Il0hJZugvdp2A4IygBngJ7VnHwJjvTB5S0Do1bhgcTOZEDVjSNBREtmoxSiIvTBlS0m3GVLOeTXmV.
```

**特点**：

- 长字符串，base64 编码风格
- 用户提到有**时效性**
- 我们当前的实现中**缺少这个字段**

## 可能来源

### 方案 1: Cookie 中获取

`bx-et` 可能对应某个 Cookie，常见名称：

- `bx-ua` / `bx-v`
- `_m_h5_tk` / `_m_h5_tk_enc`
- `ECSCP_*` 系列
- 其他风控相关 Cookie

### 方案 2: localStorage/sessionStorage

风控 SDK 可能将 token 存储在浏览器存储中：

```javascript
localStorage.getItem('bx-et');
sessionStorage.getItem('bx-token');
```

### 方案 3: 动态生成

通过饿了么前端 SDK 动态计算生成：

- 可能依赖设备指纹、时间戳、请求参数等
- 需要加载饿了么的 JS SDK

## 解决方案

### 短期方案：使用页面拦截（当前实现）

✅ 优势：

- 浏览器自动处理所有风控逻辑
- 自动携带 `bx-et` 等风控字段
- 无需逆向分析风控算法

❌ 劣势：

- 需要打开浏览器窗口
- 性能较低

### 长期方案：提取风控 token

需要在登录后从浏览器上下文中提取：

1. 检查所有 Cookie，找到 `bx-et` 相关的 Cookie
2. 检查 localStorage/sessionStorage
3. 如果是动态生成，需要在页面中执行 JS 提取

## 立即行动

1. ✅ 保持页面拦截方式作为主要方案
2. 🔍 添加调试逻辑，在登录后打印所有 Cookie 和 Storage
3. 📝 分析找到 `bx-et` 的来源
4. 🔧 如果找到来源，更新直接请求方式以包含该字段

## Postman vs 我们的实现对比

| 字段                | Postman                                   | 我们的实现                    | 来源                | 状态      |
| ------------------- | ----------------------------------------- | ----------------------------- | ------------------- | --------- |
| `authority`         | `app-api.shop.ele.me`                     | `app-api.shop.ele.me`         | 固定                | ✅        |
| `bx-et`             | 长字符串                                  | ❌ **缺失**                   | Cookie/Storage/动态 | ❌        |
| `x-shard`           | `shopid=527005321`                        | `shopid=527005321`            | 配置                | ✅        |
| `x-eleme-requestid` | UUID\|时间戳                              | UUID\|时间戳                  | 客户端生成          | ✅        |
| `user-agent`        | Rajax/1 PC/1...                           | Rajax/1 PC/1...               | 固定                | ✅        |
| `origin`            | `melody.shop.ele.me`                      | `napos-order-pc.faas.ele.me`  | 固定                | ⚠️ 不一致 |
| `referer`           | `melody.shop.ele.me/app/query?shopId=...` | `napos-order-pc.faas.ele.me/` | 固定                | ⚠️ 不一致 |
| `cookie`            | (自动)                                    | 从上下文提取                  | Cookie              | ✅        |
| `metas.ksid`        | 从 Cookie                                 | 从 Cookie                     | Cookie `ksid`       | ✅        |

## 关键 Cookie 映射

根据 PLATFORM_CONFIGURATION.md 和实际请求：

| Cookie 名称 | 作用                | 在请求中的位置           |
| ----------- | ------------------- | ------------------------ |
| `USERID`    | 用户 ID             | Cookie 头                |
| `SID`       | 会话 ID             | Cookie 头                |
| `ELEME_KEY` | 密钥                | Cookie 头                |
| `ksid`      | 会话标识            | Cookie 头 + `metas.ksid` |
| `ubt_ssid`  | 埋点会话            | Cookie 头                |
| `_m_h5_tk*` | 可能与 `bx-et` 相关 | 待确认                   |

## 建议

### 当前订单同步失败的可能原因

1. ❌ **缺少 `bx-et` 风控头** - 最可能
2. ⚠️ `origin`/`referer` 不匹配
3. ⚠️ Cookie 缺失或过期

### 立即测试

在直接请求中添加 `bx-et` 的调试逻辑：

```typescript
// 1. 先尝试从所有 Cookie 中找 bx 相关的
const bxCookies = cookies.filter(
  c => c.name.toLowerCase().includes('bx') || c.name.includes('_m_h5_tk')
);
console.log('BX 相关 Cookie:', bxCookies);

// 2. 尝试从页面中提取
const page = await context.newPage();
await page.goto('https://melody.shop.ele.me/');
const bxEt = await page.evaluate(() => {
  return (
    localStorage.getItem('bx-et') ||
    sessionStorage.getItem('bx-et') ||
    window.bxEt || // 可能挂在 window 对象上
    null
  );
});
console.log('从页面提取的 bx-et:', bxEt);
```

### 临时解决方案

**优先使用页面拦截方式**（已实现），因为：

- ✅ 浏览器自动处理所有风控
- ✅ 自动携带 `bx-et`
- ✅ 稳定可靠

**直接请求方式作为优化**（需要完善 `bx-et` 提取）：

- 仅在能正确获取 `bx-et` 时启用
- 否则回退到页面拦截方式
