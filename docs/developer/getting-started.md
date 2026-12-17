# 开发快速开始

## 前提与源码

需要 Node.js 24 或更高版本、npm、Python 3 和 Git。Electron 开发依赖由 `package-lock.json` 管理；运行时功能可用性还受系统、网络和平台账号状态影响。

```bash
git clone https://github.com/Asuka-deer715/yorushika-player.git
cd yorushika-player
npm ci
npm start
```

`npm start` 会构建并启动 Electron。Windows 的 `start.cmd` 是源码开发入口，普通用户请使用 Release 安装包。安装依赖及测试需要网络和足够磁盘空间；如果使用隔离开发环境，请先按自己的环境策略选择缓存和安装位置。

公开源码不包含部分官方标志、专辑图片和字体候选；请遵守 [README 的素材说明](../../README.md#素材与许可)，不要未经授权补入或分发这些素材。缺少素材可能导致界面或打包不完整。不要把用户媒体、个人收藏、数据库、Cookie、Token、`.runtime/` 或 `.local-electron.json` 提交到仓库。

## 常用验证

```bash
npm run build
npm run check
npm test
python scripts/check_theme_consistency.py
python scripts/check_source_routing.py
```

`build` 包含严格 TypeScript 编译；`test` 会先构建再运行全量单测。改主题或配色必须运行主题检查；改音源优先级、搜索、匹配、回退、美术馆或书签播放必须运行音源路由检查；这两个脚本应输出 `yes`，失败时可加 `--verbose`。

CI [按改动范围选择检查](ci-routing.md)。需要播放回归或打包时，Linux 会构建应用目录，macOS 会挂载 Apple Silicon 安装镜像并验证离线播放。提交 PR 时请单独说明真实账号、升级安装和实机操作的验证范围。

## 打包

Windows 打包需要已有 FFmpeg 可执行文件和项目要求的字体；在 PowerShell 中将 `YORUSHIKA_FFMPEG` 指向该可执行文件的绝对路径，然后运行 `npm run package:win`。脚本生成应用目录；安装器构建和发布需要另外按发行配置操作。

Linux 请在 Linux 环境运行 `npm run package:linux`。可选地将 `YORUSHIKA_FFMPEG` 指向 FFmpeg 的绝对路径随包分发；未设置时运行环境需要能通过 `PATH` 找到 FFmpeg。Linux 安装包与桌面环境兼容性仍需实机验证。

macOS 可用 `npm run package:mac` 构建本机试用版。临时签名、Intel 构建和安装验证见[跨平台协作与发布](platforms-and-release.md)。
