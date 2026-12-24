const fs = require('node:fs');
const path = require('node:path');

// 只记录固定字段，不写 URL、歌曲、路径、错误正文或账号信息。
function installDiagnostics(app, directory, proc = process) {
  const file = path.join(directory, 'stability.jsonl');
  let size = 0;
  try { size = fs.statSync(file).size; } catch { /* 首次启动没有日志 */ }
  let pending = Promise.resolve();
  function record(event, fields = {}) {
    const line = JSON.stringify({ time: new Date().toISOString(), event, ...fields }) + '\n';
    pending = pending.then(async () => {
      if (size + Buffer.byteLength(line) > 1024 * 1024) {
        await fs.promises.writeFile(file, '', 'utf8'); size = 0;
      }
      await fs.promises.appendFile(file, line, 'utf8'); size += Buffer.byteLength(line);
    }).catch(() => {}); // 日志失败不得影响播放。
  }
  const reason = value => typeof value === 'string' && /^[a-z-]{1,40}$/.test(value) ? value : 'unknown';
  record('startup', { version: app.getVersion(), packaged: app.isPackaged });
  app.on('web-contents-created', (_event, contents) => {
    contents.on('unresponsive', () => record('renderer_unresponsive'));
    contents.on('responsive', () => record('renderer_responsive'));
    contents.on('render-process-gone', (_event, details) => record('renderer_gone', { reason: reason(details.reason), exitCode: Number.isInteger(details.exitCode) ? details.exitCode : null }));
  });
  app.on('child-process-gone', (_event, details) => record('child_gone', { type: reason(details.type?.toLowerCase()), reason: reason(details.reason), exitCode: Number.isInteger(details.exitCode) ? details.exitCode : null }));
  proc.on('unhandledRejection', () => record('unhandled_rejection'));
  // 主进程事件循环长时间未调度时记录延迟；系统休眠也可能造成延迟，不能单凭此断定卡顿原因。
  let last = process.hrtime.bigint();
  const watchdog = setInterval(() => {
    const now = process.hrtime.bigint();
    const delayMs = Number((now - last) / 1000000n) - 1000;
    last = now;
    if (delayMs >= 2000) record('main_loop_delay', { delayMs: Math.min(delayMs, 86400000) });
  }, 1000);
  watchdog.unref();
  app.on('before-quit', () => record('before_quit'));
  return { file, flush: () => pending };
}

// 允许透传到 GitHub Issue 预填页的稳定性事件白名单字段，严格排除路径、URL、歌曲名与账号信息。
const ALLOWED_EVENTS = new Set(['startup', 'renderer_unresponsive', 'renderer_responsive', 'renderer_gone', 'child_gone', 'unhandled_rejection', 'main_loop_delay', 'before_quit']);

/** 从 stability.jsonl 读取最近若干条脱敏后的白名单稳定性事件。 */
function readSanitizedRecentEvents(directory, maxLines = 8) {
  const file = path.join(directory, 'stability.jsonl');
  if (!fs.existsSync(file)) return [];
  let raw = '';
  try {
    const stat = fs.statSync(file);
    const readSize = Math.min(stat.size, 32 * 1024);
    const fd = fs.openSync(file, 'r');
    try {
      const buf = Buffer.alloc(readSize);
      fs.readSync(fd, buf, 0, readSize, Math.max(0, stat.size - readSize));
      raw = buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return [];
  }
  const safe = [];
  for (const line of raw.split(/\r?\n/).filter(Boolean)) {
    try {
      const parsed = JSON.parse(line);
      if (!parsed || typeof parsed !== 'object' || !ALLOWED_EVENTS.has(parsed.event)) continue;
      const entry = {
        time: typeof parsed.time === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(parsed.time) ? parsed.time : 'unknown',
        event: parsed.event,
      };
      if (typeof parsed.reason === 'string' && /^[a-z-]{1,40}$/.test(parsed.reason)) entry.reason = parsed.reason;
      if (typeof parsed.type === 'string' && /^[a-z-]{1,40}$/.test(parsed.type)) entry.type = parsed.type;
      if (Number.isInteger(parsed.exitCode)) entry.exitCode = parsed.exitCode;
      if (Number.isFinite(parsed.delayMs) && parsed.delayMs >= 0) entry.delayMs = Math.min(Math.round(parsed.delayMs), 86400000);
      safe.push(entry);
    } catch { /* 跳过损坏或不完整行 */ }
  }
  return safe.slice(-Math.max(1, Math.min(maxLines, 12)));
}

/** 生成固定仓库的 GitHub Issue 预填链接，仅携带脱敏环境信息与白名单稳定性事件，URL 长度受控。 */
function buildDiagnosticIssueUrl({ version, build, platform, arch, osRelease, packaged, recentEvents = [] }) {
  const safeText = (value, max = 48) => String(value ?? 'unknown').replace(/[^0-9A-Za-z._\- ]/g, '').slice(0, max) || 'unknown';
  const lines = [
    '## 问题描述',
    '请简要描述遇到的问题与复现步骤：',
    '',
    '## 环境与脱敏诊断摘要（自动生成，不含路径、歌曲或账号）',
    `- 应用版本：${safeText(version, 32)} (${packaged ? 'packaged' : 'dev'})`,
    `- 系统平台：${safeText(platform, 24)} / ${safeText(arch, 24)} (${safeText(osRelease, 40)})`,
  ];
  if (typeof build === 'string' && /^review\.[a-f0-9]{7,40}$/i.test(build)) {
    lines.push(`- 试用构建：${build}`);
  }
  if (recentEvents.length > 0) {
    lines.push('', '### 最近稳定性事件', '```json');
    for (const item of recentEvents.slice(-8)) {
      lines.push(JSON.stringify(item));
    }
    lines.push('```');
  } else {
    lines.push('- 最近稳定性事件：无异常记录');
  }
  let body = lines.join('\n');
  if (body.length > 1400) body = body.slice(0, 1400) + '\n...(truncated)';
  const params = new URLSearchParams({
    labels: 'bug',
    title: `[问题反馈] v${safeText(version, 24)} (${safeText(platform, 16)}) `,
    body,
  });
  return `https://github.com/Asuka-deer715/yorushika-player/issues/new?${params.toString()}`;
}

module.exports = { installDiagnostics, readSanitizedRecentEvents, buildDiagnosticIssueUrl };
