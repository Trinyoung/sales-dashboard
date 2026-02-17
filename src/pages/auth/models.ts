// 认证相关的类型定义

// 登录请求参数
export interface LoginParams {
  username: string;
  password: string;
}

// 注册请求参数
export interface RegisterParams {
  username: string;
  password: string;
  confirmPassword?: string; // 前端验证用，不发送到后端
  email?: string;
  phone?: string;
  realName?: string; // 真实姓名
}

// 登录响应
export interface LoginResponse {
  success: boolean;
  message?: string;
  data?: {
    token?: string; // 兼容旧字段
    access_token?: string; // 新字段
    user: UserInfo;
  };
  // 也支持直接在根级别返回 token
  token?: string;
  access_token?: string;
}

// 注册响应
export interface RegisterResponse {
  success: boolean;
  message?: string;
  data?: {
    user: UserInfo;
  };
}

// 用户信息
export interface UserInfo {
  id: string;
  username: string;
  email?: string;
  phone?: string;
  realName?: string; // 真实姓名
  avatar?: string;
  createdAt?: string;
}

