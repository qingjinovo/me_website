# Qingjin 2.0 自有服务器部署指南

本仓库采用**自有服务器部署**，同时发布个人主页（`10686.top`）与博客（`blog.10686.top`）。根目录工作流 [deploy.yml](../.github/workflows/deploy.yml) 支持构建后通过 SSH 自动同步到服务器，也可以本地构建后手动上传 `dist/` 目录。

## 1. 域名与目录规划

| 站点 | 域名 | 本地构建产物 | 服务器默认目录 |
| --- | --- | --- | --- |
| 个人主页 | `https://10686.top/` | `homepage/dist/` | `/var/www/10686.top` |
| Mizuki 博客 | `https://blog.10686.top/` | `mizuki/dist/` | `/var/www/blog.10686.top` |

## 2. 方式 A：GitHub Actions 自动部署到自有服务器（推荐）

推送到 `main` 分支、手动触发或每 6 小时定时同步时，工作流会先构建 `mizuki/dist/`，再构建 `homepage/dist/`（自动读取本地 `../mizuki/dist/rss.xml` 并用 `GITHUB_TOKEN` 更新贡献热力图），随后通过 SSH 上传并原子切换目录，同时保留 `.prev` 上一版备份便于回滚。

在 GitHub 仓库 **Settings → Secrets and variables → Actions → Secrets** 添加以下密钥：

| Secret 名称 | 说明 | 默认值（可不填） |
| --- | --- | --- |
| `SERVER_HOST` | 服务器公网 IP 或域名 | —（必填，未填则自动跳过部署） |
| `SERVER_USER` | SSH 登录用户名（需对目标目录有写权限） | —（必填） |
| `SERVER_SSH_KEY` | 用于部署的 SSH 私钥全文（勿提交到仓库） | —（必填） |
| `SERVER_PORT` | SSH 端口 | `22` |
| `SERVER_HOMEPAGE_PATH` | 主页静态目录 | `/var/www/10686.top` |
| `SERVER_BLOG_PATH` | 博客静态目录 | `/var/www/blog.10686.top` |

### 服务器快速回滚

每次自动部署都会将上一版目录保存为 `<目录>.prev`：

```bash
# 例如回滚主页
mv /var/www/10686.top /var/www/10686.top.failed
mv /var/www/10686.top.prev /var/www/10686.top
```

## 3. 方式 B：本地构建后手动上传

1. 先构建博客，再构建主页（主页会自动读取 `../mizuki/dist/rss.xml`）：
   ```powershell
   cd mizuki; pnpm build
   cd ../homepage; npm run build
   ```
2. 将 `homepage/dist/` 打包或同步到服务器 `/var/www/10686.top/`，将 `mizuki/dist/` 同步到 `/var/www/blog.10686.top/`，建议同样先解压到 `.next` 目录再原子切换并保留 `.prev`。

## 4. Nginx 参考配置

```nginx
server {
    listen 80;
    server_name 10686.top www.10686.top;
    root /var/www/10686.top;
    index index.html;

    gzip on;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;

    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ =404;
    }
}

server {
    listen 80;
    server_name blog.10686.top;
    root /var/www/blog.10686.top;
    index index.html;
    error_page 404 /404.html;

    gzip on;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml application/xml;

    location /_astro/ {
        expires 365d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/index.html =404;
    }
}
```

配置好域名 A/AAAA 记录后，使用 Certbot 或 `acme.sh` 签发 HTTPS 证书并开启 HTTP → HTTPS 重定向即可。

## 5. `/Bookmark.html` 书签页说明

- `/Bookmark.html` 是纯前端 Netscape 书签渲染器，仓库中仅保留空白骨架 `homepage/public/bookmarks.html`。
- **访客或本地自用**：在 `/Bookmark.html` 点击「导入 HTML」或拖入浏览器导出的书签文件，数据仅保存在当前浏览器的 `localStorage`。
- **全站公开书签**：将要公开的浏览器导出文件覆盖 `homepage/public/bookmarks.html` 后重新构建并部署即可（部署前请确认不含含 Token 或隐私的链接）。
