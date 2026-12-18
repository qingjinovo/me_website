# Qingjin 博客

基于 [Mizuki 9.0 源码存档](https://github.com/matsuzaka-yuki/Mizuki/tree/14da4262d8aa1d93dc8cff11705f14918ed7369f) 定制。博客位于主页仓库的 `mizuki/`，使用独立的 pnpm 锁文件。所有命令在此目录执行。

- 本地验证环境为 Node.js 24 和 pnpm 11。首次运行 `pnpm install --frozen-lockfile`。
- 运行 `pnpm dev` 编辑预览。用 `pnpm new-post my-note` 新建文章，或直接编辑 `src/content/posts/` 中的 Markdown。
- 运行 `pnpm run type-check`、`pnpm test`、`pnpm build` 检查内容并生成搜索索引。运行 `pnpm preview --host 127.0.0.1 --port 4321` 预览构建结果。

## 内容和资源

- `coastal-station.md` 是本地演示文章。上线前决定保留、替换或设为草稿。保留 `guide/index.md` 为草稿，Wiki 链接测试使用它。
- 个人资料和栏目在 `src/config/`，关于页在 `src/content/spec/about.md`。四张横幅在 `public/qingjin/`，时段由 `src/components/layout/Banner.astro` 按访客本地时间选取。横幅与主页的 `homepage/public/images/wallpapers/` 使用同一套图片，时段规则也须与主页的 `clock.ts` 保持一致，修改时两处同步。
- 樱花特效在 `src/config/effectsConfig.ts` 中默认关闭。桌面端鼠标特效（`pointerEffectsConfig`，默认开启）同步了主页的 `canvas-nest` 几何连线吸附、点击彩色粒子喷泉与 `♪ ♫ ♩ ♬ ♭` 音符飘字，实现位于 `src/scripts/effects/pointer-effect.ts` 与 `src/styles/pointer-effects.css`，并通过 `SwupManager` 挂载到 `document.body` 以跨页面持久运行，同时支持明暗主题自适应与减少动态效果/触屏禁用。更多规划见[动效优化方案](../docs/motion-plan.md)。
- `font.mode` 设为 `maple`。字体来自 `@chinese-fonts/maple-mono-cn@2.0.0` 的 MapleMono-CN-Regular，按 Unicode 范围加载。保持 `public/fonts/maple/` 中的 CSS、WOFF2 和两份许可文件完整。

## 发布前

确认目标域名（`blog.10686.top`）、演示文章和公开资源。仅发布博客的 `dist/` 到自有服务器，Nginx 与自动部署说明见[自有服务器部署指南](../docs/deployment.md)。博客构建完成后在 homepage 目录运行 `npm run build`，会自动读取本地 RSS。线上独立构建可设置 `RSS_URL=https://blog.10686.top/rss.xml`。
