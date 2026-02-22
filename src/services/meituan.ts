// 美团外卖 API 服务
import {
  MeituanOrder,
  MeituanOrderQuery,
  MeituanOrderListResponse,
  MeituanApiConfig,
} from '../types/meituan';

// 默认配置
const DEFAULT_CONFIG: Partial<MeituanApiConfig> = {
  baseUrl: 'https://openapi.waimai.meituan.com',
  timeout: 5000,
};

/**
 * 生成美团 API 签名
 * 美团开放平台使用 HMAC-SHA256 签名算法
 */
async function generateSignature(
  params: Record<string, string>,
  appSecret: string
): Promise<string> {
  // 1. 按参数名排序
  const sortedKeys = Object.keys(params).sort();

  // 2. 拼接参数字符串
  const paramString = sortedKeys.map(key => `${key}=${params[key]}`).join('&');

  // 3. 拼接签名字符串：appSecret + paramString + appSecret
  const signString = `${appSecret}${paramString}${appSecret}`;

  // 4. 使用 Web Crypto API 生成 HMAC-SHA256 签名
  const encoder = new TextEncoder();
  const keyData = encoder.encode(appSecret);
  const messageData = encoder.encode(signString);

  // 导入密钥
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  // 生成签名
  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    cryptoKey,
    messageData
  );

  // 转换为大写十六进制字符串
  const signatureArray = Array.from(new Uint8Array(signatureBuffer));
  const signatureHex = signatureArray
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

  return signatureHex;
}

/**
 * 美团外卖 API 服务类
 */
export class MeituanService {
  private config: Required<MeituanApiConfig>;

  constructor(config: MeituanApiConfig) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
    } as Required<MeituanApiConfig>;

    if (!this.config.appKey || !this.config.appSecret) {
      throw new Error('美团 API 配置错误：appKey 和 appSecret 不能为空');
    }
  }

  /**
   * 发送请求到美团 API
   */
  private async request<T>(
    endpoint: string,
    params: Record<string, string | number | undefined> = {}
  ): Promise<T> {
    const timestamp = Math.floor(Date.now() / 1000).toString();

    // 构建请求参数
    const requestParams: Record<string, string> = {
      app_key: this.config.appKey,
      timestamp,
      ...Object.entries(params).reduce(
        (acc, [key, value]) => {
          acc[key] = String(value);
          return acc;
        },
        {} as Record<string, string>
      ),
    };

    // 生成签名
    const signature = await generateSignature(
      requestParams,
      this.config.appSecret
    );
    requestParams.sign = signature;

    // 构建请求 URL
    const queryString = new URLSearchParams(requestParams).toString();
    const url = `${this.config.baseUrl}${endpoint}?${queryString}`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        this.config.timeout
      );

      // 从 localStorage 获取 token
      const token = localStorage.getItem('token');

      // 构建请求头
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };

      // 如果有 token，添加到 Authorization 头
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      // 检查美团 API 返回的错误码
      if (data.error_code && data.error_code !== '0') {
        throw new Error(data.error_msg || '美团 API 返回错误');
      }

      return data.data || data;
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new Error('请求超时');
        }
        throw error;
      }
      throw new Error('未知错误');
    }
  }

  /**
   * 获取订单列表
   */
  async getOrders(
    query: MeituanOrderQuery = {}
  ): Promise<MeituanOrderListResponse> {
    const params: Record<string, string | number> = {};

    if (query.startTime) {
      params.start_time = query.startTime;
    }
    if (query.endTime) {
      params.end_time = query.endTime;
    }
    if (query.status !== undefined) {
      params.order_status = query.status;
    }
    if (query.page) {
      params.page = query.page;
    }
    if (query.pageSize) {
      params.page_size = query.pageSize;
    }
    if (query.shopId) {
      params.shop_id = query.shopId;
    }

    return this.request<MeituanOrderListResponse>('/order/query', params);
  }

  /**
   * 根据订单ID获取订单详情
   */
  async getOrderById(orderId: string): Promise<MeituanOrder> {
    return this.request<MeituanOrder>('/order/detail', {
      order_id: orderId,
    });
  }

  /**
   * 确认订单
   */
  async confirmOrder(orderId: string): Promise<boolean> {
    const result = await this.request<{ success: boolean }>('/order/confirm', {
      order_id: orderId,
    });
    return result.success;
  }

  /**
   * 取消订单
   */
  async cancelOrder(orderId: string, reason?: string): Promise<boolean> {
    const params: Record<string, string> = {
      order_id: orderId,
    };
    if (reason) {
      params.cancel_reason = reason;
    }

    const result = await this.request<{ success: boolean }>(
      '/order/cancel',
      params
    );
    return result.success;
  }

  /**
   * 获取店铺列表
   */
  async getShops(): Promise<Array<{ shopId: string; shopName: string }>> {
    return this.request<Array<{ shopId: string; shopName: string }>>(
      '/shop/list'
    );
  }
}

// 创建默认实例（需要在具体使用时配置）
let meituanServiceInstance: MeituanService | null = null;

/**
 * 初始化美团服务
 */
export function initMeituanService(config: MeituanApiConfig): MeituanService {
  meituanServiceInstance = new MeituanService(config);
  return meituanServiceInstance;
}

/**
 * 获取美团服务实例
 */
export function getMeituanService(): MeituanService {
  if (!meituanServiceInstance) {
    throw new Error('美团服务未初始化，请先调用 initMeituanService');
  }
  return meituanServiceInstance;
}
