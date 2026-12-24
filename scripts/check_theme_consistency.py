#!/usr/bin/env python3
"""
主题与配色一致性自动必测脚本（面向所有 Agent / CI，极简零 Token 消耗输出）。

默认行为：
  - 全部通过：stdout 仅输出 `yes`，退出码 0
  - 存在误差或不匹配：stdout 仅输出 `no`，退出码 1

调试模式：
  - 传入 `--verbose` 时，在 `no` 之后逐条打印具体失败项，供模型定向修复。
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

# 仓库根目录与核心检查目标路径
REPO_ROOT = Path(__file__).resolve().parent.parent
THEME_TS = REPO_ROOT / "src" / "desktop" / "settings" / "theme.ts"
THEME_CSS = REPO_ROOT / "src" / "desktop" / "theme.css"
PLAYBACK_DIR = REPO_ROOT / "src" / "desktop" / "playback"

REQUIRED_FIELDS = ("bg", "surface", "text", "muted", "accent", "line")
HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def hex_to_luminance(hex_color: str) -> float:
    """按 WCAG 2.1 标准计算 6 位十六进制颜色的相对亮度（0.0 ~ 1.0）。"""
    rgb = [int(hex_color[i : i + 2], 16) / 255.0 for i in (1, 3, 5)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast_ratio(hex_a: str, hex_b: str) -> float:
    """计算两个颜色之间的 WCAG 对比度（1.0 ~ 21.0）。"""
    la = hex_to_luminance(hex_a)
    lb = hex_to_luminance(hex_b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def parse_presets(ts_text: str) -> list[dict[str, str]]:
    """从 theme.ts 中解析 presets 数组的全部预设主题对象。"""
    match = re.search(r"export\s+const\s+presets\s*:\s*Palette\[\]\s*=\s*\[(.*?)\];", ts_text, re.S)
    if not match:
        return []
    body = match.group(1)
    presets: list[dict[str, str]] = []
    for obj_str in re.findall(r"\{([^}]+)\}", body):
        item: dict[str, str] = {}
        for k, v in re.findall(r"(\w+)\s*:\s*['\"]([^'\"]*)['\"]", obj_str):
            item[k] = v
        if item:
            presets.append(item)
    return presets


def check_presets(ts_text: str, failures: list[str]) -> set[str]:
    """检查 1：预设主题完整性、唯一性与文字/背景 WCAG 对比度。"""
    presets = parse_presets(ts_text)
    # 雨城与下载包共用 JSON，仍纳入原有预设对比度和 ID 检查。
    for marker, preset_id, filename in (
        ("rainPreset,", "rain", "rain-city.yoru-theme.json"),
    ):
        if marker in ts_text:
            try:
                pack = json.loads((THEME_TS.parent.parent / "theme-hub" / filename).read_text(encoding="utf-8"))
                presets.append({"id": preset_id, "name": pack["name"], **pack["colors"]})
            except (OSError, ValueError, KeyError):
                failures.append(f"内置主题 [{preset_id}] 配置无效。")
    if not presets:
        failures.append("theme.ts 中未解析到任何 presets 主题")
        return set()

    seen_ids: set[str] = set()
    seen_names: set[str] = set()
    for p in presets:
        pid = p.get("id", "").strip()
        pname = p.get("name", "").strip()
        if not pid or not pname:
            failures.append(f"存在缺少 id 或 name 的主题条目：{p}")
            continue
        if pid in seen_ids:
            failures.append(f"主题 id 重复：{pid}")
        if pname in seen_names:
            failures.append(f"主题名称重复：{pname}")
        seen_ids.add(pid)
        seen_names.add(pname)

        # 校验 6 个核心色值格式
        missing_or_bad = [f for f in REQUIRED_FIELDS if not HEX_RE.match(p.get(f, ""))]
        if missing_or_bad:
            failures.append(f"主题 [{pid}] 存在缺失或非法色值字段：{missing_or_bad}")
            continue

        # 校验核心可读对比度，防止暗底暗字或亮底亮字
        if contrast_ratio(p["text"], p["bg"]) < 4.5:
            failures.append(f"主题 [{pid}] text 与 bg 对比度不足 4.5")
        if contrast_ratio(p["text"], p["surface"]) < 4.0:
            failures.append(f"主题 [{pid}] text 与 surface 对比度不足 4.0")
        if contrast_ratio(p["muted"], p["bg"]) < 3.0:
            failures.append(f"主题 [{pid}] muted 与 bg 对比度不足 3.0")
        if contrast_ratio(p["accent"], p["bg"]) < 2.2:
            failures.append(f"主题 [{pid}] accent 与 bg 对比度不足 2.2")

    return seen_ids


def check_theme_scene_bindings(preset_ids: set[str], failures: list[str]) -> None:
    """检查 2：所有播放场景绑定的 dataset.theme ID 必须存在于 presets，防止拼写/改名脱节。"""
    if not PLAYBACK_DIR.exists():
        return
    pattern = re.compile(r"dataset\??\.theme\s*[!=]==?\s*['\"]([a-z0-9-]+)['\"]")
    for ts_file in sorted(PLAYBACK_DIR.glob("*.ts")):
        content = ts_file.read_text(encoding="utf-8")
        for theme_id in pattern.findall(content):
            if theme_id not in preset_ids:
                failures.append(f"{ts_file.name} 引用了不存在的主题 id：{theme_id}")


def check_listening_layer_exclusions(css_text: str, failures: list[str]) -> None:
    """检查 3：主题背景的 >div:not(#visual) 规则必须排除全幅沉浸场景，防止 z-index/position 被覆盖卡死。"""
    # 扫描所有 .listening:has(...)>div:not(#visual)... 规则
    for line_no, line in enumerate(css_text.splitlines(), start=1):
        if ".listening:has(" in line and ">div:not(#visual)" in line:
            # 若该规则覆盖了 position:relative 或 z-index:1，则必须排除全幅沉浸场景
            if "position:relative" in line or "z-index:1" in line:
                for required_not in (":not(.inkflow-scene)", ":not(.train-scene)"):
                    if required_not not in line:
                        failures.append(
                            f"theme.css:{line_no} 的 .listening:has(...)>div:not(#visual) 缺少 {required_not}"
                        )


def check_dark_overlay_shell_sync(css_text: str, failures: list[str]) -> None:
    """检查 4：凡是在亮/暗主题中改写顶栏/底栏暗房色的沉浸场景，必须同步覆盖原生窗口按钮与顶栏文字色。"""
    # 找出所有 body:has(.xxx) 同步覆写 .titlebar 背景的沉浸场景类
    shell_override_scenes = set(
        re.findall(r"body:has\(\.([a-z0-9-]+)(?:\[[^\]]+\])?\)\s+\.titlebar\b", css_text)
    )
    for scene_cls in sorted(shell_override_scenes):
        # 1) 必须同时覆写 .player 底栏，杜绝“上黑下白”或“上下白中间黑”三明治割裂
        if not re.search(rf"body:has\(\.{re.escape(scene_cls)}[^)]*\)\s+\.player\b", css_text):
            failures.append(f"theme.css 中 .{scene_cls} 覆写了 .titlebar 但未同步覆写 .player 底栏")
        # 2) 必须同时覆写 .titlebar 内的文字/品牌字色，防止暗底黑字看不清
        if not re.search(rf"body:has\(\.{re.escape(scene_cls)}[^)]*\)\s+\.titlebar\s+(?:strong|button|span)", css_text):
            failures.append(f"theme.css 中 .{scene_cls} 覆写了 .titlebar 背景但未同步调整顶栏文字色")

    # 3) 检查所有存在暗房/沉浸壳层同步的 playback/*.ts 是否调用了 window.appearance.setColors 同步 Windows 原生 — □ × 按钮
    if PLAYBACK_DIR.exists():
        for ts_file in sorted(PLAYBACK_DIR.glob("*.ts")):
            content = ts_file.read_text(encoding="utf-8")
            if "--film-shell-bg" in content or "shell-bg" in content:
                if "window.appearance?.setColors" not in content and "window.appearance.setColors" not in content:
                    failures.append(
                        f"{ts_file.name} 修改了壳层背景变量但未调用 window.appearance.setColors 同步原生标题栏按钮"
                    )
                if content.count("setColors(") < 2:
                    failures.append(
                        f"{ts_file.name} 仅单向调用 setColors，缺少退出/切回浅色时的原生标题栏配色恢复"
                    )


def main() -> int:
    verbose = "--verbose" in sys.argv[1:]
    failures: list[str] = []

    if not THEME_TS.exists() or not THEME_CSS.exists():
        failures.append("缺少核心主题文件 theme.ts 或 theme.css")
    else:
        ts_text = THEME_TS.read_text(encoding="utf-8")
        css_text = THEME_CSS.read_text(encoding="utf-8")
        preset_ids = check_presets(ts_text, failures)
        check_theme_scene_bindings(preset_ids, failures)
        check_listening_layer_exclusions(css_text, failures)
        check_dark_overlay_shell_sync(css_text, failures)

    if not failures:
        print("yes")
        return 0

    print("no")
    if verbose:
        for item in failures:
            print(f"- {item}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
