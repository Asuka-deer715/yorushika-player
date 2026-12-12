// 听歌解锁故事时间线与小特典（story-unlock）单元测试
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ts = require('typescript');

/** 将浏览器端 TS 源码以 CommonJS 方式转译加载，复用已构建的 dist 共享依赖。 */
function loadStoryUnlock() {
  const filePath = path.resolve('src/desktop/story/story-unlock.ts');
  const source = readFileSync(filePath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  const customRequire = spec => {
    if (spec === '../../shared/media-name.js') return require('../dist/shared/media-name.js');
    if (spec === '../../shared/song-aliases.js') return require('../dist/shared/song-aliases.js');
    if (spec === '../catalog/catalog-data.js') return require('../dist/desktop/catalog/catalog-data.js');
    if (spec === '../localization/i18n.js') return require('../dist/browser/desktop/localization/i18n.js');
    return require(spec);
  };
  new Function('require', 'module', 'exports', outputText)(customRequire, mod, mod.exports);
  return mod.exports;
}

test('按歌曲名称精准映射故事篇章与小特典，且不重复触发解锁提示', () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k),
    clear: () => storage.clear(),
    key: () => null,
    get length() {
      return storage.size;
    },
  };

  const mod = loadStoryUnlock();
  mod.resetStoryUnlockState();

  // 初始状态应完全为空
  assert.deepEqual(mod.loadStoryUnlockState(), { chapters: {}, keepsakes: {} });

  // 中文别名《蓝二乘》应解锁序章与 ainijou 特典
  const r1 = mod.resolveStoryDiscovery('ヨルシカ - 02 蓝二乘.flac');
  assert.deepEqual(r1.chapters, ['prologue']);
  assert.deepEqual(r1.keepsakes, ['ainijou']);

  // 首次听歌触发解锁，二次听同一首歌不再重复触发
  const ev1 = mod.applyStoryDiscovery('ヨルシカ - 02 蓝二乘.flac', new Date('2026-11-27T12:00:00Z'));
  assert.ok(ev1);
  assert.deepEqual(ev1.newChapters, ['prologue']);
  assert.deepEqual(ev1.newKeepsakes, ['ainijou']);
  assert.equal(mod.applyStoryDiscovery('ヨルシカ - 蓝二乘'), null);

  // 听《雨とカプチーノ》应仅解锁第四章与 august31 特典（单曲不再连带多章）
  const ev2 = mod.applyStoryDiscovery('ヨルシカ - 雨とカプチーノ');
  assert.ok(ev2);
  assert.deepEqual(ev2.newChapters, ['elma-journey']);
  assert.deepEqual(ev2.newKeepsakes, ['august31']);

  // 扩充后的 10 篇精准单章映射校验
  assert.deepEqual(mod.resolveStoryDiscovery('ヨルシカ - 五月は花緑青の窓辺から').chapters, ['amy-departure']);
  assert.deepEqual(mod.resolveStoryDiscovery('ヨルシカ - 思想犯').chapters, ['plagiarism-boy']);
  assert.deepEqual(mod.resolveStoryDiscovery('ヨルシカ - 嘘月').chapters, ['creation-moon']);

  // 听《春泥棒》应解锁創作第八章；无关曲目不解锁任何内容
  const ev3 = mod.applyStoryDiscovery('ヨルシカ - 春泥棒');
  assert.ok(ev3);
  assert.deepEqual(ev3.newChapters, ['creation']);
  assert.equal(mod.applyStoryDiscovery('Someone - Unrelated Song'), null);

  // 重置后恢复空白
  mod.resetStoryUnlockState();
  assert.deepEqual(mod.loadStoryUnlockState(), { chapters: {}, keepsakes: {} });
});
