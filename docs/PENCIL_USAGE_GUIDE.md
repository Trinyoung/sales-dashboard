# Pencil 使用指南：pencil-welcome.pen 与可用的 UI 生成

## 〇、MCP 连接与 Ctrl+K 不弹出时的检查清单

### 1. 检查 Pencil 是否已通过 MCP 连接

- 打开 **Cursor 设置**：`File` → `Preferences` → `Settings`（或 `Ctrl + ,`）
- 在左侧或搜索框里找到 **「Tools & MCP」** 或 **「MCP」**
- 查看 **MCP Servers** 列表里是否出现 **Pencil**
- **若没有 Pencil**：说明 Pencil 扩展未把 MCP 注册到 Cursor，需要：
  - 确认已安装 **Pencil 扩展**（Extensions 里搜索 "Pencil"）
  - 先**打开一个 `.pen` 文件**（如 `pencil-welcome.pen`），再回到 Settings → Tools & MCP 看是否出现 Pencil
  - **重启 Cursor** 后再次打开 `.pen` 文件，再检查一次

### 2. 为什么 Ctrl+K 没有弹出对话框？

常见原因与对应处理：

| 可能原因                      | 处理方式                                                                                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cursor 占用了 Ctrl+K**      | Cursor 默认用 Ctrl+K 做「内联编辑」。可改用：`Ctrl + Shift + P` → 输入 **「Pencil」** → 选择如 **「Pencil: Open AI Prompt」** 或类似命令打开 Pencil 的提示框。 |
| **Pencil 未激活**             | 首次使用需用邮箱**激活**（收邮件里的激活码）。未激活时 AI 面板可能不出现。                                                                                     |
| **Claude Code 未登录**        | 在项目目录打开终端，执行 `claude`，按提示在浏览器里登录。登录后再在 Cursor 里按 Ctrl+K 或用 Pencil 命令。                                                      |
| **未在 .pen 文件/画布焦点下** | 先**打开 `pencil-welcome.pen`**，确保当前标签页是该文件且画布已加载，再按 Ctrl+K 或执行 Pencil 命令。                                                          |
| **需要 Cursor Pro**           | 部分 AI 能力可能要求 Cursor Pro，若看到 “You need Cursor Pro” 需检查订阅。                                                                                     |
| **扩展未启用**                | 在 Extensions 里确认 **Pencil** 已启用（Enable），必要时禁用再启用或重装。                                                                                     |

### 3. 推荐操作顺序（保证 MCP + 提示框可用）

1. **安装并启用 Pencil 扩展**，完成邮箱激活。
2. 在项目里**打开 `pencil-welcome.pen`**，等画布出现。
3. 在**项目根目录**打开终端，执行 **`claude`** 并完成登录（若未安装，见下方「安装 Claude Code CLI」）。
4. 回到 Cursor，用 **`Ctrl + Shift + P`** → 输入 **「Pencil」**，看是否有 **「Open AI Prompt」** / **「Open Prompt」** 等命令，用该命令打开提示框（避免与 Cursor 自带的 Ctrl+K 冲突）。
5. 在 **Settings → Tools & MCP** 中确认 **Pencil** 出现在 MCP 列表且为已连接状态。

若按上述步骤仍无提示框，可尝试：**重启 Cursor** → 再次打开 `pencil-welcome.pen` → 用命令面板的 Pencil 命令打开 AI 提示。

### 4. Claude 已启动，但 Pencil 里依然打不开对话框？

**先确认这两点：**

1. **`.pen` 是否以「Pencil 画布」打开？**
   - 若你看到的是**一大段 JSON 文本**，说明是用普通编辑器打开的，**没有进入 Pencil 画布**，Ctrl+K 不会弹出 Pencil 的对话框。
   - **正确做法**：在资源管理器里**右键 `pencil-welcome.pen`** → 选 **「Open With…」/「使用其他方式打开」** → 选 **「Pencil」**（或列表里和 Pencil 相关的编辑器）。
   - 或：先关掉该标签页，再**双击** `pencil-welcome.pen` 打开；若仍显示 JSON，在编辑器右上角或标签页上找 **「Reopen Editor With」**，选 **Pencil**。

2. **焦点是否在 Pencil 画布内？**
   - 打开后要**用鼠标在画布里点一下**（选中画布），再按 **Ctrl+K** 或从命令面板执行 Pencil 的「Open AI Prompt」。

**若仍无对话框，用「Cursor 自带 AI」代替 Pencil 对话框：**

- Pencil 通过 MCP 把设计文件暴露给 Cursor 的 AI，所以**不一定要用 Pencil 里的对话框**。
- **操作步骤**：
  1. 保持 **Claude Code 在终端里运行**（`claude` 已启动）。
  2. 在 Cursor 里打开 **Chat 或 Composer**（侧边栏聊天图标或 `Ctrl+L` / `Ctrl+I`）。
  3. 在输入框里 **@ 引用** `pencil-welcome.pen`，或直接写：
     - 「请读取 `pencil-welcome.pen` 里的设计，帮我生成一个 React 组件」
     - 「根据 `sales-dashboard/pencil-welcome.pen` 里的按钮样式，生成一段 Tailwind 的按钮组件代码」
  4. Cursor 的 AI 会通过 **Pencil 的 MCP 工具** 读取 `.pen` 内容并生成/修改设计或代码。

这样等于「继续使用 Pencil」：设计在 `.pen` 里，AI 通过 MCP 读写它，你在 Cursor 里用 Chat/Composer 和 AI 沟通即可。

---

## 一、pencil-welcome.pen 是什么？

`pencil-welcome.pen` 是 **Pencil** 设计工具的自带示例文件，本质是：

- **格式**：JSON 结构的设计文件（Design as Code）
- **内容**：当前文件里是一套 **Lunaris 设计系统组件**（Tooltip、Switch、Progress、Pagination、Textarea、Input OTP 等）
- **用途**：作为参考/模板，展示如何在 Pencil 里做组件和画布，以及如何与 AI 协作

它**不是**直接可运行的网页或 React 代码，需要配合 Pencil + AI 才能变成「可用的 UI 代码」。

---

## 二、如何使用 pencil-welcome.pen？

### 1. 在 Cursor 里打开并激活 Pencil

1. 在 Cursor 中打开项目：`sales-dashboard`
2. 打开文件：`pencil-welcome.pen`
3. 若已安装 Pencil 扩展，打开 `.pen` 文件后 Pencil 会自动激活
4. 若没有看到画布/设计界面：
   - 按 `Ctrl + Shift + P`（Mac: `Cmd + Shift + P`）打开命令面板
   - 搜索 **"Pencil"**，执行相关命令（如「Open Pencil」）

### 2. 在画布里浏览欢迎文件

- 打开 `pencil-welcome.pen` 后，画布上会显示设计系统组件（按钮、表单、开关等）
- 可在画布上**选中、移动、复制**这些组件，作为你新设计的起点
- 在桌面版 Pencil 中：右键画布 → **Open Welcome File** 也可打开示例

### 3. 和 AI 沟通的核心方式：`Ctrl + K`（Mac: `Cmd + K`）

在打开 `.pen` 文件且 Pencil 激活的情况下：

1. 按 **`Ctrl + K`**（或 `Cmd + K`）打开 **AI 提示面板**
2. 在输入框里用**自然语言**描述你想要的设计或代码
3. AI 会通过 MCP 读写当前 `.pen` 文件，并在画布上生成/修改设计，或生成代码

**重要**：与 Pencil 的「沟通」= 在这个提示面板里对 AI 下指令，而不是直接编辑 JSON。

---

## 三、如何让它生成我们可用的 UI？

目标：从「设计文件」变成「项目里能用的 React/TS 组件」。

### 方式 A：从当前设计生成代码（Design → Code）

1. 在 `pencil-welcome.pen` 里**选中**你要导出的 frame/组件（或先按你的需求用 AI 改一版）
2. 按 **`Ctrl + K`** 打开 AI 提示
3. 用**具体、带技术栈**的指令，例如：

```text
根据当前选中的设计，生成 React + TypeScript 组件，使用我们项目里的 Tailwind，
保存到 src/components/xxx.tsx
```

或更具体：

```text
把当前画布上的这个表单导出成 React 组件，用 TypeScript，
样式用 Tailwind CSS，和现有 src/pages 的风格一致，生成到 src/components/FormCard.tsx
```

4. AI 会：
   - 读取当前 `.pen` 中的选中内容
   - 生成符合你项目技术栈的代码
   - 通常会把代码写到指定路径（如 `src/components/xxx.tsx`）

这样得到的就是**可直接在项目里引用的 UI 代码**。

### 方式 B：先在设计里「造好」再导出

1. 在 `pencil-welcome.pen` 里用 AI 或手动画一个新页面/组件（例如一个「店铺概览卡片」）
2. 画好后按 **`Ctrl + K`**，例如说：

```text
把当前选中的这个卡片设计，生成成 React 组件，
用 TypeScript + Tailwind，放到 src/components/store/StoreCard.tsx
```

3. 生成完后在项目里 `import` 使用即可。

### 方式 C：从现有代码「反推」到 Pencil（Code → Design）

若你已有组件，想在设计里有一份对应界面：

1. 打开 `pencil-welcome.pen`，按 **`Ctrl + K`**
2. 例如说：

```text
根据 src/pages/store/index.tsx 里的店铺卡片布局，在 Pencil 里生成对应的设计，
方便我以后改版
```

AI 会读取你的代码，在 `.pen` 里创建/更新对应的画面，方便你之后在 Pencil 里改设计再重新生成代码。

---

## 四、如何和 Pencil（通过 AI）沟通？—— 提示词建议

沟通对象是「AI」，AI 再通过 MCP 操作 `.pen` 和生成代码。下面按场景给一些可直接用的说法。

### 1. 创建/修改设计

- 「在画布上创建一个登录表单，包含邮箱、密码、记住我、提交按钮」
- 「给当前选中的按钮改成主色蓝色，圆角 8px」
- 「在当前页面下方加一个三列的定价卡片区域」
- 「用我们项目里的主色变量来画这个导航栏」

### 2. 生成可直接用的 UI 代码（重要）

- 「把当前选中的组件导出成 React + TypeScript 组件，用 Tailwind，保存到 `src/components/Button.tsx`」
- 「根据这个设计生成一个 Next.js 页面组件，用 TypeScript 和 Tailwind，放到 `src/pages/dashboard.tsx`」
- 「用 Shadcn UI 的风格重写当前选中的表单，生成到 `src/components/forms/LoginForm.tsx`」

越具体越好：**框架 + 语言 + 样式方案 + 文件路径**。

### 3. 和现有项目保持一致

- 「从 `src/styles` 或 `tailwind.config.js` 里读取颜色和间距，在 Pencil 里创建对应的变量」
- 「根据 `src/pages/store/index.tsx` 的布局，在 Pencil 里生成一版设计」
- 「把 Pencil 里当前的颜色变量同步回项目的 `globals.css`」

### 4. 设计系统 / 组件库

- 「基于当前画布上的按钮，做 primary / secondary / danger 三种变体」
- 「创建一套表单组件：输入框、下拉、多选、开关，风格统一」
- 「用 #3b82f6 做主色，生成一套 8 个色阶的色板」

---

## 五、推荐工作流（生成可用 UI）

1. **打开** `sales-dashboard/pencil-welcome.pen` 在 Cursor 里
2. **确认** Pencil 扩展已激活（能看到画布）
3. **（可选）** 先让 AI 根据 `src/pages/store` 或现有页面，在 Pencil 里搭一版结构
4. **在画布上选中**要导出的 frame 或组件
5. **`Ctrl + K`**，输入类似：
   - 「把选中的部分生成成 React + TypeScript + Tailwind 组件，保存到 `src/components/xxx.tsx`」
6. **在项目里** `import` 新组件，接到页面或路由里使用

这样就能从 `pencil-welcome.pen`（或你基于它改的设计）稳定地得到**可用的 UI 代码**。

---

## 六、环境与依赖（若生成/同步不顺利）

- **Claude Code**：Pencil 的 AI 能力依赖 Claude Code 登录；在项目目录终端执行 `claude` 并按提示登录
- **MCP**：Cursor 里 设置 → **Tools & MCP** 中确认 Pencil 的 MCP 已连接，这样 AI 才能读写 `.pen` 和生成代码
- **路径**：提示词里尽量写清楚「保存到 `src/components/xxx.tsx`」，避免生成到错误位置

---

## 六点五、安装 Claude Code CLI（若 pnpm/npm 安装失败）

### 安装失败常见原因

1. **包名写错**：正确包名是 **`@anthropic-ai/claude-code`**（没有 `-cli`）。
   - ❌ `@anthropic-ai/claude-code-cli` → 404 Not Found
   - ✅ `@anthropic-ai/claude-code`

2. **使用了国内镜像（如 npmmirror）**：镜像可能没有同步 `@anthropic-ai` 下的包，导致 404。

### 解决办法（任选其一）

**方式 A：用官方 registry 安装（仍用 pnpm）**

在项目目录打开终端，执行：

```bash
pnpm install -g @anthropic-ai/claude-code --registry https://registry.npmjs.org/
```

**方式 B：用 npm 安装**

```bash
npm install -g @anthropic-ai/claude-code
```

**方式 C：Windows 推荐——用官方 PowerShell 安装（不依赖 Node）**

1. 以**管理员身份**打开 **PowerShell**。
2. 执行（一行）：

```powershell
irm https://claude.ai/install.ps1 | iex
```

3. 按提示完成安装，之后在任意终端执行 `claude` 即可。

**方式 D：用 WinGet 安装**

```powershell
winget install Anthropic.ClaudeCode
```

### 安装后验证

在终端执行：

```bash
claude --version
```

再在项目目录执行 `claude`，按提示在浏览器中登录即可。

---

## 七、小结

| 问题                            | 答案                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **pencil-welcome.pen 怎么用？** | 在 Cursor 里打开该文件，用 Pencil 画布浏览/编辑，用 `Ctrl + K` 让 AI 改设计或生成代码                               |
| **如何生成可用的 UI？**         | 在 Pencil 里做好或选好要用的设计 → `Ctrl + K` → 明确说「生成 React + TypeScript + Tailwind 组件，保存到 `src/...`」 |
| **如何和它沟通？**              | 通过 **`Ctrl + K`** 的 AI 提示框用自然语言下指令；说清：做什么（设计/代码）、技术栈、保存路径                       |

把「和 Pencil 沟通」理解为「和 AI 用自然语言描述设计 + 导出要求」，就能稳定地从 `pencil-welcome.pen` 得到可在 `sales-dashboard` 里使用的 UI 代码。
