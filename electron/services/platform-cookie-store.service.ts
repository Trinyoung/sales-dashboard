/**
 * 平台 Cookie 存储服务
 *
 * 将登录 Cookie 存储到渲染进程的 localStorage，实现：
 * 1. 快速登录状态检查（无需启动 Playwright 浏览器）
 * 2. 订单同步时从 localStorage 注入 Cookie 到临时 Context
 *
 * 存储格式：localStorage['platform-cookies-{platform}'] = JSON.stringify(Cookie[])
 */

import { BrowserWindow } from 'electron';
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

const STORAGE_KEY_PREFIX = 'platform-cookies-';

function getStorageKey(platform: Platform): string {
  return `${STORAGE_KEY_PREFIX}${platform}`;
}

/**
 * 获取可用的 webContents（用于执行 localStorage 操作）
 */
function getWebContents(): Electron.WebContents | null {
  const wins = BrowserWindow.getAllWindows();
  const win = wins.find((w) => w && !w.isDestroyed() && w.webContents);
  return win?.webContents ?? null;
}

/**
 * 保存 Cookie 到 localStorage
 */
export async function saveCookies(platform: Platform, cookies: SerializableCookie[]): Promise<boolean> {
  const wc = getWebContents();
  if (!wc) {
    console.warn(`[PlatformCookieStore] 无可用窗口，无法保存 ${platform} Cookie`);
    return false;
  }
  try {
    const key = getStorageKey(platform);
    const value = JSON.stringify(cookies);
    const escaped = JSON.stringify(value);
    await wc.executeJavaScript(
      `(function(){ try { localStorage.setItem('${key}', ${escaped}); return true; } catch(e){ console.error(e); return false; } })()`
    );
    console.log(`[PlatformCookieStore] ✓ 已保存 ${platform} 的 ${cookies.length} 个 Cookie 到 localStorage`);
    return true;
  } catch (e) {
    console.error(`[PlatformCookieStore] 保存 ${platform} Cookie 失败:`, e);
    return false;
  }
}

/**
 * 从 localStorage 读取 Cookie
 */
export async function getCookies(platform: Platform): Promise<SerializableCookie[] | null> {
  const wc = getWebContents();
  if (!wc) {
    console.warn(`[PlatformCookieStore] 无可用窗口，无法读取 ${platform} Cookie`);
    return null;
  }
  try {
    const key = getStorageKey(platform);
    const raw = await wc.executeJavaScript(
      `(function(){ try { return localStorage.getItem('${key}'); } catch(e){ return null; } })()`
    );
    if (!raw || typeof raw !== 'string') return null;
    const parsed = JSON.parse(raw) as SerializableCookie[];
    return Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    console.error(`[PlatformCookieStore] 读取 ${platform} Cookie 失败:`, e);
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
  return cookies.some((c) => c.name && c.value);
}

/**
 * 清除指定平台的 Cookie
 */
export async function clearCookies(platform: Platform): Promise<boolean> {
  const wc = getWebContents();
  if (!wc) {
    console.warn(`[PlatformCookieStore] 无可用窗口，无法清除 ${platform} Cookie`);
    return false;
  }
  try {
    const key = getStorageKey(platform);
    await wc.executeJavaScript(
      `(function(){ try { localStorage.removeItem('${key}'); return true; } catch(e){ return false; } })()`
    );
    console.log(`[PlatformCookieStore] ✓ 已清除 ${platform} 的 Cookie`);
    return true;
  } catch (e) {
    console.error(`[PlatformCookieStore] 清除 ${platform} Cookie 失败:`, e);
    return false;
  }
}
