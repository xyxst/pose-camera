// 手势自测：拖动、滚轮缩放、复位，以及取景页启动截图。
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const EXE = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(existsSync);
const BASE = process.env.BASE_URL || 'http://localhost:8787';

const browser = await chromium.launch({
  executablePath: EXE,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['camera'],
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.screenshot({ path: 'tools/--start.png' });

// 选一张线稿
await page.click('#btn-presets');
await page.waitForTimeout(500);
await page.locator('#preset-grid .preset').first().click();
await page.waitForTimeout(500);
await page.screenshot({ path: 'tools/--overlay.png' });

const before = await page.evaluate(() => document.querySelector('#lineart').style.transform);
console.log('transform before:', before);

// 拖动（pointer 事件）
await page.evaluate(() => {
  const stage = document.querySelector('#stage');
  const rect = stage.getBoundingClientRect();
  const opts = (x, y) => ({ bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true });
  stage.dispatchEvent(new PointerEvent('pointerdown', opts(rect.width / 2, rect.height / 2)));
  stage.dispatchEvent(new PointerEvent('pointermove', opts(rect.width / 2 + 60, rect.height / 2 + 40)));
  stage.dispatchEvent(new PointerEvent('pointerup', opts(rect.width / 2 + 60, rect.height / 2 + 40)));
});
await page.waitForTimeout(200);
const afterDrag = await page.evaluate(() => document.querySelector('#lineart').style.transform);
console.log('transform after drag:', afterDrag);

// 滚轮放大
await page.evaluate(() => {
  const stage = document.querySelector('#stage');
  const rect = stage.getBoundingClientRect();
  stage.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -400, clientX: rect.width / 2, clientY: rect.height / 2 }));
});
await page.waitForTimeout(200);
const afterZoom = await page.evaluate(() => document.querySelector('#lineart').style.transform);
console.log('transform after zoom:', afterZoom);

// 复位
await page.click('#btn-adjust');
await page.waitForTimeout(300);
await page.click('#btn-reset');
await page.waitForTimeout(200);
const afterReset = await page.evaluate(() => document.querySelector('#lineart').style.transform);
console.log('transform after reset:', afterReset);

if (afterDrag === before) errors.push('拖动未改变变换');
if (afterZoom === afterDrag) errors.push('缩放未改变变换');
if (afterReset !== before) errors.push(`复位未回到初始变换: ${afterReset} != ${before}`);

console.log(errors.length ? 'FAILED:\n' + errors.join('\n') : 'gesture e2e: OK');
process.exitCode = errors.length ? 1 : 0;
await browser.close();
