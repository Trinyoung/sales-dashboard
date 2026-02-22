# 平台登录页面门店选择功能

## 功能说明

在平台登录页面（`src/pages/auth/platform-login/index.tsx`）的顶部添加了门店选择器，允许用户选择当前要登录的门店，并将选择持久化保存到本地存储。

**注意**：此功能位于 **平台登录页面**，而非平台配置页面。

## 修改的文件

- ✅ **修改文件**：`src/pages/auth/platform-login/index.tsx`（平台登录页面）
- ❌ **未修改**：`src/pages/platform-config/index.tsx`（平台配置页面）

## 修改内容

### 1. 新增导入

```typescript
// 新增组件
import { Select, Tag } from 'antd';

// 新增图标
import {
  ShopOutlined,
  EnvironmentOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';

// 新增门店相关导入
import storeService from '../../store/service';
import { Store } from '../../store/models';

// 新增 Select Option
const { Option } = Select;
```

### 2. 新增状态管理

```typescript
// 门店相关状态
const [stores, setStores] = useState<Store[]>([]);
const [selectedStore, setSelectedStore] = useState<string | undefined>(() => {
  // 从 localStorage 读取上次选中的门店
  return localStorage.getItem('selectedStoreId') || undefined;
});
const [storesLoading, setStoresLoading] = useState(false);
```

### 3. 新增功能函数

#### 获取门店列表

```typescript
const fetchStores = async () => {
  setStoresLoading(true);
  try {
    const response = await storeService.getStores();
    setStores(response);

    // 如果有上次选中的门店，但门店列表中不存在了，清除选择
    if (selectedStore && !response.find(s => s._id === selectedStore)) {
      setSelectedStore(undefined);
      localStorage.removeItem('selectedStoreId');
    }
  } catch (error) {
    console.error('获取门店列表失败:', error);
    message.error('获取门店列表失败');
  } finally {
    setStoresLoading(false);
  }
};
```

#### 处理门店选择

```typescript
const handleStoreChange = (storeId: string) => {
  setSelectedStore(storeId);
  // 保存到 localStorage
  localStorage.setItem('selectedStoreId', storeId);
  message.success('门店已切换');
};
```

### 4. 组件初始化

修改 `useEffect` 以在组件加载时获取门店列表：

```typescript
useEffect(() => {
  fetchStores(); // ✅ 新增：获取门店列表
  fetchPlatformStatus(); // 原有：获取平台状态

  // ... 其他原有逻辑
}, []);
```

### 5. UI 组件（页面顶部）

在平台选择卡片之前添加门店选择卡片：

```typescript
{/* 门店选择卡片 - 页面顶部 */}
<Card
  style={{
    marginBottom: 24,
    borderRadius: 12,
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    border: `1px solid ${theme.colors.border}`,
    background: 'linear-gradient(135deg, rgba(24, 144, 255, 0.05) 0%, rgba(114, 46, 209, 0.05) 100%)',
  }}
  bodyStyle={{ padding: '20px 24px' }}
>
  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
    {/* 标题 */}
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <ShopOutlined style={{ fontSize: 18, color: theme.colors.primary }} />
      <Text strong style={{ fontSize: 15 }}>当前门店</Text>
    </div>

    {/* 门店选择器 */}
    <Select
      value={selectedStore}
      onChange={handleStoreChange}
      placeholder="请选择门店"
      style={{ width: '100%' }}
      size="large"
      loading={storesLoading}
      notFoundContent={storesLoading ? '加载中...' : '暂无门店数据'}
      optionLabelProp="label"
    >
      {stores.map(store => (
        <Option
          key={store._id}
          value={store._id!}
          label={store.storeName}
        >
          {/* 门店详细信息 */}
          <Space direction="vertical" size={2} style={{ width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShopOutlined style={{ color: theme.colors.primary }} />
              <Text strong>{store.storeName}</Text>
            </div>
            <div style={{ paddingLeft: 22 }}>
              <Space size={4}>
                <EnvironmentOutlined style={{ fontSize: 12 }} />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {store.address}
                </Text>
              </Space>
            </div>
            {store.storeCode && (
              <div style={{ paddingLeft: 22 }}>
                <Tag color="blue" style={{ fontSize: 11, margin: 0 }}>
                  编号: {store.storeCode}
                </Tag>
              </div>
            )}
          </Space>
        </Option>
      ))}
    </Select>

    {/* 当前选中门店信息展示 */}
    {currentStore && (
      <div style={{
        padding: '12px 16px',
        borderRadius: 8,
        backgroundColor: 'rgba(24, 144, 255, 0.08)',
        border: '1px solid rgba(24, 144, 255, 0.2)',
      }}>
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <Space style={{ width: '100%', justifyContent: 'space-between' }}>
            <Space>
              <InfoCircleOutlined style={{ color: theme.colors.primary }} />
              <Text type="secondary" style={{ fontSize: 13 }}>
                门店名称: <Text strong>{currentStore.storeName}</Text>
              </Text>
            </Space>
          </Space>
          <Space style={{ fontSize: 12 }}>
            <EnvironmentOutlined />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {currentStore.address}
            </Text>
          </Space>
          {/* 平台标签 */}
          {currentStore.platformCodes && Object.keys(currentStore.platformCodes).length > 0 && (
            <Space size={4} wrap>
              {currentStore.platformCodes.meituan && (
                <Tag color="red" style={{ fontSize: 11 }}>美团</Tag>
              )}
              {currentStore.platformCodes.eleme && (
                <Tag color="blue" style={{ fontSize: 11 }}>饿了么</Tag>
              )}
              {currentStore.platformCodes.jd && (
                <Tag color="orange" style={{ fontSize: 11 }}>京东</Tag>
              )}
            </Space>
          )}
        </Space>
      </div>
    )}
  </Space>
</Card>
```

## 功能特性

### 1. 自动加载门店列表

- ✅ 页面加载时自动调用 `/store` 接口获取门店列表
- ✅ 显示加载状态（loading spinner）
- ✅ 错误处理和提示

### 2. 持久化存储

- ✅ 选中的门店 ID 保存到 `localStorage` 的 `selectedStoreId` 键
- ✅ 页面刷新后自动恢复上次选择
- ✅ 如果上次选中的门店不存在了，自动清除选择

### 3. 门店信息展示

**下拉选项中显示：**

- 门店图标
- 门店名称（加粗）
- 门店地址（带定位图标）
- 门店编号（Tag 标签）

**选中后在卡片底部显示：**

- 门店名称
- 门店地址
- 支持的平台标签（美团/饿了么/京东）

### 4. UI 设计

- ✅ 使用渐变背景色（蓝紫色渐变）突出显示
- ✅ 圆角卡片设计，与页面其他卡片风格一致
- ✅ 响应式布局，适配不同屏幕尺寸
- ✅ 遵循 Ant Design 设计规范
- ✅ 使用主题色（从 ThemeContext 获取）

### 5. 交互体验

- ✅ 大尺寸选择器（`size="large"`）方便操作
- ✅ 下拉选项丰富的信息展示
- ✅ 选择后显示成功提示
- ✅ 空状态提示（暂无门店数据）
- ✅ 加载状态提示

## 页面布局结构

```
平台登录页面 (src/pages/auth/platform-login/index.tsx)

┌─────────────────────────────────────────┐
│  Logo 和标题（原有）                       │
│  - 应用 Logo                              │
│  - "平台登录"标题                         │
│  - 说明文字                               │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  门店选择卡片（新增）✨                    │
│  - 标题: "选择门店"                       │
│  - 门店选择器                             │
│  - 当前门店信息展示                       │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  平台登录卡片（原有）                      │
│  - 美团平台登录                           │
│  - 饿了么平台登录                         │
│  - 京东平台登录                           │
└─────────────────────────────────────────┘
```

## API 接口

### 获取门店列表

**接口：** `GET /store`

**请求参数：** 无（可选 query 参数）

**响应数据：**

```typescript
Store[] // 门店数组

interface Store {
  _id?: string;
  storeName: string;
  address: string;
  storeCode?: string;
  platformCodes: {
    meituan?: string;
    eleme?: string;
    jd?: string;
    offline?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}
```

## 本地存储

### localStorage 键值

| 键名              | 类型   | 说明                     |
| ----------------- | ------ | ------------------------ |
| `selectedStoreId` | string | 当前选中的门店 ID (\_id) |

### 读取逻辑

```typescript
// 初始化时从 localStorage 读取
const [selectedStore, setSelectedStore] = useState<string | undefined>(() => {
  return localStorage.getItem('selectedStoreId') || undefined;
});
```

### 保存逻辑

```typescript
// 选择门店时保存
const handleStoreChange = (storeId: string) => {
  setSelectedStore(storeId);
  localStorage.setItem('selectedStoreId', storeId);
  message.success('门店已切换');
};
```

### 清除逻辑

```typescript
// 如果门店不存在则清除
if (selectedStore && !response.find(s => s._id === selectedStore)) {
  setSelectedStore(undefined);
  localStorage.removeItem('selectedStoreId');
}
```

## 使用说明

### 用户操作流程

1. **打开平台登录页面**
   - 系统自动加载门店列表
   - 如果之前选择过门店，自动恢复选择

2. **选择门店**
   - 点击门店选择器
   - 查看门店列表（显示名称、地址、编号）
   - 选择目标门店

3. **查看门店信息**
   - 选择后，在卡片底部显示门店详细信息
   - 显示门店名称、地址和支持的平台

4. **切换门店**
   - 随时可以重新选择门店
   - 系统自动保存新的选择

### 后续集成建议

当前实现只是 UI 层面的门店选择和展示，后续可以将选中的门店信息传递给：

1. **平台登录功能**
   - 在登录时关联门店信息
   - 登录后绑定门店与平台账号

2. **订单同步功能**
   - 同步订单时关联到选中的门店
   - 根据门店的平台代码（platformCodes）进行数据关联

3. **数据分析功能**
   - 按门店筛选和分析订单数据
   - 生成门店维度的报表

4. **全局状态管理**
   - 考虑使用 Context 或 Redux 管理当前选中的门店
   - 在整个应用中共享门店信息

## 技术细节

### 性能优化

1. **懒加载**：只在页面首次加载时获取门店列表
2. **缓存**：使用 localStorage 缓存选择，减少重复选择
3. **条件渲染**：只在有选中门店时渲染详细信息

### 错误处理

1. **网络错误**：捕获 API 错误并显示错误提示
2. **数据校验**：检查门店是否存在，不存在则清除选择
3. **空状态**：显示友好的空状态提示

### 可访问性

1. **语义化标签**：使用 Select、Card 等语义化组件
2. **图标说明**：使用图标辅助文字说明
3. **加载状态**：明确的加载和空状态提示

## 测试建议

### 功能测试

- [ ] 页面加载时能否正常获取门店列表
- [ ] 门店选择器是否正常工作
- [ ] 选中门店后信息是否正确显示
- [ ] localStorage 是否正确保存和读取
- [ ] 页面刷新后是否能恢复选择

### 边界测试

- [ ] 无门店数据时的显示
- [ ] 门店列表加载失败的处理
- [ ] 选中的门店被删除后的处理
- [ ] 多个门店快速切换的稳定性

### UI 测试

- [ ] 各种屏幕尺寸下的显示效果
- [ ] 深色/浅色主题的适配
- [ ] 交互动画是否流畅
- [ ] 文字和图标是否对齐

## 总结

本次修改在平台登录页面顶部添加了门店选择功能，提供了：

1. ✅ 完整的门店列表加载和展示
2. ✅ 门店选择和持久化存储
3. ✅ 当前门店信息的详细展示
4. ✅ 良好的 UI/UX 设计
5. ✅ 完善的错误处理和状态管理

用户可以方便地选择和切换门店，为后续的平台登录、订单同步等功能提供了门店维度的支持。
