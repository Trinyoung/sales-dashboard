// 通用 HTTP 请求工具
// 支持请求拦截、响应拦截、统一错误处理

import { message } from 'antd';

// 请求配置接口
export interface RequestConfig extends RequestInit {
  params?: Record<string, string | number | undefined>;
  baseURL?: string;
  skipErrorHandler?: boolean; // 是否跳过统一错误处理
}

// 拦截器类型
type RequestInterceptor = (
  config: RequestConfig
) => RequestConfig | Promise<RequestConfig>;
type ResponseInterceptor = <T>(response: Response) => T | Promise<T>;
type ErrorInterceptor = (error: Error) => void | Promise<void>;

// HTTP 客户端类
class HttpClient {
  private requestInterceptors: RequestInterceptor[] = [];
  private responseInterceptors: ResponseInterceptor[] = [];
  private errorInterceptors: ErrorInterceptor[] = [];
  private defaultBaseURL = '';

  /**
   * 设置默认 base URL
   */
  setBaseURL(baseURL: string) {
    this.defaultBaseURL = baseURL;
  }

  /**
   * 添加请求拦截器
   */
  addRequestInterceptor(interceptor: RequestInterceptor) {
    this.requestInterceptors.push(interceptor);
  }

  /**
   * 添加响应拦截器
   */
  addResponseInterceptor(interceptor: ResponseInterceptor) {
    this.responseInterceptors.push(interceptor);
  }

  /**
   * 添加错误拦截器
   */
  addErrorInterceptor(interceptor: ErrorInterceptor) {
    this.errorInterceptors.push(interceptor);
  }

  /**
   * 处理请求拦截器
   */
  private async applyRequestInterceptors(
    config: RequestConfig
  ): Promise<RequestConfig> {
    let finalConfig = { ...config };
    for (const interceptor of this.requestInterceptors) {
      finalConfig = await interceptor(finalConfig);
    }
    return finalConfig;
  }

  /**
   * 处理响应拦截器
   */
  private async applyResponseInterceptors<T>(response: Response): Promise<T> {
    let result: any = response;
    for (const interceptor of this.responseInterceptors) {
      result = await interceptor<T>(response);
    }
    return result as T;
  }

  /**
   * 处理错误拦截器
   */
  private async applyErrorInterceptors(error: Error) {
    for (const interceptor of this.errorInterceptors) {
      await interceptor(error);
    }
  }

  /**
   * 构建完整 URL
   */
  private buildURL(
    url: string,
    baseURL?: string,
    params?: Record<string, string | number | undefined>
  ): string {
    const base = baseURL || this.defaultBaseURL;
    let fullURL = url.startsWith('http') ? url : `${base}${url}`;

    // 处理查询参数
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        fullURL += (fullURL.includes('?') ? '&' : '?') + queryString;
      }
    }

    return fullURL;
  }

  /**
   * 统一错误处理
   */
  private async handleError(
    error: unknown,
    skipErrorHandler?: boolean
  ): Promise<never> {
    let errorMessage = '请求失败';

    if (error instanceof Error) {
      errorMessage = error.message;
    } else if (typeof error === 'string') {
      errorMessage = error;
    }

    // 应用错误拦截器
    await this.applyErrorInterceptors(new Error(errorMessage));

    // 统一错误提示（除非跳过）
    if (!skipErrorHandler) {
      message.error(errorMessage);
    }

    throw error instanceof Error ? error : new Error(errorMessage);
  }

  /**
   * 核心请求方法
   */
  async request<T>(url: string, config: RequestConfig = {}): Promise<T> {
    try {
      // 应用请求拦截器
      const finalConfig = await this.applyRequestInterceptors(config);

      // 构建完整 URL
      const { params, baseURL, skipErrorHandler, ...fetchOptions } =
        finalConfig;
      const fullURL = this.buildURL(url, baseURL, params);

      // 处理请求体
      let body = fetchOptions.body;
      const headers = new Headers(fetchOptions.headers);

      // 如果不是 FormData，且没有设置 Content-Type，则默认设置为 application/json
      if (!(body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      // 从 localStorage 获取 token 并添加到 Authorization 头
      const token = localStorage.getItem('token');
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      // 如果是对象，转换为 JSON
      if (body && typeof body === 'object' && !(body instanceof FormData)) {
        body = JSON.stringify(body);
      }

      // 发送请求
      const response = await fetch(fullURL, {
        ...fetchOptions,
        headers,
        body,
      });

      // 处理响应
      if (!response.ok) {
        // 尝试解析错误响应
        let errorData: any = {};
        try {
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            errorData = await response.json();
          } else {
            errorData = { message: await response.text() };
          }
        } catch {
          errorData = {
            message: `HTTP ${response.status}: ${response.statusText}`,
          };
        }

        const errorMessage =
          errorData.message ||
          errorData.detail ||
          errorData.error ||
          `HTTP ${response.status}: ${response.statusText}`;
        throw new Error(errorMessage);
      }

      // 解析响应
      const contentType = response.headers.get('content-type');
      let data: any;

      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      // 应用响应拦截器
      return await this.applyResponseInterceptors<T>(data);
    } catch (error) {
      return this.handleError(error, config.skipErrorHandler);
    }
  }

  /**
   * GET 请求
   */
  get<T>(url: string, config?: RequestConfig): Promise<T> {
    return this.request<T>(url, { ...config, method: 'GET' });
  }

  /**
   * POST 请求
   */
  post<T, D = any>(url: string, data?: D, config?: RequestConfig): Promise<T> {
    return this.request<T>(url, {
      ...config,
      method: 'POST',
      body: data as any,
    });
  }

  /**
   * PUT 请求
   */
  put<T, D = any>(url: string, data?: D, config?: RequestConfig): Promise<T> {
    return this.request<T>(url, {
      ...config,
      method: 'PUT',
      body: data as any,
    });
  }

  /**
   * PATCH 请求
   */
  patch<T, D = any>(url: string, data?: D, config?: RequestConfig): Promise<T> {
    return this.request<T>(url, {
      ...config,
      method: 'PATCH',
      body: data as any,
    });
  }

  /**
   * DELETE 请求
   */
  delete<T>(url: string, config?: RequestConfig): Promise<T> {
    return this.request<T>(url, { ...config, method: 'DELETE' });
  }
}

// 创建默认实例
const http = new HttpClient();

// 配置默认请求拦截器：添加请求日志
http.addRequestInterceptor(config => {
  if (process.env.NODE_ENV === 'development') {
    console.log(
      '[HTTP Request]',
      config.method || 'GET',
      config.baseURL || http['defaultBaseURL'],
      config
    );
  }
  return config;
});

// 配置默认响应拦截器：添加响应日志
http.addResponseInterceptor(response => {
  if (process.env.NODE_ENV === 'development') {
    console.log('[HTTP Response]', response);
  }
  return response;
});

// 配置默认错误拦截器：记录错误日志
http.addErrorInterceptor(error => {
  console.error('[HTTP Error]', error.message);
});

// 导出默认实例和类
export default http;
export { HttpClient };
