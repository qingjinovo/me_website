# 动效优化方案：背景动效与鼠标动画

本文记录主页和博客动效的现状、调研结论和分阶段实施计划。目标是在**不遮挡中央落日、不拖慢首屏、不影响可访问性**的前提下，让页面“活”起来。设计基线见[主页设计方案](homepage-design.md)。

> [!NOTE]
> 已确认并完成主页与博客的鼠标动效及主页背景优化：主页已完成阶段 1–3 与阶段 6 的响应式壁纸导出（含首屏预加载、淡入淡出、呼吸缩放与分时氛围层，已取消背景随鼠标移动的视差）；鼠标动画采用博客园参考页组合（`canvas-nest` 几何连线吸附 + 点击彩色粒子喷泉与 `♪ ♫ ♩ ♬ ♭` 音符飘字）。博客（`mizuki/`）已同步接入鼠标特效（自适应明暗主题并跨 Swup 页面持久化），博客横幅的淡入切换暂缓。

## 1. 现状与问题

| 位置 | 现状 | 问题 |
| --- | --- | --- |
| 主页 `js/clock.ts` | 每分钟判断时段，新图加载完成后用 `replaceChildren` 直接替换 | 切换时段时画面硬切；首屏背景由脚本注入，LCP 依赖 JS 执行；首帧只有纯色 `#25365a` |
| 主页 `css/style.css` | `#wallpaper` 静态铺满，`::after` 叠加三处径向渐变暗角 | 画面完全静止，缺少氛围；只有链接悬停时有 160 ms 提亮 |
| 博客 `Banner.astro` | 每分钟判断时段并直接改 `img.src` | 没有预加载，切图时可能闪白；轮播模式的 Ken Burns + 淡入淡出没有用于 Qingjin 的分时横幅 |
| 博客 `effectsConfig.ts` | 樱花特效已有但关闭 | 与海边车站主题不符，不建议启用 |
| 资源 | 四张壁纸每张 400–510 KB，主页和博客各存一份 | 移动端也下载完整桌面尺寸；替换时容易漏改一处 |

## 2. 调研结论

| 技术 | 结论 | 理由 |
| --- | --- | --- |
| CSS `opacity` 淡入淡出 | **采用** | 只触发合成，不重排、不重绘，成本最低 |
| CSS `transform` 缓慢缩放（Ken Burns 呼吸） | **采用，幅度小** | 合成层动画；`transform-origin` 设在 51% 58%，保证太阳和倒影始终在焦点 |
| Canvas 2D 氛围粒子（星光、海面闪光、晨雾） | **采用，按时段启用** | 每帧几十个点，开销可控；可以按需暂停 |
| 指针视差（背景随鼠标轻移） | **采用，±8 px 以内** | 用 `transform` 实现，只在 `pointer: fine` 设备启用 |
| 玻璃卡片聚光（光斑跟随鼠标） | **采用** | 只更新 CSS 自定义属性，契合现有玻璃拟态风格 |
| 视频背景 | 不采用 | 单段即达数 MB，四个时段成本翻倍，移动端还可能被禁止自动播放 |
| WebGL 着色器 | 暂不采用 | 效果最好，但代码量、耗电和兼容性代价都偏高，不符合“无运行时依赖”的原则 |
| tsParticles 等粒子库 | 不采用 | 压缩后仍有数十 KB，自己实现所需功能不到 3 KB |
| 隐藏系统光标、完全自绘 | 不采用 | 影响文字选择和输入框定位；设计文档要求保留文字选择和右键菜单 |

通用约束（来自 web.dev、MDN 关于合成层动画和 `prefers-reduced-motion` 的建议）：

1. 动画只改变 `transform`、`opacity` 和 CSS 自定义属性，不动画 `top`、`left`、`background-position`。
2. `pointermove` 只记录坐标，统一在 `requestAnimationFrame` 中用线性插值（lerp）更新，监听器设为 `{ passive: true }`。
3. `prefers-reduced-motion: reduce` 时关闭所有持续性动画，只保留瞬时状态变化。
4. 页面隐藏（`visibilitychange`）时停止 rAF 循环；`navigator.connection.saveData` 为真时不启用粒子。
5. Canvas 的设备像素比上限为 2，粒子帧率限制在 30 fps 左右。

## 3. 背景动效方案

### 3.1 首屏与时段切换（P0，必做）

- **提前确定时段**：在 `<head>` 内联一段不到 300 字节的脚本，按本地时间给 `<html>` 设置 `data-period`，并插入对应壁纸的 `<link rel="preload" as="image" fetchpriority="high">`。首屏背景不再等待模块脚本加载。
- **占位底色**：四个时段各取一个主色作为 `#wallpaper` 的背景色（如夜间深蓝、黄昏暖橙），图片未到时不再是统一的蓝灰。
- **淡入淡出**：`#wallpaper` 内保留新旧两张 `<img>`，新图 `decode()` 完成后 `opacity` 从 0 过渡到 1（约 1.2 s），结束后移除旧图。首次加载也淡入（约 0.6 s）。
- **博客同步**：`Banner.astro` 改为先预加载、再淡入，复用同样的时长。

### 3.2 呼吸缩放（P1）

- `#wallpaper img` 以 `transform-origin: 51% 58%` 在 `scale(1)` 和 `scale(1.035)` 之间往返，周期约 40 s，`ease-in-out alternate infinite`。
- 幅度足够小，左右两列的文字对比度基本不受影响。减少动态效果时关闭。

### 3.3 分时氛围层（P1）

在 `#wallpaper` 与暗角之间加一层 `<canvas>`，按时段绘制。坐标以图片像素定义，再按 `object-fit: cover` 和 `object-position: 51% 58%` 换算到视口，保证粒子贴合画面。

| 时段 | 效果 | 实现 | 数量上限 |
| --- | --- | --- | --- |
| 夜间 | 星星闪烁，偶尔有一颗流星 | Canvas 点，透明度正弦变化；流星每 20–40 s 出现一次 | 60 颗星 |
| 黄昏 | 海面倒影区域的金色闪光 | 在倒影区域随机生成短促的亮点 | 30 个 |
| 白天 | 海面细碎反光，云层缓慢漂移 | 闪光同上，换成冷白色；云层用 CSS 半透明渐变层平移 | 20 个 |
| 清晨 | 晨雾缓慢横移 | 纯 CSS：两层模糊的径向渐变以不同速度 `translateX` | 无粒子 |

### 3.4 指针视差（已取消）

- 原方案的指针视差已按最新要求取消，背景和氛围层固定铺满视口（`inset: 0`），不再随鼠标位移。

## 4. 鼠标动画方案

原则：**保留系统光标**，只叠加装饰；所有元素设 `pointer-events: none` 和 `aria-hidden="true"`；只在 `(hover: hover) and (pointer: fine)` 且未开启 `prefers-reduced-motion` 时启用。参考博客园效果实现三部分组合：

| 模块 | 效果 | 说明 |
| --- | --- | --- |
| 移动连线（`effects.nest`） | `canvas-nest` 几何连线与吸附 | 36–75 个微粒在视口内漂移反弹，间距小于 80 px 时连线；靠近指针 141 px 内连线并在 100–141 px 区间轻度向指针聚拢，颜色随时段微调 |
| 点击粒子（`effects.click`） | 彩色粒子喷泉 | 左键按下在点击处向上方扇形喷射 12 颗亮色圆点（`89ABCDEF` 随机色），受重力下落并在末段淡出，与连线共用同一个 Canvas |
| 点击音符（`effects.click`） | 音符飘字 | 每次点击依次循环生成 `♪`、`♫`、`♩`、`♬`、`♭`（随机亮色），使用合成层 `transform` + `opacity` 向上飘升 160 px 并淡出，同屏最多保留 12 个节点 |

博客已通过 `SwupManager` 在 `document.body` 挂载同一套鼠标特效（`src/scripts/effects/pointer-effect.ts` + `src/styles/pointer-effects.css`），跨 Swup 切页持久保留，并监听 `html.dark` 切换自动调整明暗配色。横幅淡入切换暂缓。

## 5. 实施计划

| 阶段 | 内容 | 涉及文件 | 状态 |
| --- | --- | --- | --- |
| 1 | 首屏预载、时段底色、淡入淡出 | `index.html`、`js/clock.ts`、`css/style.css`、`tests/home.spec.ts` | 已完成（主页） |
| 2 | 移动连线与点击粒子/音符动效 | `js/pointer.ts`、`js/main.ts`、`css/style.css`、`site.json`、`vite.config.ts` | 已完成（主页） |
| 3 | 呼吸缩放、分时氛围层 | `js/ambient.ts`、`css/style.css` | 已完成（主页） |
| 4 | 指针视差 | — | 已取消 |
| 5 | 博客同步鼠标效果（`pointer-effect.ts`）与横幅淡入 | `effectsConfig.ts`、`pointer-effect.ts`、`pointer-effects.css`、`swup-manager.ts`、`Layout.astro` | 鼠标效果已完成；横幅淡入暂缓 |
| 6 | 壁纸瘦身：按 960、1280、1672 宽度输出 AVIF/WebP，用 `srcset` 选择 | `public/images/wallpapers/` | 已完成（主页 24 个资源；原图原生 1672 × 941 不放大） |

> [!WARNING]
> 现有测试用 `#wallpaper img` 断言壁纸地址。淡入淡出期间会同时存在两张图，Playwright 的严格模式会报错。阶段 1 需给当前图片加 `.current` 类，并把断言改为 `#wallpaper img.current`。

## 6. 性能预算与验收

| 指标 | 预算 |
| --- | --- |
| 新增脚本 | 压缩后 ≤ 4 KB，不新增 npm 依赖 |
| 主线程 | 空闲时每帧动画脚本 ≤ 2 ms（DevTools Performance 录制 10 s） |
| LCP | 不劣于当前；阶段 1 完成后应有改善 |
| CLS | 0 |
| 后台标签页 | rAF 循环停止，CPU 接近 0 |

- [x] 在 05:00、08:00、17:00、20:00 四个时刻切换时没有硬切或闪白，失败重试逻辑保持不变。
- [x] 开启“减少动态效果”后，没有任何持续动画，切换时段改为瞬时替换。
- [x] 触屏设备（390 × 844、320 × 568）不出现鼠标装饰层，也不监听 `pointermove`。
- [x] 装饰层不遮挡点击、文字选择和键盘焦点框；1672 × 941 基准位置测试仍在 8 px 以内。
- [x] 关闭脚本时页面与现在一致（静态壁纸、完整导航）。
- [x] `npm run build` 和 `npm test` 通过；新增减少动态效果用例（`page.emulateMedia({ reducedMotion: 'reduce' })`）和触屏用例（`hasTouch: true`）。

## 7. 已确认决策

1. 已取消背景随鼠标移动的视差，保留静谧的呼吸缩放和分时氛围层。
2. 鼠标动画改用博客园参考页的三段式组合（`canvas-nest` 几何连线吸附、点击彩色粒子喷泉与 `♪ ♫ ♩ ♬ ♭` 音符飘字），由 `effects.nest` 与 `effects.click` 控制，默认开启。
3. 博客集成：已同步接入鼠标特效（`effectsConfig.ts` `pointerEffectsConfig`，支持明暗主题与 Swup 持久化）；博客横幅淡入暂不改动。
4. 响应式壁纸：由无损原图导出 `960` / `1280` / `1672` 三档 AVIF 与 WebP（不放大超出原生分辨率）。
