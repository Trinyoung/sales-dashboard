# 饿了么登录状态检验不一致问题分析

## 问题现象

登录页面和同步订单页面的登录状态检验结果不同，甚至同一个页面在不同时间检查的登录状态也不一致。

## 根本原因

### 1. 域名不一致导致 Cookie 隔离

当前系统使用了**三个不同的域名**，导致 Cookie 无法跨域共享：

| 场景         | 域名                                                           | 代码位置                                             |
| ------------ | -------------------------------------------------------------- | ---------------------------------------------------- |
| 登录流程     | `https://melody.shop.ele.me/login`                             | `PlaywrightService.getPlatformConfig()` → `loginUrl` |
| 检查登录状态 | `https://napos-order-pc.faas.ele.me/`                          | `PlaywrightService.getPlatformConfig()` → `orderUrl` |
| 同步订单     | `https://melody.shop.ele.me/app/shop/{shopId}/order__querying` | `ElemeSyncService.fetchOrdersWithConfig()`           |

**问题分析：**

```
饿了么平台域名结构：
├── melody.shop.ele.me        ← 新版商家后台（登录 + 订单同步）
└── napos-order-pc.faas.ele.me  ← 旧版订单管理页面（仅用于检查登录状态）
```

### 2. Cookie 的域名作用域限制

Cookie 有严格的域名作用域规则：

```typescript
// 示例：登录后可能获得的 Cookie
{
  name: 'USERID',
  value: 'xxx',
  domain: '.shop.ele.me',      // ✅ 只对 *.shop.ele.me 生效
  // 或
  domain: 'melody.shop.ele.me', // ❌ 只对 melody.shop.ele.me 生效
}
```

**Cookie 访问规则：**

- 如果 Cookie 的 `domain` 是 `.shop.ele.me`：
  - ✅ `melody.shop.ele.me` 可以访问
  - ❌ `napos-order-pc.faas.ele.me` **无法访问**（不在 .shop.ele.me 域下）

- 如果 Cookie 的 `domain` 是 `melody.shop.ele.me`：
  - ✅ `melody.shop.ele.me` 可以访问
  - ❌ `napos-order-pc.faas.ele.me` **无法访问**

### 3. 当前登录状态检查逻辑

```typescript
// ElemeLoginService.checkLoginStatus()
async checkLoginStatus(platform: Platform): Promise<boolean> {
  const context = await this.playwrightService.getContext(platform, true);
  const page = await context.newPage();

  // ⚠️ 问题：访问的是 napos-order-pc.faas.ele.me
  await page.goto(config.orderUrl, {  // orderUrl = 'https://napos-order-pc.faas.ele.me/'
    waitUntil: 'domcontentloaded',
    timeout: 15000,
  });

  // 检查 Cookie
  const allCookies = await context.cookies();
  const keyCookies = ['USERID', 'SID', 'ELEME_KEY', 'ubt_ssid', 'track_id', '_tb_token_', 'cookie2'];
  const foundCookies = allCookies.filter((c) => keyCookies.includes(c.name));

  // ❌ 可能找不到 Cookie，因为：
  // 1. Cookie 设置在 melody.shop.ele.me 域下
  // 2. 当前访问的是 napos-order-pc.faas.ele.me
  // 3. 跨域无法共享 Cookie
}
```

### 4. 同步订单的登录状态检查逻辑

```typescript
// ElemeSyncService.fetchOrdersWithConfig()
private async fetchOrdersWithConfig(...): Promise<any[] | null> {
  // ✅ 正确：访问的是 melody.shop.ele.me
  const orderPageUrl = `https://melody.shop.ele.me/app/shop/${orderConfig.shopId}/order__querying`;
  await page.goto(orderPageUrl, {
    waitUntil: 'domcontentloaded',
    timeout: 10000
  });

  // 检查登录状态
  const loginCheck = await page.evaluate(() => {
    const cookies = document.cookie;
    return {
      hasCookies:
        cookies.includes('USERID') ||
        cookies.includes('SID') ||
        cookies.includes('ELEME_KEY'),
      notInLoginPage: !url.includes('/login'),
    };
  });

  // ✅ 能找到 Cookie，因为域名一致
}
```

### 5. 为什么同一个页面不同时间登录状态不同

**原因一：Cookie 过期**

```typescript
// Cookie 有过期时间
{
  name: 'SID',
  expires: 1738281234,  // Unix 时间戳
  // 过期后，同一个页面访问时找不到此 Cookie
}
```

**原因二：Session Cookie vs Persistent Cookie**

```typescript
// Session Cookie（关闭浏览器即失效）
{
  name: 'track_id',
  expires: undefined,  // Session Cookie
}

// Persistent Cookie（有明确过期时间）
{
  name: 'USERID',
  expires: 1738281234,  // 30天后过期
}
```

**原因三：风控 token 时效性**

- 请求头中的 `bx-et` 是风控 token，有效期很短（几分钟到几小时）
- 该 token 可能存储在 Cookie、LocalStorage 或动态生成
- 过期后需要重新获取

**原因四：页面重定向**

```typescript
// 访问订单页面时：
1. 如果登录有效 → 停留在订单页面
2. 如果登录过期 → 重定向到登录页面
3. 如果部分 Cookie 过期 → 可能停留在订单页面但功能受限

// 检查登录状态的逻辑：
const isLoginPage = currentUrl.includes('/login');
// ⚠️ 问题：重定向是异步的，可能在检查前未完成
```

## 问题影响

### 场景 1：登录成功后立即检查

```
1. 用户在 melody.shop.ele.me/login 登录 ✅
2. Cookie 保存在 melody.shop.ele.me 域下 ✅
3. 调用 checkLoginStatus() 访问 napos-order-pc.faas.ele.me ❌
4. 找不到 Cookie → 返回"未登录" ❌
```

### 场景 2：同步订单成功但检查显示未登录

```
1. 同步订单访问 melody.shop.ele.me/app/shop/.../order__querying ✅
2. 能读取 Cookie，同步成功 ✅
3. 用户点击"检查登录状态"按钮 → 访问 napos-order-pc.faas.ele.me ❌
4. 找不到 Cookie → 显示"未登录" ❌
```

### 场景 3：时间导致的不一致

```
T0: 登录成功，Cookie 有效期 30 分钟
T1 (5分钟后): 检查登录状态 → "已登录" ✅
T2 (35分钟后): Cookie 过期
T3 (40分钟后): 检查登录状态 → "未登录" ❌
```

## 解决方案

### 方案 1：统一使用 melody.shop.ele.me 域名（推荐）

**修改 PlaywrightService 配置：**

```typescript
// playwright.service.ts
eleme: {
  name: 'eleme',
  loginUrl: 'https://melody.shop.ele.me/login',
  orderUrl: 'https://melody.shop.ele.me/',  // ✅ 改为 melody 域名
  // 或者更精确地指向订单页（需要 shopId）
  // orderUrl: 'https://melody.shop.ele.me/app/shop/{shopId}/order__querying',
  userDataDir: 'eleme',
}
```

**优点：**

- Cookie 域名一致，登录状态检查准确
- 与同步订单逻辑保持一致
- 符合饿了么新版商家后台的访问方式

**缺点：**

- orderUrl 需要动态拼接 shopId
- 需要从 Cookie 或配置中获取 shopId

### 方案 2：检查登录状态时先访问 melody 域名

**修改 checkLoginStatus 逻辑：**

```typescript
async checkLoginStatus(platform: Platform): Promise<boolean> {
  const context = await this.playwrightService.getContext(platform, true);
  const page = await context.newPage();

  // ✅ 先访问 melody 域名以加载正确的 Cookie
  await page.goto('https://melody.shop.ele.me/', {
    waitUntil: 'domcontentloaded',
    timeout: 15000,
  });

  await page.waitForTimeout(2000);

  // 检查 Cookie 和页面状态
  const allCookies = await context.cookies();
  // ... 后续逻辑
}
```

### 方案 3：检查多个域名的 Cookie

```typescript
async checkLoginStatus(platform: Platform): Promise<boolean> {
  const context = await this.playwrightService.getContext(platform, true);

  // 检查所有饿了么相关域名的 Cookie
  const domains = [
    'https://melody.shop.ele.me/',
    'https://napos-order-pc.faas.ele.me/',
  ];

  for (const domain of domains) {
    const page = await context.newPage();
    await page.goto(domain, { waitUntil: 'domcontentloaded', timeout: 10000 });
    const cookies = await context.cookies();
    await page.close();

    const hasLoginCookie = cookies.some(c =>
      ['USERID', 'SID', 'ELEME_KEY'].includes(c.name)
    );

    if (hasLoginCookie) {
      return true;  // 任一域名有登录 Cookie 即视为已登录
    }
  }

  return false;
}
```

## 推荐方案

**采用方案 1 + 方案 2 的组合：**

1. **修改配置**：将 `orderUrl` 改为 `https://melody.shop.ele.me/`
2. **动态获取 shopId**：
   - 优先从 Cookie 中提取
   - 其次从配置文件（eleme-config.json）中读取
   - 如需访问具体订单页，动态拼接 shopId

3. **统一登录状态检查逻辑**：

   ```typescript
   // 检查登录状态时访问 melody 域名
   await page.goto('https://melody.shop.ele.me/', {
     waitUntil: 'domcontentloaded',
     timeout: 15000,
   });
   ```

4. **增加日志**：记录 Cookie 的域名信息，便于调试
   ```typescript
   foundCookies.forEach(c => {
     console.log(
       `Cookie: ${c.name}, Domain: ${c.domain}, Expires: ${c.expires ? new Date(c.expires * 1000) : 'Session'}`
     );
   });
   ```

## 验证方法

执行以下步骤验证修复效果：

1. **清空数据**：删除 `userData/playwright-data/eleme` 目录
2. **重新登录**：在 melody.shop.ele.me/login 登录
3. **检查 Cookie**：
   ```javascript
   // 在浏览器控制台
   document.cookie.split(';').forEach(c => console.log(c.trim()));
   ```
4. **检查登录状态**：调用 `checkLoginStatus('eleme')`
5. **同步订单**：执行订单同步
6. **再次检查**：确认两次结果一致

## 总结

饿了么登录状态检验不一致的核心原因是：

1. **域名不一致**：登录在 `melody.shop.ele.me`，检查状态在 `napos-order-pc.faas.ele.me`
2. **Cookie 隔离**：不同子域名的 Cookie 无法共享
3. **时间差异**：Cookie 过期、Session 失效、风控 token 时效性

**解决思路**：统一使用 `melody.shop.ele.me` 域名进行所有操作（登录、检查、同步）。
