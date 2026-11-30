# 部署与 iPad 使用说明

部署日期：2026-11-27。上游项目：[akudamatata/iOS-Location-Spoofer-Web](https://github.com/akudamatata/iOS-Location-Spoofer-Web)，保留其 CC BY-NC-SA 4.0 许可证与署名。

## 当前 iPad 方案：Reloc 本机定位（2026-11-30 更新）

已将 iPad 从 Reloc 1.0.2 升级为官方 1.0.7，使用 [Reloc](https://github.com/Reukix/Reloc) 的本机虚拟外设定位。此次无需修改应用源码：上游已在 [1.0.3](https://github.com/Reukix/Reloc/releases/tag/v1.0.3) 将底层改为 CoreAccessories 本机通道，并在 [1.0.4](https://github.com/Reukix/Reloc/releases/tag/v1.0.4) 加入 iPad 支持。旧版 1.0.2 的 CarKit 回环依赖和 iPad 拦截不再适用于新版。

核对的发布版源码为 `v1.0.7`（`31d43fb`）。`RLVirtualAccessoryTransport.m` 动态加载 CoreAccessories，通过 `ACCTransportClient` 创建虚拟连接和 iAP2 端点，再传输经过鉴权的 NMEA 数据；`RelocApp.swift` 已直接展示 iPad 可用的功能界面，不再拦截 iPad。

### 实机验证

- iPad mini（A17 Pro）、iPadOS 27.2，官方 1.0.7 安装包 SHA-256 与 GitHub 发布记录一致，重签名校验与升级安装通过。
- 停止旧 Mac LaunchAgent，并通过 `devicectl` 清除旧的软件模拟定位后，再进行 Reloc 测试。
- 附近测试点已得到 iPad CoreLocation 的外设来源定位读数，证明本机注入通道有效。
- 旧金山远距离目标最初被系统筛查；临时开启飞行模式、在系统设置中关闭 WLAN，并关闭定位服务超过 18 秒后重新开启，得到 `37.77490, -122.41940`，精度约 5 米、海拔 16 米。
- CoreLocation 来源标志为 `isProducedByAccessory = true`、`isSimulatedBySoftware = false`。
- 已恢复原来的 WLAN 和企业 IKEv2 VPN，关闭飞行模式，并在联网后继续检查来源标志与苹果地图跟随定位。当前生效目标为旧金山，Mac 不再下发坐标。
- Reloc 的权限已设为“始终”，精确位置保持开启。

此记录不代表已验证重启恢复、长时间锁屏或所有第三方应用。跨越 15 公里以上的远距离定位可能再次触发 iPadOS 筛查；发生回弹时可使用 Reloc 的刷新指引，应用设置中也提供防回弹规则。

### eSIM 实际流程核验（2026-11-30）

定位模拟成功不等于通过国行 iPad 的境外 eSIM 地区校验。使用 Google Fi 的 **Plan → Connect your tablet** 数据副卡二维码实测，系统仍提示 **“Unable to Set Up eSIM / This eSIM cannot be set up in your region.”** 报错前后 Reloc 的 CoreLocation 读数仍为旧金山，来源为外设。因此目前未完成 Google Fi eSIM 安装或激活。

只读核对本机 MobileGestalt 当前备份：地区代码已为 `LL`，但底层国行分类仍为 `green-tea = true`、`not-green-tea = false`。已核对该 iPad 的 24B119 系统库描述符及匹配缓存布局。这是后续地区能力测试的依据，尚不构成该标志是本次失败唯一原因的证据。原始备份和扫码日志仅保存在本机私有目录，不提交仓库。

### 日常操作与旧方案回退

直接在 iPad 的 Reloc 中选点并开始定位；恢复真实定位使用应用的 **Stop & Restore（停止并恢复）**。本网页面板目前只维护自身 KV 坐标，未接入 Reloc 的本机控制；修改网页坐标不会自动修改 Reloc。

旧 Mac 同步服务已卸载出当前登录会话，其启动文件保留为 `~/Library/LaunchAgents/net.shieldwork.ios-location-spoofer.plist.disabled-20261130`，避免重新登录后与 Reloc 冲突。若需要回退，先在 Reloc 中停止定位，再恢复文件名并加载：

```sh
mv "$HOME/Library/LaunchAgents/net.shieldwork.ios-location-spoofer.plist.disabled-20261130" \
   "$HOME/Library/LaunchAgents/net.shieldwork.ios-location-spoofer.plist"
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/net.shieldwork.ios-location-spoofer.plist"
```

签名安装包和实机截图保留在本机 `Reloc-install/local/v1.0.7/`，不提交私有签名材料、设备标识或真实位置测试记录。

## 访问面板

地址：<https://ios-location-spoofer-web.admin-561.workers.dev>。

私有访问密码保存在本机 `local/access.json` 的 `token` 字段中，该目录不提交 Git。Cloudflare 中以 `TOKEN` secret 保存同一个值。iPad Safari 已登录，有效期由上游设定为 30 天。

当前目标位置：美国加利福尼亚州旧金山市中心，WGS-84 坐标 `37.7749, -122.4194`。坐标和收藏保存在此项目独立的 KV 命名空间中。

## 旧版 Mac 原生同步（已停用，保留供回退）

2026-11-27 首次部署时，实机为 iPad mini（A17 Pro），iPadOS 27.2，开发者模式已启用。当时上游 README 标注 iOS 27 beta 6 之后的 Apple 定位 TLS 证书固定会限制 Shadowrocket MITM 方案，因此首次部署使用了 Mac 上的苹果 `devicectl` 定位模拟接口。

启用旧方案时，本机 LaunchAgent `net.shieldwork.ios-location-spoofer` 每 15 秒启动一次 `scripts/ipad-sync.mjs`，获取面板中已锁定的坐标并应用到 `local/access.json` 指定的 iPad。设备标识和密码均留在本机。同步脚本仅执行坐标模拟命令，不主动修改系统时区、网络或其他设备。

恢复旧方案后，在网页中选择位置并点击“锁定”，等待同步即可。KV 跨节点读取可能存在延迟。Mac 需要开机并处于登录状态，iPad 需要保持配对、开发者模式，并能被此 Mac 发现；USB 连接最稳妥。Mac 休眠或设备离线时无法继续下发坐标，设备重启后的恢复需重新连接验证。恢复为原始文件名的同步服务在登录后自动启动。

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
