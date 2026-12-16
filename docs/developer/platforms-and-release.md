# 跨平台协作与发布

## 平台状态

- **Windows**：已有正式 Release 安装包。覆盖升级前请完全退出播放器，包括托盘进程；安装和用户数据保留需要实机检查。
- **Linux**：社区贡献的支持已合入主线，CI 会在 Ubuntu 上自动检查、构建应用目录并打包 `.tar.gz`、`.deb` 与 `.sha256` 校验文件，同时验证 `yorushika-player.sh` 与 `install-desktop.sh`（绝对路径桌面快捷方式安装/卸载）。默认使用系统原生标题栏（可用 `YORUSHIKA_LINUX_CUSTOM_TITLEBAR=1` 开启无边框），原生 GNOME 默认防托盘静默消失（可用 `YORUSHIKA_LINUX_FORCE_TRAY=1` 强制启用），无合成器 X11 出现透明浮窗黑底时可用 `YORUSHIKA_LINUX_OPAQUE_AUX=1` 回退。真实图形桌面、托盘、字幕渲染（依赖系统 `ffmpeg`）与在线播放仍需实机验证。
- **macOS**：社区有独立移植探索，尚未合入本项目主线，也不是当前 Release 的正式平台包。要合入请先讨论范围、依赖、测试条件和维护方式。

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

先在 Issue 描述较大的功能或跨平台方案，从最新主线创建功能分支；PR 说明动机、用户可见变化、影响平台、测试及未验证项。自动检查在 Windows 和 Linux 运行；涉及实际账号、桌面行为或媒体播放的改动还需对应环境验证。维护者审核后合并，保留合理的作者署名与提交历史。

## 发布维护者检查

按 [贡献指南的分支与发布流程](../../CONTRIBUTING.md#分支与发布) 从稳定主线建立发行分支，明确纳入范围，冻结后只做必要修复。对适用平台执行构建、单测、主题和音源门禁；验证干净安装、旧版覆盖升级、退出托盘、用户数据保留和必要的回退风险。先提供候选包，确认后对准确提交打版本标签；正式 Release 复用已验证的文件和校验值。

各平台从同一版本提交构建并分别验证，成熟后可将对应资产放在同一 Release；未完成的平台不应宣称已经发布。现有 CI 只做检查和 Linux 应用目录构建，**不会自动发布各平台安装包**。Windows 现有更新器识别 `Yorushika-<版本>-setup.exe`，更改发布资产名称前需核对旧版兼容性。
