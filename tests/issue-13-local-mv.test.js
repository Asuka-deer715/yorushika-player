import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const require = createRequire(import.meta.url);
const { LibraryStore } = require('../dist/main/library/library-store.js');
const { LibraryService } = require('../dist/main/library/library-service.js');
const { CollectionStore } = require('../dist/main/collection/collection-store.js');

async function makeTempDir(prefix) {
  const root = resolve('.runtime/tests');
  await mkdir(root, { recursive: true });
  return mkdtemp(join(root, prefix));
}

test('一首歌可关联多个官方 MV / LIVE / 自制视频，自制来源独立且不自动贴标', async () => {
  const dir = await makeTempDir('issue13-multi-');
  const dbPath = join(dir, 'library.sqlite');
  const songPath = join(dir, '春泥棒.mp3');
  const officialPath = join(dir, '春泥棒-official.mp4');
  const livePath = join(dir, '春泥棒-live.mp4');
  const selfMadePath = join(dir, '春泥棒-fan-live.mp4');
  await writeFile(songPath, 'audio-bytes');
  await writeFile(officialPath, 'official-video-bytes');
  await writeFile(livePath, 'live-video-bytes');
  await writeFile(selfMadePath, 'self-made-video-bytes');

  let libStore = new LibraryStore(dbPath);
  let colStore = new CollectionStore(dbPath);
  try {
    let service = new LibraryService(libStore);
    const song = (await service.importFiles([songPath], 'audio')).items[0];
    await service.importFiles([officialPath, livePath, selfMadePath], 'mv');
    let list = await service.list();
    const official = list.find(i => i.name.includes('official'));
    const live = list.find(i => i.name.includes('live') && !i.name.includes('fan'));
    const selfMade = list.find(i => i.name.includes('fan'));

    // 已有/新导入本地视频默认绝不自动贴自制标签
    assert.equal(official.selfMade, false);
    assert.equal(live.selfMade, false);
    assert.equal(selfMade.selfMade, false);
    assert.equal(song.selfMade, undefined);

    // 类别与自制来源相互独立，可并存（如 LIVE + 自制）
    await service.setVideoCategory(official.id, 'official');
    await service.setVideoCategory(live.id, 'live');
    await service.setVideoCategory(selfMade.id, 'live');
    await service.setVideoSelfMade(selfMade.id, true);
    await assert.rejects(service.setVideoSelfMade(song.id, true), /视频/);

    colStore.linkVideo(song.id, official.id);
    colStore.linkVideo(song.id, live.id);
    colStore.linkVideo(song.id, selfMade.id);

    // 最近一次明确选择的自制视频成为默认 MV
    assert.deepEqual(colStore.videos(song.id), [selfMade.id, live.id, official.id]);

    // 重启后类别、自制来源、关联与默认优先级全部恢复
    colStore.close();
    libStore.close();
    libStore = new LibraryStore(dbPath);
    colStore = new CollectionStore(dbPath);
    service = new LibraryService(libStore);
    list = await service.list();
    const reloadedSelfMade = list.find(i => i.id === selfMade.id);
    const reloadedOfficial = list.find(i => i.id === official.id);
    assert.equal(reloadedSelfMade.videoCategory, 'live');
    assert.equal(reloadedSelfMade.selfMade, true);
    assert.equal(reloadedOfficial.videoCategory, 'official');
    assert.equal(reloadedOfficial.selfMade, false);
    assert.deepEqual(colStore.videos(song.id), [selfMade.id, live.id, official.id]);

    // 原视频文件内容未被修改
    assert.equal(await readFile(officialPath, 'utf8'), 'official-video-bytes');
    assert.equal(await readFile(livePath, 'utf8'), 'live-video-bytes');
    assert.equal(await readFile(selfMadePath, 'utf8'), 'self-made-video-bytes');
  } finally {
    colStore.close();
    libStore.close();
    await rm(dir, { recursive: true });
  }
});

test('旧库多对多冲突迁移：幂等、不删历史关系、按顺序选最后一条为主归属，并按类别排序首次默认', async () => {
  const dir = await makeTempDir('issue13-migrate-');
  const dbPath = join(dir, 'legacy.sqlite');

  // 构造旧版无 is_primary / selected_seq 字段的数据库，包含同视频多歌曲冲突
  const raw = new DatabaseSync(dbPath);
  raw.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE media (
      id TEXT PRIMARY KEY, name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('audio','mv')),
      path TEXT NOT NULL COLLATE NOCASE UNIQUE
    );
    CREATE TABLE video_categories (
      media_id TEXT PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK(category IN ('official','live','unclassified'))
    );
    CREATE TABLE media_video_links (
      audio_id TEXT NOT NULL REFERENCES media(id),
      video_id TEXT NOT NULL REFERENCES media(id),
      PRIMARY KEY(audio_id, video_id)
    );
    INSERT INTO media VALUES ('s1', 'Song 1', 'audio', 'C:/fixture/s1.mp3');
    INSERT INTO media VALUES ('s2', 'Song 2', 'audio', 'C:/fixture/s2.mp3');
    INSERT INTO media VALUES ('s3', 'Song 3', 'audio', 'C:/fixture/s3.mp3');
    INSERT INTO media VALUES ('v-shared', 'Shared Video', 'mv', 'C:/fixture/shared.mp4');
    INSERT INTO media VALUES ('v-unclass', 'Unclassified', 'mv', 'C:/fixture/u.mp4');
    INSERT INTO media VALUES ('v-live', 'Live', 'mv', 'C:/fixture/l.mp4');
    INSERT INTO media VALUES ('v-off1', 'Official 1', 'mv', 'C:/fixture/o1.mp4');
    INSERT INTO media VALUES ('v-off2', 'Official 2', 'mv', 'C:/fixture/o2.mp4');
    INSERT INTO video_categories VALUES ('v-live', 'live');
    INSERT INTO video_categories VALUES ('v-off1', 'official');
    INSERT INTO video_categories VALUES ('v-off2', 'official');
    -- 同视频关联三首歌，最后一条 s3 应成为主归属
    INSERT INTO media_video_links VALUES ('s1', 'v-shared');
    INSERT INTO media_video_links VALUES ('s2', 'v-shared');
    INSERT INTO media_video_links VALUES ('s3', 'v-shared');
    -- s1 有多个无明确选择记录的视频，迁移后应按 official -> live -> unclassified 及稳定顺序排列
    INSERT INTO media_video_links VALUES ('s1', 'v-unclass');
    INSERT INTO media_video_links VALUES ('s1', 'v-live');
    INSERT INTO media_video_links VALUES ('s1', 'v-off1');
    INSERT INTO media_video_links VALUES ('s1', 'v-off2');
  `);
  raw.close();

  let col = new CollectionStore(dbPath);
  try {
    // 1. 主归属唯一指向最后一条 s3；非主关系不进入正常歌曲列表
    assert.equal(col.audioForVideo('v-shared'), 's3');
    assert.deepEqual(col.videos('s3'), ['v-shared']);
    assert.equal(col.videos('s1').includes('v-shared'), false);
    assert.equal(col.videos('s2').includes('v-shared'), false);

    // 2. 尚无明确选择记录时按 官方 MV -> LIVE -> 待分类，同类稳定顺序
    assert.deepEqual(col.videos('s1'), ['v-off1', 'v-off2', 'v-live', 'v-unclass']);

    // 3. 历史冲突关系全部保留（3 条均在表中），且存在唯一主归属约束
    const checkDb = new DatabaseSync(dbPath);
    const sharedRows = checkDb.prepare('SELECT audio_id, is_primary FROM media_video_links WHERE video_id=? ORDER BY rowid').all('v-shared');
    assert.equal(sharedRows.length, 3);
    assert.deepEqual(sharedRows.map(r => [r.audio_id, r.is_primary]), [
      ['s1', 0],
      ['s2', 0],
      ['s3', 1],
    ]);
    assert.throws(() => {
      checkDb.prepare('UPDATE media_video_links SET is_primary = 1 WHERE audio_id = ? AND video_id = ?').run('s1', 'v-shared');
    });
    checkDb.close();

    // 4. 重复打开（幂等迁移）结果不变
    col.close();
    col = new CollectionStore(dbPath);
    assert.equal(col.audioForVideo('v-shared'), 's3');
    assert.deepEqual(col.videos('s1'), ['v-off1', 'v-off2', 'v-live', 'v-unclass']);

    // 5. 显式重关联切换主归属并刷新默认优先级，旧关系保留为非主
    col.linkVideo('s1', 'v-shared');
    assert.equal(col.audioForVideo('v-shared'), 's1');
    assert.deepEqual(col.videos('s3'), []);
    assert.equal(col.videos('s1')[0], 'v-shared');

    // 6. 手动选择 v-unclass 覆盖默认排序并跨重启保留
    col.linkVideo('s1', 'v-unclass');
    assert.deepEqual(col.videos('s1'), ['v-unclass', 'v-shared', 'v-off1', 'v-off2', 'v-live']);
    col.close();
    col = new CollectionStore(dbPath);
    assert.deepEqual(col.videos('s1'), ['v-unclass', 'v-shared', 'v-off1', 'v-off2', 'v-live']);
  } finally {
    col.close();
    await rm(dir, { recursive: true });
  }
});

test('替换原子仅影响当前选中关系；解除不删文件且按优先级提升历史非主关系', async () => {
  const dir = await makeTempDir('issue13-replace-unlink-');
  const dbPath = join(dir, 'library.sqlite');
  const s1Path = join(dir, 's1.mp3');
  const s2Path = join(dir, 's2.mp3');
  const v1Path = join(dir, 'v1.mp4');
  const v2Path = join(dir, 'v2.mp4');
  const v3Path = join(dir, 'v3.mp4');
  await writeFile(s1Path, 's1');
  await writeFile(s2Path, 's2');
  await writeFile(v1Path, 'v1-orig');
  await writeFile(v2Path, 'v2-orig');
  await writeFile(v3Path, 'v3-orig');

  const libStore = new LibraryStore(dbPath);
  const colStore = new CollectionStore(dbPath);
  try {
    const service = new LibraryService(libStore);
    const audioItems = (await service.importFiles([s1Path, s2Path], 'audio')).items;
    const s1 = audioItems.find(i => i.name.includes('s1'));
    const s2 = audioItems.find(i => i.name.includes('s2'));
    const allItems = (await service.importFiles([v1Path, v2Path, v3Path], 'mv')).items;
    const v1 = allItems.find(i => i.name.includes('v1'));
    const v2 = allItems.find(i => i.name.includes('v2'));
    const v3 = allItems.find(i => i.name.includes('v3'));

    // s2 先关联 v2，随后 s1 关联 v1 和 v2（v2 对 s2 退为非主历史）
    colStore.linkVideo(s2.id, v2.id);
    colStore.linkVideo(s1.id, v1.id);
    colStore.linkVideo(s1.id, v2.id);
    assert.deepEqual(colStore.videos(s1.id), [v2.id, v1.id]);
    assert.equal(colStore.audioForVideo(v2.id), s1.id);

    // 异常替换应原子回滚，不破坏原状态
    assert.throws(() => colStore.replaceVideoLink(s1.id, v2.id, s2.id));
    assert.throws(() => colStore.replaceVideoLink(s1.id, v3.id, v1.id));
    assert.deepEqual(colStore.videos(s1.id), [v2.id, v1.id]);

    // 原子替换 s1 的 v2 -> v3：s1 的 v1 保留；v3 成为默认；v2 恢复其历史非主归属 s2
    const afterReplace = colStore.replaceVideoLink(s1.id, v2.id, v3.id);
    assert.deepEqual(afterReplace, [v3.id, v1.id]);
    assert.equal(colStore.audioForVideo(v3.id), s1.id);
    assert.equal(colStore.audioForVideo(v2.id), s2.id);
    assert.deepEqual(colStore.videos(s2.id), [v2.id]);

    // 解除 s1 与 v3：无历史非主关系，v3 变为无关联，但视频库记录与原文件均保留
    colStore.unlinkVideo(s1.id, v3.id);
    assert.equal(colStore.audioForVideo(v3.id), null);
    assert.deepEqual(colStore.videos(s1.id), [v1.id]);
    assert.ok((await service.list()).some(i => i.id === v3.id));
    assert.equal(await readFile(v3Path, 'utf8'), 'v3-orig');
    assert.equal(await readFile(v2Path, 'utf8'), 'v2-orig');
  } finally {
    colStore.close();
    libStore.close();
    await rm(dir, { recursive: true });
  }
});

test('缺失视频重新定位保留同一 ID、主归属、优先级、分类与自制来源；失败不破坏原状态', async () => {
  const dir = await makeTempDir('issue13-relink-');
  const dbPath = join(dir, 'library.sqlite');
  const songPath = join(dir, 'song.mp3');
  const mv1Path = join(dir, 'mv1.mp4');
  const mv2Path = join(dir, 'mv2.mp4');
  const movedPath = join(dir, 'mv1-relocated.mp4');
  const wrongExtPath = join(dir, 'not-video.mp3');
  await writeFile(songPath, 'song');
  await writeFile(mv1Path, 'mv1-data');
  await writeFile(mv2Path, 'mv2-data');
  await writeFile(wrongExtPath, 'wrong');

  let libStore = new LibraryStore(dbPath);
  let colStore = new CollectionStore(dbPath);
  try {
    let service = new LibraryService(libStore);
    const song = (await service.importFiles([songPath], 'audio')).items[0];
    const items = (await service.importFiles([mv1Path, mv2Path], 'mv')).items;
    const mv1 = items.find(i => i.name.includes('mv1'));
    const mv2 = items.find(i => i.name.includes('mv2'));

    await service.setVideoCategory(mv1.id, 'live');
    await service.setVideoSelfMade(mv1.id, true);
    colStore.linkVideo(song.id, mv2.id);
    colStore.linkVideo(song.id, mv1.id); // mv1 成为默认

    // 模拟原文件移走
    await rm(mv1Path);
    let current = (await service.list()).find(i => i.id === mv1.id);
    assert.equal(current.missing, true);
    assert.equal(current.videoCategory, 'live');
    assert.equal(current.selfMade, true);

    // 失败重定位（类型不符或不存在）不得破坏原数据
    await assert.rejects(service.relink(mv1.id, wrongExtPath), /类型/);
    await assert.rejects(service.relink(mv1.id, join(dir, 'nonexistent.mp4')));
    assert.equal(colStore.audioForVideo(mv1.id), song.id);
    assert.deepEqual(colStore.videos(song.id), [mv1.id, mv2.id]);

    // 成功重定位到新路径
    await writeFile(movedPath, 'mv1-relocated-data');
    const relinked = (await service.relink(mv1.id, movedPath)).find(i => i.id === mv1.id);
    assert.equal(relinked.id, mv1.id);
    assert.equal(relinked.missing, false);
    assert.equal(relinked.videoCategory, 'live');
    assert.equal(relinked.selfMade, true);

    // 重启后全部关系与元数据依然完整
    colStore.close();
    libStore.close();
    libStore = new LibraryStore(dbPath);
    colStore = new CollectionStore(dbPath);
    service = new LibraryService(libStore);
    const afterRestart = (await service.list()).find(i => i.id === mv1.id);
    assert.equal(afterRestart.missing, false);
    assert.equal(afterRestart.videoCategory, 'live');
    assert.equal(afterRestart.selfMade, true);
    assert.equal(colStore.audioForVideo(mv1.id), song.id);
    assert.deepEqual(colStore.videos(song.id), [mv1.id, mv2.id]);
    assert.equal(await readFile(movedPath, 'utf8'), 'mv1-relocated-data');
  } finally {
    colStore.close();
    libStore.close();
    await rm(dir, { recursive: true });
  }
});

test('MV 歌词与窗边候选只使用唯一主归属和默认优先级，不串到非主歌曲', async () => {
  const { loadPlaybackLyrics } = await import(
    new URL('../dist/browser/desktop/lyrics/playback-lyrics.js', import.meta.url)
  );
  const { resolveLocalMvCandidates } = await import(
    new URL('../dist/browser/desktop/playback/window-train-mv.js', import.meta.url)
  );
  const dir = await makeTempDir('issue13-consumers-');
  const dbPath = join(dir, 'library.sqlite');
  const s1Path = join(dir, 'SongA.mp3');
  const s2Path = join(dir, 'SongB.mp3');
  const v1Path = join(dir, 'CustomClip1.mp4');
  const v2Path = join(dir, 'CustomClip2.mp4');
  await writeFile(s1Path, 'a');
  await writeFile(s2Path, 'b');
  await writeFile(v1Path, 'v1');
  await writeFile(v2Path, 'v2');

  const libStore = new LibraryStore(dbPath);
  const colStore = new CollectionStore(dbPath);
  const prevWindow = globalThis.window;
  try {
    const service = new LibraryService(libStore);
    await service.importFiles([s1Path, s2Path], 'audio');
    const records = (await service.importFiles([v1Path, v2Path], 'mv')).items;
    const s1 = records.find(i => i.name.includes('SongA'));
    const s2 = records.find(i => i.name.includes('SongB'));
    const v1 = records.find(i => i.name.includes('CustomClip1'));
    const v2 = records.find(i => i.name.includes('CustomClip2'));

    colStore.saveLyrics(s1.id, 'original', [{ time: 1, text: 'SongA 歌词' }]);
    colStore.saveLyrics(s2.id, 'original', [{ time: 1, text: 'SongB 歌词' }]);

    // v1 先关联 s1，再改关联 s2（s2 成为唯一主归属），s2 同时关联 v2 且 v1 排第一
    colStore.linkVideo(s1.id, v1.id);
    colStore.linkVideo(s2.id, v2.id);
    colStore.linkVideo(s2.id, v1.id);

    const colApi = {
      audioForVideo: async vid => colStore.audioForVideo(vid),
      videos: async aid => colStore.videos(aid),
      lyrics: async mid => colStore.lyrics(mid),
      catalogVideos: async () => [],
      catalogAssignments: async () => [],
    };

    // 1. 播放 v1 时歌词只使用主归属 s2，不串到 s1
    const lyricRes = await loadPlaybackLyrics(colApi, v1.id, v1.name, undefined, true);
    assert.equal(lyricRes.audioId, s2.id);
    assert.equal(lyricRes.lyrics.tracks.original[0]?.text, 'SongB 歌词');

    // 2. 窗边候选：s2 按默认优先级先拿到 v1 再拿到 v2；s1 不再拿到 v1
    globalThis.window = { collection: colApi };
    const s2Candidates = await resolveLocalMvCandidates(s2.name, records, { item: s2 });
    assert.deepEqual(s2Candidates.map(c => c.record?.id), [v1.id, v2.id]);
    const s1Candidates = await resolveLocalMvCandidates(s1.name, records, { item: s1 });
    assert.deepEqual(s1Candidates.map(c => c.record?.id), []);
  } finally {
    globalThis.window = prevWindow;
    colStore.close();
    libStore.close();
    await rm(dir, { recursive: true });
  }
});

test('视频展示徽标：自制与分类独立并存，未标记视频不显示自制', async () => {
  const { videoBadges } = await import(
    new URL('../dist/browser/desktop/playback/mv-labels.js', import.meta.url)
  );
  assert.deepEqual(
    videoBadges({ videoCategory: 'official', selfMade: false, missing: false }, true).map(b => b.text),
    ['默认', '官方 MV']
  );
  assert.deepEqual(
    videoBadges({ videoCategory: 'live', selfMade: true, missing: false }, false).map(b => b.text),
    ['LIVE', '自制']
  );
  assert.deepEqual(
    videoBadges({ videoCategory: 'unclassified', selfMade: undefined, missing: true }, false).map(b => b.text),
    ['待分类', '文件不可用']
  );
});

test('书签恢复从失效本地 MV 仅通过主歌曲归属恢复，无主归属保持空回退', async () => {
  const { resolveBookmarkMedia } = await import(
    new URL('../dist/browser/desktop/lyrics/bookmark-playback.js', import.meta.url)
  );
  const dir = await makeTempDir('issue13-bookmark-');
  const dbPath = join(dir, 'library.sqlite');
  const s1Path = join(dir, 'FirstSong.mp3');
  const s2Path = join(dir, 'SecondSong.mp3');
  const mvPath = join(dir, 'MovedClip.mp4');
  await writeFile(s1Path, 's1');
  await writeFile(s2Path, 's2');
  await writeFile(mvPath, 'mv');

  const libStore = new LibraryStore(dbPath);
  const colStore = new CollectionStore(dbPath);
  try {
    const service = new LibraryService(libStore);
    await service.importFiles([s1Path, s2Path], 'audio');
    await service.importFiles([mvPath], 'mv');
    let records = await service.list();
    const s1 = records.find(r => r.name.includes('FirstSong'));
    const s2 = records.find(r => r.name.includes('SecondSong'));
    const mv = records.find(r => r.name.includes('MovedClip'));

    colStore.linkVideo(s1.id, mv.id);
    colStore.linkVideo(s2.id, mv.id); // s2 成为主归属

    await rm(mvPath);
    records = await service.list();

    const recovered = await resolveBookmarkMedia(
      { id: mv.id, title: 'Unknown Clip', time: 12, line: 'lyric' },
      records,
      {
        order: ['netease', 'qq', 'kugou'],
        connected: async () => false,
        search: async () => [],
        linkedAudio: async id => colStore.audioForVideo(id),
      }
    );
    assert.equal(recovered?.id, s2.id);

    // 解除 s2 后 s1 提升为主归属，再解除 s1 后无主归属 -> 保持 null
    colStore.unlinkVideo(s2.id, mv.id);
    colStore.unlinkVideo(s1.id, mv.id);
    const unlinked = await resolveBookmarkMedia(
      { id: mv.id, title: 'Unknown Clip', time: 12, line: 'lyric' },
      records,
      {
        order: ['netease', 'qq', 'kugou'],
        connected: async () => false,
        search: async () => [],
        linkedAudio: async id => colStore.audioForVideo(id),
      }
    );
    assert.equal(unlinked, null);
  } finally {
    colStore.close();
    libStore.close();
    await rm(dir, { recursive: true });
  }
});

test('removeMedia 删除主归属歌曲时按选择优先级提升视频的非主历史主归属，且保留原视频文件', async () => {
  const dir = await makeTempDir('issue13-remove-audio-');
  const dbPath = join(dir, 'library.sqlite');
  const s1Path = join(dir, 's1.mp3');
  const s2Path = join(dir, 's2.mp3');
  const s3Path = join(dir, 's3.mp3');
  const vPath = join(dir, 'shared-mv.mp4');
  await writeFile(s1Path, 's1');
  await writeFile(s2Path, 's2');
  await writeFile(s3Path, 's3');
  await writeFile(vPath, 'shared-video-bytes');

  const libStore = new LibraryStore(dbPath);
  const colStore = new CollectionStore(dbPath);
  try {
    const service = new LibraryService(libStore);
    const audios = (await service.importFiles([s1Path, s2Path, s3Path], 'audio')).items;
    const s1 = audios.find(i => i.name.includes('s1'));
    const s2 = audios.find(i => i.name.includes('s2'));
    const s3 = audios.find(i => i.name.includes('s3'));
    const mv = (await service.importFiles([vPath], 'mv')).items.find(i => i.kind === 'mv');

    // 依次关联 s1 -> s2 -> s3，此时 s3 为主归属，s2 的 selected_seq 高于 s1
    colStore.linkVideo(s1.id, mv.id);
    colStore.linkVideo(s2.id, mv.id);
    colStore.linkVideo(s3.id, mv.id);
    assert.equal(colStore.audioForVideo(mv.id), s3.id);

    // 移除主归属歌曲 s3，应自动将优先级更高的历史关系 s2 提升为主归属
    await service.removeMedia(s3.id);
    assert.equal(colStore.audioForVideo(mv.id), s2.id);
    assert.deepEqual(colStore.videos(s2.id), [mv.id]);
    assert.deepEqual(colStore.videos(s1.id), []);

    // 再移除 s2，剩余历史关系 s1 提升为主归属
    await service.removeMedia(s2.id);
    assert.equal(colStore.audioForVideo(mv.id), s1.id);
    assert.deepEqual(colStore.videos(s1.id), [mv.id]);

    // 原视频文件完整保留
    assert.equal(await readFile(vPath, 'utf8'), 'shared-video-bytes');
  } finally {
    colStore.close();
    libStore.close();
    await rm(dir, { recursive: true });
  }
});
