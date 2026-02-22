/**
 * 平台 Cookie 存储服务
 *
 * 将登录 Cookie 存储到本地文件系统，实现：
 * 1. 快速登录状态检查（无需启动 Playwright 浏览器）
 * 2. 订单同步时从本地文件注入 Cookie 到临时 Context
 * 3. 持久化存储，应用重启后仍保留
 *
 * 存储格式：userData/cookies/{platform}.json = JSON.stringify(Cookie[])
 */

import { app } from 'electron';
import * as fs from 'fs/promises';
import * as path from 'path';
import type { Platform } from './types.js';

/** Playwright Cookie 格式（可序列化） */
export interface SerializableCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
}

/**
 * 获取 Cookie 存储目录
 */
function getCookiesDir(): string {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'cookies');
}

/**
 * 获取 Cookie 存储文件路径
 */
function getCookieFilePath(platform: Platform): string {
  const cookiesDir = getCookiesDir();
  return path.join(cookiesDir, `${platform}.json`);
}

/**
 * 确保 Cookie 存储目录存在
 */
async function ensureCookiesDir(): Promise<void> {
  const cookiesDir = getCookiesDir();
  try {
    await fs.mkdir(cookiesDir, { recursive: true });
  } catch (e) {
    console.error('[PlatformCookieStore] 创建 Cookie 存储目录失败:', e);
  }
}

/**
 * 保存 Cookie 到本地文件
 */
export async function saveCookies(
  platform: Platform,
  cookies: SerializableCookie[]
): Promise<boolean> {
  try {
    await ensureCookiesDir();
    const filePath = getCookieFilePath(platform);
    const content = JSON.stringify(cookies, null, 2);
    await fs.writeFile(filePath, content, 'utf-8');
    console.log(
      `[PlatformCookieStore] ✓ 已保存 ${platform} 的 ${cookies.length} 个 Cookie 到本地文件`
    );
    return true;
  } catch (e) {
    console.error(`[PlatformCookieStore] 保存 ${platform} Cookie 失败:`, e);
    return false;
  }
}

/**
 * 从本地文件读取 Cookie
 */
export async function getCookies(
  platform: Platform
): Promise<SerializableCookie[] | null> {
  try {
    const filePath = getCookieFilePath(platform);
    const content = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(content) as SerializableCookie[];
    return Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    // 文件不存在或读取失败，返回 null
    console.warn(`[PlatformCookieStore] 读取 ${platform} Cookie 失败:`, e);
    return null;
  }
}

/**
 * 快速检查是否有存储的 Cookie（用于快速登录状态检查）
 */
export async function hasCookies(platform: Platform): Promise<boolean> {
  const cookies = await getCookies(platform);
  if (!cookies || cookies.length === 0) return false;
  // 简单校验：至少有一个非空 value 的 Cookie
  return cookies.some(c => c.name && c.value);
}

/**
 * 清除指定平台的 Cookie
 */
export async function clearCookies(platform: Platform): Promise<boolean> {
  try {
    const filePath = getCookieFilePath(platform);
    await fs.unlink(filePath);
    console.log(`[PlatformCookieStore] ✓ 已清除 ${platform} 的 Cookie`);
    return true;
  } catch (e) {
    // 文件不存在或删除失败，视为成功
    console.warn(`[PlatformCookieStore] 清除 ${platform} Cookie 失败:`, e);
    return false;
  }
}
