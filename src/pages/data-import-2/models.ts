// 数据导入2相关数据模型（AI-enhanced BI）

// 导入类型
export type ImportType = 'store' | 'purchase' | 'order';

// 平台类型
export type Platform = 'meituan' | 'elem' | 'jingdong' | 'offline';

// 导入类型名称映射
export const IMPORT_TYPE_NAMES: Record<ImportType, string> = {
  store: '门店数据',
  purchase: '进货数据',
  order: '订单数据',
};

// 平台名称映射
export const PLATFORM_NAMES: Record<Platform, string> = {
  meituan: '美团',
  elem: '饿了么',
  jingdong: '京东',
  offline: '线下',
};

// 导入参数
export interface ImportParams {
  file: File;
  storeId: string;
  importType: ImportType;   // 导入类型：门店、进货、订单
  platform: Platform;       // 平台
  description?: string;     // 描述（可选）
}

// 导入结果
export interface ImportResult {
  success: boolean;
  message: string;
  importedCount?: number;    // 导入成功数量
  failedCount?: number;     // 导入失败数量
  errors?: string[];        // 错误信息列表
  data?: any;               // 导入的数据（可选）
}

// 导入状态
export interface ImportStatus {
  status: 'idle' | 'uploading' | 'processing' | 'success' | 'error';
  progress?: number;        // 上传进度 0-100
  message?: string;
}
