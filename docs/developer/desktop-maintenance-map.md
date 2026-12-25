# Yorushika Player 桌面维护地图

用途：知道一个功能该从哪里查、该测哪些东西、哪些文件能交给 CI 或随包发。不改变现有模块目录。

## 1. 盘点范围

逐文件清单 [desktop-file-inventory.csv](desktop-file-inventory.csv) 以桌面集成快照 b5cc7d8 为基准，已移除废弃 Windows 安装模板条目，现有 736 个公开文件，可按路径、功能和类型筛选。这里描述的是开发集成分支，不保证每项功能都已进 main 或公开发行。导出接口是自动提取的维护线索，不等于对外 API。清单不包含本机专用路径、账号数据或未公开素材。


## 2. 功能入口、边界与回归测试

| 功能 | 先读这些位置 | 不要改错哪一层 | 重点测试 |
| --- | --- | --- | --- |
| 应用启动、主题菜单、引导 | `src/desktop/app.ts`、`shell/first-guide.ts`、`shell/onboarding.ts`、`settings/settings-view.ts` | 引导本身不要写入真实播放状态；简繁、日、英共用步骤 | `first-guide*`、`theme-discovery-hint.test.js`，跨语种 UI |
| 精简窗口、桌面歌词 | `src/main/window/auxiliary-windows.cjs`、`src/desktop/auxiliary.*`、`shell/auxiliary-sync.ts` | 小窗尺寸由主进程限制；桌面歌词可单独改大小；渲染端只展示本来就在播放的状态 | Windows 高 DPI，横向上限、不能拉高，恢复主窗与歌词浮窗分别验证 |
| 播放、队列、恢复 | `src/desktop/playback/player.ts`、`playback-session.ts`、`catalog/album-queue.ts` | 恢复时不隐式换歌；用户发起播放之后才允许正常推进和切源 | `playback-startup-restore`、`playback-mode`、`playback-session-online`、图录点播 |
| 本地曲库、发行版匹配 | `src/shared/media-name.ts`、`src/main/library/`、`src/desktop/catalog/catalog-matching.ts`、`catalog-match-keys.ts`、`catalog-local-variants.ts` | 文件名、归类标题和播放身份分开；已知译名可以匹配，不丢弃异版标记 | `media-name`、`catalog-matching`、`catalog-flac-tags`；样例 `001-`、`Inst.`、`TVサイズ` |
| 在线账号、查源与换源 | `src/desktop/online/`、`src/main/online/`、`src/main/preload.ts` | 账号状态由主进程管理；曲名相近不代表是同一录音；测试不用真实账号 | `source-routing`、`recovery-editions`、`playback-session-online`，收藏/书签实测另记 |
| B 站视频与合集 | `src/main/online/bilibili-video.cjs`、`bilibili-queue.cjs`、`bilibili-download.cjs`；`src/desktop/online/bilibili-*.ts` | 使用官方页面元数据，按 BV 与分 P 独立分类、歌词、队列；下载工具独立选择，不读取登录凭据，不默认捆绑 | `bilibili-queue`、`bilibili-classification`、`bilibili-download`、`bilibili-video` |
| 《盗作》首页与唱盘 | `src/desktop/home/tousaku-*`、`toubou-home-view.ts`、`toubou-home.css`、`assets/home-covers/tousaku/` | 展架与唱盘是预渲染图片；图与播放、歌词、专辑状态分离；不要把开发用 .blend 放进安装包 | `tousaku-home`、`toubou-presentation`，切同名版本和单曲回退 |
| 题字、墨流和录制 | `src/desktop/playback/toubou-*`、`inkflow-*`、`native-scene-recording.ts`、`src/main/window/scene-recorder-ipc.cjs` | Cascade/Rail 和普通歌词分开；录制只取画面，不带控件；取消应释放捕获资源 | `toubou-presentation`、`inkflow-wash`、`native-scene-recording`，实际录制取消 |
| 歌词、查词、假名、校准 | `src/desktop/lyrics/`、`src/main/lyrics/`、`src/shared/lyric-timing-pack.ts` | 原歌词、译文、注音和本地时间轴不能相互覆盖；留存词典许可 | `playback-furigana`、`local-kana`、`lyric-timing-pack`、`horizontal-lyric-search` |
| 图录、故事、文学架 | `src/desktop/story/song-atlas.ts`、`atlas-playback.ts`、`atlas-editions.ts`、`nbuna-bookshelf.ts` | 播放请求不等于已听过；解锁以实际录音确认，保留官方歌名与原归类键 | `atlas-*`、`nbuna-bookshelf`、`story-unlock`、451 回归 |
| 社区广场和素材包 | `src/desktop/theme-hub/`、`src/main/catalog/theme-hub.cjs`、`src/main/video-tool/film-pack.cjs`、`src/shared/theme-pack.ts` | 数据格式和程序渲染分开；外部包按白名单验证，不带可执行内容；附赠图包独立下载 | `theme-hub`、`theme-rain-pack`、`community-hub-*`、`film-pack` |
| 打包、平台与 CI | `scripts/package*.cjs`、`.github/workflows/ci.yml`、`scripts/installer.iss`、`scripts/check-installer-release.ps1` | 发布包不含账号数据；素材许可、包体、打包成功和真实安装分别核对 | 平台启动、Windows 安装升级卸载、Linux .deb、Mac 合并后的虚拟机测试 |

## 3. 文件流转规则

- **提交源码**：功能代码、自动化测试、构建脚本、依赖锁定文件、明确可分发的运行资源及许可。每次挑文件，不对正在试验的工作树运行 `git add -A`。
- **保留本地**：`.runtime/`、`profile/`、`error.txt`、`__pycache__/`、`.env*`、`font-candidates/`、临时预览、个人媒体和建模工程。忽略规则只防止新误提交，不删除历史内容或本机文件。
- **独立发行**：附赠图包、可选 FFmpeg。不得把用户图集、原始媒体或系统私有字体随源码/安装包发出。
- **素材待审**：清单里 13 个《盗作》相关图片标为待核授权。先核来源和分发范围，再提供替代资源或纳入公开包，不用删除来掩盖依赖关系。官方标志与封面缺失时，Windows 打包脚本的硬拷贝也要单独解决。
- **文档与署名**：README 中文审阅稿继续单独审批；项目 MIT、第三方字体、词典、封面和分享卡组件的声明不互相替代。

## 4. 下一步调整顺序

1. 优先清桌面独立分支完整 CI 的 8 项失败：先查切源/书签和录制取消等实际行为，再核图录别名、451、主题包与专辑单曲的断言是否仍对应产品规则。不能只改预期让 CI 变绿。
2. 待实际与测试口径对齐后再拆超长文件：先抽 `app.ts` 的功能接线与 `song-atlas.ts` 的页面渲染，按单一职责逐份 PR 迁移；旧 `src/renderer` 仍被检查/打包脚本点名，不先删。
3. Mac PR 合入主线后，桌面分支只在集成树解决冲突；共享代码的改动随 Windows 和 Mac 一起回归。移动端暂不验收和合并。
4. 有了可复现打包输入再走发布审批；不把分支上传、合并、构建、签名、真机/虚拟机验收混为一个状态。
