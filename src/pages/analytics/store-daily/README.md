# 门店每日营业状况查看模块

## 功能说明

本模块用于查看门店每日营业状况数据，支持多平台数据展示和多种查询方式。

### 主要功能

1. **多平台数据展示**
   - 支持查看全部平台、美团、饿了么、抖音等平台的营业数据
   - 可按平台筛选查看

2. **灵活的查询方式**
   - 快捷时间查询：今天、昨天、近7日、近30天、本月、上月、今年
   - 自定义日期范围查询
   - 按月查询

3. **数据可视化**
   - 营业额趋势折线图
   - 订单数趋势柱状图
   - 数据统计卡片

4. **详细数据表格**
   - 显示日期、平台、营业额、订单数等完整信息
   - 支持分页和排序

## 数据结构

### StoreDailyData（门店每日营业数据）

```typescript
{
  date: string;                    // 日期 YYYY-MM-DD
  platform: Platform;              // 平台
  platformName: string;            // 平台名称
  revenue: number;                 // 营业额（元）
  orderCount: number;              // 订单数
  avgOrderValue: number;           // 客单价（元）
  validOrders: number;             // 有效订单数
  cancelledOrders: number;         // 取消订单数
  customerSubsidy: number;         // 顾客补贴（元）
  merchantSubsidy: number;          // 商户补贴（元）
  netRevenue: number;              // 实收金额（元）
  commission: number;              // 佣金（元）
  grossProfit: number;             // 毛利（元）
  grossProfitRate: number;         // 毛利率（%）
}
```

## API 接口

### GET /api/analytics/store-daily

查询门店每日营业数据

**查询参数：**

- `startDate` (string, 可选): 开始日期 YYYY-MM-DD
- `endDate` (string, 可选): 结束日期 YYYY-MM-DD
- `platform` (string, 可选): 平台筛选 (meituan | eleme | douyin)
- `quickRange` (string, 可选): 快捷时间范围
- `month` (string, 可选): 月份 YYYY-MM（按月查询）
- `storeId` (string, 可选): 门店ID

**响应示例：**

```json
{
  "data": [
    {
      "date": "2025-11-11",
      "platform": "meituan",
      "platformName": "美团",
      "revenue": 183.32,
      "orderCount": 8,
      "avgOrderValue": 22.92,
      "validOrders": 8,
      "cancelledOrders": 0,
      "customerSubsidy": 0.0,
      "merchantSubsidy": 275.4,
      "netRevenue": 232.20,
      "commission": 29.025,
      "grossProfit": 17.39,
      "grossProfitRate": 7.5
    }
  ],
  "summary": {
    "totalRevenue": 183.32,
    "totalOrders": 8,
    "totalValidOrders": 8,
    "totalNetRevenue": 232.20,
    "avgOrderValue": 22.92,
    "grossProfitRate": 7.5
  },
  "dateRange": {
    "start": "2025-11-11",
    "end": "2025-11-11"
  }
}
```

## 使用方式

### 1. 在路由中引入

```typescript
import StoreDaily from '@/pages/analytics/store-daily';

// 在路由配置中添加
{
  path: '/analytics/store-daily',
  element: <StoreDaily />
}
```

### 2. 直接使用 Hook

```typescript
import useStoreDaily from '@/pages/analytics/store-daily/hook';

function MyComponent() {
  const { loading, data, summary, fetchData } = useStoreDaily();
  
  useEffect(() => {
    fetchData({
      quickRange: 'last7days',
      platform: 'meituan'
    });
  }, []);
  
  // 使用数据...
}
```

## 筛选功能说明

### 平台筛选

- **全部平台**：显示所有平台的数据
- **美团**：仅显示美团平台数据
- **饿了么**：仅显示饿了么平台数据
- **抖音**：仅显示抖音平台数据

### 快捷时间查询

- **今天**：查询当天的数据
- **昨天**：查询昨天的数据
- **近7日**：查询最近7天的数据
- **近30天**：查询最近30天的数据
- **本月**：查询本月的所有数据
- **上月**：查询上月的所有数据
- **今年**：查询今年的所有数据
- **自定义**：手动选择日期范围

### 按月查询

选择月份后，会自动查询该月的所有数据，日期范围选择器会被禁用。

## 注意事项

1. **日期格式**：所有日期使用 YYYY-MM-DD 格式
2. **数据精度**：金额保留2位小数，百分比保留2位小数
3. **图表展示**：当数据为空时，图表不会显示
4. **平台筛选**：选择"全部平台"时，会显示所有平台的数据，图表中会按平台分组展示

## 后端接口要求

后端需要实现 `/api/analytics/store-daily` 接口，根据查询参数返回相应的数据。

建议后端实现：
- 支持按日期范围查询
- 支持按平台筛选
- 支持快捷时间范围计算
- 返回汇总统计数据
- 支持分页（可选）
