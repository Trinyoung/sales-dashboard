# 环境配置说明

## 浏览器显示模式

系统会根据运行环境自动控制浏览器窗口的显示：

### 开发/测试环境

- **浏览器窗口：显示**（`headless: false`）
- **适用场景**：开发调试、测试验证
- **判断条件**：`NODE_ENV !== 'production'`

### 生产环境

- **浏览器窗口：隐藏**（`headless: true`）
- **适用场景**：正式部署、后台运行
- **判断条件**：`NODE_ENV === 'production'`

## 环境变量控制

### 自动判断（推荐）

系统会根据 `NODE_ENV` 自动判断：

- `NODE_ENV=development` 或 `NODE_ENV=test` → 显示浏览器窗口
- `NODE_ENV=production` → 隐藏浏览器窗口

### 手动覆盖

如果需要手动控制，可以设置环境变量：

```bash
# 强制使用 headless 模式（隐藏浏览器）
PLAYWRIGHT_HEADLESS=true npm run dev

# 强制显示浏览器窗口
PLAYWRIGHT_HEADLESS=false npm run build
```

## 代码中的使用

### 登录流程

登录时，系统会根据环境自动判断是否显示浏览器：

```typescript
// 自动根据环境判断（开发/测试显示，生产隐藏）
const context = await playwrightService.getContext(platform);
```

### 订单同步

订单同步时，默认使用 headless 模式（不显示浏览器），但可以通过参数覆盖：

```typescript
// 使用默认模式（根据环境判断）
const context = await syncService.getContext();

// 强制显示浏览器（用于调试）
const context = await syncService.getContext(false);

// 强制隐藏浏览器
const context = await syncService.getContext(true);
```

### 登录状态检查

登录状态检查始终使用 headless 模式（不显示浏览器窗口）：

```typescript
// 始终使用 headless 模式
const context = await playwrightService.getContext(platform, true);
```

## 环境变量设置

### 开发环境

```bash
# .env.development
NODE_ENV=development
```

### 生产环境

```bash
# .env.production
NODE_ENV=production
```

### 测试环境

```bash
# .env.test
NODE_ENV=test
```

## 注意事项

1. **登录流程**：在开发/测试环境中，浏览器窗口会显示，方便调试和测试
2. **订单同步**：默认使用 headless 模式，避免干扰用户操作
3. **登录状态检查**：始终使用 headless 模式，快速检查登录状态
4. **环境变量优先级**：`PLAYWRIGHT_HEADLESS` > `NODE_ENV`
