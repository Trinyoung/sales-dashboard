import React, { useState } from 'react';
import { Upload, Button, Modal, Progress, message, Typography } from 'antd';
import { InboxOutlined, FileExcelOutlined } from '@ant-design/icons';
import type { UploadProps, UploadFile } from 'antd';
import { ExcelImportData, ExcelImportResult, ExcelImportOptions } from '../../types/excel';

const { Dragger } = Upload;
const { Text } = Typography;

interface ExcelImporterProps extends ExcelImportOptions {
  visible: boolean;
  onCancel: () => void;
  title?: string;
}

// 模拟 Excel 解析函数（实际项目中需要安装 xlsx 库）
const parseExcelFile = async (file: File): Promise<ExcelImportData[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        // 这里应该使用 xlsx 库来解析 Excel 文件
        // 现在先返回模拟数据
        const mockData: ExcelImportData[] = [
          {
            channelName: '淘宝',
            channelType: 'export',
            isOnline: true,
            paymentMethod: '支付宝',
            amount: 1000,
            date: '2024-01-01'
          },
          {
            channelName: '京东',
            channelType: 'export',
            isOnline: true,
            paymentMethod: '微信支付',
            amount: 2000,
            date: '2024-01-01'
          }
        ];
        
        // 模拟解析延迟
        setTimeout(() => {
          resolve(mockData);
        }, 1000);
      } catch (error) {
        reject(new Error('Excel 文件解析失败'));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('文件读取失败'));
    };
    
    reader.readAsArrayBuffer(file);
  });
};

const ExcelImporter: React.FC<ExcelImporterProps> = ({
  visible,
  onCancel,
  title = '导入 Excel 数据',
  onSuccess,
  onError,
  onProgress
}) => {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleUpload = async () => {
    if (fileList.length === 0) {
      message.warning('请先选择要上传的文件');
      return;
    }

    const file = fileList[0].originFileObj;
    if (!file) {
      message.error('文件不存在');
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      // 模拟上传进度
      const progressInterval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      const data = await parseExcelFile(file);
      
      clearInterval(progressInterval);
      setProgress(100);
      
      message.success(`成功导入 ${data.length} 条数据`);
      onSuccess?.(data);
      
      // 重置状态
      setFileList([]);
      setProgress(0);
      onCancel();
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '导入失败';
      message.error(errorMessage);
      onError?.(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  const uploadProps: UploadProps = {
    name: 'file',
    multiple: false,
    accept: '.xlsx,.xls',
    fileList,
    beforeUpload: (file) => {
      const isExcel = file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
                     file.type === 'application/vnd.ms-excel' ||
                     file.name.endsWith('.xlsx') ||
                     file.name.endsWith('.xls');
      
      if (!isExcel) {
        message.error('只能上传 Excel 文件!');
        return false;
      }

      const isLt10M = file.size! / 1024 / 1024 < 10;
      if (!isLt10M) {
        message.error('文件大小不能超过 10MB!');
        return false;
      }

      setFileList([file]);
      return false; // 阻止自动上传
    },
    onRemove: () => {
      setFileList([]);
    }
  };

  const handleCancel = () => {
    if (!uploading) {
      setFileList([]);
      setProgress(0);
      onCancel();
    }
  };

  return (
    <Modal
      title={title}
      open={visible}
      onCancel={handleCancel}
      footer={[
        <Button key="cancel" onClick={handleCancel} disabled={uploading}>
          取消
        </Button>,
        <Button
          key="upload"
          type="primary"
          loading={uploading}
          onClick={handleUpload}
          disabled={fileList.length === 0}
        >
          {uploading ? '导入中...' : '开始导入'}
        </Button>
      ]}
      width={600}
    >
      <div style={{ marginBottom: 16 }}>
        <Text type="secondary">
          请选择要导入的 Excel 文件，支持 .xlsx 和 .xls 格式，文件大小不超过 10MB
        </Text>
      </div>

      <Dragger {...uploadProps} style={{ marginBottom: 16 }}>
        <p className="ant-upload-drag-icon">
          <FileExcelOutlined />
        </p>
        <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
        <p className="ant-upload-hint">
          支持单个文件上传，仅支持 Excel 格式
        </p>
      </Dragger>

      {uploading && (
        <div>
          <Text>导入进度：</Text>
          <Progress percent={progress} status="active" />
        </div>
      )}

      {fileList.length > 0 && !uploading && (
        <div style={{ marginTop: 16 }}>
          <Text>已选择文件：{fileList[0].name}</Text>
        </div>
      )}
    </Modal>
  );
};

export default ExcelImporter;






