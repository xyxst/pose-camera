import { start, stop, capture, flip, isRunning, isNative, getFacing } from './camera.js';
import { toTransparentPng, loadImage } from './lineart.js';
import { defaultTransform, applyGesture, clampTransform, toCss } from './transform.js';
import {
  listPresets, savePreset, deletePreset, getSettings, saveSettings,
  getActiveId, setActiveId, uid,
} from './store.js';
import { loadSamplePresets } from './sampleLibrary.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const lineartEl = $('#lineart');
const emptyEl = $('#empty');
const hintEl = $('#hint');

let presets = listPresets();     // 用户导入的线稿
let samples = [];                // 内置示例
let settings = getSettings();
let overlay = null;              // { imgW, imgH, src }
let t = null;                    // 当前变换
let view = { w: 0, h: 0 };
let captureMode = false;
let toastTimer = null;
let cameraReady = false;

/* ---------- 小工具 ---------- */
function toast(msg, ms = 1800) {
  hintEl.textContent = msg;
  hintEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hintEl.classList.remove('show'), ms);
}

function measure() {
  const r = stage.getBoundingClientRect();
  view = { w: r.width, h: r.height };
}

function relayout() {
  measure();
  if (!overlay) return;
  if (!t) t = defaultTransform(overlay.imgW, overlay.imgH, view.w, view.h);
  t = clampTransform(t, overlay.imgW, overlay.imgH, view.w, view.h);
  paintLineart();
}

function paintLineart() {
  if (!overlay) {
    lineartEl.style.display = 'none';
    return;
  }
  lineartEl.style.display = 'block';
  lineartEl.style.width = overlay.imgW + 'px';
  lineartEl.style.height = overlay.imgH + 'px';
  lineartEl.style.transform = toCss(t);
  lineartEl.style.opacity = settings.opacity;
  lineartEl.style.filter = settings.invert ? 'invert(1)' : 'none';
}

/* ---------- 线稿叠加 ---------- */
function setOverlay(src, imgW, imgH) {
  overlay = { src, imgW, imgH };
  lineartEl.src = src;
  t = defaultTransform(imgW, imgH, view.w, view.h);
  paintLineart();
  emptyEl.classList.remove('show');
}

function clearOverlay() {
  overlay = null;
  t = null;
  lineartEl.removeAttribute('src');
  lineartEl.style.display = 'none';
  emptyEl.classList.add('show');
  setActiveId(null);
}

function loadPreset(p, fromUser) {
  if (fromUser) setActiveId(p.id);
  else setActiveId(null);
  saveSettings({ position: getFacing() });
  setOverlay(p.src, p.w, p.h);
}

/* ---------- 手势：单指拖动 + 双指缩放 ---------- */
const pointers = new Map();
let gesture = null;

stage.addEventListener('pointerdown', (e) => {
  if (captureMode || !overlay) return;
  if (e.target.closest && e.target.closest('button, .sheet, .slider-wrap')) return;
  try { stage.setPointerCapture(e.pointerId); } catch { /* 合成事件或无指针捕获能力时忽略 */ }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    gesture = { type: 'pan', startT: { ...t }, start: { x: e.clientX, y: e.clientY } };
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    gesture = {
      type: 'pinch',
      startT: { ...t },
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  }
});

stage.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId) || !gesture) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (gesture.type === 'pan' && pointers.size === 1) {
    const dx = e.clientX - gesture.start.x;
    const dy = e.clientY - gesture.start.y;
    t = { ...gesture.startT, tx: gesture.startT.tx + dx, ty: gesture.startT.ty + dy };
  } else if (gesture.type === 'pinch' && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const s = dist / gesture.dist;
    const rect = stage.getBoundingClientRect();
    const cx = gesture.center.x - rect.left;
    const cy = gesture.center.y - rect.top;
    t = applyGesture(gesture.startT, cx, cy, s, 0, 0);
  }
  if (t) {
    t = clampTransform(t, overlay.imgW, overlay.imgH, view.w, view.h);
    paintLineart();
  }
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (pointers.size === 1) {
    const [p] = [...pointers.values()];
    gesture = { type: 'pan', startT: { ...t }, start: { x: p.x, y: p.y } };
  } else if (pointers.size === 0) {
    gesture = null;
  }
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);

// 调试：滚轮缩放
stage.addEventListener('wheel', (e) => {
  if (captureMode || !overlay) return;
  e.preventDefault();
  const rect = stage.getBoundingClientRect();
  const k = e.deltaY < 0 ? 1.08 : 1 / 1.08;
  t = applyGesture(t, e.clientX - rect.left, e.clientY - rect.top, k, 0, 0);
  t = clampTransform(t, overlay.imgW, overlay.imgH, view.w, view.h);
  paintLineart();
}, { passive: false });

/* ---------- 相机 ---------- */
async function startCamera() {
  cameraReady = false;
  $('#btn-shot').disabled = true;
  try {
    await start({ facing: settings.position || 'rear', container: stage });
    cameraReady = true;
    $('#btn-shot').disabled = false;
    setCaptureMode(false);
  } catch (e) {
    toast(e.message || '相机启动失败', 3200);
    $('#btn-shot').disabled = true;
  }
}

function setCaptureMode(on) {
  captureMode = on;
  stage.classList.toggle('capture-mode', on);
  document.body.classList.toggle('capture-mode', on);
}

$('#btn-shot').addEventListener('click', async () => {
  if (!isRunning()) return;
  const wasVisible = lineartEl.style.display !== 'none';
  if (wasVisible) lineartEl.style.display = 'none';
  document.body.classList.add('shooting');
  try {
    const data = await capture();
    showShot(data);
  } catch (e) {
    toast(e.message || '拍照失败', 2800);
  } finally {
    document.body.classList.remove('shooting');
    if (wasVisible) paintLineart();
  }
});

function showShot(data) {
  const wrap = $('#shot-wrap');
  $('#shot-img').src = data;
  wrap.classList.add('show');
  $('#btn-shot').disabled = true;
  $('#btn-save').onclick = () => downloadShot(data);
}

function downloadShot(data) {
  const a = document.createElement('a');
  a.href = data;
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  a.download = `pose-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.jpg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('已下载照片');
}

$('#btn-reshoot').addEventListener('click', () => {
  $('#shot-wrap').classList.remove('show');
  $('#shot-img').removeAttribute('src');
  $('#btn-shot').disabled = !cameraReady;
  setCaptureMode(false);
  if (overlay) paintLineart();
});

$('#btn-flip').addEventListener('click', async () => {
  try {
    await flip();
    saveSettings({ position: getFacing() });
    setCaptureMode(false);
  } catch (e) {
    toast(e.message || '切换镜头失败');
  }
});

/* ---------- 调整面板 ---------- */
function openAdjust(open) {
  $('#adjust').classList.toggle('open', open);
}

$('#btn-adjust').addEventListener('click', () => {
  if (!overlay) { toast('请先选择一张线稿'); return; }
  openAdjust(true);
});
$('#adjust-close').addEventListener('click', () => openAdjust(false));
$('#adjust-mask').addEventListener('click', () => openAdjust(false));

$('#opacity').addEventListener('input', (e) => {
  settings = saveSettings({ opacity: Number(e.target.value) / 100 });
  if (overlay) paintLineart();
});

$('#btn-invert').addEventListener('click', () => {
  settings = saveSettings({ invert: !settings.invert });
  $('#btn-invert').classList.toggle('on', settings.invert);
  if (overlay) paintLineart();
});

$('#btn-reset').addEventListener('click', () => {
  if (!overlay) return;
  t = defaultTransform(overlay.imgW, overlay.imgH, view.w, view.h);
  paintLineart();
  toast('已恢复默认构图');
});

/* ---------- 线稿选择面板 ---------- */
function openSheet(open) {
  $('#sheet').classList.toggle('open', open);
}

function renderPresets() {
  const grid = $('#preset-grid');
  grid.innerHTML = '';

  const appendCard = (p, removable) => {
    const card = document.createElement('div');
    card.className = 'preset';
    const thumb = document.createElement('img');
    thumb.src = p.src;
    thumb.alt = p.name;
    thumb.loading = 'lazy';
    const name = document.createElement('span');
    name.textContent = p.name;
    card.append(thumb, name);
    if (removable) {
      const del = document.createElement('button');
      del.className = 'preset-del';
      del.setAttribute('aria-label', '删除线稿');
      del.textContent = '×';
      del.addEventListener('click', (ev) => {
        ev.stopPropagation();
        presets = deletePreset(p.id);
        if (overlay && overlay.src === p.src) clearOverlay();
        renderPresets();
      });
      card.appendChild(del);
    }
    card.addEventListener('click', () => {
      loadPreset(p, removable);
      openSheet(false);
      toast('已叠加：' + p.name);
    });
    grid.appendChild(card);
  };

  if (presets.length) {
    const h = document.createElement('div');
    h.className = 'preset-section';
    h.textContent = '我的线稿';
    grid.appendChild(h);
    presets.forEach((p) => appendCard(p, true));
  }
  if (samples.length) {
    const h = document.createElement('div');
    h.className = 'preset-section';
    h.textContent = '示例线稿';
    grid.appendChild(h);
    samples.forEach((p) => appendCard(p, false));
  }
  if (!presets.length && !samples.length) {
    const p = document.createElement('p');
    p.className = 'preset-empty';
    p.textContent = '还没有线稿，点下方按钮添加';
    grid.appendChild(p);
  }
}

$('#btn-presets').addEventListener('click', () => {
  renderPresets();
  openSheet(true);
});
$('#sheet-close').addEventListener('click', () => openSheet(false));
$('#sheet-mask').addEventListener('click', () => openSheet(false));

$('#btn-add').addEventListener('click', () => $('#file-input').click());
$('#file-input').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (!/image\//.test(file.type)) {
    toast('请选择图片文件');
    return;
  }
  try {
    toast('正在处理线稿…');
    const src = await toTransparentPng(file);
    const img = await loadImage(src);
    const preset = {
      id: uid(),
      name: file.name.replace(/\.[^.]+$/, '').slice(0, 20) || '我的线稿',
      src, w: img.naturalWidth, h: img.naturalHeight,
    };
    presets = savePreset(preset);
    renderPresets();
    loadPreset(preset, true);
    openSheet(false);
    toast('已添加并叠加：' + preset.name);
  } catch (err) {
    toast(err.message || '线稿处理失败');
  }
});

/* ---------- 启动 ---------- */
async function init() {
  measure();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  // 恢复透明度设置
  $('#opacity').value = Math.round(settings.opacity * 100);
  $('#btn-invert').classList.toggle('on', settings.invert);

  // 载入内置示例，并恢复上次选中的用户线稿
  try {
    samples = await loadSamplePresets();
  } catch {
    samples = [];
  }
  const activeId = getActiveId();
  const active = presets.find((p) => p.id === activeId);
  if (active) loadPreset(active, true);

  emptyEl.classList.add('show');

  // 自动尝试启动相机（失败时给出提示，用户可点「重试相机」）
  await startCamera();

  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', () => setTimeout(relayout, 100));
}

$('#btn-retry-camera').addEventListener('click', startCamera);

init();
