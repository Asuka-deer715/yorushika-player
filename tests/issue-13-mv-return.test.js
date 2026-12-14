import test from 'node:test';
import assert from 'node:assert/strict';

test('MV 源歌曲与原队列状态可序列化并在重启后恢复，且不持久化在线直链', async () => {
  const { serializeMvOrigin, restoreMvOrigin } = await import(
    new URL('../dist/browser/desktop/playback/mv-origin-session.js', import.meta.url)
  );
  const s1 = { id: 'song-1', name: 'ヨルシカ - 春泥棒', kind: 'audio', url: 'local-media://library/song-1', missing: false };
  const s2 = { id: 'song-2', name: 'ヨルシカ - 花に亡霊', kind: 'audio', url: 'local-media://library/song-2', missing: false };
  const online = {
    id: 'netease:123456',
    name: 'ヨルシカ - 逃亡',
    kind: 'audio',
    url: 'https://secret.example/direct-stream.mp3?token=abc',
    missing: false,
    routing: { title: '逃亡', artist: 'ヨルシカ' },
  };
  const missingSong = { id: 'song-missing', name: 'Gone', kind: 'audio', url: 'local-media://library/song-missing', missing: true };

  const saved = serializeMvOrigin(s1, [s1, s2, online, missingSong], 42.5);
  const serialized = JSON.stringify(saved);
  assert.equal(serialized.includes('secret.example'), false);
  assert.equal(serialized.includes('token=abc'), false);

  const restored = restoreMvOrigin(JSON.parse(serialized), [s1, s2, missingSong]);
  assert.equal(restored.origin?.id, 'song-1');
  assert.deepEqual(restored.queue.map(i => i.id), ['song-1', 'song-2', 'netease:123456']);
  assert.equal(restored.queue[2].url, 'local-media://netease/123456');
  assert.equal(restored.position, 42.5);

  // 损坏或空数据安全回退
  assert.deepEqual(restoreMvOrigin(null, [s1]), { origin: null, queue: [], position: 0 });
  assert.deepEqual(restoreMvOrigin({ origin: 123, queue: 'bad', position: -9 }, [s1]), { origin: null, queue: [], position: 0 });
});

test('从视频返回原歌曲：优先恢复原歌曲与原队列，缺失 origin 时回退主关联歌曲', async () => {
  const { resolveReturnToAudioTarget } = await import(
    new URL('../dist/browser/desktop/playback/mv-origin-session.js', import.meta.url)
  );
  const s1 = { id: 'song-1', name: 'Song 1', kind: 'audio', url: 'local-media://library/song-1', missing: false };
  const s2 = { id: 'song-2', name: 'Song 2', kind: 'audio', url: 'local-media://library/song-2', missing: false };
  const s3 = { id: 'song-3', name: 'Song 3', kind: 'audio', url: 'local-media://library/song-3', missing: false };
  const liveMv = { id: 'mv-live', name: 'Live', kind: 'mv', videoCategory: 'live', url: 'local-media://library/mv-live', missing: false };
  const officialMv = { id: 'mv-off', name: 'Official', kind: 'mv', videoCategory: 'official', url: 'local-media://library/mv-off', missing: false };
  const records = [s1, s2, s3, liveMv, officialMv];

  // 1. 从 LIVE 视频返回：恢复原歌曲 s2、完整原队列 [s1, s2, s3]，并回到切出前原歌曲进度 58s
  const fromLive = resolveReturnToAudioTarget({
    currentVideo: liveMv,
    origin: s2,
    originQueue: [s1, s2, s3],
    originPosition: 58,
    videoPosition: 153,
    linkedAudioId: s1.id,
    records,
  });
  assert.equal(fromLive?.audio.id, 'song-2');
  assert.deepEqual(fromLive?.queue.map(i => i.id), ['song-1', 'song-2', 'song-3']);
  assert.equal(fromLive?.position, 58);

  // 2. 从官方 MV 返回：保留当前 MV 播放进度 95s，恢复完整原队列
  const fromOfficial = resolveReturnToAudioTarget({
    currentVideo: officialMv,
    origin: s2,
    originQueue: [s1, s2, s3],
    originPosition: 12,
    videoPosition: 95,
    linkedAudioId: s2.id,
    records,
  });
  assert.equal(fromOfficial?.audio.id, 'song-2');
  assert.deepEqual(fromOfficial?.queue.map(i => i.id), ['song-1', 'song-2', 'song-3']);
  assert.equal(fromOfficial?.position, 95);

  // 3. 无 origin（如直接从视频库打开）但有主关联歌曲 s1：可返回 s1 并恢复本地音频队列
  const fromDirect = resolveReturnToAudioTarget({
    currentVideo: liveMv,
    origin: null,
    originQueue: [],
    originPosition: 0,
    videoPosition: 120,
    linkedAudioId: s1.id,
    records,
  });
  assert.equal(fromDirect?.audio.id, 'song-1');
  assert.deepEqual(fromDirect?.queue.map(i => i.id), ['song-1', 'song-2', 'song-3']);
  assert.equal(fromDirect?.position, 0);

  // 4. 既无 origin 又无主关联歌曲 -> 返回 null
  const none = resolveReturnToAudioTarget({
    currentVideo: liveMv,
    origin: null,
    originQueue: [],
    originPosition: 0,
    videoPosition: 10,
    linkedAudioId: null,
    records,
  });
  assert.equal(none, null);
});
