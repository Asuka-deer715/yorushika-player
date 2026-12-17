# macOS 内部试用与验收

[English](install-macos.en.md)

## 获取验收包

当前没有正式 macOS 安装包。此页用于维护者验收，不是公开试用公告。

1. 在 ** → 关于本机** 查看机型。有 Apple 芯片（如 M1、M2、M3）的 Mac 请选择 `arm64`。试用包面向 macOS 13 或更新版本。Intel Mac 可参考 [x64 构建说明](developer/platforms-and-release.md#macos-本地试用)。
2. 维护者在上游仓库的 [CI 工作流](https://github.com/Asuka-deer715/yorushika-player/actions/workflows/ci.yml) 选择 `main` 手动运行，勾选 `upload_mac_preview`。验收人员登录 GitHub 后打开维护者提供的对应运行，核对提交和 Mac 检查成功状态，不从其他 PR 取包。
3. 下载 **Yorushika-macOS-arm64-preview**，解压 ZIP，得到 `.dmg` 和对应的 `.sha256`。试用包通常保留 30 天。安装前在解压目录运行 `shasum -a 256 -c *.dmg.sha256`。

Intel 和真实在线账号尚未验收。字幕提取和 B 站缓存合并需要另装 FFmpeg，详见 [FFmpeg 配置](developer/platforms-and-release.md#macos-本地试用)。

## 安装和首次打开

1. 双击 `.dmg`，把 **Yorushika** 拖到 **Applications（应用程序）**。升级前用 **⌘Q** 退出旧版。
2. 从「应用程序」打开 Yorushika。试用包使用临时签名，未经 Apple 公证。若系统提示无法验证开发者，在确认来源可信后，前往 **系统设置 → 隐私与安全性**，找到 Yorushika 并点击 **仍要打开（Open Anyway）**，再按提示确认。
3. 验收时检查导入本地歌曲、播放和切歌、Dock、作品图录与故事线；在线账号和钥匙串另行记录，不把自动测试算作真实账号实测。

![将 Yorushika 拖到 Applications 的安装窗口](images/macos-dmg.png)

关于首次打开的系统提示，请见 [Apple 支持](https://support.apple.com/zh-cn/102445)。

## 登录时的钥匙串提示

连接在线账号时，macOS 可能请求访问 Yorushika 自己的 **Safe Storage** 钥匙串项目。确认应用和项目名称无误后，如果系统要求密码，请在 macOS 授权框中输入钥匙串密码，通常是 Mac 登录密码。**允许一次**只授权本次访问，**始终允许（Always Allow）**会记住对此项目的授权。换装新构建后可能再次询问。

拒绝授权可能影响在线登录状态的保存或恢复。若要重试，请按 **⌘Q** 退出应用，重新打开后再进入在线账号页面。本地播放无需这项授权。关于授权选项，请见 [Apple 钥匙串说明](https://support.apple.com/zh-cn/guide/mac-help/kychn002/mac)。
