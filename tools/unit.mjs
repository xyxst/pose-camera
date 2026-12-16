// 对 transform.js 的纯函数做单元测试（不依赖浏览器）
import assert from 'node:assert/strict';
import { defaultTransform, applyGesture, clampTransform, resetTransform, toCss, screenToImage } from '../js/transform.js';

const W = 724, H = 399, VW = 390, VH = 844;

// 1. 默认姿态：完整显示、居中、不裁剪
const t0 = defaultTransform(W, H, VW, VH);
assert.equal(t0.scale, VW / W);
assert.ok(Math.abs(t0.ty - (VH - H * t0.scale) / 2) < 1e-9);
assert.ok(t0.scale * W <= VW + 1e-9);
assert.ok(t0.scale * H <= VH + 1e-9);

// 2. 放大：以缩放中心为基准
const t1 = applyGesture(t0, VW / 2, VH / 2, 2, 0, 0);
assert.ok(Math.abs(t1.scale - t0.scale * 2) < 1e-9);

// 3. 小图拖动不被强制拉回居中，但也不能被拖出屏幕
const tSmallDrag = { ...t0, tx: 40, ty: 60 };
const c1 = clampTransform(tSmallDrag, W, H, VW, VH);
assert.ok(Math.abs(c1.tx - 40) < 1e-9, '小图拖动应生效');
assert.ok(Math.abs(c1.ty - 60) < 1e-9, '小图拖动应生效');

const cFar = clampTransform({ ...t0, tx: -99999, ty: -99999 }, W, H, VW, VH);
assert.ok(cFar.tx + W * cFar.scale > 0, '线稿不能完全移出左侧');
assert.ok(cFar.ty + H * cFar.scale > 0, '线稿不能完全移出上方');
assert.ok(cFar.tx < VW, '线稿不能完全移出右侧');

// 4. 缩放上下限
const t4 = clampTransform({ ...t0, scale: 999 }, W, H, VW, VH);
assert.equal(t4.scale, (VW / W) * 4);
const t5 = clampTransform({ ...t0, scale: 1e-9 }, W, H, VW, VH);
assert.equal(t5.scale, (VW / W) * 0.5);

// 5. 复位等于默认
assert.deepEqual(resetTransform(W, H, VW, VH), t0);

// 6. toCss 输出合法 transform
assert.ok(/^translate\(-?\d+(\.\d+)?px, -?\d+(\.\d+)?px\) scale\(/.test(toCss(t0)));

// 7. 屏幕坐标 ↔ 图片坐标自洽
const pt = screenToImage(t0, 100, 200);
assert.ok(Math.abs(pt.x * t0.scale + t0.tx - 100) < 1e-9);

console.log('unit: all transform tests passed');
