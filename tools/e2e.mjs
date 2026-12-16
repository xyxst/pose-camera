// 浏览器端自测：用假摄像头验证「叠加载入 / 调整 / 拍照流程 UI」能正常打开，无脚本报错。
// 注意：真实摄像头 + 透明叠加的手感必须在真机 Safari 上确认，这里只保证逻辑和界面可用。
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const EXE = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(existsSync);
const BASE = process.env.BASE_URL || 'http://localhost:8787';

const browser = await chromium.launch({
  executablePath: EXE,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  permissions: ['camera'],
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

// 1. 相机是否起来了（假摄像头）
const hasVideo = await page.evaluate(() => !!document.querySelector('video'));
console.log('camera video present:', hasVideo);

// 2. 打开线稿面板，示例应该加载出来
await page.click('#btn-presets');
await page.waitForTimeout(800);
const presetCount = await page.locator('#preset-grid .preset').count();
console.log('preset cards:', presetCount);
if (presetCount < 1) errors.push('没有加载到任何示例线稿');

// 3. 选第一张线稿，应叠加到屏幕上
await page.locator('#preset-grid .preset').first().click();
await page.waitForTimeout(600);
const lineartVisible = await page.evaluate(() => {
  const el = document.querySelector('#lineart');
  return el.style.display === 'block' && !!el.src && el.naturalWidth > 0;
});
console.log('lineart visible:', lineartVisible);
if (!lineartVisible) errors.push('线稿没有叠加显示');

// 4. 打开调整面板，改透明度应生效
await page.click('#btn-adjust');
await page.waitForTimeout(400);
await page.evaluate(() => {
  const el = document.querySelector('#opacity');
  el.value = '40';
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
const opacity = await page.evaluate(() => document.querySelector('#lineart').style.opacity);
console.log('opacity after set 40:', opacity);
if (opacity !== '0.4') errors.push('透明度调整未生效: ' + opacity);

// 关闭调整面板，回到取景页
await page.click('#adjust-close');
await page.waitForTimeout(300);

// 5. 拍照按钮应可用，点击后出现结果层
const shotDisabled = await page.locator('#btn-shot').isDisabled();
console.log('shot disabled:', shotDisabled);
if (shotDisabled) errors.push('拍照按钮不可用');

await page.click('#btn-shot');
await page.waitForTimeout(900);
const shotShown = await page.evaluate(() => document.querySelector('#shot-wrap').classList.contains('show'));
const shotSrc = await page.evaluate(() => document.querySelector('#shot-img').src.slice(0, 30));
console.log('shot shown:', shotShown, '| src:', shotSrc);
if (!shotShown) errors.push('拍照结果没有显示');

await page.screenshot({ path: 'tools/--shot.png' });

console.log(errors.length ? 'FAILED:\n' + errors.join('\n') : 'e2e: OK');
process.exitCode = errors.length ? 1 : 0;
await browser.close();
