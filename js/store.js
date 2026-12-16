// 线稿库 + 设置持久化（localStorage）。纯浏览器存储，零账号、零网络依赖。
const PRESETS_KEY = 'posecam.presets.v1';
const SETTINGS_KEY = 'posecam.settings.v1';
const ACTIVE_KEY = 'posecam.active.v1';

export const DEFAULT_SETTINGS = { opacity: 0.75, invert: false, position: 'rear' };

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('存储空间不足，请删除部分线稿后再试');
  }
}

export function listPresets() {
  return readJson(PRESETS_KEY, []);
}

export function savePreset(preset) {
  const list = listPresets();
  const next = [preset, ...list.filter((p) => p.id !== preset.id)];
  writeJson(PRESETS_KEY, next);
  return next;
}

export function deletePreset(id) {
  const next = listPresets().filter((p) => p.id !== id);
  writeJson(PRESETS_KEY, next);
  return next;
}

export function getSettings() {
  return { ...DEFAULT_SETTINGS, ...readJson(SETTINGS_KEY, {}) };
}

export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch };
  writeJson(SETTINGS_KEY, next);
  return next;
}

export function getActiveId() {
  try {
    return localStorage.getItem(ACTIVE_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* 忽略 */
  }
}

export function uid() {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
