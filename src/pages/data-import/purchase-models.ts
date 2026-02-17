// 进货数据录入相关类型定义

// 进货渠道数据（从接口获取）
export interface PurchaseChannel {
  _id: string;
  name: string;
  type: string;
  isOnline: boolean;
  paymentMethod: number[];
  createdAt?: string;
  updatedAt?: string;
}

// 进货数据录入项
export interface PurchaseDataItem {
  channel: string;                 // 渠道ID
  channelName: string;             // 渠道名称
  amount: number;                  // 进货金额（元）
  quantity?: number;               // 进货数量（可选）
  remark?: string;                 // 备注（可选）
}

// 进货数据录入表单数据
export interface PurchaseDataForm {
  date: string;                    // 日期 YYYY-MM-DD
  storeId: string;                // 门店ID（必填）
  items: PurchaseDataItem[];       // 进货数据项列表
}

// 进货数据提交参数
export interface PurchaseDataSubmitParams {
  date: string;
  storeId: string;
  items: PurchaseDataItem[];
}

// 进货数据导入参数
export interface PurchaseImportParams {
  file: File;
  storeId: string;
  channelId: string;
}
