# 部署与 iPad 使用说明

部署日期：2026-11-27。上游项目：[akudamatata/iOS-Location-Spoofer-Web](https://github.com/akudamatata/iOS-Location-Spoofer-Web)，保留其 CC BY-NC-SA 4.0 许可证与署名。

## 访问面板

地址：<https://ios-location-spoofer-web.admin-561.workers.dev>。

私有访问密码保存在本机 `local/access.json` 的 `token` 字段中，该目录不提交 Git。Cloudflare 中以 `TOKEN` secret 保存同一个值。iPad Safari 已登录，有效期由上游设定为 30 天。

当前目标位置：美国加利福尼亚州旧金山市中心，WGS-84 坐标 `37.7749, -122.4194`。坐标和收藏保存在此项目独立的 KV 命名空间中。

## iPad 原生同步

实机为 iPad mini（A17 Pro），iPadOS 27.2，开发者模式已启用。上游 README 标注 iOS 27 beta 6 之后的 Apple 定位 TLS 证书固定会限制 Shadowrocket MITM 方案，因此本次使用 Mac 上的苹果 `devicectl` 定位模拟接口。

本机 LaunchAgent `net.shieldwork.ios-location-spoofer` 每 15 秒启动一次 `scripts/ipad-sync.mjs`，获取面板中已锁定的坐标并应用到 `local/access.json` 指定的 iPad。设备标识和密码均留在本机。同步脚本仅执行坐标模拟命令，不修改系统时区、网络或其他设备。

在网页中选择位置并点击“锁定”，等待同步即可。KV 跨节点读取可能存在延迟。Mac 需要开机并处于登录状态，iPad 需要保持配对、开发者模式，并能被此 Mac 发现；USB 连接最稳妥。Mac 休眠或设备离线时无法继续下发坐标，设备重启后的恢复需重新连接验证。同步服务在登录后自动启动。

日志：`local/ipad-sync.log` 与 `local/ipad-sync-error.log`。检查服务：

```sh
launchctl print "gui/$(id -u)/net.shieldwork.ios-location-spoofer"
```

手动同步一次：

```sh
node scripts/ipad-sync.mjs local/access.json
```

恢复真实定位时，先停同步服务，再清除模拟位置：

```sh
launchctl bootout "gui/$(id -u)/net.shieldwork.ios-location-spoofer"
xcrun devicectl device simulate location clear --device '<local/access.json 中的 udid>'
```

如需永久停用自启动，停服务后删除 `~/Library/LaunchAgents/net.shieldwork.ios-location-spoofer.plist`。若要恢复服务，重新加载：

```sh
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/net.shieldwork.ios-location-spoofer.plist"
```

## 网站构建与发布

沿用原项目的 Pages Functions 和静态页面，按 [Cloudflare 官方迁移说明](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/) 编译为 Worker。现有账户凭据无 Pages 权限，但具备 Workers 与 KV 权限。`wrangler.jsonc` 明确绑定 `ASSETS` 和 `SPOOFER_DATA`，并让 Worker 优先处理请求，以保持首页鉴权配置注入及动态模块路由。

```sh
npm ci
npm test
npm run build
```

在具备此 Cloudflare 账户权限的终端中发布，并保留私有密钥绑定：

```sh
npm run build
npx wrangler deploy --secrets-file local/secrets.json
```

`local/secrets.json` 仅包含 `TOKEN`。迁移到另一账户时，先新建 KV 命名空间，更新 `wrangler.jsonc` 中的 ID，再创建自己的密钥文件；不要提交密钥。

国际底图从需要 Key 的 CartoDB 源改为 OpenStreetMap 标准瓦片，保留可点击的署名，使用浏览器正常缓存与 Referer，遵循 [瓦片使用政策](https://operations.osmfoundation.org/policies/tiles/)。高德与 Esri 图层保持原样。

## 验证记录

- 7 项 Node 单元测试通过：鉴权、位置存取、动态模块、原生同步的设备范围、HTTPS 要求及坐标校验。
- Pages Functions 编译成功；线上首页返回 200 并启用密码验证，不泄露私有 Token。
- 未授权的 `/verify`、`/loc.json`、`/set` 返回 401。
- 已保存并独立回读旧金山坐标；脚本与动态模块可访问。
- 原生接口成功设置坐标；Appium 读取模拟坐标为 `37.7749, -122.4194`。
- iPad Safari 点击“定位当前位置”后成功返回 `37.77490° N 122.41940° W`；苹果地图跟随位置后的中心坐标也为此值。

真机截图保存在不提交 Git 的 `local/` 目录中。
