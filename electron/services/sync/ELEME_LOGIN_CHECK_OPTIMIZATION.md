# 饿了么登录状态检查优化方案

## 问题现象

```
错误: 检查登录状态失败: page.goto: Timeout 15000ms exceeded.
Call log: - navigating to "https://melody.shop.ele.me/", waiting until "domcontentloaded"
```

## 问题原因

### 1. 直接访问 `https://melody.shop.ele.me/` 超时

**原因分析：**

饿了么的首页 URL 结构需要 **shopId** 才能正常访问：

```
完整首页: https://melody.shop.ele.me/app/shop/{shopId}/dashboard
订单页面: https://melody.shop.ele.me/app/shop/{shopId}/order__querying
```

直接访问根路径 `https://melody.shop.ele.me/` 时：

- ❌ 页面需要重定向到包含 shopId 的 URL
- ❌ 如果没有 shopId，页面会一直加载或超时
- ❌ 即使有 Cookie，也无法正常加载首页

### 2. 为什么之前用 `napos-order-pc.faas.ele.me` 不超时？

旧配置使用的是：`https://napos-order-pc.faas.ele.me/`

这是饿了么的**旧版订单管理后台**，特点：

- ✅ 不需要 shopId 参数
- ✅ 页面轻量，加载快
- ❌ 但与登录域名不一致（`napos-order-pc.faas.ele.me` vs `melody.shop.ele.me`）
- ❌ 导致 Cookie 隔离，无法准确检查登录状态

## 解决方案

### 方案对比

| 方案              | 访问 URL                                   | 优点                                  | 缺点                         |
| ----------------- | ------------------------------------------ | ------------------------------------- | ---------------------------- |
| **方案1（采用）** | `melody.shop.ele.me/login`                 | 轻量、不需要 shopId、已登录会自动跳转 | 需要等待跳转                 |
| 方案2             | 只检查 Cookie，不访问页面                  | 最快                                  | 无法判断 Cookie 是否真正有效 |
| 方案3             | `melody.shop.ele.me/app/shop/{shopId}/...` | 准确                                  | 需要先获取 shopId            |
| 方案4（旧）       | `napos-order-pc.faas.ele.me/`              | 轻量                                  | Cookie 域名不一致            |

### 最终方案：访问登录页面

**核心思路：**

访问登录页面 `https://melody.shop.ele.me/login`，利用饿了么的**自动跳转机制**：

```
┌─────────────────────────────────────────────────────────┐
│  访问 https://melody.shop.ele.me/login                   │
└──────────────────────┬──────────────────────────────────┘
                       │
                       ▼
              检查登录状态（服务端）
                       │
           ┌───────────┴───────────┐
           │                       │
         已登录                  未登录
           │                       │
           ▼                       ▼
    自动跳转到首页           停留在登录页面
    (melody.../dashboard)    (melody.../login)
           │                       │
           ▼                       ▼
    检测到 URL 已改变         检测到 URL 未改变
    + 有关键 Cookie          + 无关键 Cookie
           │                       │
           ▼                       ▼
      返回 true ✅             返回 false ❌
```

**优点：**

1. ✅ **不需要 shopId**：登录页面不需要任何参数
2. ✅ **加载快**：登录页面轻量，不会超时
3. ✅ **域名一致**：`melody.shop.ele.me` 与登录和同步订单保持一致
4. ✅ **自动判断**：通过 URL 跳转自动判断登录状态
5. ✅ **双重验证**：同时检查 Cookie 和 URL，更准确

## 实现细节

### 修改配置

```typescript
// playwright.service.ts
eleme: {
  name: 'eleme',
  loginUrl: 'https://melody.shop.ele.me/login',
  orderUrl: 'https://melody.shop.ele.me/login',  // ✅ 改为登录页
  userDataDir: 'eleme',
}
```

### 优化检查逻辑

```typescript
// eleme-login.service.ts - checkLoginStatus()

// 1. 访问登录页面
await page.goto(config.loginUrl, {
  // https://melody.shop.ele.me/login
  waitUntil: 'domcontentloaded',
  timeout: 15000,
});

// 2. 等待可能的自动跳转
await page.waitForTimeout(3000);

// 3. 检查当前 URL
const currentUrl = page.url();
const isLoginPage = currentUrl.includes('/login');

// 4. 判断登录状态
if (hasLoginCookie && !isLoginPage) {
  // ✅ 有 Cookie 且已跳转离开登录页 → 已登录
  return true;
} else if (hasLoginCookie && isLoginPage) {
  // ⚠️ 有 Cookie 但仍在登录页 → Cookie 可能过期
  // 给一次机会：再等 2 秒看是否会跳转
  await page.waitForTimeout(2000);
  const newUrl = page.url();
  return !newUrl.includes('/login');
} else {
  // ❌ 没有 Cookie 或在登录页 → 未登录
  return false;
}
```

### 关键改进点

#### 1. 增加跳转等待时间

```typescript
// 第一次等待：给页面加载和初始化时间
await page.waitForTimeout(3000); // 从 2000ms 增加到 3000ms

// 第二次等待（如果需要）：给跳转更多时间
if (hasLoginCookie && isLoginPage) {
  await page.waitForTimeout(2000); // 额外等待 2 秒
}
```

**原因：**

- 饿了么的自动跳转可能需要 2-5 秒
- 页面需要先加载 JavaScript
- JavaScript 再检查登录状态
- 最后执行跳转

#### 2. 详细的日志输出

```typescript
console.log(`[${platform}] 访问登录页面检查登录状态: ${config.loginUrl}`);
console.log(`[${platform}] 当前页面 URL: ${currentUrl}`);
console.log(
  `[${platform}] ✓ 登录状态：已登录（有关键 Cookie 且访问登录页自动跳转）`
);
console.log(
  `[${platform}] ⚠️ Cookie 未过期但仍在登录页，等待 2 秒后重新检查...`
);
```

#### 3. 过期 Cookie 检测

```typescript
const expiredCookies = foundCookies.filter(c => {
  if (!c.expires) return false; // Session Cookie 不会过期
  return c.expires * 1000 < Date.now(); // Unix 时间戳转毫秒
});

if (expiredCookies.length > 0) {
  console.log(`[${platform}] ✗ 发现过期 Cookie:`);
  expiredCookies.forEach(c => {
    console.log(
      `  - ${c.name} (过期时间: ${new Date(c.expires! * 1000).toLocaleString()})`
    );
  });
}
```

## 测试验证

### 测试场景

#### 场景 1：已登录状态

**操作：**

1. 用户已在 `melody.shop.ele.me/login` 登录
2. 点击"检查登录状态"按钮

**预期结果：**

```
[eleme] 访问登录页面检查登录状态: https://melody.shop.ele.me/login
[eleme] 当前页面 URL: https://melody.shop.ele.me/app/shop/527005321/dashboard
[eleme] ✓ 找到关键登录 Cookie:
  - USERID (域名: .shop.ele.me, HttpOnly: true, 过期时间: 2026-02-28...)
  - SID (域名: .shop.ele.me, HttpOnly: true, 过期时间: 2026-02-28...)
[eleme] ✓ 登录状态：已登录（有关键 Cookie 且访问登录页自动跳转）
```

✅ 返回：`true`

#### 场景 2：未登录状态

**操作：**

1. 用户未登录或已退出登录
2. 点击"检查登录状态"按钮

**预期结果：**

```
[eleme] 访问登录页面检查登录状态: https://melody.shop.ele.me/login
[eleme] 当前页面 URL: https://melody.shop.ele.me/login
[eleme] ✗ 未找到关键登录 Cookie (USERID, SID, ELEME_KEY, ...)
[eleme] ✗ 登录状态：未登录（没有关键 Cookie 且在登录页）
```

❌ 返回：`false`

#### 场景 3：Cookie 过期

**操作：**

1. 用户之前登录过，但 Cookie 已过期
2. 点击"检查登录状态"按钮

**预期结果：**

```
[eleme] 访问登录页面检查登录状态: https://melody.shop.ele.me/login
[eleme] 当前页面 URL: https://melody.shop.ele.me/login
[eleme] ⚠️ 登录状态：有 Cookie 但访问登录页未跳转，Cookie 可能已过期
[eleme] ✗ 发现过期 Cookie:
  - USERID (过期时间: 2026-01-15 10:30:00)
[eleme] ✗ 仍在登录页，Cookie 可能无效，判定为未登录
[eleme] 登录状态检查失败，cookies 可能已过期，将删除无效的数据目录
```

❌ 返回：`false`

#### 场景 4：跳转延迟（边界情况）

**操作：**

1. 用户已登录，但网络较慢导致跳转延迟
2. 点击"检查登录状态"按钮

**预期结果：**

```
[eleme] 访问登录页面检查登录状态: https://melody.shop.ele.me/login
[eleme] 当前页面 URL: https://melody.shop.ele.me/login
[eleme] ⚠️ 登录状态：有 Cookie 但访问登录页未跳转，Cookie 可能已过期
[eleme] ⚠️ Cookie 未过期但仍在登录页，等待 2 秒后重新检查...
[eleme] ✓ 页面已跳转到: https://melody.shop.ele.me/app/shop/527005321/dashboard，判定为已登录
```

✅ 返回：`true`

## 常见问题

### Q1: 为什么不直接检查 Cookie，而要访问页面？

**A:** 只检查 Cookie 存在性不够准确：

- Cookie 可能已过期但未从浏览器中清除
- Cookie 可能被服务端标记为无效
- Cookie 可能缺少必要的字段（如 shopId、ksid）
- 访问页面可以验证 Cookie 是否真正有效

### Q2: 如果跳转需要超过 5 秒怎么办？

**A:** 可以增加等待时间或使用更智能的等待策略：

```typescript
// 方案1：增加固定等待时间
await page.waitForTimeout(5000);

// 方案2：使用 Playwright 的智能等待（推荐）
await page.waitForURL(url => !url.includes('/login'), {
  timeout: 10000,
  waitUntil: 'domcontentloaded',
});
```

### Q3: 如果登录页本身加载失败怎么办？

**A:** 代码已有 try-catch 处理：

```typescript
try {
  await page.goto(config.loginUrl, {
    waitUntil: 'domcontentloaded',
    timeout: 15000,
  });
} catch (error) {
  // 捕获超时错误，返回 false
  return false;
}
```

### Q4: 这个方案会影响同步订单吗？

**A:** 不会。检查登录状态和同步订单是独立的：

- **检查登录状态**：访问 `melody.shop.ele.me/login`
- **同步订单**：访问 `melody.shop.ele.me/app/shop/{shopId}/order__querying`

两者使用相同的 Cookie 上下文，但访问不同的页面。

## 总结

### 问题根源

- 直接访问 `https://melody.shop.ele.me/` 需要 shopId，导致超时

### 解决方案

- 改为访问 `https://melody.shop.ele.me/login`（登录页面）
- 利用自动跳转机制判断登录状态
- 增加等待时间和二次检查机制

### 优势

1. ✅ 不再超时（登录页面轻量）
2. ✅ 域名一致（Cookie 可用）
3. ✅ 不需要 shopId（简化流程）
4. ✅ 准确性高（双重验证：Cookie + URL）
5. ✅ 智能重试（处理跳转延迟）

### 验证方法

重启应用后测试以下场景：

1. 未登录 → 检查登录状态 → 应显示"未登录"
2. 登录成功 → 检查登录状态 → 应显示"已登录"
3. 登录成功 → 同步订单 → 应成功获取订单
4. 关闭应用等待 Cookie 过期 → 检查登录状态 → 应显示"未登录"
