// 认证 API 服务

import { post } from '../../utils/request';
import {
  LoginParams,
  RegisterParams,
  LoginResponse,
  RegisterResponse,
} from './models';

export default {
  /**
   * 用户登录
   * POST /api/auth/login
   */
  login: (params: LoginParams) => {
    return post<LoginResponse, LoginParams>('/auth/login', params);
  },

  /**
   * 用户注册
   * POST /api/auth/register
   */
  register: (params: RegisterParams) => {
    return post<RegisterResponse, RegisterParams>('/auth/register', params);
  },

  /**
   * 用户登出
   * POST /api/auth/logout
   */
  logout: () => {
    return post<{ success: boolean }, Record<string, never>>(
      '/auth/logout',
      {}
    );
  },
};
