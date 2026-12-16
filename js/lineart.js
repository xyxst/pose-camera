// 白底线稿 -> 透明背景。白纸变透明、笔画保留原色，这样叠加在相机画面上不会挡住构图。
const MAX_SIDE = 2000;

export function makeTransparent(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (!a) continue;
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i + 3] = Math.round((255 - lum) * a / 255);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
}

/**
 * 读取用户选择的线稿文件，转成透明 PNG 的 dataURL。
 * @param {Blob|File|string} source 文件对象或图片地址
 */
export async function toTransparentPng(source) {
  const src = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = await loadImage(src);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    makeTransparent(canvas);
    return canvas.toDataURL('image/png');
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(src);
  }
}
