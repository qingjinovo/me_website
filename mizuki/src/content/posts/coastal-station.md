---
title: 同一座海边车站，四个时间的光
published: 2026-12-17
description: 让 Qingjin 主页跟着访客的本地时间换一张壁纸。
tags: [前端, 个人主页]
category: 开发笔记
draft: false
---

主页的第一张设计稿定格在傍晚。海面上有一条金色的反光，左边是站台，右边是沿海的电线。把时间拨到早上，长椅和轨道还在，远处的山却隐进了雾里。

![晨雾里的站台](/qingjin/dawn.webp)

## 让时间决定画面

访客打开页面时，浏览器读取设备的本地时间。清晨从五点开始，八点换成白天，下午五点切换到黄昏，晚上八点以后亮起站台灯。

```js
function period(hour) {
  if (hour < 5 || hour >= 20) return "night";
  if (hour < 8) return "dawn";
  if (hour < 17) return "day";
  return "sunset";
}
```

## 等下一张图准备好

如果在八点整先清掉旧背景，网速慢的时候会闪出一块空白。主页会先用一个独立的 Image 加载下一张图，成功后才替换背景。加载失败时，黄昏就多停留一分钟。

![星空下的站台](/qingjin/night.webp)

切回长时间挂在后台的标签页时，页面也会重新核对时间。这样午休时打开的站台，到了晚上就能亮起灯。
