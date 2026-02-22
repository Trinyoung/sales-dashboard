# exec vs spawn 的区别详解

## 📋 概述

在 Node.js 中，`exec` 和 `spawn` 都是用于执行子进程的方法，但它们的工作方式有重要区别，特别是在处理输出方面。

---

## 🔄 exec() - 缓冲式执行

### 工作原理

`exec()` 会**缓冲所有输出**，直到子进程完全结束，然后一次性返回所有结果。

### 特点

1. **缓冲输出**：所有 stdout 和 stderr 都会被收集到内存缓冲区中
2. **一次性返回**：只有在子进程完全结束后，才会通过回调函数返回所有输出
3. **内存限制**：默认缓冲区大小为 200KB（1MB 在较新版本），超出会报错
4. **字符串输出**：返回的是完整的字符串，而不是流

### 代码示例

```javascript
const { exec } = require('child_process');

exec('npm run build', (error, stdout, stderr) => {
  // 只有进程完全结束后，才会执行这个回调
  // stdout 包含所有输出（一次性返回）
  if (error) {
    console.error('错误:', error);
    return;
  }
  console.log('标准输出:', stdout); // 所有输出都在这里
  console.log('错误输出:', stderr);
});
```

### 问题场景

```javascript
// ❌ 问题：实时日志无法立即看到
exec('npm run dev', (error, stdout, stderr) => {
  // 这个回调要等到进程完全结束才执行
  // 在进程运行期间，你看不到任何输出！
  console.log(stdout); // 只有进程结束后才显示
});
```

---

## 🚀 spawn() - 流式执行

### 工作原理

`spawn()` 使用**流（Stream）**来处理输出，可以实时接收数据，不需要等待进程结束。

### 特点

1. **流式输出**：stdout 和 stderr 是流，可以实时读取
2. **实时反馈**：可以立即看到子进程的输出
3. **无内存限制**：因为是流，不会一次性加载所有数据到内存
4. **事件驱动**：通过事件监听器处理输出

### 代码示例

```javascript
const { spawn } = require('child_process');

const child = spawn('npm', ['run', 'dev'], {
  stdio: 'inherit', // 直接继承父进程的 stdio，实时输出
  shell: true,
});

// 可以立即看到输出，不需要等待进程结束
child.on('error', error => {
  console.error('启动错误:', error);
});

child.on('exit', code => {
  console.log(`进程退出，退出码: ${code}`);
});
```

### 实时输出示例

```javascript
const { spawn } = require('child_process');

const child = spawn('npm', ['run', 'dev']);

// ✅ 实时输出：立即看到日志
child.stdout.on('data', data => {
  console.log(`输出: ${data}`); // 立即显示
});

child.stderr.on('data', data => {
  console.error(`错误: ${data}`); // 立即显示
});

// 或者使用 stdio: 'inherit' 直接继承
const child2 = spawn('npm', ['run', 'dev'], {
  stdio: 'inherit', // 直接输出到当前终端
});
```

---

## 📊 对比表格

| 特性         | exec()                   | spawn()                  |
| ------------ | ------------------------ | ------------------------ |
| **输出方式** | 缓冲（一次性返回）       | 流式（实时输出）         |
| **内存使用** | 有限制（默认200KB）      | 无限制（流式）           |
| **实时性**   | ❌ 无法实时看到输出      | ✅ 可以实时看到输出      |
| **返回值**   | 字符串                   | 流对象                   |
| **适用场景** | 短时间命令，需要完整输出 | 长时间运行，需要实时日志 |
| **性能**     | 需要等待进程结束         | 立即开始处理             |

---

## 🎯 实际应用场景

### 使用 exec() 的场景

```javascript
// ✅ 适合：短时间命令，需要完整输出
exec('ls -la', (error, stdout, stderr) => {
  if (error) {
    console.error(error);
    return;
  }
  console.log(stdout); // 一次性看到所有文件列表
});
```

### 使用 spawn() 的场景

```javascript
// ✅ 适合：长时间运行的进程，需要实时日志
const electron = spawn('electron', ['main.js'], {
  stdio: 'inherit', // 实时看到 Electron 的日志
});

// ✅ 适合：需要实时处理输出的场景
const build = spawn('npm', ['run', 'build']);
build.stdout.on('data', data => {
  console.log(`构建输出: ${data}`); // 实时看到构建进度
});
```

---

## 🔍 什么是"缓冲输出"？

### 缓冲（Buffering）的概念

**缓冲**是指将数据临时存储在内存中，而不是立即处理或显示。

### exec() 的缓冲过程

```
子进程开始运行
    ↓
输出数据 → [内存缓冲区] → 等待...
    ↓
输出数据 → [内存缓冲区] → 等待...
    ↓
输出数据 → [内存缓冲区] → 等待...
    ↓
进程结束 → 一次性返回所有缓冲的数据
```

### 问题示例

```javascript
// 假设这个命令会运行 10 分钟
exec('npm run build', (error, stdout, stderr) => {
  // ❌ 问题：在这 10 分钟内，你看不到任何输出！
  // 所有输出都被"缓冲"在内存中
  // 只有 10 分钟后，才会一次性显示所有日志
  console.log(stdout);
});
```

### spawn() 的流式处理

```
子进程开始运行
    ↓
输出数据 → 立即显示/处理
    ↓
输出数据 → 立即显示/处理
    ↓
输出数据 → 立即显示/处理
    ↓
进程继续运行，输出持续实时显示
```

---

## 💡 在我们的项目中的应用

### 修复前（使用 exec）

```javascript
// ❌ 问题：Electron 的日志被缓冲，无法实时看到
exec('npx tsx scripts/electron-start.ts', (error, stdout, stderr) => {
  // 只有 Electron 进程完全结束后，才会看到日志
  // 在运行期间，你看不到任何输出！
  console.log(stdout);
});
```

### 修复后（使用 spawn）

```javascript
// ✅ 修复：实时看到 Electron 的日志
const electronProcess = spawn('npx', ['tsx', 'scripts/electron-start.ts'], {
  stdio: 'inherit', // 直接继承父进程的 stdio
  shell: true,
});

// 现在可以立即看到：
// - Electron 启动日志
// - createWindow() 中的 console.log
// - preload.js 加载日志
// - 所有实时输出
```

---

## 📝 总结

1. **exec()**：适合短时间命令，会缓冲所有输出，进程结束后一次性返回
2. **spawn()**：适合长时间运行的进程，流式输出，可以实时看到日志
3. **缓冲输出**：数据被临时存储在内存中，而不是立即显示
4. **我们的修复**：将 `exec()` 改为 `spawn()`，使用 `stdio: 'inherit'` 实现实时日志输出

---

**参考文档：**

- [Node.js child_process.exec()](https://nodejs.org/api/child_process.html#child_processexeccommand-options-callback)
- [Node.js child_process.spawn()](https://nodejs.org/api/child_process.html#child_processspawncommand-args-options)
