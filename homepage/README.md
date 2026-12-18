# Qingjin 个人主页

首页使用 Vite、TypeScript 和原生 CSS，没有运行时依赖。推荐 Node.js 24（最低 22.18）和 npm。首次检出执行 `npm ci`。

## 结构

| 文件 | 职责 |
| --- | --- |
| `index.html` | 页面结构，`{{name}}` 等占位符由 `vite.config.ts` 按 `site.json` 填入 |
| `js/main.ts` | 依次初始化各模块，单个模块失败只记录警告 |
| `js/clock.ts` | 时钟、首屏时段切换与壁纸淡入淡出 |
| `js/ambient.ts` | 分时氛围层（星空流星、海面闪光、晨雾配合） |
| `js/pointer.ts` | 桌面鼠标动效（`canvas-nest` 几何连线吸附、点击彩色粒子喷泉与 `♪ ♫ ♩ ♬ ♭` 音符飘字） |
| `js/calendar.ts` | GitHub 活跃热力图 |
| `js/articles.ts` | 最近文章 |
| `js/player.ts` | 音乐播放器 |
| `scripts/sync.mjs` | 生成 `public/data/` 下的文章和贡献快照 |

## 命令

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 同步快照后启动本地开发服务器 |
| `npm run sync` | 单独更新文章和 GitHub 贡献快照 |
| `npm run build` | 检查类型、同步数据并构建到 `dist/` |
| `npm run preview` | 在本地预览上一次构建结果 |
| `npm test` | 先测试数据解析，再用本机 Chrome 测试已构建的页面，截图位于 `test-results/` |

测试使用已构建的 `dist/`，修改代码后先重新构建再运行测试。默认使用本机 Chrome，可用 `PW_CHANNEL=msedge` 切换到 Edge。未安装浏览器时运行 `npx playwright install chromium`，并设置 `PW_CHANNEL=chromium`。也可以在构建后运行 `python -m http.server 8000 --bind 127.0.0.1 --directory dist`。

## 配置

编辑 [site.json](site.json) 维护姓名、签名、GitHub 用户名、邮箱、博客和网盘。邮箱留空时隐藏图标。首页 HTML 在开发和构建时填入这些信息，浏览器禁用脚本时仍有完整导航。

- `feed` 可填 RSS 或 Atom 地址。留空时读取 `articles`，每项包含 `title`、`url` 和带时区的 ISO 8601 日期 `publishedAt`。没有文章时显示博客入口。
- `playlist` 中每项包含 `title`、`src` 和 `cover`。本地音频和封面可放在 `public/music/`，路径写为 `./music/文件名`。歌单为空时隐藏播放器。
- `effects.nest` 与 `effects.click` 分别控制鼠标移动连线和点击粒子/音符效果，均默认为 `true`（仅在桌面指针设备且未开启减少动态效果时生效）。
- 热力图优先用构建环境的 `GITHUB_TOKEN` 调用 GraphQL。未配置或请求失败时解析 GitHub 公开贡献日历。公开页面的 HTML 可能变化，长期部署建议用 API。令牌仅放在构建环境，不写入 site.json 或 VITE_ 变量。透明描边表示没有快照记录，浅色实心表示当天没有贡献。

## 博客联调

默认读取同仓库的 `../mizuki/dist/rss.xml`。文件不存在时读取 `site.json` 的线上订阅。需要直接使用线上源时，在构建环境设置 `RSS_URL=https://blog.10686.top/rss.xml`，可避免旧的本地构建遮住新文章。首页按链接去重，排除未来文章，再按发布时间倒序展示最多三篇，宽度小于 480px 时最多两篇。

1. 在 mizuki 目录运行 `pnpm build`，再运行 `pnpm preview --host 127.0.0.1 --port 4321`。
2. 在另一个 PowerShell 窗口进入 homepage，设置 `$env:VITE_BLOG_PREVIEW='http://127.0.0.1:4321'`，运行 `npm run dev`。仅开发模式将同源文章链接指向本地博客。
3. 修改文章后重新构建博客，再在主页执行 `npm run sync` 并刷新。发布时先构建博客，再构建主页。静态站点不会实时请求第三方接口。

两个来源分别更新 `public/data/` 下的 JSON。未配置、数据无效或请求失败时保留已有快照。若需主动清空某个来源，清空相应配置并移除对应的快照文件后重新构建。持续集成中可缓存此目录并每六小时重新构建和部署。

## 发布

仅发布 `dist/` 的内容到自有服务器（`10686.top`），保留上一版以便回滚；自动化流程与 Nginx 配置见[自有服务器部署指南](../docs/deployment.md)。书签页位于 `public/Bookmark.html`（访问地址仍为 `/Bookmark.html`），支持直接解析浏览器导出的 Netscape HTML 书签：可在页面内「导入 HTML」或拖入本地保存，也可将要公开的导出文件覆盖 `public/bookmarks.html` 后重新构建。发布前核对博客、网盘的公开范围及其中链接。
