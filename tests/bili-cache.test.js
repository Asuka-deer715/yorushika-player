// B 站下载缓存有界目录探测单元测试
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { findBiliCacheRoots } = require('../dist/main/library/bili-cache.js');

test('findBiliCacheRoots 仅命中包含成对音视频 m4s 的目录且去重不修改源文件', async () => {
  const base = path.resolve('.runtime/bili-cache-unit-test');
  rmSync(base, { recursive: true, force: true });

  const directRoot = path.join(base, 'direct-root');
  const nestedRoot = path.join(base, 'nested-root');
  const nestedEntry = path.join(nestedRoot, '123456789');
  const incompleteRoot = path.join(base, 'incomplete-root');
  const missingRoot = path.join(base, 'does-not-exist');

  mkdirSync(directRoot, { recursive: true });
  mkdirSync(nestedEntry, { recursive: true });
  mkdirSync(incompleteRoot, { recursive: true });

  // 直接目录含成对音视频缓存
  writeFileSync(path.join(directRoot, '1-30080.m4s'), '000000000video');
  writeFileSync(path.join(directRoot, '1-30280.m4s'), '000000000audio');

  // 子目录含成对音视频缓存
  writeFileSync(path.join(nestedEntry, '2-30112.m4s'), '000000000video');
  writeFileSync(path.join(nestedEntry, '2-30216.m4s'), '000000000audio');

  // 残缺目录只有视频无音频，不应被命中
  writeFileSync(path.join(incompleteRoot, '3-30080.m4s'), '000000000video');

  try {
    const found = await findBiliCacheRoots([
      directRoot,
      directRoot,
      nestedRoot,
      incompleteRoot,
      missingRoot,
    ]);
    assert.deepEqual(found, [directRoot, nestedRoot]);
    assert.equal(existsSync(path.join(directRoot, '1-30080.m4s')), true);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
