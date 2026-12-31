# BirdLate GitHub Pages

目标地址为 https://takko9ei.github.io/birdlate/ ，无自定义域名。部署源只取 apps/web/dist 的内容。静态 ZIP 解压后根层应直接包含 index.html、sw.js、data、assets 和 DATA-NOTICE.txt。不要上传仓库、测试数据、原始工作簿或个人备份。

1. 合并发布分支到 main。仅在仓库已公开、免费使用条件已确认时操作。Settings → Pages → Build and deployment → Source 选择 GitHub Actions。
2. Actions → Deploy BirdLate Pages → Run workflow 选择 main。工作流仅支持手动触发，并检查公开状态、仓库与分支。采用标准 Linux runner，构建阶段只读，部署任务使用 Pages 写入及 OIDC，无额外密钥。
3. 部署成功后从目标路径首次联网打开，等到离线就绪，选择 IOC 后查红胁蓝尾鸲。手机从主屏幕图标单独准备后再断网关闭重开。域名相同的 GitHub 项目页共享浏览器 origin，路径无法隔离 IndexedDB。请仅在信任同源其他站点时保存个人记录。

## 本地重放

Node 24、Python 3.12。运行 npm ci 后在仓库根目录执行以下命令。第二个终端需有 Playwright 的 Chromium 和 WebKit，测试仅连接本地地址。

```sh
npm run build:pages
site=$(mktemp -d)
cp -R apps/web/dist "$site/birdlate"
python -m http.server 4189 --bind 127.0.0.1 --directory "$site"
```

```sh
PAGES_TEST=1 npm run e2e -- tests/deployment.spec.ts --project chromium --project webkit
```

根路径使用 npm run build，重建时会覆盖 dist。请分别保存两种产物。数据授权见 [来源台账](SOURCES.md)。

## 本次本地验证

2026-12-31 UTC，Pages 构建 51,858,466 字节。Chromium、WebKit 子路径测试 2/2。校验清单、触摸图标和实际控制范围，首次安装 dual-2，两套名录查名，同源清单确认下载 dual-3，断网关闭并另开页面再查两套名录。首次 WebKit 将本地 blob 事件也列作请求，路径断言误报，改为仅豁免同源 blob 后复测通过。根路径 Chromium 部署及查名 3/3，Vitest 16/16，pytest 10/10。未跑完整回归、GitHub 托管流程、线上或真机验证。
