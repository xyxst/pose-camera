import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';

const sizes = [192, 512];
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const s of sizes) {
  await page.setViewportSize({ width: s, height: s });
  await page.setContent(`<!doctype html><style>
    html,body{margin:0;width:100%;height:100%}
    .bg{width:100%;height:100%;background:#0b0b0f;display:flex;align-items:center;justify-content:center}
    .frame{width:74%;height:74%;border:${Math.round(s * 0.045)}px solid #fff;border-radius:${Math.round(s * 0.12)}px;display:flex;align-items:center;justify-content:center}
    .pose{font-family:"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",Arial;font-size:${Math.round(s * 0.4)}px;color:#fff;line-height:1}
  </style><div class="bg"><div class="frame"><div class="pose">✌</div></div></div>`);
  const buf = await page.screenshot({ type: 'png' });
  writeFileSync(`icons/icon-${s}.png`, buf);
  console.log('icon', s, buf.length);
}
await browser.close();
