// 商品分析相关数据模型

// 商品采购统计数据（基于 API 响应）
export interface ProductStatistics {
  purchaseCount: number;              // 采购次数
  totalQuantity: number;               // 总数量
  lastPurchaseDate: string;            // 最后采购日期 ISO 8601
  productCode: string;                 // 商品编码
  productName: string;                 // 商品名称
  category: string;                    // 分类
  unit?: string;                       // 单位（可选）
  totalWholesaleAmount: number;        // 总批发金额
  totalStoreAmount: number;            // 总门店金额
  totalFreightAmount: number;          // 总运费金额
  avgWholesalePrice: number;           // 平均批发价
  maxWholesalePrice: number;           // 最高批发价
  minWholesalePrice: number;           // 最低批发价
  avgPrice: number;                    // 平均价格
}

// 商品分析汇总数据
export interface ProductStatisticsSummary {
  productCount: number;                // 商品数量
  totalPurchaseCount: number;          // 总采购次数
  totalQuantity: number;               // 总数量
  totalWholesaleAmount: number;        // 总批发金额
  totalStoreAmount: number;            // 总门店金额
  totalFreightAmount: number;          // 总运费金额
  overallAvgPrice: number;             // 整体平均价格
}

// API 响应类型
export interface ProductStatisticsResponse {
  data: ProductStatistics[];           // 商品统计数据列表
  summary: ProductStatisticsSummary;  // 汇总数据
}

// 商品进货渠道信息（保留用于兼容）
export interface ProductPurchaseChannel {
  channelId: string;           // 渠道ID
  channelName: string;         // 渠道名称
  platform: string;            // 进货平台（线上/线下）
  totalQuantity: number;       // 累计进货数量
  totalAmount: number;         // 累计进货额度（元）
}

// 商品分析数据（保留用于兼容）
export interface ProductAnalysis {
  productId: string;           // 商品ID
  productName: string;         // 商品名称
  productCode?: string;         // 商品编码
  barcode?: string;            // 条形码
  channels: ProductPurchaseChannel[];  // 进货渠道列表
  totalQuantity: number;       // 总累计进货数量
  totalAmount: number;         // 总累计进货额度（元）
}

// 商品分析查询参数
export interface ProductAnalysisQuery {
  storeId?: string;            // 门店ID（可选）
  startDate?: string;          // 开始日期 YYYY-MM-DD
  endDate?: string;            // 结束日期 YYYY-MM-DD
  productName?: string;        // 商品名称（搜索）
  channelId?: string;          // 渠道ID（筛选）
}
