interface RequestOptions extends RequestInit {
  params?: Record<string, string>;
}

// 使用相对路径，让请求通过 Vite 代理
const BASE_URL = '/api';

export async function request<T>(
  url: string,
  options: RequestOptions = {}
): Promise<T> {
  const { params, ...rest } = options;

  // 处理 URL 参数
  const queryString = params
    ? `?${new URLSearchParams(params).toString()}`
    : '';
  const fullUrl = `${BASE_URL}${url}${queryString}`;

  // 从 localStorage 获取 token
  const token = localStorage.getItem('token');

  // 构建请求头
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...rest.headers,
  };

  // 如果有 token，添加到 Authorization 头
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(fullUrl, {
      ...rest,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      // 尝试从响应体中提取错误信息
      const errorMessage =
        data?.message ||
        data?.error ||
        `HTTP error! status: ${response.status}`;
      const error = new Error(errorMessage);
      (error as any).response = data;
      throw error;
    }

    return data as T;
  } catch (error) {
    console.error('Request failed:', error);
    throw error;
  }
}

// 便捷方法

export const get = <Res>(url: string, options?: RequestOptions) =>
  request<Res>(url, { ...options, method: 'GET' });

export const post = <Res, Req>(
  url: string,
  data?: Req,
  options?: RequestOptions
) =>
  request<Res>(url, {
    ...options,
    method: 'POST',
    body: JSON.stringify(data),
  });

export const put = <Res, Req>(
  url: string,
  data?: Req,
  options?: RequestOptions
) =>
  request<Res>(url, {
    ...options,
    method: 'PUT',
    body: JSON.stringify(data),
  });

export const patch = <Res, Req>(
  url: string,
  data?: Req,
  options?: RequestOptions
) =>
  request<Res>(url, {
    ...options,
    method: 'PATCH',
    body: JSON.stringify(data),
  });

export const del = <T>(url: string, options?: RequestOptions) =>
  request<T>(url, { ...options, method: 'DELETE' });
