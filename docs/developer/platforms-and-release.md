# 跨平台协作与发布

## 平台状态

- **Windows**：已有正式 Release 安装包。覆盖升级前请完全退出播放器，包括托盘进程；安装和用户数据保留需要实机检查。
- **Linux**：社区贡献的支持已合入主线，CI 会在 Ubuntu 上自动检查、构建应用目录并打包 `.tar.gz`、`.deb` 与 `.sha256` 校验文件，同时验证 `yorushika-player.sh` 与 `install-desktop.sh`（绝对路径桌面快捷方式安装/卸载）。默认使用系统原生标题栏（可用 `YORUSHIKA_LINUX_CUSTOM_TITLEBAR=1` 开启无边框），原生 GNOME 默认防托盘静默消失（可用 `YORUSHIKA_LINUX_FORCE_TRAY=1` 强制启用），无合成器 X11 出现透明浮窗黑底时可用 `YORUSHIKA_LINUX_OPAQUE_AUX=1` 回退。真实图形桌面、托盘、字幕渲染（依赖系统 `ffmpeg`）与在线播放仍需实机验证。
- **macOS** 支持本地构建 Apple Silicon 与 Intel 版本。自动发布的 Apple Silicon 安装包使用临时签名，未经 Apple 公证。

## macOS 本地试用

在 macOS 13 或更新系统上安装 Node.js 24 及项目锁定的 Electron。使用已有的本地音乐、QQ 音乐、网易云音乐、酷狗音乐和哔哩哔哩入口。平台登录和播放权限仍由各服务决定。

```sh
npm ci
npm run verify:electron
npm run check
npm test
npm run package:mac
YORUSHIKA_MAC_RELEASE="$PWD/release/Yorushika-$(node -p "require('./package.json').version")-mac-$(node -p process.arch)" node --test tests/package-mac.test.js
```

- 输出位于 `release/Yorushika-<版本>-mac-<架构>/`，包含应用、安装镜像和 SHA-256 校验文件。再次打包可用 `YORUSHIKA_RELEASE_SUFFIX=rc2 npm run package:mac` 保留旧包。
- 在 Apple Silicon 上构建 Intel 版本时，设置 `ELECTRON_BINARY` 指向同版本 x64 Electron.app 内的 `Contents/MacOS/Electron`，执行 `npm run package:mac:x64`。搭配的 FFmpeg 也需支持 x86_64。
- 字幕提取与 B 站缓存合并需要 FFmpeg。打包时可设置 `YORUSHIKA_FFMPEG` 为独立可执行文件的绝对路径。未随包提供时，依次检查同名环境变量、Homebrew 的常用目录和 PATH。对外分发前应复核二进制与许可，正式分发建议使用 Developer ID 签名并公证。临时签名的下载件可能在首次打开时被 macOS 拦截，见 [Apple 的说明](https://support.apple.com/zh-cn/102445)。
- 本地版默认使用 `~/Library/Application Support/Yorushika Mac/`，开发版沿用 `.runtime/`。验收可用 `YORUSHIKA_DATA_DIR` 指定单独的空目录。不会从其他播放器迁移账号或曲库。
- 浏览图录、播放本地音乐和恢复上次暂停的在线歌曲时，播放器不主动读取加密登录记录。首次使用账号检查、在线歌单、需要登录的搜索或播放时，系统可能询问是否允许访问钥匙串。换装新构建后也可能再次询问。若此前拒绝了钥匙串访问，可按 ⌘Q 完全退出并重新打开。只有确认请求来自该版本的 Yorushika，且访问的是它自己的 Safe Storage 时，才考虑授权。
- 红色关闭按钮和 ⌘W 默认保留播放。单击程序坞图标恢复主窗口，右键可控制播放。可在设置中修改关窗行为。⌘Q 完全退出。
- ⌘F 搜索，⌘O 导入文件夹，⌘, 打开设置，⌘↩ 播放或暂停，⌘⌥← / → 切歌，⌘⌥↑ / ↓ 调音量，⌘L 切换桌面歌词，⌘⇧M 打开精简播放器。空格在输入框和可交互控件之外控制播放。

不要把某个平台构建成功等同于其他平台也已可用。无法实测时，应在 PR 和发行说明中写明。

## 同步 fork

外部贡献者从自己的 fork 开发时，可将本仓库作为上游。首次添加上游后，以后直接 fetch；如已有 `upstream`，先用 `git remote -v` 检查地址。

```bash
git remote add upstream https://github.com/Asuka-deer715/yorushika-player.git
git fetch upstream
git switch <你的开发分支>
git merge upstream/main
```

如果 Git 提示冲突，请结合自己的改动解决，运行相关测试，再推送到自己的 fork 并提交 PR。定期同步能减少分叉，但 fork 不会自动继承上游修改；不要用自己的旧版覆盖主线，也不要强推他人的分支。

## PR 与 CI

先在 Issue 描述较大的功能或跨平台方案，从最新主线创建功能分支；PR 说明动机、用户可见变化、影响平台、测试及未验证项。自动检查在 Windows、Linux 和 macOS 运行。涉及实际账号、桌面行为或媒体播放的改动还需对应环境验证。维护者审核后合并，保留合理的作者署名与提交历史。

## 发布维护者检查

Windows 安装器仅维护 `scripts/installer.iss`。后续安装包首次安装时默认使用 `%LOCALAPPDATA%\Programs\Yorushika Player`，可在向导中改选；同一应用覆盖升级时默认沿用现有安装目录，即使旧版装在 G 盘也不会自动搬迁。

按 [贡献指南的分支与发布流程](../../CONTRIBUTING.md#分支与发布) 从稳定主线建立发行分支，明确纳入范围，冻结后只做必要修复。对适用平台执行构建、单测、主题和音源门禁；验证干净安装、旧版覆盖升级、退出托盘、用户数据保留和必要的回退风险。先提供候选包，确认后对准确提交打版本标签；正式 Release 复用已验证的文件和校验值。

各平台从同一版本提交构建并分别验证，成熟后可将对应资产放在同一 Release；未完成的平台不应宣称已经发布。CI 在 Windows、Linux 和 macOS 上运行检查，还会构建 Linux 应用目录，并在 macOS 上挂载 DMG、验证签名和离线播放。Windows 现有更新器识别 `Yorushika-<版本>-setup.exe`，更改发布资产名称前需核对旧版兼容性。

维护者在上游 GitHub 发布正式 Release 后，`Publish macOS release assets` 会从标签对应的提交打包。标签必须与 `package.json` 版本一致，例如 `v0.1.7`。通过 DMG 挂载、签名和离线播放验证后，工作流会附上 `Yorushika-<版本>-mac-arm64.dmg` 和 `.sha256`。发布包需要另装 FFmpeg 才能使用字幕提取和 B 站缓存合并。
## 桌面候选安装包（不发布 Release）

在 GitHub Actions 运行 `Desktop package previews`，选择待验收的分支；同一次运行从同一个提交生成 Windows x64 的 `.exe` 安装器与 Linux x64 的 `.deb`、`.tar.gz` 便携包。每个包附 SHA-256，产物保存 30 天。文件名包含 `preview.<提交号>`，版本取 `package.json`，不是正式发行。该工作流不创建标签或 Release。

Windows 使用 Inno Setup 并执行首次安装、同版本覆盖、占用、权限拒绝和卸载测试；Linux 检查归档、Debian 软件包内容和 SHA-256。真实跨版本升级、网络账号与音频播放仍需验收。通过 scripts/prepare-desktop-fonts.py 从仓库已批准文件与固定上游版本准备七个桌面字体及对应许可，逐个校验 SHA-256；Windows 与 Linux 打包均检查这七个字体。其他本地候选、缓存和素材仍排除。

## 仓库组织迁移（准备阶段）

- 当前正式仓库为 `Asuka-deer715/yorushika-player`，拟迁移至 `Yorushika-Player/yorushika-player`。正式转移前保留旧地址；转移之后不要在旧地址重建仓库，以免破坏 GitHub 重定向。
- 仓库 ID `1439674180` 在转移后不变；macOS 正式发行工作流按此 ID 限定上游仓库，仍然排除 fork 和预发行版本。
- 桌面、Android、iOS 的作品目录及移动端项目画廊缩略图支持新旧名称，远程主题目录继续校验签名、版本和同源地址。公开文档、问题反馈、安装器元数据暂保留旧地址，待转移验证后再统一更新。
- 0.1.8 的手动更新检查及 HTTP Range 下载使用独立更新服务（#53、#54），不依赖 GitHub 仓库名称。本次不修改该链路。转移前需要确认服务侧发布索引、原始包来源及校验信息仍指向正确仓库；如服务有 GitHub 应用、令牌或 webhook，需核对其授权范围。旧版 0.1.7 只接受旧仓库安装包地址，转移前应提供兼容版本，并保留人工下载入口。
- 转移前检查：组织的 Actions 策略、GitHub 集成授权、分支保护、最新 main 与各平台 CI；保持历史 Release 和现有用户资料，不因迁移创建新 Release。
- 转移后检查：仓库 ID、Stars、Forks、PR、Issue、Release、旧地址重定向、更新服务及下载头、Actions 和分支保护；确认无误后更新 Git remotes、文档及公开入口。
