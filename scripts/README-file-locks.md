# 文件占用检查工具使用说明

当美团或京东的数据目录无法删除时，可以使用以下工具检查文件占用情况。

## 方法1: 使用 PowerShell 脚本（推荐）

1. 以管理员身份打开 PowerShell
2. 运行以下命令：

```powershell
cd D:\my_projects\platform_trinyoung\sales-dashboard
.\scripts\check-file-locks.ps1 -Path "C:\Users\luqingyang\AppData\Roaming\销售数据分析系统\playwright-data\meituan"
```

脚本会：

- 列出所有相关的 Chrome/Chromium/Electron 进程
- 尝试使用 `openfiles` 命令查找被占用的文件（需要管理员权限）
- 尝试访问文件，找出被锁定的文件
- 提供解决方案建议

## 方法2: 使用 Node.js 脚本

```bash
node scripts/check-file-locks.js "C:\Users\luqingyang\AppData\Roaming\销售数据分析系统\playwright-data\meituan"
```

## 方法3: 使用 Windows 内置工具

### 使用任务管理器

1. 按 `Ctrl + Shift + Esc` 打开任务管理器
2. 查找所有 `chrome.exe` 进程
3. 右键点击 → 结束任务

### 使用命令行

```bash
# 查看所有 Chrome 进程
tasklist | findstr chrome

# 终止所有 Chrome 进程
taskkill /F /IM chrome.exe

# 终止特定进程（需要知道 PID）
taskkill /F /PID <进程ID>
```

### 使用 openfiles 命令（需要管理员权限）

```bash
# 以管理员身份运行命令提示符
openfiles /query /fo csv | findstr "meituan"
```

## 方法4: 使用 Sysinternals Handle 工具（最准确）

1. 下载 Handle.exe: https://docs.microsoft.com/en-us/sysinternals/downloads/handle
2. 以管理员身份运行：

```bash
handle.exe "C:\Users\luqingyang\AppData\Roaming\销售数据分析系统\playwright-data\meituan"
```

这会显示所有占用该目录的进程。

## 常见问题

### Q: 为什么文件会被占用？

A: Playwright 使用 Chromium 浏览器，即使关闭了上下文，浏览器进程可能仍在后台运行，导致文件被锁定。

### Q: 如何彻底解决？

1. **关闭 Electron 应用**
2. **终止所有 Chrome 进程**：
   ```bash
   taskkill /F /IM chrome.exe
   ```
3. **等待几秒钟**，让文件句柄释放
4. **尝试删除目录**

如果仍然无法删除：

- 重启计算机
- 或使用 Unlocker 工具强制删除

### Q: 如何防止文件被占用？

代码已经添加了以下改进：

- 关闭上下文时强制终止浏览器进程
- 删除目录前等待进程完全关闭
- 自动诊断文件占用情况

如果仍然遇到问题，请查看 Electron 控制台的诊断信息。
