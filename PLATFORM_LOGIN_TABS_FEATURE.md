# 平台登录页面动态 Tab 功能

## 功能说明

根据选中门店配置的平台，动态展示可登录的平台 Tabs。用户可以通过 Tab 切换不同的平台进行登录。

## 修改的文件

- **修改文件**: `src/pages/auth/platform-login/index.tsx`

## 核心功能

### 1. 动态平台过滤

根据门店的 `platformCodes` 自动过滤可用平台：

```typescript
// 根据门店的 platformCodes 获取可用的平台列表
const getAvailablePlatforms = (store: Store) => {
  if (!store.platformCodes) return [];

  return platforms.filter(p => {
    const key = platformKeyMap[p.platform];
    return store.platformCodes[key]; // 检查该平台是否有配置
  });
};
```

**示例**：

- 如果门店配置了 `{ meituan: "xxx", eleme: "yyy", jd: "zzz" }`
- 则显示：美团、饿了么、京东 三个 Tab

### 2. Tab 自动切换

切换门店时，自动切换到该门店的第一个可用平台：

```typescript
const handleStoreChange = (storeId: string) => {
  setSelectedStore(storeId);
  localStorage.setItem('selectedStoreId', storeId);

  // 切换门店时，重置 Tab 为该门店的第一个可用平台
  const store = stores.find(s => s._id === storeId);
  if (store?.platformCodes) {
    const availablePlatforms = getAvailablePlatforms(store);
    if (availablePlatforms.length > 0) {
      setActiveTab(availablePlatforms[0].platform);
    }
  }

  message.success('门店已切换');
};
```

### 3. 空状态处理

提供三种空状态提示：

#### 状态 1：未选择门店

```tsx
<Empty
  description={
    <Space direction="vertical" size="small">
      <Text type="secondary" strong>
        请先选择门店
      </Text>
      <Text type="secondary">
        在上方选择要登录的门店，然后选择对应平台进行登录
      </Text>
    </Space>
  }
/>
```

#### 状态 2：门店未配置任何平台

```tsx
<Empty
  description={
    <Space direction="vertical" size="small">
      <Text type="secondary" strong>
        当前门店未配置任何平台
      </Text>
      <Text type="secondary">
        请在门店管理中为「{currentStore.storeName}」配置平台信息
      </Text>
    </Space>
  }
/>
```

#### 状态 3：Electron API 不可用

显示原有的 Electron 启动指引。

## UI 设计

### 页面布局

```
┌─────────────────────────────────┐
│  Logo + "平台登录" 标题          │
└─────────────────────────────────┘
           ↓
┌─────────────────────────────────┐
│  门店选择卡片                    │
│  - 选择门店下拉框                │
│  - 当前门店信息                  │
└─────────────────────────────────┘
           ↓
┌─────────────────────────────────┐
│  平台登录 Tabs ✨                │
│  ┌───────────────────────────┐  │
│  │ 🍔 美团 | 🍜 饿了么 | 📦 京东│  │
│  └───────────────────────────┘  │
│  ┌───────────────────────────┐  │
│  │  PlaywrightLogin 组件     │  │
│  │  - 账号密码登录           │  │
│  │  - 短信验证码登录         │  │
│  │  - 登录状态检查           │  │
│  └───────────────────────────┘  │
└─────────────────────────────────┘
```

### Tab 样式

```typescript
<Tabs
  activeKey={activeTab}
  onChange={setActiveTab}
  type="card"        // 卡片式 Tab
  size="large"       // 大尺寸
  style={{ margin: 0 }}
>
  <TabPane
    tab={
      <Space>
        <span style={{ fontSize: 18 }}>🍔</span>  {/* 平台图标 */}
        <span style={{ fontWeight: 500 }}>美团</span>  {/* 平台名称 */}
      </Space>
    }
    key="meituan"
  >
    {/* PlaywrightLogin 组件 */}
  </TabPane>
</Tabs>
```

## 技术实现

### 1. 新增导入

```typescript
import { Tabs, Empty } from 'antd';

const { TabPane } = Tabs;
```

### 2. 新增状态

```typescript
const [activeTab, setActiveTab] = useState<string>(''); // 当前激活的平台 Tab
```

### 3. 平台映射关系

```typescript
// 平台配置映射（注意：后端使用 eleme，前端平台代码也用 eleme）
const platformKeyMap: Record<string, 'meituan' | 'eleme' | 'jd'> = {
  meituan: 'meituan',
  eleme: 'eleme',
  jd: 'jd',
};
```

**重要**：后端门店的 `platformCodes` 使用 `eleme`（不是 `elem`），确保与前端平台代码一致。

### 4. 自动设置默认 Tab

```typescript
useEffect(() => {
  if (currentStore && availablePlatforms.length > 0) {
    // 如果当前激活的 Tab 不在可用平台中，切换到第一个可用平台
    if (!activeTab || !availablePlatforms.find(p => p.platform === activeTab)) {
      setActiveTab(availablePlatforms[0].platform);
    }
  }
}, [currentStore, availablePlatforms.length, activeTab]);
```

## 功能特性

### 1. 动态展示

- ✅ 只显示门店配置了的平台
- ✅ 根据门店配置自动调整 Tab 数量
- ✅ 平台顺序：美团 → 饿了么 → 京东

### 2. 智能切换

- ✅ 切换门店时，自动切换到第一个可用平台
- ✅ 如果当前 Tab 不在可用平台中，自动切换
- ✅ 保持用户当前选择的 Tab（如果仍可用）

### 3. 友好提示

- ✅ 未选择门店：提示选择门店
- ✅ 未配置平台：提示去门店管理配置
- ✅ Electron 不可用：提示启动 Electron

### 4. 视觉设计

- ✅ 大尺寸 Tab，易于点击
- ✅ 平台图标 + 名称，直观清晰
- ✅ 卡片式设计，与整体风格一致
- ✅ 内容区域有适当的内边距

## 使用流程

### 正常流程

1. **选择门店**
   - 打开平台登录页面
   - 在顶部选择门店（如：渝拌川重庆凉拌菜）

2. **查看可用平台**
   - 系统自动根据门店配置显示平台 Tab
   - 例如：美团、饿了么、京东

3. **切换平台登录**
   - 点击 Tab 切换到目标平台
   - 在 Tab 内容区使用 PlaywrightLogin 组件登录
   - 支持账号密码或短信验证码登录

4. **登录成功**
   - 显示登录成功提示
   - 登录状态自动保存
   - 可切换其他平台继续登录

### 异常处理

#### 场景 1：门店未配置任何平台

**显示**：

```
┌─────────────────────────────────┐
│     [图标] 当前门店未配置任何平台  │
│   请在门店管理中为「xxx」配置平台信息 │
└─────────────────────────────────┘
```

**操作**：

1. 前往门店管理页面
2. 编辑该门店
3. 填写平台代码（美团/饿了么/京东）
4. 保存后返回平台登录页面

#### 场景 2：未选择门店

**显示**：

```
┌─────────────────────────────────┐
│        [图标] 请先选择门店         │
│   在上方选择要登录的门店，然后选择   │
│        对应平台进行登录            │
└─────────────────────────────────┘
```

**操作**：
在顶部门店选择器中选择门店

#### 场景 3：Electron API 不可用

**显示**：原有的 Electron 启动指引卡片

**操作**：

```bash
cd sales-dashboard
npm run dev
```

## 数据结构

### 门店配置（Store）

```typescript
interface Store {
  _id?: string;
  storeName: string;
  address: string;
  storeCode?: string;
  platformCodes: {
    meituan?: string; // 美团店铺 ID
    eleme?: string; // 饿了么店铺 ID（注意：是 eleme 不是 elem）
    jd?: string; // 京东店铺 ID
    offline?: string; // 线下门店编号
  };
}
```

### 平台配置（Platform）

```typescript
interface PlatformConfig {
  platform: 'meituan' | 'eleme' | 'jd';
  name: string;
  color: string;
  icon: string;
}

const platforms = [
  { platform: 'meituan', name: '美团', color: '#ff6b6b', icon: '🍔' },
  { platform: 'eleme', name: '饿了么', color: '#1890ff', icon: '🍜' },
  { platform: 'jd', name: '京东', color: '#fa541c', icon: '📦' },
];
```

## 测试场景

### 测试用例 1：完整配置

**门店配置**：

```json
{
  "storeName": "渝拌川重庆凉拌菜（湖滨花园店）",
  "platformCodes": {
    "meituan": "12345",
    "eleme": "67890",
    "jd": "abcde"
  }
}
```

**预期结果**：

- ✅ 显示 3 个 Tab：美团、饿了么、京东
- ✅ 默认激活第一个 Tab（美团）
- ✅ 可以切换 Tab
- ✅ 每个 Tab 内显示对应的登录界面

### 测试用例 2：部分配置

**门店配置**：

```json
{
  "storeName": "测试门店",
  "platformCodes": {
    "meituan": "12345",
    "eleme": "67890"
  }
}
```

**预期结果**：

- ✅ 只显示 2 个 Tab：美团、饿了么
- ❌ 不显示京东 Tab

### 测试用例 3：无配置

**门店配置**：

```json
{
  "storeName": "新门店",
  "platformCodes": {}
}
```

**预期结果**：

- ✅ 显示空状态提示
- ✅ 提示去门店管理配置平台

### 测试用例 4：切换门店

**操作**：

1. 选择门店 A（配置：美团、饿了么）
2. 切换到饿了么 Tab
3. 选择门店 B（配置：美团、京东）

**预期结果**：

- ✅ 自动切换到门店 B 的第一个平台（美团）
- ✅ 饿了么 Tab 不再显示（因为门店 B 未配置）

## 优化建议

### 1. 性能优化

- 使用 `useMemo` 缓存 `availablePlatforms`：
  ```typescript
  const availablePlatforms = useMemo(
    () => (currentStore ? getAvailablePlatforms(currentStore) : []),
    [currentStore]
  );
  ```

### 2. 用户体验

- 记住用户在每个门店最后登录的平台
- 切换回该门店时，自动激活上次的平台 Tab

### 3. 扩展性

- 支持更多平台（抖音、快手等）
- 在 Tab 上显示登录状态徽标（已登录/未登录）

## 总结

本次修改实现了：

1. ✅ 根据门店配置动态展示平台 Tab
2. ✅ 支持 Tab 切换登录不同平台
3. ✅ 智能的默认 Tab 选择
4. ✅ 完善的空状态处理
5. ✅ 良好的用户体验和视觉设计

用户现在可以：

- 选择门店后，看到该门店配置的所有平台
- 通过 Tab 切换不同平台进行登录
- 享受更清晰、更直观的登录流程
