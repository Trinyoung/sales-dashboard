// Excel 导入相关类型定义

export interface ExcelImportData {
  channelName: string;
  channelType: 'import' | 'export';
  isOnline: boolean;
  paymentMethod: string;
  amount: number;
  date: string;
}

export interface ExcelImportResult {
  success: boolean;
  message: string;
  data?: ExcelImportData[];
  errors?: string[];
}

export interface ExcelImportOptions {
  onSuccess?: (data: ExcelImportData[]) => void;
  onError?: (error: string) => void;
  onProgress?: (progress: number) => void;
}






