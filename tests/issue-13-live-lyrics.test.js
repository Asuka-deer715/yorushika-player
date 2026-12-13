import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { LibraryStore } = require('../dist/main/library/library-store.js');
const { LibraryService } = require('../dist/main/library/library-service.js');
const { CollectionStore } = require('../dist/main/collection/collection-store.js');

const makeLyrics = (text, offset = 0, offsetSet = false) => ({
  offset,
  ...(offsetSet ? { offsetSet: true } : {}),
  tracks: {
    original: text ? [{ time: 10, text }] : [],
    translation: [],
    romaji: [],
  },
});

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    dump: () => Object.fromEntries(map.entries()),
  };
}

test('LIVE 与待分类视频默认不自动继承关联歌曲歌词；官方 MV 保持默认继承', async () => {
  const { loadPlaybackLyrics } = await import(
    new URL('../dist/browser/desktop/lyrics/playback-lyrics.js', import.meta.url)
  );
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    const api = {
      audioForVideo: async () => 'local-song-1',
      lyrics: async id => (id === 'local-song-1' ? makeLyrics('原曲歌词', 200, true) : makeLyrics('')),
    };

    // 1. LIVE 视频默认不套用关联歌曲歌词，但保留主歌曲 audioId
    const liveRes = await loadPlaybackLyrics(api, 'live-video-1', '歌手 - 现场版', undefined, true, undefined, {
      videoCategory: 'live',
    });
    assert.equal(liveRes.audioId, 'local-song-1');
    assert.equal(liveRes.linkedLyricsEnabled, false);
    assert.deepEqual(liveRes.lyrics.tracks.original, []);

    // 2. 待分类视频默认同样不套用关联歌曲歌词
    const unclassRes = await loadPlaybackLyrics(api, 'unclass-video-1', '歌手 - 自制片段', undefined, true, undefined, {
      videoCategory: 'unclassified',
    });
    assert.equal(unclassRes.audioId, 'local-song-1');
    assert.equal(unclassRes.linkedLyricsEnabled, false);
    assert.deepEqual(unclassRes.lyrics.tracks.original, []);

    // 3. 官方 MV 维持原有自动读取关联歌曲歌词的行为
    const officialRes = await loadPlaybackLyrics(api, 'official-video-1', '歌手 - 官方MV', undefined, true, undefined, {
      videoCategory: 'official',
    });
    assert.equal(officialRes.audioId, 'local-song-1');
    assert.equal(officialRes.linkedLyricsEnabled, true);
    assert.equal(officialRes.lyrics.tracks.original[0]?.text, '原曲歌词');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test('用户按视频 ID 手动开启关联歌词可持久化并在重启后生效，不影响其他 LIVE 视频', async () => {
  const { loadPlaybackLyrics } = await import(
    new URL('../dist/browser/desktop/lyrics/playback-lyrics.js', import.meta.url)
  );
  const {
    readVideoLinkedLyricsPreference,
    writeVideoLinkedLyricsPreference,
  } = await import(
    new URL('../dist/browser/desktop/lyrics/video-lyrics-preference.js', import.meta.url)
  );
  const storage = createMemoryStorage();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = storage;
  try {
    const api = {
      audioForVideo: async () => 'local-song-1',
      lyrics: async id => (id === 'local-song-1' ? makeLyrics('原曲同步歌词', 400, true) : makeLyrics('')),
    };

    // 仅开启 live-a，不开启 live-b
    writeVideoLinkedLyricsPreference('live-a', true, storage);
    assert.equal(readVideoLinkedLyricsPreference('live-a', storage), true);
    assert.equal(readVideoLinkedLyricsPreference('live-b', storage), false);

    // 模拟重启后从同一持久化存储读取
    const enabledRes = await loadPlaybackLyrics(api, 'live-a', '歌手 - LIVE A', undefined, true, undefined, {
      videoCategory: 'live',
    });
    assert.equal(enabledRes.linkedLyricsEnabled, true);
    assert.equal(enabledRes.lyrics.tracks.original[0]?.text, '原曲同步歌词');

    const otherRes = await loadPlaybackLyrics(api, 'live-b', '歌手 - LIVE B', undefined, true, undefined, {
      videoCategory: 'live',
    });
    assert.equal(otherRes.linkedLyricsEnabled, false);
    assert.deepEqual(otherRes.lyrics.tracks.original, []);

    // 关闭后恢复不叠加
    writeVideoLinkedLyricsPreference('live-a', false, storage);
    const disabledRes = await loadPlaybackLyrics(api, 'live-a', '歌手 - LIVE A', undefined, true, undefined, {
      videoCategory: 'live',
    });
    assert.equal(disabledRes.linkedLyricsEnabled, false);
    assert.deepEqual(disabledRes.lyrics.tracks.original, []);
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test('视频自身歌词优先于关联歌曲歌词，且读取/缓存 LIVE 歌词绝不串写回歌曲歌词缓存', async () => {
  const { loadPlaybackLyrics } = await import(
    new URL('../dist/browser/desktop/lyrics/playback-lyrics.js', import.meta.url)
  );
  const { readCachedPlaybackLyrics, writeCachedPlaybackLyrics } = await import(
    new URL('../dist/browser/desktop/lyrics/lyrics-cache.js', import.meta.url)
  );
  const storage = createMemoryStorage();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = storage;
  try {
    // 预先写入歌曲自身的缓存
    writeCachedPlaybackLyrics(['song-1'], 'ヨルシカ - 春泥棒', makeLyrics('原曲缓存歌词'));

    const api = {
      audioForVideo: async () => 'song-1',
      lyrics: async id =>
        id === 'live-own' ? makeLyrics('现场专属歌词', -500, true) : makeLyrics('原曲数据库歌词', 100, true),
    };

    // 1. LIVE 默认关闭关联歌词时，视频自身歌词仍正常显示，且不污染歌曲缓存
    const ownDefault = await loadPlaybackLyrics(api, 'live-own', 'ヨルシカ - 春泥棒', undefined, true, undefined, {
      videoCategory: 'live',
    });
    assert.equal(ownDefault.lyrics.tracks.original[0]?.text, '现场专属歌词');
    assert.equal(ownDefault.lyrics.offset, -500);

    // 2. 即使手动开启关联歌词，视频自身歌词仍然优先，且绝不覆盖 song-1 缓存
    const ownEnabled = await loadPlaybackLyrics(api, 'live-own', 'ヨルシカ - 春泥棒', undefined, true, undefined, {
      videoCategory: 'live',
      allowLinkedLyrics: true,
    });
    assert.equal(ownEnabled.lyrics.tracks.original[0]?.text, '现场专属歌词');

    // 验证歌曲缓存保持原样，未被 LIVE 歌词覆盖
    const songCacheById = readCachedPlaybackLyrics(['song-1'], '');
    const songCacheByTrack = readCachedPlaybackLyrics([], 'ヨルシカ - 春泥棒');
    assert.equal(songCacheById?.tracks.original[0]?.text, '原曲缓存歌词');
    assert.equal(songCacheByTrack?.tracks.original[0]?.text, '原曲缓存歌词');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test('LIVE 逐视频偏移只影响当前视频，不影响关联歌曲偏移，且重启与重新定位后均保留', async () => {
  const root = resolve('.runtime/tests');
  await mkdir(root, { recursive: true });
  const dir = await mkdtemp(join(root, 'issue13-live-offset-'));
  const dbPath = join(dir, 'library.sqlite');
  const songPath = join(dir, 'song.mp3');
  const livePath = join(dir, 'live.mp4');
  const relocatedPath = join(dir, 'live-moved.mp4');
  await writeFile(songPath, 'song');
  await writeFile(livePath, 'live');

  let libStore = new LibraryStore(dbPath);
  let colStore = new CollectionStore(dbPath);
  try {
    let service = new LibraryService(libStore);
    const song = (await service.importFiles([songPath], 'audio')).items[0];
    const live = (await service.importFiles([livePath], 'mv')).items.find(i => i.kind === 'mv');
    await service.setVideoCategory(live.id, 'live');
    colStore.linkVideo(song.id, live.id);

    // 歌曲设偏移 +300ms，LIVE 视频独立设偏移 -1500ms
    colStore.setOffset(song.id, 300);
    colStore.setOffset(live.id, -1500);
    assert.equal(colStore.lyrics(song.id).offset, 300);
    assert.equal(colStore.lyrics(live.id).offset, -1500);

    // 删除原视频并重新定位
    await rm(livePath);
    await writeFile(relocatedPath, 'live-moved');
    await service.relink(live.id, relocatedPath);

    // 重启后 LIVE 偏移、分类、关联与歌曲偏移各自独立保留
    colStore.close();
    libStore.close();
    libStore = new LibraryStore(dbPath);
    colStore = new CollectionStore(dbPath);
    service = new LibraryService(libStore);
    const reloaded = (await service.list()).find(i => i.id === live.id);
    assert.equal(reloaded.missing, false);
    assert.equal(reloaded.videoCategory, 'live');
    assert.equal(colStore.audioForVideo(live.id), song.id);
    assert.equal(colStore.lyrics(live.id).offset, -1500);
    assert.equal(colStore.lyrics(live.id).offsetSet, true);
    assert.equal(colStore.lyrics(song.id).offset, 300);
  } finally {
    colStore.close();
    libStore.close();
    await rm(dir, { recursive: true });
  }
});

test('显示视频原生字幕时隐藏并禁用外部歌词偏移控件，关闭字幕后恢复', async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const makeEl = tag => {
    const el = {
      tagName: tag.toUpperCase(),
      className: '',
      hidden: false,
      disabled: false,
      textContent: '',
      title: '',
      children: [],
      attrs: new Map(),
      setAttribute(k, v) { this.attrs.set(k, v); },
      replaceChildren(...nodes) { this.children = nodes; },
      append(...nodes) { this.children.push(...nodes); },
    };
    return el;
  };
  const winTarget = new EventTarget();
  globalThis.document = { createElement: makeEl };
  globalThis.window = winTarget;
  try {
    const { LyricOffsetControl } = await import(
      new URL('../dist/browser/desktop/lyrics/lyric-offset-control.js', import.meta.url)
    );
    const api = {
      lyrics: async () => makeLyrics('', 500, true),
      setOffset: async () => {},
    };
    const control = new LyricOffsetControl(api, () => {}, () => {});
    control.sync('live-video-1');
    await new Promise(r => setTimeout(r, 10));
    assert.equal(control.element.hidden, false);
    assert.equal(control.element.children.length, 3);
    assert.equal(control.element.children.every(btn => !btn.disabled), true);

    // 激活视频原生字幕 -> 隐藏并禁用外部偏移控件
    control.setNativeSubtitleActive(true);
    assert.equal(control.element.hidden, true);
    assert.equal(control.element.children.every(btn => btn.disabled), true);

    // 关闭原生字幕 -> 恢复显示并可用
    control.setNativeSubtitleActive(false);
    assert.equal(control.element.hidden, false);
    assert.equal(control.element.children.every(btn => !btn.disabled), true);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('月夜首页歌词浮层：LIVE/待分类默认不显示关联歌词且不误写曲目缓存；自带歌词与官方 MV/音频保持正常', async () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevStorage = globalThis.localStorage;
  const prevMatchMedia = globalThis.matchMedia;
  const prevObserver = globalThis.MutationObserver;

  const storage = createMemoryStorage();
  const winTarget = new EventTarget();
  const makeNode = (tag = 'div') => ({
    tagName: tag.toUpperCase(),
    isConnected: true,
    hidden: false,
    textContent: '',
    dataset: {},
    children: [],
    parentElement: {},
    replaceChildren(...nodes) { this.children = nodes; },
    append(...nodes) { this.children.push(...nodes); },
    animate() {},
  });

  globalThis.localStorage = storage;
  globalThis.window = winTarget;
  globalThis.document = { createElement: tag => makeNode(tag) };
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.MutationObserver = class {
    observe() {}
    disconnect() {}
  };

  try {
    const { mountTsukiHomeLyrics } = await import(
      new URL('../dist/browser/desktop/home/tsuki-home-lyrics.js', import.meta.url)
    );
    const { readCachedPlaybackLyrics } = await import(
      new URL('../dist/browser/desktop/lyrics/lyrics-cache.js', import.meta.url)
    );

    const player = new EventTarget();
    player.media = { currentTime: 15 };
    const api = {
      audioForVideo: async () => 'song-1',
      lyrics: async id => {
        if (id === 'song-1') return makeLyrics('原曲关联歌词', 0, false);
        if (id === 'live-with-own') return makeLyrics('现场自带歌词', 0, false);
        return makeLyrics('');
      },
    };

    const mountAndCheck = async item => {
      const root = makeNode('section');
      const host = makeNode('div');
      player.current = item;
      mountTsukiHomeLyrics(root, host, player, api, () => undefined);
      await new Promise(r => setTimeout(r, 15));
      root.isConnected = false;
      player.dispatchEvent(new Event('change'));
      return host;
    };

    // 1. LIVE 视频默认不显示关联歌曲歌词，且不把关联歌词写入曲目缓存
    const liveHost = await mountAndCheck({
      id: 'live-1',
      name: 'ヨルシカ - 春泥棒 (LIVE)',
      kind: 'mv',
      videoCategory: 'live',
      url: 'local-media://library/live-1',
      missing: false,
    });
    assert.equal(liveHost.hidden, true);
    assert.equal(liveHost.children.length, 0);
    assert.equal(readCachedPlaybackLyrics(['live-1', 'song-1'], 'ヨルシカ - 春泥棒'), null);

    // 2. 待分类视频默认同样不显示关联歌曲歌词且不误写缓存
    const unclassHost = await mountAndCheck({
      id: 'unclass-1',
      name: 'ヨルシカ - 春泥棒 (自制剪辑)',
      kind: 'mv',
      videoCategory: 'unclassified',
      url: 'local-media://library/unclass-1',
      missing: false,
    });
    assert.equal(unclassHost.hidden, true);
    assert.equal(readCachedPlaybackLyrics(['unclass-1', 'song-1'], 'ヨルシカ - 春泥棒'), null);

    // 3. LIVE 视频自带歌词仍可正常显示，且不串写回关联歌曲缓存
    const ownHost = await mountAndCheck({
      id: 'live-with-own',
      name: 'ヨルシカ - 春泥棒 (LIVE 自带歌词)',
      kind: 'mv',
      videoCategory: 'live',
      url: 'local-media://library/live-with-own',
      missing: false,
    });
    assert.equal(ownHost.hidden, false);
    assert.equal(ownHost.children[0]?.textContent, '现场自带歌词');
    assert.equal(readCachedPlaybackLyrics(['song-1'], 'ヨルシカ - 春泥棒'), null);

    // 4. 官方 MV 维持原有自动显示关联歌曲歌词行为
    const officialHost = await mountAndCheck({
      id: 'official-1',
      name: 'ヨルシカ - 春泥棒',
      kind: 'mv',
      videoCategory: 'official',
      url: 'local-media://library/official-1',
      missing: false,
    });
    assert.equal(officialHost.hidden, false);
    assert.equal(officialHost.children[0]?.textContent, '原曲关联歌词');

    // 5. 音频维持原有行为
    const audioHost = await mountAndCheck({
      id: 'song-1',
      name: 'ヨルシカ - 春泥棒',
      kind: 'audio',
      url: 'local-media://library/song-1',
      missing: false,
    });
    assert.equal(audioHost.hidden, false);
    assert.equal(audioHost.children[0]?.textContent, '原曲关联歌词');
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
    globalThis.matchMedia = prevMatchMedia;
    globalThis.MutationObserver = prevObserver;
  }
});
