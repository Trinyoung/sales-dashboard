/**
 * 真人行为模拟工具
 * 用于降低自动化被风控/反爬虫识别的概率
 */

import type { Page } from 'playwright';

/** 随机延迟 [min, max] 毫秒 */
export function humanDelay(minMs: number, maxMs: number): Promise<void> {
  const ms = minMs + Math.random() * (maxMs - minMs);
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** 模拟真人点击：先移动鼠标到元素，短暂停顿后点击 */
export async function humanClick(
  page: Page,
  selector: string
): Promise<boolean> {
  try {
    const el = await page.$(selector);
    if (!el) return false;

    const box = await el.boundingBox();
    if (!box) {
      await el.click();
      return true;
    }

    // 随机偏移到元素中心附近（模拟人手不精确）
    const x = box.x + box.width / 2 + (Math.random() - 0.5) * 20;
    const y = box.y + box.height / 2 + (Math.random() - 0.5) * 20;

    await page.mouse.move(x, y, { steps: 5 + Math.floor(Math.random() * 5) });
    await humanDelay(100, 300);
    await page.mouse.click(x, y);
    return true;
  } catch {
    return false;
  }
}

/** 模拟真人滚动（向下滚动一小段，模拟浏览） */
export async function humanScroll(
  page: Page,
  direction: 'down' | 'up' = 'down'
): Promise<void> {
  const delta =
    direction === 'down'
      ? 200 + Math.random() * 300
      : -(200 + Math.random() * 300);
  await page.mouse.wheel(0, delta);
  await humanDelay(300, 800);
}

/** 模拟真人输入（逐字输入，带随机延迟） */
export async function humanType(
  page: Page,
  selector: string,
  text: string
): Promise<boolean> {
  try {
    const el = await page.$(selector);
    if (!el) return false;

    await el.click();
    await humanDelay(200, 500);

    for (const char of text) {
      await page.keyboard.type(char, { delay: 50 + Math.random() * 100 });
      await humanDelay(30, 80);
    }
    return true;
  } catch {
    return false;
  }
}
