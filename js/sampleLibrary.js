// 内置示例线稿加载：读取 samples/manifest.json，转成透明版供叠加使用。
import { toTransparentPng } from './lineart.js';

export async function loadSamplePresets() {
  const res = await fetch('./samples/manifest.json');
  if (!res.ok) throw new Error('示例清单读取失败');
  const list = await res.json();
  const presets = [];
  for (const item of list) {
    try {
      const src = await toTransparentPng(`./samples/${item.id}.png`);
      presets.push({ id: item.id, name: item.name, src, w: item.w, h: item.h, builtin: true });
    } catch {
      // 单张失败不影响其余示例
    }
  }
  return presets;
}
