// 线稿变换：把「图片坐标 → 屏幕坐标」的变换单独抽出来，便于单元测试和复用。
// 约定：线稿原始尺寸 W×H，屏幕可视区域 VW×VH。
// 默认姿态（identity）= 完整显示、居中、不裁剪 —— 这是「尽量不动原图构图」的基准。

export function defaultTransform(imgW, imgH, viewW, viewH) {
  const fit = Math.min(viewW / imgW, viewH / imgH);
  return {
    scale: fit,
    tx: (viewW - imgW * fit) / 2,
    ty: (viewH - imgH * fit) / 2,
  };
}

/** 把以视图中心为基准的缩放因子 s 和偏移 (dx, dy) 应用到当前变换 */
export function applyGesture(t, centerX, centerY, s, dx, dy) {
  return {
    scale: t.scale * s,
    tx: centerX + (t.tx - centerX) * s + dx,
    ty: centerY + (t.ty - centerY) * s + dy,
  };
}

/** 限制缩放范围，并保证线稿始终留在可视范围内（不丢出屏幕），但允许小图自由拖动微调 */
export function clampTransform(t, imgW, imgH, viewW, viewH, minRel = 0.5, maxRel = 4) {
  const base = Math.min(viewW / imgW, viewH / imgH);
  const min = base * minRel;
  const max = base * maxRel;
  const scale = Math.min(max, Math.max(min, t.scale));
  const k = scale / t.scale;
  let tx = t.tx * k;
  let ty = t.ty * k;

  const w = imgW * scale;
  const h = imgH * scale;

  // 线稿与视图至少保留一定重叠（边缘可略超出，但中心不能丢出屏幕）
  const overlapX = Math.min(w, viewW) * MARGIN_KEEP;
  const overlapY = Math.min(h, viewH) * MARGIN_KEEP;
  tx = Math.min(viewW - overlapX, Math.max(-w + overlapX, tx));
  ty = Math.min(viewH - overlapY, Math.max(-h + overlapY, ty));
  return { scale, tx, ty };
}

// 拖动时线稿至少要留在视图内的比例
const MARGIN_KEEP = 0.6;

/** 双击/复位到默认姿态 */
export function resetTransform(imgW, imgH, viewW, viewH) {
  return defaultTransform(imgW, imgH, viewW, viewH);
}

/** 生成 CSS transform 字符串（应用在 <img> 上，以左上角为原点） */
export function toCss(t) {
  return `translate(${t.tx}px, ${t.ty}px) scale(${t.scale})`;
}

/** 屏幕坐标 → 图片坐标（用于以后做点击标注） */
export function screenToImage(t, x, y) {
  return { x: (x - t.tx) / t.scale, y: (y - t.ty) / t.scale };
}
