/**
 * 订单同步定时任务服务
 *
 * 每天在指定时间（默认 22:30）自动同步各平台当日订单。
 * 京东因接口常报 601，定时任务固定使用「今日订单」页面（/plus/order/index）获取数据。
 */

import { EventEmitter } from 'events';
import type { ElemeSyncService } from './eleme-sync.service.js';
import type { MeituanSyncService } from './meituan-sync.service.js';
import type { JdSyncService } from './jd-sync.service.js';
import type { SyncResult } from '../types.js';

export interface SchedulerConfig {
  /** 执行时间，格式 HH:mm，默认 22:30 */
  time: string;
  /** 是否启用 */
  enabled: boolean;
  /** 定时任务是否包含京东（京东接口易触发 601 风控，可单独关闭） */
  includeJd?: boolean;
}

export interface SchedulerStatus {
  enabled: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastResult: Record<string, SyncResult> | null;
  /** 定时任务是否包含京东 */
  includeJd?: boolean;
}

const DEFAULT_TIME = '22:30';
const CHECK_INTERVAL_MS = 60 * 1000; // 每分钟检查一次

export class OrderSyncSchedulerService extends EventEmitter {
  private elemeSync: ElemeSyncService;
  private meituanSync: MeituanSyncService;
  private jdSync: JdSyncService;
  private config: SchedulerConfig = {
    time: DEFAULT_TIME,
    enabled: false,
    includeJd: true, // 默认包含京东，可设为 false 规避 601 风控风险
  };
  private timerId: ReturnType<typeof setInterval> | null = null;
  private lastRunAt: string | null = null;
  private lastResult: Record<string, SyncResult> | null = null;
  private isRunning = false;

  constructor(
    elemeSync: ElemeSyncService,
    meituanSync: MeituanSyncService,
    jdSync: JdSyncService
  ) {
    super();
    this.elemeSync = elemeSync;
    this.meituanSync = meituanSync;
    this.jdSync = jdSync;

    // 转发各平台同步事件
    [elemeSync, meituanSync, jdSync].forEach(s => {
      s.on('status', d => this.emit('status', d));
      s.on('error', d => this.emit('error', d));
    });
  }

  /**
   * 获取下次执行时间
   */
  getNextRunTime(): Date | null {
    if (!this.config.enabled) return null;
    const [hour, minute] = this.config.time.split(':').map(Number);
    const now = new Date();
    const next = new Date(now);
    next.setHours(hour, minute, 0, 0);
    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }
    return next;
  }

  /**
   * 更新配置并重启定时器
   */
  setConfig(config: Partial<SchedulerConfig>): void {
    this.config = { ...this.config, ...config };
    this.stop();
    if (this.config.enabled) {
      this.start();
    }
    console.log(`[OrderSyncScheduler] 配置已更新:`, this.config);
  }

  /**
   * 获取当前配置和状态
   */
  getStatus(): SchedulerStatus {
    const next = this.getNextRunTime();
    return {
      enabled: this.config.enabled,
      nextRunAt: next ? next.toISOString() : null,
      lastRunAt: this.lastRunAt,
      lastResult: this.lastResult,
      includeJd: this.config.includeJd !== false,
    };
  }

  /**
   * 启动定时检查
   */
  start(): void {
    if (this.timerId) return;
    this.config.enabled = true;
    this.timerId = setInterval(() => this.checkAndRun(), CHECK_INTERVAL_MS);
    const next = this.getNextRunTime();
    console.log(
      `[OrderSyncScheduler] 定时任务已启动，下次执行: ${next?.toLocaleString('zh-CN')}`
    );
  }

  /**
   * 停止定时检查
   */
  stop(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    console.log('[OrderSyncScheduler] 定时任务已停止');
  }

  /**
   * 检查是否到达执行时间，若是则执行同步
   */
  private checkAndRun(): void {
    if (!this.config.enabled || this.isRunning) return;

    const [hour, minute] = this.config.time.split(':').map(Number);
    const now = new Date();
    if (now.getHours() === hour && now.getMinutes() === minute) {
      this.runScheduledSync();
    }
  }

  /**
   * 执行定时同步：同步当日订单，京东使用今日订单页面
   */
  async runScheduledSync(): Promise<Record<string, SyncResult>> {
    if (this.isRunning) {
      console.log('[OrderSyncScheduler] 已有同步任务在执行，跳过');
      return this.lastResult || {};
    }

    this.isRunning = true;
    const today = new Date().toISOString().split('T')[0];
    const results: Record<string, SyncResult> = {};

    console.log(`[OrderSyncScheduler] 开始定时同步 - 日期: ${today}`);

    try {
      // 1. 美团
      try {
        this.emit('status', {
          platform: 'meituan',
          message: '[定时] 开始同步美团订单...',
        });
        results.meituan = await this.meituanSync.syncDateRange(today, today);
      } catch (e) {
        const msg = e instanceof Error ? e.message : '未知错误';
        results.meituan = { success: false, message: msg };
        console.error('[OrderSyncScheduler] 美团同步失败:', msg);
      }

      // 2. 饿了么
      try {
        this.emit('status', {
          platform: 'eleme',
          message: '[定时] 开始同步饿了么订单...',
        });
        results.eleme = await this.elemeSync.syncDateRange(today, today);
      } catch (e) {
        const msg = e instanceof Error ? e.message : '未知错误';
        results.eleme = { success: false, message: msg };
        console.error('[OrderSyncScheduler] 饿了么同步失败:', msg);
      }

      // 3. 京东 - 可配置跳过（接口易触发 601 风控，线上可关闭以降低事故风险）
      if (this.config.includeJd !== false) {
        try {
          this.emit('status', {
            platform: 'jd',
            message: '[定时] 开始同步京东订单...',
          });
          results.jd = await this.jdSync.syncDateRange(today, today);
        } catch (e) {
          const msg = e instanceof Error ? e.message : '未知错误';
          results.jd = { success: false, message: msg };
          console.error('[OrderSyncScheduler] 京东同步失败:', msg);
        }
      } else {
        results.jd = {
          success: false,
          message: '已关闭京东定时同步（规避 601 风控）',
        };
        console.log('[OrderSyncScheduler] 已跳过京东同步（includeJd=false）');
      }

      this.lastRunAt = new Date().toISOString();
      this.lastResult = results;

      const successCount = Object.values(results).filter(r => r.success).length;
      console.log(
        `[OrderSyncScheduler] 定时同步完成: ${successCount}/3 平台成功`
      );
    } finally {
      this.isRunning = false;
    }

    return results;
  }

  /**
   * 立即执行一次定时同步（用于测试或手动触发）
   */
  async runNow(): Promise<Record<string, SyncResult>> {
    return this.runScheduledSync();
  }
}
