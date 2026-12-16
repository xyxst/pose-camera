// 相机适配层：一个接口，两种实现。
// - 原生 App（Capacitor）：CameraPreview 插件把相机预览铺在 WebView 背后，网页层只负责画线稿和 UI；
// - 浏览器 / 电脑调试：getUserMedia 把实时视频塞进 <video>，用同一种方式在线稿下面显示。
// 应用层只需要 start / stop / capture / flip / isRunning，不关心底层是哪一种。

export const isNative = !!(typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

let current = null;
let running = false;
let facing = 'rear';
let videoEl = null;
let CameraPreview = null;

async function loadNativePlugin() {
  if (CameraPreview) return CameraPreview;
  const mod = await import('@capacitor-community/camera-preview').catch(() => null);
  CameraPreview = mod && mod.CameraPreview ? mod.CameraPreview : null;
  return CameraPreview;
}

export function getFacing() {
  return facing;
}

/**
 * @param {{facing?: 'rear'|'front', container?: HTMLElement}} opts
 */
export async function start(opts = {}) {
  if (running) return;
  facing = opts.facing || facing;

  if (isNative) {
    const plugin = await loadNativePlugin();
    if (!plugin) throw new Error('相机插件未加载');
    const { width, height } = window.screen;
    const startOpts = {
      position: facing, width, height, x: 0, y: 0, toBack: true,
      disableAudio: true, rotateWhenOrientationChanged: true, enableZoom: false,
    };
    try {
      await plugin.start(startOpts);
    } catch (e) {
      const msg = String(e && e.message ? e.message : e || '');
      if (/already started|already running/i.test(msg)) {
        try { await plugin.stop(); } catch {}
        await plugin.start(startOpts);
      } else if (/permission|denied/i.test(msg)) {
        throw new Error('没有相机权限，请在系统设置中允许本应用使用相机');
      } else {
        throw new Error('相机启动失败：' + (msg || '未知错误'));
      }
    }
    running = true;
    return;
  }

  // 浏览器 / PWA 实现
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('当前环境不支持摄像头，请用手机浏览器打开（需 HTTPS）');
  }
  const constraints = {
    audio: false,
    video: facing === 'front'
      ? { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } }
      : { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') throw new Error('没有相机权限，请在浏览器地址栏允许摄像头');
    if (n === 'NotFoundError' || n === 'OverconstrainedError') throw new Error('没有找到可用的摄像头');
    if (n === 'NotReadableError') throw new Error('摄像头被其他程序占用');
    throw new Error('相机启动失败：' + (e && e.message ? e.message : '未知错误'));
  }
  const video = document.createElement('video');
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.srcObject = stream;
  video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;';
  if (facing === 'front') video.style.transform = 'scaleX(-1)';
  (opts.container || document.body).appendChild(video);
  await video.play().catch(() => {});
  videoEl = video;
  current = stream;
  running = true;
}

export async function stop() {
  if (!running) return;
  running = false;
  if (isNative) {
    const plugin = await loadNativePlugin();
    if (plugin) { try { await plugin.stop(); } catch {} }
    return;
  }
  if (videoEl) {
    videoEl.srcObject = null;
    videoEl.remove();
    videoEl = null;
  }
  if (current) {
    current.getTracks().forEach((t) => t.stop());
    current = null;
  }
}

export function isRunning() {
  return running;
}

/** 拍照，返回 dataURL / 路径 */
export async function capture() {
  if (!running) throw new Error('相机还没准备好');
  if (isNative) {
    const plugin = await loadNativePlugin();
    const { value } = await plugin.capture({ quality: 92 });
    if (value && value.startsWith && value.startsWith('data:')) return value;
    if (value && value.startsWith && value.startsWith('file://')) return value;
    return 'data:image/jpeg;base64,' + value;
  }
  const vw = videoEl.videoWidth, vh = videoEl.videoHeight;
  const canvas = document.createElement('canvas');
  canvas.width = vw; canvas.height = vh;
  const ctx = canvas.getContext('2d');
  if (facing === 'front') {
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(videoEl, 0, 0, vw, vh);
  return canvas.toDataURL('image/jpeg', 0.92);
}

export async function flip() {
  facing = facing === 'rear' ? 'front' : 'rear';
  if (isNative) {
    const plugin = await loadNativePlugin();
    if (plugin) { try { await plugin.flip(); } catch {} }
    return;
  }
  const container = document.getElementById('stage');
  await stop();
  await start({ facing, container });
}
