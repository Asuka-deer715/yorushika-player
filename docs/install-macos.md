# macOS 下载与安装

[English](install-macos.en.md)

## 下载安装包

在 [Releases](https://github.com/Asuka-deer715/yorushika-player/releases) 的 **Assets** 中查找与你的 Mac 匹配的 `.dmg`。如果没有 Mac 安装包，可以从 GitHub Actions 下载 Apple Silicon 试用版。

1. 在 ** → 关于本机** 查看机型。有 Apple 芯片（如 M1、M2、M3）的 Mac 请选择 `arm64`。试用包面向 macOS 13 或更新版本。Intel Mac 可参考 [x64 构建说明](developer/platforms-and-release.md#macos-本地试用)。
2. 登录 GitHub，打开 [main 分支的 CI 记录](https://github.com/Asuka-deer715/yorushika-player/actions/workflows/ci.yml?query=branch%3Amain)，选择 **Apple Silicon DMG and playback** 已通过且页面底部仍有 **Artifacts** 的记录。
3. 下载 **Yorushika-macOS-arm64-preview**，解压 ZIP，得到 `.dmg` 和对应的 `.sha256`。试用包通常保留 30 天。需要校验时，在解压目录运行 `shasum -a 256 -c *.dmg.sha256`。

试用包可直接安装。字幕提取和 B 站缓存合并需要另装 FFmpeg，详见 [FFmpeg 配置](developer/platforms-and-release.md#macos-本地试用)。

## 安装和首次打开

1. 双击 `.dmg`，把 **Yorushika** 拖到 **Applications（应用程序）**。升级前用 **⌘Q** 退出旧版。
2. 从「应用程序」打开 Yorushika。试用包使用临时签名，未经 Apple 公证。若系统提示无法验证开发者，在确认来源可信后，前往 **系统设置 → 隐私与安全性**，找到 Yorushika 并点击 **仍要打开（Open Anyway）**，再按提示确认。
3. 打开后可以先导入本地歌曲。具体操作见 [使用手册](user-guide.zh-CN.md)。

![将 Yorushika 拖到 Applications 的安装窗口](images/macos-dmg.png)

关于首次打开的系统提示，请见 [Apple 支持](https://support.apple.com/zh-cn/102445)。

## 登录时的钥匙串提示

连接在线账号时，macOS 可能请求访问 Yorushika 自己的 **Safe Storage** 钥匙串项目。确认应用和项目名称无误后，如果系统要求密码，请在 macOS 授权框中输入钥匙串密码，通常是 Mac 登录密码。**允许一次**只授权本次访问，**始终允许（Always Allow）**会记住对此项目的授权。换装新构建后可能再次询问。

拒绝授权可能影响在线登录状态的保存或恢复。若要重试，请按 **⌘Q** 退出应用，重新打开后再进入在线账号页面。本地播放无需这项授权。关于授权选项，请见 [Apple 钥匙串说明](https://support.apple.com/zh-cn/guide/mac-help/kychn002/mac)。
