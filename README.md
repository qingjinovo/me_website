# Qingjin 2.0

Qingjin 的个人主页和博客。两个站点各自安装依赖、构建和部署，请在对应目录中执行命令。推荐使用 Node.js 24。

| 站点 | 技术栈 | 首次安装 | 开发 | 构建 | 发布目录 |
| --- | --- | --- | --- | --- | --- |
| [个人主页](homepage/README.md) | Vite + TypeScript | `npm ci` | `npm run dev` | `npm run build` | `homepage/dist/` |
| [Mizuki 博客](mizuki/QINGJIN.md) | Astro + Mizuki | `pnpm install --frozen-lockfile` | `pnpm dev` | `pnpm build` | `mizuki/dist/` |

## 文档

- [开发与测试指南](AGENTS.md)：目录约定、命令、代码风格和验收要求。
- [自有服务器部署指南](docs/deployment.md)：`10686.top` 与 `blog.10686.top` 的 Nginx 配置及自动/手动发布说明。
- [主页设计方案](docs/homepage-design.md)：布局标注、分时壁纸、数据同步和验收清单。
- [动效优化方案](docs/motion-plan.md)：背景动效和鼠标动画的调研结论与实施计划。
- 博客预览图：[桌面](docs/assets/blog/mizuki-1440.png) · [手机](docs/assets/blog/mizuki-390.png) · [文章](docs/assets/blog/mizuki-article.png)

## 说明

- `/Bookmark.html` 已重写为纯静态书签渲染器，支持解析并渲染 Chrome / Edge / Firefox 导出的 Netscape HTML 书签（默认读取 `homepage/public/bookmarks.html` 空白骨架，或由用户在浏览器本地导入）。旧版 `/gengduo.html` 已移除。
- 本地临时文件放在 `.local/`，pnpm 缓存位于 `.pnpm-store/`，两者都已被 Git 忽略。
