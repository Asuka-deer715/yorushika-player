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
module.exports = { installDiagnostics };
