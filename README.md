# 姿势相机 · PWA

把姿势线稿半透明叠在手机相机取景画面上，照着摆、照着拍。纯前端网页应用，可“添加到主屏幕”当 App 用（PWA）。

## 功能

- 相机实时取景（后置默认，可切换前置）
- 内置 10 张示例线稿 + 用户从相册导入线稿（自动把白底变成透明）
- 线稿叠加：默认居中完整显示；单指拖动、双指缩放、滚轮缩放（调试用）
- 调整面板：透明度滑块、反色、一键复位
- 拍照：拍到的照片是干净画面（线稿不会拍进去），可保存下载
- 设置与导入线稿存在浏览器本地（localStorage），无需账号、无服务器

## 目录

```
www/
├── index.html              入口页面
├── manifest.json           PWA 清单
├── sw.js                   Service Worker（离线缓存）
├── css/app.css
├── js/
│   ├── main.js             界面与交互
│   ├── camera.js           相机适配（浏览器 getUserMedia / 原生 Capacitor）
│   ├── lineart.js          白底线稿 → 透明
│   ├── transform.js        线稿变换数学（纯函数，有单测）
│   ├── store.js            本地存储
│   └── sampleLibrary.js    内置示例加载
├── samples/                示例线稿 + manifest.json
├── icons/                  PWA 图标
└── tools/                  开发脚本（本地服务器、自测）
```

## 本地开发

```bash
cd www
node tools/serve.mjs        # http://localhost:8787
node tools/unit.mjs         # 变换逻辑单元测试
node tools/e2e.mjs          # 浏览器端自测（假摄像头）
node tools/e2e_gesture.mjs  # 手势自测
```

## 部署到手机使用（重点）

浏览器/网页调用摄像头要求 **HTTPS**（`localhost` 除外）。把 `www/` 整个目录当静态站点部署到任意 HTTPS 托管即可，例如：

- **GitHub Pages**：仓库 Settings → Pages，选 `www` 目录或单独仓库
- **Cloudflare Pages / Vercel / Netlify**：直接上传或连接仓库

部署后，在 iPhone **Safari** 打开链接 → 分享 → **添加到主屏幕**，桌面就会出现“姿势相机”图标，点开全屏使用。

> 说明：iOS Safari 对网页实时摄像头的表现随系统版本略有差异，实际效果需在 iPhone 上确认；取景页首次使用需允许摄像头权限。

## 后续（未做）

- 线稿库按主题分类、持续更新
- 每张线稿配“怎么摆”的文字提示
- 打包成原生 App（Capacitor 已预留相机适配层，但当前是 PWA 版本）
- 会员/付费解锁
