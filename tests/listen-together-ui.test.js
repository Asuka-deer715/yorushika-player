import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const protocol = require('../src/main/listen-together/protocol.cjs');

test('网易云一起听前端：曲目转换、本机无损优先匹配与自动关联网易云 songId 严格对齐主进程协议', async () => {
  const {
    toTogetherTrack,
    matchLocalTogetherRecord,
    resolveRecordNeteaseId,
    isValidNeteaseSongId,
  } = await import('../dist/browser/desktop/online/listen-together-sync.js');

  // 1. 在线网易云曲目直接提取合法 songId，生成的指令完全通过主进程 protocol.command 校验
  const neteaseItem = {
    id: 'netease:1811921555',
    name: 'ヨルシカ - 春泥棒',
    kind: 'audio',
    url: 'local-media://netease/1811921555',
    missing: false,
  };
  const neteaseTrack = toTogetherTrack(neteaseItem, 290.4, '創作');
  assert.equal(neteaseTrack.songId, '1811921555');
  assert.deepEqual(neteaseTrack.ids, { netease: '1811921555' });
  assert.doesNotThrow(() =>
    protocol.command({
      commandType: 'GOTO',
      songId: neteaseTrack.songId,
      positionMs: 12000,
      playing: true,
    })
  );

  // 2. 本机无损音频通过严格同曲同歌手匹配自动解析对应网易云 songId，并写入内存缓存免除重复请求
  const localFlac = {
    id: 'local-flac-haru',
    name: 'ヨルシカ - 春泥棒.flac',
    kind: 'audio',
    url: 'local-media://file/harudorobou',
    missing: false,
  };
  let searchCalls = 0;
  const cache = new Map();
  const mockSearch = async (title, artist) => {
    searchCalls++;
    assert.equal(title, '春泥棒');
    assert.equal(artist, 'ヨルシカ');
    return [
      { id: '99999', title: '春泥棒 (Cover)', artist: '其他翻唱歌手', album: 'Cover' },
      { id: '1811921555', title: '春泥棒', artist: 'ヨルシカ', album: '創作' },
    ];
  };

  const resolvedId = await resolveRecordNeteaseId(localFlac, mockSearch, cache);
  assert.equal(resolvedId, '1811921555');
  assert.equal(isValidNeteaseSongId(resolvedId), true);
  assert.equal(searchCalls, 1);

  // 再次调用直接命中缓存，零网络请求
  const cachedId = await resolveRecordNeteaseId(localFlac, mockSearch, cache);
  assert.equal(cachedId, '1811921555');
  assert.equal(searchCalls, 1);

  // 3. QQ/酷狗或未匹配曲目绝不把非网易云编号误传进房间指令
  const qqItem = {
    id: 'qq:0039MnYb0qxYhV',
    name: '未知独奏录音',
    kind: 'audio',
    url: 'local-media://qq/0039MnYb0qxYhV',
    missing: false,
  };
  const unmatchedId = await resolveRecordNeteaseId(qqItem, async () => [], cache);
  assert.equal(unmatchedId, null);

  // 4. 收到远端房间曲目时严格优先匹配本机无损收藏（兼容中英日别名，自动跳过失效文件）
  const library = [
    { id: 'missing-1', name: 'ヨルシカ - 春泥棒', kind: 'audio', url: 'local-media://1', missing: true },
    { id: 'local-yakou', name: 'ヨルシカ - 夜行 (Yakou)', kind: 'audio', url: 'local-media://2', missing: false },
    { id: 'local-spring-thief', name: 'Yorushika - Spring Thief', kind: 'audio', url: 'local-media://3', missing: false },
  ];
  const matchedLocal = matchLocalTogetherRecord(
    { songId: '1811921555', ids: { netease: '1811921555' }, title: '春泥棒', artist: 'ヨルシカ', album: '創作', durationMs: 290000 },
    library
  );
  assert.equal(matchedLocal?.id, 'local-spring-thief');
});
