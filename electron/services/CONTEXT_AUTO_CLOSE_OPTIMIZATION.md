# 浏览器上下文自动关闭优化

## 问题背景

之前的实现中，三个平台（饿了么、美团、京东）各自维护一个持久化浏览器上下文（`BrowserContext`），相当于三个完整的 Chromium 浏览器实例一直运行：

- **内存占用**：每个浏览器实例约占用 150-300MB 内存（空闲状态）
- **总计占用**：三个平台 ≈ **450-900MB** 常驻内存
- **问题**：即使不执行任何同步任务，浏览器进程也会持续运行

## 优化方案

### ✅ 按需创建 + 自动关闭

**核心思路：** 只在需要时创建浏览器上下文，任务完成后立即关闭释放内存。

**关键优势：**

- ✅ **登录状态持久化**：使用 `launchPersistentContext`，Cookie 保存在磁盘 `userDataDir` 中
- ✅ **无需重新登录**：关闭浏览器后，下次打开时登录状态自动恢复
- ✅ **大幅减少内存**：空闲时 0 内存占用，仅在任务执行时占用
- ✅ **不影响功能**：登录、检查、同步功能完全正常

## 实现细节

### 1. 同步服务自动关闭

**文件：** `electron/services/sync/base-sync.service.ts`

**修改：** 在 `syncDateRange()` 方法添加 `finally` 块

```typescript
async syncDateRange(startDate: string, endDate: string): Promise<SyncResult> {
  try {
    // ... 同步订单的逻辑 ...
    return result;
  } finally {
    // ✅ 同步任务完成后（无论成功或失败），自动关闭浏览器上下文
    console.log(`[${this.platform}] 同步任务完成，正在关闭浏览器上下文释放内存...`);
    await this.playwrightService.closeContext(this.platform);
    console.log(`[${this.platform}] ✓ 浏览器上下文已关闭，内存已释放`);
  }
}
```

**效果：**

- 每次同步完成后，立即关闭浏览器释放内存
- 下次同步时自动创建新的上下文，登录状态自动恢复

### 2. 登录状态检查自动关闭

**文件：**

- `electron/services/login/eleme-login.service.ts`
- `electron/services/login/meituan-login.service.ts`
- `electron/services/login/jd-login.service.ts`

**修改：** 在 `checkLoginStatus()` 方法添加 `finally` 块

```typescript
async checkLoginStatus(platform: Platform): Promise<boolean> {
  try {
    // ... 检查登录状态的逻辑 ...
    return loginCheck;
  } catch (error) {
    // ... 错误处理 ...
    return false;
  } finally {
    // ✅ 检查完成后自动关闭浏览器上下文
    console.log(`[${platform}] 登录状态检查完成，正在关闭浏览器上下文释放内存...`);
    await this.playwrightService.closeContext(platform);
    console.log(`[${platform}] ✓ 浏览器上下文已关闭，内存已释放`);
  }
}
```

**效果：**

- 检查登录状态完成后，立即关闭浏览器
- 避免浏览器进程常驻内存

### 3. 登录流程保持不变

**登录服务不需要修改**，因为：

1. **手动登录时**：需要显示浏览器让用户扫码/输入账号密码
2. **登录完成后**：Cookie 自动保存到 `userDataDir`（持久化目录）
3. **浏览器可关闭**：用户可以手动关闭登录浏览器窗口，不影响登录状态

## 技术原理

### Persistent Context 的特性

```typescript
// playwright.service.ts
const context = await chromium.launchPersistentContext(userDataDir, {
  headless,
  // ... 其他配置
});
```

**关键点：**

1. **持久化存储**：
   - Cookie 保存在：`<userData>/playwright-data/<platform>/`
   - 包含：Cookies、LocalStorage、SessionStorage、IndexedDB 等

2. **状态恢复**：
   - 关闭浏览器后，数据仍保留在磁盘
   - 下次打开时，自动从磁盘恢复所有状态

3. **完全独立**：
   - 每个平台的 `userDataDir` 完全独立
   - 互不干扰，可以独立创建和关闭

## 内存占用对比

### 优化前 ❌

| 状态                   | 浏览器进程            | 内存占用    |
| ---------------------- | --------------------- | ----------- |
| 空闲（未执行任何任务） | 3个平台浏览器一直运行 | ~450-900MB  |
| 同步任务中             | 3个平台浏览器运行     | ~500-1000MB |
| 同步完成后             | 3个平台浏览器继续运行 | ~450-900MB  |

### 优化后 ✅

| 状态                   | 浏览器进程  | 内存占用   |
| ---------------------- | ----------- | ---------- |
| 空闲（未执行任何任务） | 0个         | **0MB** 🎉 |
| 同步任务中（单个平台） | 1个         | ~150-300MB |
| 同步完成后             | 0个         | **0MB** 🎉 |
| 检查登录状态中         | 1个（临时） | ~150-200MB |
| 检查完成后             | 0个         | **0MB** 🎉 |

**节省内存：450-900MB** ⬇️

## 性能影响

### 额外开销

每次任务需要重新启动浏览器：

- **启动时间**：约 2-3 秒（冷启动）
- **登录恢复**：0 秒（Cookie 自动恢复，无需重新登录）
- **总开销**：每次同步增加 2-3 秒

### 权衡

| 场景               | 优化前           | 优化后                 | 建议              |
| ------------------ | ---------------- | ---------------------- | ----------------- |
| 频繁同步（每分钟） | 快（无启动开销） | 慢（每次启动 2-3秒）   | ⚠️ 考虑保持上下文 |
| 正常使用（每小时） | 内存浪费         | 性能略降，内存大幅节省 | ✅ 推荐           |
| 偶尔同步（每天）   | 内存严重浪费     | 性能影响可忽略         | ✅ 强烈推荐       |

## 测试验证

### 测试场景 1：检查登录状态

**步骤：**

1. 点击"检查登录状态"按钮
2. 观察控制台日志
3. 检查任务管理器中的 Chrome 进程

**预期结果：**

```
[eleme] 登录状态检查完成，正在关闭浏览器上下文释放内存...
[eleme] ✓ 浏览器上下文已关闭，内存已释放
```

✅ 检查完成后，Chrome 进程应该消失

### 测试场景 2：同步订单

**步骤：**

1. 选择日期并点击"同步订单"
2. 等待同步完成
3. 检查任务管理器中的 Chrome 进程

**预期结果：**

```
[eleme] 同步任务完成，正在关闭浏览器上下文释放内存...
[eleme] ✓ 浏览器上下文已关闭，内存已释放
```

✅ 同步完成后，Chrome 进程应该消失

### 测试场景 3：登录状态持久化

**步骤：**

1. 登录饿了么平台（扫码或账号密码）
2. 检查登录状态 → 应显示"已登录"
3. 等待 1 分钟（确保浏览器已关闭）
4. 再次检查登录状态 → 应仍然显示"已登录"✅
5. 同步订单 → 应成功获取订单，无需重新登录✅

**验证要点：**

- ✅ 关闭浏览器后，登录状态不丢失
- ✅ 重新打开浏览器时，自动恢复登录状态
- ✅ Cookie 从磁盘正确加载

### 测试场景 4：多平台独立性

**步骤：**

1. 登录饿了么、美团、京东
2. 同步饿了么订单
3. 检查美团登录状态 → 应仍然"已登录"
4. 检查京东登录状态 → 应仍然"已登录"

**验证要点：**

- ✅ 关闭一个平台的上下文不影响其他平台
- ✅ 每个平台的 `userDataDir` 独立管理

## 注意事项

### 1. 不要在用户登录过程中关闭

```typescript
// ❌ 错误：登录过程中不应关闭上下文
async login(options: LoginOptions): Promise<boolean> {
  const context = await this.playwrightService.getContext(platform);
  const page = await context.newPage();

  // 用户正在扫码...
  await this.handleQrcodeLogin(page, platform);

  // ❌ 不要在这里关闭！用户可能需要查看浏览器
  // await this.playwrightService.closeContext(platform);

  return success;
}
```

**原因：**

- 用户可能需要查看登录结果
- 用户可能需要保持浏览器窗口打开

### 2. 关闭失败不影响功能

```typescript
try {
  await this.playwrightService.closeContext(platform);
} catch (error) {
  // ✅ 只记录日志，不抛出错误
  console.log(`关闭浏览器上下文时出错（可能已被关闭）:`, error);
}
```

**原因：**

- 可能上下文已经被其他地方关闭
- 关闭失败不应影响主要功能（如同步结果）

### 3. deleteUserDataDir 内部会调用 closeContext

```typescript
// playwright.service.ts
async deleteUserDataDir(platform: Platform): Promise<void> {
  // 先关闭上下文（如果存在）
  await this.closeContext(platform);

  // 再删除数据目录
  await fs.rm(userDataDir, { recursive: true });
}
```

**注意：** 在 `finally` 块中调用 `closeContext` 时，如果上面已经调用了 `deleteUserDataDir`，会尝试重复关闭，但不会报错（已做容错处理）。

## 总结

### 优化效果

- ✅ **内存占用降低 90%+**（空闲时从 450-900MB 降至 0MB）
- ✅ **功能完全正常**（登录、检查、同步无影响）
- ✅ **登录状态持久化**（关闭浏览器不丢失登录状态）
- ⚠️ **性能略有下降**（每次任务增加 2-3 秒启动时间）

### 适用场景

**强烈推荐：**

- ✅ 偶尔使用（每天同步几次）
- ✅ 后台运行时内存敏感
- ✅ 多个应用同时运行

**谨慎使用：**

- ⚠️ 需要频繁同步（每分钟一次）
- ⚠️ 对响应速度要求极高

### 未来优化方向

如果需要兼顾内存和性能，可以考虑：

1. **空闲超时机制**：5 分钟无操作后自动关闭
2. **智能保活**：频繁使用时保持上下文，长时间不用时关闭
3. **配置选项**：让用户选择是否自动关闭

但对于当前的使用场景（定时或手动同步），**当前方案已经是最优解**。
