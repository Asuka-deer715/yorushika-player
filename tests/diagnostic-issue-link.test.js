import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { readSanitizedRecentEvents, buildDiagnosticIssueUrl } = require('../src/main/window/diagnostics.cjs');

test('readSanitizedRecentEvents 仅保留白名单稳定性事件与安全字段，剔除路径与敏感字段', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yorushika-diag-'));
  try {
    const log = [
      JSON.stringify({
        time: '2026-12-14T00:00:00.000Z',
        event: 'renderer_gone',
        reason: 'crashed',
        exitCode: 1,
        secretPath: 'C:\\Users\\Asuka\\Music\\secret.flac',
        cookie: 'MUSIC_U=secret',
      }),
      JSON.stringify({
        time: '2026-12-14T00:01:00.000Z',
        event: 'unknown_event',
        reason: 'crashed',
      }),
      'broken-json-line',
      JSON.stringify({
        time: '2026-12-14T00:02:00.000Z',
        event: 'main_loop_delay',
        delayMs: 3210,
      }),
    ].join('\n');
    fs.writeFileSync(path.join(dir, 'stability.jsonl'), log, 'utf8');

    const events = readSanitizedRecentEvents(dir, 8);
    assert.equal(events.length, 2);
    assert.deepEqual(events[0], {
      time: '2026-12-14T00:00:00.000Z',
      event: 'renderer_gone',
      reason: 'crashed',
      exitCode: 1,
    });
    assert.deepEqual(events[1], {
      time: '2026-12-14T00:02:00.000Z',
      event: 'main_loop_delay',
      delayMs: 3210,
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('buildDiagnosticIssueUrl 锁定仓库地址、附带脱敏环境摘要并限制长度', () => {
  const url = buildDiagnosticIssueUrl({
    version: '0.1.7',
    platform: 'linux',
    arch: 'x64',
    osRelease: '6.8.0-generic',
    packaged: true,
    recentEvents: [
      { time: '2026-12-14T00:00:00.000Z', event: 'startup' },
      { time: '2026-12-14T00:01:00.000Z', event: 'renderer_gone', reason: 'oom', exitCode: 137 },
    ],
  });
  assert.ok(url.startsWith('https://github.com/Asuka-deer715/yorushika-player/issues/new?'));
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('labels'), 'bug');
  assert.ok(parsed.searchParams.get('title').includes('v0.1.7'));
  const body = parsed.searchParams.get('body');
  assert.ok(body.includes('0.1.7 (packaged)'));
  assert.ok(body.includes('linux / x64'));
  assert.ok(body.includes('renderer_gone'));
  assert.ok(body.length <= 1500);
});
