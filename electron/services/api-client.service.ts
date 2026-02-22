import axios, { AxiosInstance } from 'axios';
import type { ApiClientConfig, IApiClientService } from './types.js';

export class ApiClientService implements IApiClientService {
  public client: AxiosInstance;

  constructor(config: ApiClientConfig) {
    this.client = axios.create({
      baseURL: config.baseURL,
      headers: {
        'Content-Type': 'application/json',
        ...(config.token && { Authorization: `Bearer ${config.token}` }),
      },
    });

    // 请求拦截器
    this.client.interceptors.request.use(
      config => {
        return config;
      },
      error => {
        return Promise.reject(error);
      }
    );

    // 响应拦截器
    this.client.interceptors.response.use(
      response => {
        return response;
      },
      error => {
        if (error.response?.status === 401) {
          throw new Error('身份验证失败，请重新登录');
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * 上传统一格式订单（前端已格式化并精简 orderData）
   * POST /unified-order/upload  Body: { orders: UnifiedOrder[] }
   * 注意：请求在 Electron 主进程发起，不会出现在浏览器 DevTools Network 中
   */
  async uploadOrders(data: {
    platform: 'eleme' | 'meituan' | 'jd';
    orders: import('./sync/converters/unified-order.types.js').UnifiedOrder[];
    syncConfigId?: string;
  }): Promise<{ success: boolean; count: number }> {
    const url = '/unified-order/upload';
    const payload = { orders: data.orders };
    const fullUrl = `${this.client.defaults.baseURL || ''}${url}`;
    console.log(
      `[ApiClient] 即将请求 POST ${fullUrl} 平台=${data.platform} 订单数=${data.orders.length}`
    );
    try {
      const response = await this.client.post(url, payload);
      console.log(`[ApiClient] 请求完成 status=${response.status}`);
      const result = response.data?.data;
      const count =
        result?.total ??
        (typeof result?.saved === 'number' &&
        typeof result?.updated === 'number'
          ? result.saved + result.updated
          : undefined) ??
        response.data?.count ??
        data.orders.length;
      console.log(`[ApiClient] POST ${url} 成功 count=${count}`);
      return {
        success: true,
        count,
      };
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : '未知错误';
      const status = error?.response?.status;
      const errData = error?.response?.data;
      console.error(
        `[ApiClient] 请求失败 status=${status} message=${msg}`,
        errData ? `response.data=${JSON.stringify(errData).slice(0, 200)}` : ''
      );
      throw new Error(`上传订单失败: ${msg}`);
    }
  }

  /**
   * 批量上传订单（支持日期范围）
   */
  async uploadOrdersBatch(data: {
    platform: 'eleme' | 'meituan' | 'jd';
    orders: import('./sync/converters/unified-order.types.js').UnifiedOrder[];
    startDate: string;
    endDate: string;
  }): Promise<{ success: boolean; count: number }> {
    try {
      const response = await this.client.post('/client/orders/batch', {
        platform: data.platform,
        orders: data.orders,
        startDate: data.startDate,
        endDate: data.endDate,
      });
      return {
        success: true,
        count:
          response.data.count || response.data.totalCount || data.orders.length,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      throw new Error(`批量上传订单失败: ${errorMessage}`);
    }
  }

  /**
   * 更新Token
   */
  updateToken(token: string): void {
    this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }
}
