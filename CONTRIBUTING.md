# 参与贡献

感谢你帮助改进 Yorushika Player！提交前可以先通过 Issue 描述问题或方案，避免重复劳动。环境、项目结构和跨平台协作请参见[开发者文档中心](docs/developer/README.md)。

## 开发与提交

1. 从最新 `main` 创建功能或修复分支；外部贡献者可以 fork 后提交 Pull Request（PR）。
2. 只提交与本次问题有关的代码，不提交登录凭据、个人媒体、缓存、构建产物或未经授权的素材。新依赖和较大资源请先讨论。
3. 使用 Node.js 24，安装依赖后运行 `npm run check` 和 `npm test`。涉及主题运行 `python scripts/check_theme_consistency.py`；涉及音源、在线匹配、回退、画廊或书签播放运行 `python scripts/check_source_routing.py`，输出应为 `yes`。
4. 提交 PR，说明问题、修改、测试结果和未验证的部分。CI 会在 Windows、Linux 和 macOS 上运行；绿色检查不等于完成真实设备和账号测试。
5. 维护者审查代码和测试结果，必要时请作者继续修改；确认通过后合并。对于来自 fork 的 PR，不要提供密钥或运行包含敏感权限的工作流。

`main` 启用了分支保护：必须通过 PR，Windows 和 Linux 检查均通过，并解决审查讨论后才能合并；禁止强推和删除。考虑到项目目前可能只有一名维护者，保护规则没有强制要求另一位审核者批准，维护者仍应自行完成代码审查并记录实测结果。

## 分支与发布

`main` 是稳定基线；新任务使用 `feature/` 或 `codex/` 分支。多个功能需要一起验证时可建立 `develop_YYYYMM`，不会自动把未完成内容带入发布。

准备发布时，从稳定基线创建 `release_YYYYMMDD_001`，只纳入本次确认的功能和必要依赖。冻结后只修复发布问题，检查 Windows 和 Linux 的适用范围，并验证旧版覆盖升级、用户数据保留和回退风险。先提供候选版，验证后对准确提交打 `v版本` 或 `v版本-rc.N` 标签；正式发布复用已经验证的相同文件和校验值。

CI 自动检查代码；发布由维护者审核并操作，当前不会自动部署或发布。Linux 安装包、桌面环境和账户等无法靠单元测试完全覆盖，发布前需单独实测。

### Windows 安装发布检查

在未安装播放器的隔离 Windows 测试账户或虚拟机中，使用实际候选安装包运行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check-installer-release.ps1 -Installer "候选安装包完整路径" -PreviousInstaller "旧版安装包完整路径" -IsolatedMachine
```

脚本会检查首次安装、同版本覆盖、旧版覆盖、测试数据保留、DLL 占用和 ACL 拒绝，并记录各场景的安装日志。存在现有安装记录时会中止，测试结束只卸载它自己安装到隔离目录的版本；运行前仍需确认测试环境没有个人数据。省略 `-PreviousInstaller` 将跳过跨版本检查，不能作为正式发版的完整验证。额外实测账号数据以及安全软件环境。

运行 `scripts/build-installer-diagnostics.ps1` 可生成独立的 `Yorushika-Install-Diagnostics.exe`，作为发布附件与安装包一同提供。用户选择安装包重试，报告只包含系统版本、安装包文件名、退出码及筛选过的错误，不含原始路径，不自动上传。安装器原始日志只在本机临时生成并尝试清理；不能保证异常强制结束时清理成功。

## 许可证与贡献

项目整体采用 GPL-3.0-only。提交新贡献前，请确认你有权按该许可提供你的修改；从第三方引入的代码和素材必须保留其原始授权及版权声明。历史 MIT 授权声明见 [LICENSE-MIT](docs/licenses/historical-mit.txt)，详细范围见 [LICENSE-NOTICE.md](docs/licenses/notice.md)。发布安装包前应提供与二进制对应的源码和构建说明，并核查必要构建输入及第三方许可。
