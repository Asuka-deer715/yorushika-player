<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/desktop/assets/handwritten-wordmark-light.png">
    <source media="(prefers-color-scheme: light)" srcset="src/desktop/assets/handwritten-wordmark-ink.png">
    <img src="src/desktop/assets/handwritten-wordmark-ink.png" width="560" alt="Yorushika Player">
  </picture>
</h1>

**为喜欢的声音留一个位置。**<br>
一个围绕ヨルシカ作品与个人收藏的跨平台音乐播放器。

[![GitHub Release](https://img.shields.io/github/v/release/Asuka-deer715/yorushika-player?label=release)](https://github.com/Asuka-deer715/yorushika-player/releases) ![Desktop](https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-356d8b) ![Mobile testing](https://img.shields.io/badge/Android%20%7C%20iOS%20%7C%20iPadOS-testing-65717b) ![QQ 群 671581324](https://img.shields.io/badge/QQ%E7%BE%A4-671581324-12B7F5) [![License GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-65717b)](LICENSE)

**QQ 交流群：671581324** · 欢迎交流使用体验与反馈问题
[简体中文](README.md) · [English](README.en.md)

[下载 Windows 版](https://github.com/Asuka-deer715/yorushika-player/releases) · [macOS 下载与安装](docs/install-macos.md) · [快速开始](#快速开始) · [功能一览](#功能一览) · [使用手册](docs/user-guide.zh-CN.md) · [开发者文档](docs/developer/README.md) · [开发](#开发) · [问题反馈](https://github.com/Asuka-deer715/yorushika-player/issues)

</div>

![播放器主页截图](docs/player-home-20261210.png)

## 功能一览

下列内容介绍当前项目的主要功能，以实际版本和平台为准。正式安装包与更新记录请查看 [Releases](https://github.com/Asuka-deer715/yorushika-player/releases)。

<table>
<tr><td width="50%" valign="top"><h3>🎵 本地曲库</h3><p>按文件或文件夹导入歌曲和视频，监控音乐文件夹中的新增和移动文件，关联同名或手动指定的 MV；源文件离线后可重新关联。</p></td><td width="50%" valign="top"><h3>☁️ 在线播放和音源</h3><p>连接网易云音乐、QQ 音乐或酷狗，搜索和播放账号有权收听的曲目，设置音源优先级；桌面播放栏支持标准、高音质、无损等档位，实际可用音质取决于账号和来源。</p></td></tr>
<tr><td valign="top"><h3>🔎 搜索与发现</h3><p>输入歌名、别名、艺人或专辑，回车查看完整结果；可浏览多平台歌手的歌曲和专辑，查看最近搜索。</p></td><td valign="top"><h3>📦 资料备份与迁移</h3><p>桌面版可导出歌单、收藏、歌词书签、校准与主题，迁移后重新关联音乐目录；不包含媒体和登录凭据。</p></td></tr>
<tr><td valign="top"><h3>📝 歌单与收藏</h3><p>将本地和在线曲目加进同一歌单，收藏喜欢的歌；支持从平台账号查看歌单，也支持导入公开歌单链接。</p></td><td valign="top"><h3>▶️ 播放和小窗</h3><p>顺序播放、随机、循环、待播队列、恢复上次曲目和进度；可使用精简模式、桌面歌词和系统托盘。</p></td></tr>
<tr><td valign="top"><h3>💬 歌词与书签</h3><p>查看可用的原文、翻译和读音，调整歌词时间，收藏一句并生成分享卡片；有时间轴的歌词可点击跳转。</p></td><td valign="top"><h3>🎧 一起听</h3><p>使用网易云账号与朋友同步切歌、播放和主动调整的进度，各自使用有权访问的音源。</p></td></tr>
<tr><td valign="top"><h3>💿 专辑与发行版本</h3><p>按时间线或卡片浏览ヨルシカ、n-buna、suis 和合作作品，查先行单曲与专辑收录；区分初版、重录、翻唱和其他发行版本。</p></td><td valign="top"><h3>📖 作品图录、故事和文学原典</h3><p>从歌曲进入图录，查看插画、注解与出处；可切换故事时间线，或到 n-buna 的书架找文学关联。</p></td></tr>
<tr><td valign="top"><h3>🌙 主题与沉浸场景</h3><p>切换配色和播放场景，调整歌词样式；部分主题提供唱片陈列、墨流、车窗、胶片或画面题字。</p></td><td valign="top"><h3>🎬 MV 与现场</h3><p>播放可用的本地视频及三家音乐平台的在线 MV；桌面版支持 B 站合集队列、视频分类和歌词关联。部分格式和导出功能需要可选组件。</p></td></tr>
<tr><td valign="top"><h3>🖼️ 画廊与胶片库</h3><p>收藏或导入图片，管理胶片背景；支持的版本可从本地安装主题、图包和歌词时间轴文件。</p></td><td valign="top"><h3>⚙️ 设置与更新</h3><p>调整语言、开场动画、歌词样式和窗口行为；可以重新查看界面引导，并检查可用更新。</p></td></tr>
</table>

## 快速开始

1. 在 [Releases](https://github.com/Asuka-deer715/yorushika-player/releases) 下载 Windows x64 正式安装包。升级前先退出旧版；当前公开的 Windows 安装包是 v0.1.7，未签名。
2. 启动播放器，在侧栏「导入与整理」选择歌曲或音乐文件夹。导入只建立关联，不会把原文件复制到播放器目录。
3. 点一首歌播放，再点底部正在播放的歌曲进入完整播放页。想重看首次引导，到「设置」打开「查看引导」。

## 使用指南

- **🎵 听本地音乐：**「导入与整理」→ 选择文件或文件夹 → 点一首歌播放。
- **☁️ 在线听歌：**「我的主页 → 连接的账号」登录音乐平台 → 顶部搜索并回车查看完整结果；播放时可在底部播放栏切换音质。
- **📝 导入公开歌单：**「我的歌单 → 导入歌单链接」→ 粘贴分享链接。能导入曲目不代表每首都能播。
- **📦 备份与迁移：** 桌面「设置 → 资料备份与迁移」→ 导出或恢复备份。

音源切换、歌词校准、主题小窗和 MV 等操作，见[完整使用手册](docs/user-guide.zh-CN.md)。

## 平台与发行

- **Windows**：公开的 x64 安装程序见 [Releases](https://github.com/Asuka-deer715/yorushika-player/releases)。
- **Linux**：主线提供源码运行与 `.deb` 打包入口；已发布的安装包以 Releases 为准。
- **macOS**：支持 Apple Silicon 和 Intel 源码构建；Apple Silicon 用户可按[下载与安装指南](docs/install-macos.md)取得 CI 试用包。正式安装包以 Releases 为准。
- **Android**：原生 Kotlin 客户端，源码位于 `android/`，现阶段仍在测试，尚未正式发布。
- **iOS / iPadOS**：原生 SwiftUI 客户端，源码位于 `ios/`；现阶段仍在测试，尚未正式发布。CI 可构建未签名 IPA，真机安装需自行签名。参见[移动端开发说明](docs/developer/ios-ipados-swiftui.md)。

移动端与桌面端的功能和发行进度分别验证；测试完成后再发布对应安装包。

**国际音源：** Apple Music、YouTube Music 与 Spotify 仍处于技术调测阶段，暂未面向用户开放，后续再完善。

## 开发

需要 Node.js 24+。Windows 源码版可使用项目里的 `start.cmd`，普通用户用 Releases 的安装包。

```sh
npm ci
npm start
npm test
```

项目结构、平台限制和打包流程见[开发者文档](docs/developer/README.md)与[贡献指南](CONTRIBUTING.md)。源码版本和正式发行包所需的素材不同：有些本地字体和图像不在公开仓库里，不建议直接打包整个工作树。

[更新日志](CHANGELOG.md) · [问题反馈](https://github.com/Asuka-deer715/yorushika-player/issues) · QQ 交流群：671581324

## 素材与许可

本项目整体采用 [GNU GPL v3.0 only（GPL-3.0-only）](LICENSE)，分发修改版须遵守相应源码提供和版权声明义务。此前依法取得的 MIT 许可继续有效，原声明见 [LICENSE-MIT](LICENSE-MIT)。音乐、视频、歌词、封面、商标、字体及第三方组件仍遵循各自的授权，不因本项目 GPL 授权而改变。歌词分享卡集成 Lyrics 4U，保留其 AGPL-3.0 许可证与独立授权声明，具体见[组件声明](src/desktop/lyrics/card-generator/THIRD_PARTY_NOTICES.txt)。详细范围见 [许可说明](LICENSE-NOTICE.md)。这是非官方粉丝项目，与ヨルシカ及音乐平台无官方关联。

## 致谢

感谢所有参与开发、测试、反馈和讨论的朋友，也谢谢每一位使用 Yorushika Player 的听众。
