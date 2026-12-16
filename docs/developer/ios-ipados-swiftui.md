# iOS / iPadOS 原生客户端（Swift + SwiftUI）

本分支（`feat/ios-ipados-swiftui`）为 Yorushika Player 提供纯原生 **Swift + SwiftUI + AVFoundation + AVKit** 客户端，与 Android Kotlin 原生分支（`feat/android-kotlin-native`）保持功能对等。

## 已实现功能
1. **原生播放与架构**：`AVFoundation` + `MPNowPlayingInfoCenter` 锁屏/控制中心播放、iPhone 5-Tab 壳层 + iPadOS `NavigationSplitView` 侧边栏自适应、全平台直角正方形专辑封面与 3 级字体/色彩层级。
2. **完整作品年表与书架模式**：收录 `BAND / n-buna / suis / 合作` 共 12 部作品，支持「列表 / 书架」双视图切换、无气泡扁平作品详情，以及日/英/罗马音曲名自动匹配专辑封面。
3. **物语、画廊、三轨歌词与留住的一句**：7 章物语时间线、官方画廊、三轨歌词（原文/翻译/罗马音）、LRCLIB 在线搜词、「留住的一句」书签与 `1080×1440` PNG 歌词分享卡渲染器。
4. **主题动态氛围、沉浸播放场景与多语言**：`TimelineView + Canvas` 渲染雨雾 / 樱花 / 月光星尘 / 墨韵动态背景与 5 种播放场景；支持 **简体中文 / 繁體中文 / 日本語 / English** 四语言切换。
5. **本地 MV 与曲目关联**：基于 `AVKit` `VideoPlayer` 播放本地视频，支持自动/手动关联本地音频曲目并叠加同步歌词。
6. **在线三平台与多音源容灾切源**：支持网易云 / QQ / 酷狗搜索、歌单导入、手动顺位调整、iOS Keychain 凭据加密存储与主源受限时自动切源。

## 在 macOS / Xcode 上构建与测试
```bash
cd ios
swift test          # 运行 YorushikaCore 单元测试
xcodegen generate   # 生成 YorushikaPlayer.xcodeproj（需安装 XcodeGen）
open YorushikaPlayer.xcodeproj
```

> 说明：当前开发环境为 Linux，本分支 Swift 代码已通过静态语法与括号/引用完整性校验，需在 macOS + Xcode 16+ 上完成编译与真机签名打包。
