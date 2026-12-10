#!/usr/bin/env python3
"""音源回归门禁：纯标准库；默认只输出 yes/no，--verbose 显示失败项。"""
from __future__ import annotations

import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGETS = {
    'app.ts': ('order:loadSourceOrder', 'preferOrder:true', 'GalleryPlayback(player,recoverySources', 'plannedRetry!==item.id'),
    'online/source-recovery.ts': ('deps.order()', 'recoveryTrackCandidates', 'row.id===item.id||related.includes(row.id)'),
    'gallery/gallery-playback.ts': ('recoverSource(', ',sources)', 'this.player.play(media,[media])'),
    'lyrics/bookmark-playback.ts': ('deps.order', 'deps.preferOrder', 'recoveryTrackCandidates'),
    'shell/unified-search.ts': ('loadSourceOrder()', 'of order'),
    'online/playback-fallback.ts': ('loadSourceOrder', 'this.order()', '.filter('),
}
TESTS = [
    'source-recovery', 'recovery-editions', 'gallery-playback', 'bookmark-playback',
    'source-routing', 'source-priority-regression', 'platform-accounts', 'platform-audio',
    'playback-fallback', 'source-routing-gate', 'media-fetch', 'platform-chorus', 'media-cover', 'remix-seek',
    'audio-file-cache', 'catalog-cover-fallback', 'liked-tracks', 'platform-video',
]


def check_static(texts: dict[str, str]) -> list[str]:
    """保守检查接线契约；语义正确性由下方运行时测试补足，不能只搜关键词宣称全覆盖。"""
    failures = []
    for name, required in TARGETS.items():
        # 去掉整行注释，避免仅在中文注释中提到顺位就通过。
        text = re.sub(r'^\s*//.*$', '', texts.get(name, ''), flags=re.M)
        for fragment in required:
            if fragment not in text:
                failures.append(f'{name}: 缺少接线契约 {fragment}')
        if re.search(r'(?:order|remaining)\s*[:=]\s*\[\s*[\'"]netease', text):
            failures.append(f'{name}: 硬编码网易云优先')
    recovery = texts.get('online/source-recovery.ts', '')
    # 恢复阶段本地候选只能按原ID或数据库明确关联，不能按同名旧缓存吸附。
    local = re.search(r'const local=.*?;', recovery, re.S)
    if not local or '.name' in local.group() or 'related.includes(row.id)' not in local.group():
        failures.append('source-recovery.ts: 本地候选缺少明确ID保护或出现按名称选源')
    catalog = re.search(r'async function playCatalogOnline\(.*?(?=async function playCatalogMv)', texts.get('app.ts', ''), re.S)
    if not catalog or 'missing:true' not in catalog.group() or re.search(r"['\"]netease[:/]", catalog.group()):
        failures.append('app.ts: 专辑起播未交给统一找源或直接写死网易云')
    if not catalog or 'album:albumHint' not in catalog.group() or 'void albumHint' in catalog.group():
        failures.append('app.ts: 起播丢弃专辑上下文')
    binding = re.search(r'const recoverySources:.*?const galleryPlayback=', texts.get('app.ts', ''), re.S)
    if not binding or '.hasSession(' not in binding.group() or '.status(' in binding.group():
        failures.append('app.ts: 起播仍依赖远端个人资料探测，而非本机会话存在性')
    return failures


def run(command: list[str], label: str, failures: list[str]) -> None:
    """捕获构建/测试所有输出，默认模式不得泄漏工具日志或把旧 dist 当最新源码。"""
    try:
        result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True,
                                encoding='utf-8', errors='replace', timeout=180)
        if result.returncode:
            failures.append(f'{label}失败（退出码{result.returncode}）\n' + (result.stdout + result.stderr)[-12000:])
    except (OSError, subprocess.TimeoutExpired) as error:
        failures.append(f'{label}无法执行：{error}')


def main() -> int:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    failures = []
    try:
        texts = {name: (ROOT / 'src/desktop' / name).read_text(encoding='utf-8') for name in TARGETS}
        failures.extend(check_static(texts))
        node = shutil.which('node')
        if not node:
            failures.append('缺少已有Node环境；门禁不自动安装任何依赖')
        else:
            before = len(failures)
            run([node, 'scripts/build.cjs'], '当前源码构建/严格类型检查', failures)
            if len(failures) == before:
                run([node, '--test', *[f'tests/{name}.test.js' for name in TESTS]], '音源回归测试', failures)
    except Exception as error:
        failures.append(f'检查失败：{error}')
    print('no' if failures else 'yes')
    if '--verbose' in sys.argv:
        for failure in failures:
            print('- ' + failure)
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())
