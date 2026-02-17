/**
 * 平台配置持久化服务
 * 存储京东门店 ID 等可配置项，优先于环境变量
 */

import { app } from 'electron';
import path from 'path';
import fs from 'fs/promises';
import fsSync from 'fs';

const CONFIG_FILENAME = 'platform-config.json';

interface PlatformConfigData {
  jdStationNo?: string;
}

let cached: PlatformConfigData | null = null;

function getConfigPath(): string {
  return path.join(app.getPath('userData'), CONFIG_FILENAME);
}

/**
 * 同步获取京东门店 ID（供 getPlatformConfig 等同步场景使用）
 */
export function getJdStationNoSync(): string | undefined {
  if (cached?.jdStationNo) return cached.jdStationNo;
  if (process.env.JD_STATION_NO) return process.env.JD_STATION_NO;
  try {
    const p = getConfigPath();
    const raw = fsSync.readFileSync(p, 'utf-8');
    const config = JSON.parse(raw) as PlatformConfigData;
    cached = config;
    return config.jdStationNo;
  } catch {
    return undefined;
  }
}

/**
 * 异步获取京东门店 ID
 */
export async function getJdStationNo(): Promise<string | undefined> {
  const config = await loadPlatformConfig();
  return config.jdStationNo ?? process.env.JD_STATION_NO;
}

/**
 * 加载配置（异步）
 */
async function loadPlatformConfig(): Promise<PlatformConfigData> {
  if (cached) return cached;
  try {
    const p = getConfigPath();
    const raw = await fs.readFile(p, 'utf-8');
    cached = JSON.parse(raw) as PlatformConfigData;
    return cached ?? {};
  } catch {
    cached = {};
    return {};
  }
}

/**
 * 设置京东门店 ID
 */
export async function setJdStationNo(stationNo: string): Promise<void> {
  const config = cached ?? {};
  config.jdStationNo = stationNo.trim() || undefined;
  cached = config;
  const p = getConfigPath();
  await fs.writeFile(p, JSON.stringify(config, null, 2), 'utf-8');
}
