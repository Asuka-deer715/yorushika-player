// 验证本地优先 MV 匹配与「窗边聆听 / 专辑目录」本地优先、在线兜底的解析逻辑
import test from 'node:test';
import assert from 'node:assert/strict';

test('本地 MV 智能匹配支持歌手前后缀、标签清洗与中英日别名', async () => {
  const { matchingVideos, pickBestLocalVideo } = await import(
    new URL('../dist/browser/desktop/playback/mv-matching.js', import.meta.url)
  );
  const localMvs = [
    { id: 'mv-1', name: 'ヨルシカ -逃亡' },
    { id: 'mv-2', name: 'ヨルシカ-春泥棒' },
    { id: 'mv-3', name: 'ヨルシカ-第一夜' },
    { id: 'mv-4', name: 'ヨルシカ-雨とカプチーノ' },
    { id: 'mv-5', name: 'ヨルシカ - 春泥棒 (Live 1080P)' },
  ];

  // 常见本地与在线歌名都能精确匹配对应本地 MV
  assert.deepEqual(matchingVideos('ヨルシカ - 逃亡_EG', localMvs).map(v => v.id), ['mv-1']);
  assert.deepEqual(matchingVideos('Escape', localMvs).map(v => v.id), ['mv-1']);
  assert.deepEqual(matchingVideos('ヨルシカ (Yorushika) - 春泥棒', localMvs).map(v => v.id), ['mv-2', 'mv-5']);
  assert.deepEqual(matchingVideos('Yorushika - Spring Thief', localMvs).map(v => v.id), ['mv-2', 'mv-5']);
  assert.deepEqual(matchingVideos('春泥棒 - ヨルシカ', localMvs).map(v => v.id), ['mv-2', 'mv-5']);
  assert.equal(pickBestLocalVideo('春泥棒', matchingVideos('春泥棒', localMvs))?.id, 'mv-2');
  assert.deepEqual(matchingVideos('雨与卡布奇诺', localMvs).map(v => v.id), ['mv-4']);
  assert.deepEqual(matchingVideos('Rain and Cappuccino', localMvs).map(v => v.id), ['mv-4']);
  assert.deepEqual(
    matchingVideos('ヨルシカ - 第一夜', [{ id: 'mv-bili', name: '【ヨルシカ】「第一夜」MV【ナブナ_n-buna × suis】 [1174220910]' }]).map(v => v.id),
    ['mv-bili']
  );
});

test('resolveWindowMvCandidates 严格保证本地 MV 优先且零多余在线请求，仅无本地时回退在线', async () => {
  const { resolveWindowMvCandidates, findLocalMvForCatalog } = await import(
    new URL('../dist/browser/desktop/playback/window-train-mv.js', import.meta.url)
  );
  const prevWindow = globalThis.window;
  let onlineCalls = 0;

  globalThis.window = {
    collection: {
      videos: async id => (id === 'audio-custom' ? ['mv-custom'] : []),
      catalogVideos: async () => [{ releaseId: '18', track: '春泥棒', videoId: 'mv-spring' }],
      catalogAssignments: async () => [{ mediaId: 'audio-en', releaseId: '18', track: '春泥棒' }],
      searchPlatformLyrics: async () => [{ id: '99999', title: '花に亡霊', artist: 'ヨルシカ' }],
    },
    netease: {
      songMv: async () => {
        onlineCalls++;
        return '888888';
      },
    },
  };

  try {
    const records = [
      { id: 'audio-en', name: '02 - Unknown Name', kind: 'audio', url: 'local-media://library/audio-en', missing: false },
      { id: 'mv-spring', name: 'MV [280326424]', kind: 'mv', url: 'local-media://library/mv-spring', missing: false },
      { id: 'mv-rain', name: 'ヨルシカ-雨とカプチーノ', kind: 'mv', url: 'local-media://library/mv-rain', missing: false },
      { id: 'mv-missing', name: 'ヨルシカ-花に亡霊', kind: 'mv', url: 'local-media://library/mv-missing', missing: true },
    ];

    // 1. 通过 catalog_assignments + catalog_videos 命中自定义文件名的本地 MV，且不触发在线查询
    const res1 = await resolveWindowMvCandidates(records[0], records);
    assert.equal(res1[0]?.source, 'local');
    assert.equal(res1[0]?.url, 'local-media://library/mv-spring');
    assert.equal(onlineCalls, 0);

    // 2. 即使当前播放的是网易云在线歌曲，只要本地有同名 MV 仍严格优先本地且零在线 MV 请求
    const onlineRain = { id: 'netease:12345', name: 'ヨルシカ - 雨とカプチーノ (雨与卡布奇诺)', kind: 'audio', url: 'local-media://netease/12345', missing: false };
    const res2 = await resolveWindowMvCandidates(onlineRain, records);
    assert.equal(res2[0]?.source, 'local');
    assert.equal(res2[0]?.url, 'local-media://library/mv-rain');
    assert.equal(onlineCalls, 0);

    // 3. 专辑目录查找本地 MV 同样命中 catalog_videos
    const catMv = await findLocalMvForCatalog('春泥棒', records, '18');
    assert.equal(catMv?.id, 'mv-spring');
    assert.equal(onlineCalls, 0);

    // 4. 本地无可用 MV（如 missing: true）时才回退查询网易云在线 MV
    const onlineGhost = { id: 'netease:99999', name: 'ヨルシカ - 花に亡霊', kind: 'audio', url: 'local-media://netease/99999', missing: false };
    const res3 = await resolveWindowMvCandidates(onlineGhost, records);
    assert.equal(res3[0]?.source, 'online');
    assert.equal(res3[0]?.url, 'local-media://netease-mv/888888');
    assert.equal(onlineCalls, 1);
  } finally {
    globalThis.window = prevWindow;
  }
});
