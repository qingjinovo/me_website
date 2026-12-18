# Qingjin 2.0 仓库开发指南

本仓库包含个人主页和博客两个独立构建的静态站点。两者没有共享的根级 `package.json`，请先进入目标站点目录再执行命令。推荐 Node.js 24（主页最低 22.18）。

## 项目结构

| 目录 | 技术栈 | 要点 |
| --- | --- | --- |
| `homepage/` | Vite + 原生 TypeScript + 原生 CSS，npm | 入口 `index.html`、`js/main.ts`。每个功能一个模块（`clock`、`player`、`calendar`、`articles`），独立初始化、互不阻塞。样式集中在 `css/style.css`。个人信息、链接和订阅源在 `site.json` 配置，由 `vite.config.ts` 在构建时填入 HTML。 |
| `mizuki/` | Astro + Svelte + Tailwind（Mizuki 主题），pnpm | 站点配置在 `src/config/`，组件在 `src/components/`，文章在 `src/content/posts/`。定制说明见[博客维护说明](mizuki/QINGJIN.md)。 |
| `docs/` | 文档 | [主页设计方案](docs/homepage-design.md)、[动效优化方案](docs/motion-plan.md)、[自有服务器部署指南](docs/deployment.md)和参考图（`docs/assets/`）。 |
| `.local/` | Git 已忽略 | 临时下载、日志和草稿。 |

- `homepage/public/` 下的文件会被原样复制。保留 `public/Bookmark.html` 的文件名大小写，访问地址必须是 `/Bookmark.html`（内置 Netscape HTML 书签渲染器，空白默认文件为 `public/bookmarks.html`）。
- `homepage/public/data/` 是同步生成的快照，已被 Git 忽略，不要手工提交。
- 四张分时壁纸同时存在于 `homepage/public/images/wallpapers/` 和 `mizuki/public/qingjin/`。替换任意一张时，两处需同步更新。
- `mizuki/docs/`、`mizuki/README*.md` 和 `mizuki/CLAUDE.md` 来自上游主题，除非修复上游问题，否则不要修改。本仓库的博客定制只记录在 `mizuki/QINGJIN.md`。

## 开发与构建

| 任务 | 在 `homepage/` 中执行 | 在 `mizuki/` 中执行 |
| --- | --- | --- |
| 按锁文件安装依赖 | `npm ci` | `pnpm install --frozen-lockfile` |
| 启动开发服务器 | `npm run dev`（会先运行 `sync`） | `pnpm dev` |
| 构建静态站点 | `npm run build`（类型检查 → 同步 → 构建） | `pnpm build` |
| 预览构建结果 | `npm run preview` | `pnpm preview` |

- `npm run sync` 更新最近文章和 GitHub 贡献快照。默认读取 `../mizuki/dist/rss.xml`，可用 `RSS_URL` 指定线上源。`GITHUB_TOKEN` 仅通过环境变量传入。
- 同步失败时保留上一次有效快照，不会阻塞构建。
- 两个站点需要联调时，先构建博客，再构建主页。线上采用自有服务器部署（[deploy.yml](.github/workflows/deploy.yml) 自动同步或手动上传各站点的 `dist/` 目录，详见[自有服务器部署指南](docs/deployment.md)）。

## 代码风格与命名

- 缩进：TypeScript 使用制表符，主页 HTML 使用 4 个空格，CSS 使用 2 个空格。博客代码遵循 `mizuki/biome.json`。
- 函数名使用小驼峰命名法（`camelCase`）。资源和文章文件名使用小写 `kebab-case`。
- 中文文件使用 UTF-8 编码。在 Windows PowerShell 中读取文件时加 `-Encoding UTF8`，避免误判为乱码。
- 主页不引入前端框架或运行时依赖，新增功能优先使用原生 API。动画只改变 `transform` 和 `opacity`，并遵守 `prefers-reduced-motion`。
- 关闭脚本时，主页的导航、文章入口和书签仍须可用。

## 测试与验收

- **主页**：先运行 `npm run build`，再运行 `npm test`。测试包括数据解析单测和 Playwright 页面测试。
  - Playwright 会在端口 `4173` 启动预览服务，运行前请停止占用该端口的进程。
  - 默认使用本机 Chrome。如需使用 Edge，设置 `PW_CHANNEL=msedge`；未安装浏览器时运行 `npx playwright install chromium` 并设置 `PW_CHANNEL=chromium`。
  - 测试截图保存在 `homepage/test-results/`。改动布局后，确认 1672 × 941 基准下主要区域的偏差不超过 8 px。
- **博客**：依次运行 `pnpm run type-check`、`pnpm test` 和 `pnpm build`。Wiki 链接测试依赖 `src/content/posts/guide/index.md`，请保留该文件并保持 `draft: true`。
- **界面**：检查桌面端（1366 × 768、1920 × 1080）和移动端（390 × 844、320 × 568）布局，确认没有水平溢出。
- **壁纸与动效**：按设备本地时间分别验证两个站点在 05:00、08:00、17:00 和 20:00 的切换效果，并在开启“减少动态效果”时复查一次。

## 安全与隐私

- 不要提交令牌、密码或 `.env` 文件。仓库只保留 `.env.example`。
- 发布前核对 `Bookmark.html`、网盘和 OpenList 链接的公开范围。

## 提交与合并请求

提交标题沿用简短风格，写明影响范围和具体改动，例如 `homepage: 处理夜间壁纸缓存`。合并请求中注明受影响的站点、关联问题和已执行的检查。涉及界面改动时附上截图。
