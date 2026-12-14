import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { exhibition, uniqueEdition } from '../dist/browser/desktop/story/atlas-editions.js';
import { readingFor } from '../dist/browser/desktop/story/atlas-reading.js';
import { sources } from '../dist/browser/desktop/story/story-library.js';
import { bilibiliRepost, isTrackReference, sunflowerVideo } from '../dist/browser/desktop/story/atlas-evidence.js';
import { atlasNote, trackReferences } from '../dist/browser/desktop/story/atlas-notes.js';
import { printMarkup } from '../dist/browser/desktop/story/atlas-prints.js';
import { releases } from '../dist/browser/desktop/catalog/catalog-data.js';
import {
  applyStoryDiscovery, STORY_UNLOCK_STORAGE_KEY, resetStoryUnlockState, CHAPTER_TITLES,
} from '../dist/browser/desktop/story/story-unlock.js';
import {
  atlasAudio, atlasPlate, atlasSpread, atlasStart, listenInAtlas, listeningPage, playingAtlas, hasSongAtlas,
} from '../dist/browser/desktop/story/song-atlas.js';

function storage(context) {
  const values = new Map();
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
    },
  });
  context.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else delete globalThis.localStorage;
  });
  return values;
}

test('图录按专辑与正式曲名定位，两张唱片同序曲可往返', context => {
  const values = storage(context);
  const albums = releases.filter(item => ['6', '2'].includes(item.id));
  assert.equal(albums.length, 2);
  for (const album of albums) {
    assert.equal(album.tracks.length, 14);
    album.tracks.forEach((track, index) => {
      assert.ok(hasSongAtlas(album.id, track));
      const { page, facing, chapter, related, liner } = atlasSpread(album.id, track);
      assert.equal(page.index, index);
      assert.equal(facing.index, index);
      assert.notEqual(facing.album, album);
      assert.equal(atlasSpread(facing.album.id, facing.track).facing, page);
      assert.equal(chapter, undefined);
      assert.equal(liner, undefined);
      assert.deepEqual(related, []);
    });
  }
  assert.equal(atlasSpread('6', 'エルマ').facing.track, 'エイミー');
  assert.equal(atlasSpread('2', 'エルマ'), null);
  assert.equal(hasSongAtlas('6', '藍二乗 (LIVE)'), false);
  assert.equal(hasSongAtlas('15', '盗作'), true);
  assert.equal(hasSongAtlas('unknown', '盗作'), false);
  assert.equal(values.size, 0);
});

test('换页不能解锁章节，已解锁的章节沿用已有故事、来源和关联曲，重置后重新隐藏', context => {
  const values = storage(context);
  applyStoryDiscovery('ヨルシカ - エルマ');
  const before = values.get(STORY_UNLOCK_STORAGE_KEY);
  const { chapter, related } = atlasSpread('6', 'エルマ');
  assert.equal(chapter.key, 'amy-journey');
  assert.ok(chapter.sources.some(source => source.url.includes('universal-music.co.jp')));
  assert.deepEqual(related.map(item => item.track), ['5/6']);
  assert.equal(atlasSpread('6', 'だから僕は音楽を辞めた').chapter, undefined);
  assert.equal(related.every(item => item.chapterKey === chapter.key && item.track !== 'エルマ'), true);
  assert.equal(atlasSpread('2', 'エイミー').chapter, undefined);
  assert.equal(values.get(STORY_UNLOCK_STORAGE_KEY), before);
  resetStoryUnlockState();
  assert.equal(atlasSpread('6', 'エルマ').chapter, undefined);
});

test('侧栏初次打开从第一封信开始，识别到播放中的歌曲时直达对应页', context => {
  const values = storage(context);
  const audio = { kind: 'audio', id: 'id', name: 'ヨルシカ - 憂一乗' };
  assert.equal(atlasStart(null, []).track, '8/31');
  assert.equal(atlasStart(audio, []).album.id, '2');
  assert.equal(atlasStart(audio, []).track, '憂一乗');
  assert.equal(atlasStart({ ...audio, kind: 'mv' }, []).track, '8/31');
  assert.equal(values.size, 0);
});

test('各节正文和标题在打开图录时使用当前界面语言，唱片名保持原文', async context => {
  const values = storage(context);
  const { sections } = await import('../dist/browser/desktop/story/story-volumes.js');
  const { chapters } = await import('../dist/browser/desktop/story/story-timeline.js');
  assert.equal(chapters.filter(c => c.id === '6' || c.id === '2').length, 11);
  assert.equal(chapters.length, 39);
  for (const [index, locale] of ['zh-CN', 'ja', 'en'].entries()) {
    values.set('desktop-language', locale);
    for (const { key, id, label, title, text, more } of chapters) {
      const part = sections.find(s => s.key === key);
      assert.equal(title, part.title[index]);
      assert.equal(text, part.text[index]);
      assert.equal(more, part.more[index]);
      assert.ok(more.trim() && more !== text);
      assert.equal(new Set(part.more).size, 3);
      assert.ok(title.trim() && text.trim());
      assert.equal(new Set(part.text).size, 3);
      assert.equal(CHAPTER_TITLES[key], part.title[0]);
      assert.ok(label.startsWith(releases.find(r => r.id === id).name));
    }
  }
});

test('每首曲目按已有听歌进度显示，未解锁的同序曲不暴露其他章节', context => {
  storage(context);
  const keys = new Set();
  for (const album of releases.filter(row => ['6', '2'].includes(row.id))) {
    for (const track of album.tracks) {
      resetStoryUnlockState();
      assert.equal(atlasSpread(album.id, track).chapter, undefined);
      applyStoryDiscovery(track, new Date(), album.id);
      const { chapter, unlocked, facing, liner } = atlasSpread(album.id, track);
      assert.ok(liner?.trim());
      assert.equal(chapter.id, album.id);
      assert.ok(unlocked.unlockedAt);
      assert.ok(chapter.sources.length > 0);
      keys.add(chapter.key);
      assert.equal(atlasSpread(facing.album.id, facing.track).chapter, undefined);
    }
  }
  assert.equal(keys.size, 11);
});

test('正在播放入口尊重歌手、版本、排除和手动归类，不能从裸曲名推断', context => {
  const values = storage(context);
  const item = { id: 'local', kind: 'audio', name: 'ヨルシカ - 藍二乗' };
  const assigned = (releaseId, track) => [{ releaseId, track, mediaId: item.id }];
  assert.equal(playingAtlas(item, []).track, '藍二乗');
  assert.equal(playingAtlas({ ...item, name: '夜鹿 - 蓝二乘' }, []).track, '藍二乗');
  assert.equal(playingAtlas({ ...item, name: 'ヨルシカ - 8I31' }, []), undefined);
  assert.equal(playingAtlas({ ...item, routing: {
    title: '8I31', artist: 'ヨルシカ', album: 'だから僕は音楽を辞めた',
  } }, []).track, '8/31');
  for (const name of ['Other Artist - 藍二乗', '藍二乗', 'ヨルシカ - 藍二乗 (LIVE)', 'ヨルシカ - 藍二乗 Remix']) {
    assert.equal(playingAtlas({ ...item, name }, []), undefined);
  }
  assert.equal(playingAtlas({ ...item, kind: 'mv' }, []), undefined);
  const routing = { title: '憂一乗', artist: 'Yorushika', album: 'エルマ' };
  assert.equal(playingAtlas({ ...item, routing }, []).track, '憂一乗');
  assert.equal(playingAtlas({ ...item, routing: { ...routing, album: 'Other' } }, []), undefined);
  assert.equal(playingAtlas(item, assigned('15', '盗作')), atlasSpread('15', '盗作').page);
  assert.equal(playingAtlas(item, assigned('15', '藍二乗')), undefined);
  assert.equal(playingAtlas(item, assigned('2', 'エイミー')).track, 'エイミー');
  values.set('catalog-excluded-matches', JSON.stringify([JSON.stringify([item.id, '6', '藍二乗'])]));
  assert.equal(playingAtlas(item, []), undefined);
  assert.equal(playingAtlas(item, assigned('6', '藍二乗')), undefined);
});

test('直接播放只接受唯一可用的本地音频，多个版本、排除项与错配须回专辑核对', context => {
  const values = storage(context);
  const audio = { id: 'a', kind: 'audio', missing: false, name: 'ヨルシカ - 藍二乗', url: 'local-media://library/a' };
  const copy = { ...audio, id: 'b', url: 'local-media://library/b' };
  const page = atlasSpread('6', '藍二乗').page;
  assert.equal(atlasAudio([audio], []).get(page), audio);
  assert.equal(atlasAudio([audio, copy], []).get(page), null);
  assert.equal(atlasAudio([audio, { ...copy, missing: true }], []).get(page), audio);
  for (const bad of [{ kind: 'mv' }, { missing: true }, { url: 'https://example.invalid' },
    { name: 'Other - 藍二乗' }, { name: 'ヨルシカ - 藍二乗 (Live)' }]) {
    assert.equal(atlasAudio([{ ...audio, ...bad }], []).get(page), undefined);
  }
  const manual = [{ mediaId: 'a', releaseId: '6', track: '藍二乗' }];
  assert.equal(atlasAudio([{ ...audio, name: 'ヨルシカ - 憂一乗' }], manual).get(page), null);
  values.set('catalog-excluded-matches', JSON.stringify([JSON.stringify(['a', '6', '藍二乗'])]));
  assert.equal(atlasAudio([audio], []).get(page), undefined);
});

test('图录内播放同曲只切换暂停，切歌不丢失队列或重复插入', () => {
  const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' };
  const calls = [];
  const player = { current: a, queue: [a, c], toggle: () => calls.push('toggle'),
    play: (item, queue) => calls.push([item, queue]) };
  listenInAtlas(player, a);
  listenInAtlas(player, b);
  listenInAtlas(player, c);
  assert.deepEqual(calls, ['toggle', [b, [a, b, c]], [c, [a, c]]]);
  assert.deepEqual(player.queue, [a, c]);
});

test('图录的插画随曲序切换，图案不依赖专辑缓存或网络', () => {
  const images = new Set();
  for (const diary of [true, false]) {
    for (let number = 1; number <= 14; number++) {
      const svg = printMarkup(number, diary);
      assert.match(svg, /<svg .*<\/svg>/s);
      assert.doesNotMatch(svg, /<image|<script|undefined|NaN|href=/);
      assert.notEqual(printMarkup(number, diary, true), svg);
      images.add(svg.replaceAll(/print-[ae]\d+/g, 'print'));
    }
  }
  assert.equal(images.size, 28);
  for (const n of [0, 1.5, 15]) assert.equal(printMarkup(n, false), '');
});

test('图录、时间线、缩略图和放大视图共用本地画稿，备用 SVG 引用互不干扰', context => {
  const prior = globalThis.document;
  context.after(() => {
    if (prior) globalThis.document = prior;
    else delete globalThis.document;
  });
  let pending, loaded;
  globalThis.document = {
    createElement(tag) {
      if (tag === 'img') return pending = {};
      return {
        setAttribute() {}, append() {}, classList: { add() {} },
        querySelector: selector => selector === 'svg' ? { replaceWith: img => { loaded = img; } } : null,
      };
    },
  };
  const images = new Set();
  const ids = new Set();
  const art = new Set();
  for (const { album, index, track, chapterKey } of exhibition()) {
    let file;
    for (const layer of ['page', 'scene', 'stop', 'zoom']) {
      pending = loaded = undefined;
      const { innerHTML: svg } = atlasPlate(album, index, layer);
      if (!chapterKey || track === '晴る') {
        assert.ok(pending, track);
        assert.match(pending.src, /^story\/art\/[a-z0-9-]+\.webp$/);
        file ??= pending.src;
        assert.equal(pending.src, file, track);
        assert.equal(loaded, undefined);
        pending.onload();
        assert.equal(loaded, pending);
      } else {
        assert.equal(pending, undefined, track);
      }
      assert.match(svg, /<svg .*<\/svg>/s, track);
      assert.doesNotMatch(svg, /<image|<script|undefined|NaN|href=/, track);
      for (const [, id] of svg.matchAll(/ id="([^"]+)"/g)) {
        assert.ok(!ids.has(id), id);
        ids.add(id);
      }
      for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) {
        assert.ok(svg.includes('id="' + id + '"'), track);
      }
      if (layer === 'page') images.add(svg.replaceAll(/ id="[^"]+"|url\(#[^)]+\)/g, ''));
    }
    if (file) {
      const data = readFileSync(new URL('../src/desktop/' + file, import.meta.url));
      assert.equal(data.toString('ascii', 8, 12), 'WEBP');
      art.add(createHash('sha256').update(data).digest('hex'));
    }
  }
  assert.equal(art.size, 67);
  assert.equal(images.size, exhibition().length);
});

test('同一章里关联到别的歌或现场版时，保留图录定位但收起直播放入口', context => {
  storage(context);
  const manual = [{ mediaId: 'a', releaseId: '6', track: '藍二乗' }];
  const page = atlasSpread('6', '藍二乗').page;
  for (const name of ['ヨルシカ - 8/31', 'ヨルシカ - 藍二乗 (Live)', 'Other - 藍二乗']) {
    const audio = { id: 'a', kind: 'audio', missing: false, name, url: 'local-media://library/a' };
    assert.equal(playingAtlas(audio, manual), page);
    assert.equal(atlasAudio([audio], manual).get(page), null);
  }
});

test('图录涵盖全部发行，时间线只收十一张唱片的39 节，翻页不改变解锁进度', async context => {
  const values = storage(context);
  const { storyStops } = await import('../dist/browser/desktop/story/story-timeline.js');
  const pages = exhibition();
  const stories = pages.filter(page => page.chapterKey);
  const appendix = pages.filter(page => page.chapterKey === undefined);
  assert.equal(pages.length, 220);
  assert.equal(stories.length, 154);
  assert.equal(appendix.length, 66);
  assert.equal(new Set(stories.map(page => page.album.id)).size, 11);
  for (const page of pages) {
    assert.ok(hasSongAtlas(page.album.id, page.track), page.track);
    const spread = atlasSpread(page.album.id, page.track);
    assert.equal(spread.page, page);
    assert.equal(spread.liner, undefined);
    if (!['6', '2'].includes(page.album.id)) assert.equal(spread.facing, undefined);
  }
  const stops = storyStops(pages, appendix[0]);
  assert.equal(stops.length, 39);
  assert.equal(new Set(stops.map(stop => stop.chapter.key)).size, 39);
  assert.equal(stops.flatMap(stop => stop.songs).length, stories.length);
  for (const { chapter, songs, scene } of stops) {
    assert.ok(songs.includes(scene), chapter.key);
    assert.ok(chapter.sources.length > 0, chapter.key);
    assert.ok(songs.every(page => page.chapterKey === chapter.key && page.album.id === chapter.id));
  }
  for (const page of stories) {
    const here = storyStops(pages, page).find(stop => stop.chapter.key === page.chapterKey);
    assert.equal(here.scene, page, page.track);
  }
  assert.equal(values.has(STORY_UNLOCK_STORAGE_KEY), false);
});

test('按发行逐曲解锁只点亮本章和对应短注，别册曲目不产生故事进度', context => {
  storage(context);
  const now = new Date();
  for (const { album, track, chapterKey } of exhibition()) {
    resetStoryUnlockState();
    assert.equal(atlasSpread(album.id, track).chapter, undefined);
    const event = applyStoryDiscovery(track, now, album.id);
    const { chapter, liner } = atlasSpread(album.id, track);
    if (!chapterKey) {
      assert.equal(event, null, track);
      assert.equal(chapter, undefined);
      continue;
    }
    assert.deepEqual(event?.newChapters, [chapterKey], track);
    assert.equal(chapter?.key, chapterKey, track);
    assert.ok(liner?.trim(), track);
  }
});

test('新增九张唱片逐曲提供简繁中、日、英短注，越界不会串到其他曲目', context => {
  const values = storage(context);
  const newer = exhibition().filter(p => p.chapterKey && !['6', '2'].includes(p.album.id));
  assert.equal(newer.length, 126);
  const simplified = newer.map(({ album, index }) => atlasNote(album.id, index));
  for (const locale of ['zh-CN', 'zh-TW', 'ja', 'en']) {
    values.set('desktop-language', locale);
    const notes = newer.map(({ album, index }) => atlasNote(album.id, index));
    assert.ok(notes.every(note => note.trim()), locale);
    assert.equal(new Set(notes).size, newer.length, locale);
    if (locale === 'zh-TW') assert.notDeepEqual(notes, simplified);
    if (locale === 'en' || locale === 'ja') {
      assert.ok(notes.every((note, index) => note !== simplified[index]), locale);
    }
  }
  for (const album of new Set(newer.map(page => page.album))) {
    assert.equal(atlasNote(album.id, -1), '');
    assert.equal(atlasNote(album.id, album.tracks.length), '');
  }
});

test('同名录音须有专辑或手动归类才可定位，解锁一张不会串到另一张', context => {
  storage(context);
  for (const [track, artist, ids] of [
    ['爆弾魔', 'ヨルシカ', ['7', '15']],
    ['ヒッチコック', 'ヨルシカ', ['7', '70']],
    ['靴の花火', 'ヨルシカ', ['8', '30']],
    ['透明エレジー', 'n-buna', ['11', '10']],
    ['ウミユリ海底譚', 'n-buna', ['11', '10']],
  ]) {
    const item = { id: 'song', kind: 'audio', name: artist + ' - ' + track, url: 'local-media://library/song' };
    resetStoryUnlockState();
    assert.equal(playingAtlas(item, []), undefined, track);
    assert.equal(applyStoryDiscovery(track), null, track);
    assert.equal(applyStoryDiscovery(item.name), null, track);
    for (const releaseId of ids) {
      resetStoryUnlockState();
      const { page } = atlasSpread(releaseId, track);
      const routing = { title: track, artist, album: page.album.album ?? page.album.name };
      assert.equal(playingAtlas({ ...item, routing }, []), page);
      const assigned = [{ mediaId: item.id, releaseId, track }];
      assert.equal(playingAtlas(item, assigned), page);
      assert.equal(atlasAudio([item], assigned).get(page), item);
      assert.equal(applyStoryDiscovery(track, new Date(), releaseId).chapter, page.chapterKey);
      const other = ids.find(id => id !== releaseId);
      assert.equal(atlasSpread(other, track).chapter, undefined);
      const conflict = [{ mediaId: item.id, releaseId: other, track }];
      const otherPage = atlasSpread(other, track).page;
      assert.equal(atlasAudio([{ ...item, routing }], conflict).get(otherPage), null);
    }
  }
});

test('别册中跨分类重复收录的同一录音，只有明确归类后才选中相应页', context => {
  storage(context);
  for (const [title, artist] of [['B∀LK', 'SawanoHiroyuki[nZk]'], ['Silence', 'n-buna']]) {
    const item = { id: 'a', kind: 'audio', name: title, routing: { title, artist, album: title } };
    const twins = exhibition().filter(page => page.track === title);
    assert.equal(twins.length, 2);
    assert.equal(playingAtlas(item, []), undefined);
    for (const page of twins) {
      const assigned = [{ mediaId: item.id, releaseId: page.album.id, track: title }];
      assert.equal(playingAtlas(item, assigned), page);
      assert.equal(page.chapterKey, undefined);
    }
  }
});

test('时间线只提示首次可读的篇章，不会因空特典重复弹出或覆盖旧记录', async context => {
  const values = storage(context);
  const { showStoryKeepsakeToast, loadStoryUnlockState } = await import('../dist/browser/desktop/story/story-unlock.js');
  const legacy = { march14: { songTitle: '森の教会', unlockedAt: '2025.01.01' } };
  values.set(STORY_UNLOCK_STORAGE_KEY, JSON.stringify({ chapters: {}, keepsakes: legacy }));
  const first = applyStoryDiscovery('ヨルシカ - 8/31');
  assert.deepEqual(first.newKeepsakes, []);
  assert.equal(applyStoryDiscovery('ヨルシカ - 藍二乗'), null);
  assert.deepEqual(loadStoryUnlockState().keepsakes, legacy);
  let toast;
  const original = globalThis.document;
  context.after(() => {
    if (original) globalThis.document = original;
    else delete globalThis.document;
  });
  globalThis.document = {
    body: { append(el) { toast = el; } }, querySelector() { return null; },
    createElement() { return { append(...nodes) { this.textContent = nodes.map(n => n.textContent).join(' '); } }; },
  };
  let opened;
  const onOpen = location => { opened = location; };
  showStoryKeepsakeToast({ ...first, newChapters: [], newKeepsakes: ['ainijou'] }, onOpen);
  assert.equal(toast, undefined);
  showStoryKeepsakeToast(first, onOpen);
  assert.match(toast.textContent, /寄给艾尔玛的木箱/);
  assert.doesNotMatch(toast.textContent, /特典|照片|手稿/);
  toast.onclick();
  assert.deepEqual(opened, { chapter: 'prologue', songTitle: '8/31' });
  assert.equal(loadStoryUnlockState().chapters.prologue.songTitle, '8/31');
});

test('本地裸曲名不能独自触发解锁，手动归类仍须与文件中的署名和版本一致', context => {
  const values = storage(context);
  const item = { id: 'a', kind: 'audio', name: '02 藍二乗.flac', url: 'local-media://library/a' };
  const manual = [{ mediaId: 'a', releaseId: '6', track: '藍二乗' }];
  const page = atlasSpread('6', '藍二乗').page;
  for (const routing of [undefined, { artist: ' ', title: '藍二乗' }, { artist: '—', title: '藍二乗' }]) {
    const clip = { ...item, routing };
    assert.equal(listeningPage(clip, []), undefined);
    assert.equal(playingAtlas(clip, []), undefined);
    assert.equal(atlasAudio([clip], []).size, 0);
  }
  assert.equal(applyStoryDiscovery(item.name), null);
  assert.equal(values.size, 0);
  assert.equal(listeningPage(item, manual), page);
  assert.equal(atlasAudio([item], manual).get(page), item);
  assert.equal(listeningPage({ ...item, name: '夜鹿 - 蓝二乘.flac' }, []), page);
  for (const name of ['別人 - 藍二乗', '藍二乗 (Live)', 'ヨルシカ - 憂一乗']) {
    assert.equal(listeningPage({ ...item, name }, manual), undefined);
  }
  assert.equal(listeningPage({ ...item, missing: true }, manual), undefined);
  values.set('catalog-excluded-matches', JSON.stringify([JSON.stringify(['a', '6', '藍二乗'])]));
  assert.equal(listeningPage(item, manual), undefined);
});

test('逐页预览只读，退出后仍按原来的听歌记录显示', context => {
  const state = storage(context);
  const pages = exhibition();
  for (const { album, track, chapterKey } of pages) {
    const preview = atlasSpread(album.id, track, true);
    assert.equal(preview.chapter?.key, chapterKey);
    if (chapterKey) assert.ok(preview.liner?.trim(), track);
    assert.equal(preview.unlocked, undefined);
    assert.equal(atlasSpread(album.id, track).chapter, undefined);
  }
  assert.equal(state.has(STORY_UNLOCK_STORAGE_KEY), false);
});

test('每节有唱片封面和出处，原 18 组资料保留对应的跨章关系', async () => {
  const { readFileSync } = await import('node:fs');
  const { chapters } = await import('../dist/browser/desktop/story/story-timeline.js');
  const { connections } = await import('../dist/browser/desktop/story/story-interviews.js');
  const { accounts, sources } = await import('../dist/browser/desktop/story/story-library.js');
  const { verifiedReleaseCovers } = await import('../dist/browser/desktop/catalog/verified-release-covers.js');
  const main = readFileSync(new URL('../src/main/main.cjs', import.meta.url), 'utf8');
  const allowed = main.split("ipcMain.handle('story:source'")[1].split('ipcMain.handle(')[0];
  const ids = new Set(chapters.map(c => c.key));
  const art = new Set();
  for (const { key, id, source, sources: links } of chapters) {
    assert.ok(accounts[source]?.trim());
    assert.ok(exhibition().some(p => p.chapterKey === key && p.album.id === id));
    const cover = new URL(verifiedReleaseCovers[id]);
    assert.equal(cover.protocol, 'https:');
    art.add(cover.href);
    assert.ok(connections.some(r => chapters.find(c => c.key === r.from)?.source === source), source);
    for (const { url } of [...links, ...sources[source]]) {
      assert.equal(new URL(url).protocol, 'https:');
      assert.ok(allowed.includes("'" + url + "'"), url);
    }
  }
  assert.equal(art.size, 11);
  for (const { from, to, kind, note } of connections) {
    assert.ok(ids.has(from) && ids.has(to) && from !== to && kind && note);
  }
});

test('别册在时间线上只插入当前发行，曲目和日期不串，进度仍按39 节计算', async context => {
  const values = storage(context);
  const { timelineEntries } = await import('../dist/browser/desktop/story/story-timeline.js');
  const { verifiedReleaseCovers } = await import('../dist/browser/desktop/catalog/verified-release-covers.js');
  const pages = exhibition();
  for (const origin of pages) {
    const entries = timelineEntries(pages, origin);
    const date = entries.map(e => e.scene.album.date);
    assert.deepEqual(date, [...date].sort());
    assert.equal(entries.filter(e => e.chapter.key !== 'appendix').length, 39);
    assert.equal(entries.length, origin.chapterKey ? 39 : 40);
    const entry = entries.find(e => e.chapter.key === (origin.chapterKey ?? 'appendix'));
    assert.equal(entry.scene, origin);
    assert.equal(entry.chapter.id, origin.album.id);
    assert.ok(entry.songs.every(p => p.album.id === origin.album.id));
    assert.equal(Boolean(verifiedReleaseCovers[origin.album.id]), origin.album.id !== 'collab-n-suisogaku');
  }
  assert.equal(values.has(STORY_UNLOCK_STORAGE_KEY), false);
});


test('别册中每个收录位置在四种界面语言下均能阅读短注', context => {
  const state = storage(context);
  const entries = exhibition().filter(p => !p.chapterKey);
  for (const lang of ['zh-CN', 'zh-TW', 'ja', 'en']) {
    state.set('desktop-language', lang);
    for (const { album, index } of entries) {
      const line = atlasNote(album.id, index);
      assert.ok(line.trim(), album.id + ' ' + lang);
      assert.equal(atlasNote(album.id, album.tracks.length), '');
    }
    assert.equal(atlasNote('collab-s-balk', 0), atlasNote('collab-n-balk', 0));
    assert.equal(atlasNote('nbuna-Silence feat. Sarah Furukawa', 0), atlasNote('collab-n-Silence feat. Sarah Furukawa', 0));
  }
});

test('每个资料入口都有本地化标题和三段离线摘记，阅读不产生听歌进度', context => {
  const values = storage(context);
  const urls = new Set(Object.values(sources).flat().map(source => source.url));
  assert.equal(urls.size, 22);
  for (const url of urls) {
    const titles = new Set();
    for (const locale of ['zh-CN', 'zh-TW', 'ja', 'en']) {
      values.set('desktop-language', locale);
      const lines = readingFor(url);
      assert.equal(lines?.length, 4, url);
      assert.ok(lines.every(text => text.trim().length > 0), url);
      titles.add(lines[0]);
    }
    assert.ok(titles.size >= 3, url);
  }
  assert.equal(readingFor('https://example.invalid/'), undefined);
  assert.equal(readingFor('toString'), undefined);
  assert.deepEqual([...values.keys()], ['desktop-language']);
});

test('每个曲目位置均有三语依据，外部链接仅接受逐曲登记的完整 HTTPS 地址', context => {
  const values = storage(context);
  for (const {album, index, track} of exhibition()) {
    const ref = trackReferences(album.id, index);
    assert.ok(ref && isTrackReference(ref.source), track);
    const links = [ref.source];
    if (ref.live) links.push(ref.live.url);
    if (ref.image) {
      assert.notEqual(ref.image, ref.source);
      links.push(ref.image);
    }
    for (const link of links) {
      assert.equal(new URL(link).protocol, 'https:');
      assert.equal(isTrackReference(link), true);
      assert.equal(isTrackReference(link + '#unlisted'), false);
    }
    for (const lang of ['zh-CN', 'zh-TW', 'ja', 'en']) {
      values.set('desktop-language', lang);
      assert.ok(atlasNote(album.id, index).trim(), track + lang);
    }
    assert.equal(trackReferences(album.id, album.tracks.length), undefined);
  }
  for (const url of [null, {}, 'file:///tmp/test', 'https://yorushika.com/unlisted', 'javascript:alert(1)']) {
    assert.equal(isTrackReference(url), false);
  }
  assert.equal(trackReferences('__proto__', 0), undefined);
  assert.equal(trackReferences('70', -1), undefined);
});

test('区分单曲与专辑故事，正文不补写望远镜、地球或电影中的永生', context => {
  const values = storage(context);
  values.set('desktop-language','zh-CN');
  const mars = exhibition().find(p => p.track === '火星人' && p.album.id === '70');
  assert.equal(trackReferences(mars.album.id, mars.index).source, 'https://shoshimin-anime.com/news/index00950000.html');
  const line = atlasNote('70', mars.index);
  assert.match(line, /萩原朔太郎.*猫/);
  assert.doesNotMatch(line, /望远镜|地球|老师/);
  assert.match(atlasNote('15', 5), /不断有人死去/);
  assert.notEqual(atlasNote('6',1),atlasNote('2',1));
  assert.match(trackReferences('30', 16).image, /ototoy/);
});

test('图录的 YouTube 画面与向日葵各有对应的 B 站转载，只允许登记的完整地址', () => {
  const originals = [sunflowerVideo];
  for (const { album, index } of exhibition()) {
    const { image, source } = trackReferences(album.id, index);
    for (const url of [source, image]) {
      if (url?.startsWith('https://www.youtube.com/')) originals.push(url);
      else if (url) assert.equal(bilibiliRepost(url), undefined);
    }
  }
  const expected = new Map([
    ['qdTknzp6oPg', 'BV1mV4y197cL'], // 冬のおくりもの, 12:38
    ['POCs38Rputs', 'BV12s411r7b5'],
    ['wPG94NfY6GI', 'BV1Av4y1L77T'],
    ['UtxNReo-K-I', 'BV1eE41197wf'],
    ['XNnyJ7sYVfE', 'BV1sts6eVEHd'],
    ['sh-_Arc_Rh0', 'BV1uW33zdEps'],
  ]);
  assert.equal(new Set(originals).size, expected.size);
  for (const original of originals) {
    const bv = expected.get(new URL(original).searchParams.get('v'));
    assert.ok(bv, original);
    const repost = bilibiliRepost(original);
    assert.equal(repost, 'https://www.bilibili.com/video/' + bv + '/');
    assert.ok(isTrackReference(original) && isTrackReference(repost));
    assert.equal(bilibiliRepost(original + '&list=other'), undefined);
    assert.equal(isTrackReference(repost + '?p=2'), false);
    assert.equal(isTrackReference(repost.replace('https:', 'http:')), false);
  }
  assert.equal(isTrackReference('https://www.bilibili.com/video/BV1xx411c7mD/'), false);
});

test('图录保留官网曲名，兼容画集和数字发行的写法', () => {
  assert.equal(uniqueEdition({ title: '第二夜' })?.track, '第ニ夜');
  assert.equal(uniqueEdition({ title: '始発とカフカ' })?.track, '始発カフカ');
});

test('故事关系和资料区在日英文界面都有对应译文', async context => {
  const values = storage(context);
  const { t } = await import('../dist/browser/desktop/localization/i18n.js');
  const { connections } = await import('../dist/browser/desktop/story/story-interviews.js');
  const { accounts } = await import('../dist/browser/desktop/story/story-library.js');
  const strings = [
    ...Object.values(accounts),
    ...connections.flatMap(({ kind, note }) => [kind, note]),
    '本曲出处', '画面参考', '专辑资料', '本地补充资料', '本地资料，未经图录核实',
  ];
  for (const locale of ['ja', 'en']) {
    values.set('desktop-language', locale);
    for (const copy of strings) assert.notEqual(t(copy), copy, copy);
  }
});

test('演出图像逐曲标注场次，原作依据和不同版本互不覆盖', () => {
  const pages = exhibition().map(({ album, index, track }) => ({ track, ref: trackReferences(album.id, index) }));
  const staged = pages.filter(({ ref }) => ref.live);
  assert.equal(staged.length, 14);
  for (const { ref } of staged) {
    assert.notEqual(ref.live.url, ref.source);
    assert.match(ref.live.show, / · 202[24]$/);
    assert.ok(isTrackReference(ref.live.url));
  }
  const show = title => pages.find(p => p.track === title).ref.live?.show;
  assert.equal(show('雨とカプチーノ'), '月と猫のダンス · 2024');
  assert.equal(show('憂一乗'), '月光 再演 · 2022');
  assert.equal(show('春泥棒'), '前世 · 2024');
  assert.equal(show('ルバート'), '前世 · 2024');
  assert.equal(show('前世'), undefined);
  assert.match(trackReferences('7', 0).image, /fanplus/);
  assert.equal(show('火星人'), undefined);
  assert.equal(show('第五夜'), undefined);
});

test('联动按发行和曲序登记，区分片头、片尾、插曲、电影版和重混版', async context => {
  storage(context);
  const { tieIns } = await import('../dist/browser/desktop/story/tie-ins.js');
  const pages = exhibition();
  const matches = pages.filter(p => trackReferences(p.album.id, p.index)?.tieIn);
  assert.equal(matches.length, Object.keys(tieIns).length);
  assert.equal(matches.length, 61);
  for (const { album, index, track } of matches) {
    const [zh, ja, en, url] = trackReferences(album.id, index).tieIn;
    assert.ok([zh, ja, en].every(text => text.trim()), track);
    assert.ok(isTrackReference(url), track);
    assert.equal(isTrackReference(url + '?edit'), false);
  }
  const use = title => {
    const { album, index } = pages.find(page => page.track === title);
    return trackReferences(album.id, index).tieIn?.[0];
  };
  assert.match(use('晴る'), /第 1 季后半.*OP/);
  assert.match(use('火星人'), /小市民シリーズ.*第 2 季.*OP/);
  assert.match(use('アポリア'), /ED1/);
  assert.match(use('へび'), /ED2/);
  assert.match(use('斜陽'), /TV 动画.*OP/);
  assert.match(use('茜'), /动画电影.*主题曲/);
  assert.match(use('夜行'), /插曲/);
  assert.match(use('嘘月'), /片尾曲/);
  assert.match(use('花に亡霊'), /主题曲/);
  assert.match(use('プレイシック'), /海へ/);
  assert.equal(use('海へ'), undefined);
  const remix = trackReferences('collab-n-unravel', 0).tieIn[0];
  assert.match(remix, /展/);
  assert.doesNotMatch(remix, /OP|片头/);
});

test('图录可反查联动作品，作品名不会用于自动匹配音源，繁中保留日文原题', async context => {
  const values = storage(context);
  const { tieInSearchKeys } = await import('../dist/browser/desktop/story/atlas-directory.js');
  const { atlasTranslate, atlasText } = await import('../dist/browser/desktop/story/atlas-text.js');
  const find = key => exhibition().filter(p => tieInSearchKeys(p.album.id, p.index)
    .some(alias => alias.includes(key))).map(p => p.track);
  assert.deepEqual(find('我心危').sort(), ['斜陽', '茜'].sort());
  assert.deepEqual(find('芙莉莲'), ['晴る']);
  assert.deepEqual(find('frieren'), ['晴る']);
  assert.deepEqual(find('小市民'), ['火星人']);
  assert.equal(uniqueEdition({ title: '葬送的芙莉莲' }), undefined);
  values.set('desktop-language', 'zh-TW');
  assert.deepEqual(find('芙莉蓮'), ['晴る']);
  assert.equal(atlasTranslate('请听《声》和《二人称》'), '請聽《声》和《二人称》');
  assert.equal(atlasText('动画《薬屋のひとりごと》片头曲', true), '動畫《薬屋のひとりごと》片頭曲');
});

test('11 张唱片组成 9 个按发行日期排列的入口，每首歌恰好属于一节，别册不能拆散双专辑', async context => {
  const values = storage(context);
  const { series, sections, chapterForTrack } = await import('../dist/browser/desktop/story/story-volumes.js');
  const { storyArcs, timelineEntries } = await import('../dist/browser/desktop/story/story-timeline.js');
  const pages = exhibition();
  const ids = [['11'], ['10'], ['9'], ['8'], ['7'], ['6','2'], ['15','18'], ['30'], ['70']];
  assert.deepEqual(series.map(group => group.map(v => v.id)), ids);
  assert.equal(new Set(sections.map(s => s.source)).size, 18);
  for (const volume of series.flat()) {
    const album = releases.find(r => r.id === volume.id);
    assert.deepEqual(volume.sections.flatMap(p => p.tracks).sort((a,b) => a-b), album.tracks.map((_,i) => i+1));
    for (const part of volume.sections) {
      assert.ok(part.tracks.includes(part.cover), part.key);
      assert.equal(chapterForTrack(volume.id, part.cover), part.key);
    }
  }
  for (const origin of pages) {
    const arcs = storyArcs(timelineEntries(pages, origin));
    assert.equal(arcs.length, origin.chapterKey ? 9 : 10);
    const dates = arcs.map(a => a.albums[0].date);
    assert.deepEqual(dates, [...dates].sort());
    const albums = arcs.filter(a => a.entries[0].chapter.key !== 'appendix');
    assert.deepEqual(albums.map(a => a.albums.map(r => r.id)), ids);
    assert.deepEqual(albums.map(a => a.entries.length), [1,1,1,3,3,11,8,6,5]);
    assert.equal(arcs.flatMap(a => a.entries).filter(e => e.scene === origin).length, 1);
    assert.deepEqual(albums[5].entries.slice(5,7).map(e => e.chapter.key), ['amy-piano', 'elma-journey']);
    assert.deepEqual(albums[7].entries.map(e => e.chapter.heading), ['夏の肖像','夏の肖像','夏の肖像','踊る動物','踊る動物','踊る動物']);
  }
  assert.equal(values.has(STORY_UNLOCK_STORAGE_KEY), false);
});

test('旧版合章可继续读，日期只标在真正听过的那一节，预览和切换不重写进度', async context => {
  const values = storage(context);
  const { loadStoryUnlockState, countUnlockedStoryChapters } = await import('../dist/browser/desktop/story/story-unlock.js');
  const stamp = { songTitle: '火星人', unlockedAt: '2026.10.01' };
  const old = JSON.stringify({ chapters: { 'second-person': stamp }, keepsakes: {} });
  values.set(STORY_UNLOCK_STORAGE_KEY, old);
  assert.deepEqual(atlasSpread('70', '火星人').unlocked, stamp);
  assert.equal(atlasSpread('70', '海へ').chapter.key, 'second-person-sea');
  assert.equal(atlasSpread('70', 'ヒッチコック').unlocked, undefined);
  assert.equal(atlasSpread('7', 'ヒッチコック').chapter, undefined);
  assert.equal(countUnlockedStoryChapters(), 1);
  assert.equal(values.get(STORY_UNLOCK_STORAGE_KEY), old);
  assert.equal(applyStoryDiscovery('火星人', new Date(), '70'), null);
  assert.deepEqual(applyStoryDiscovery('晴る', new Date(), '70').newChapters, ['second-person-letter']);
  assert.deepEqual(loadStoryUnlockState().chapters['second-person-quotation'], stamp);
  assert.ok(atlasSpread('70', '海へ').chapter);
  assert.equal(countUnlockedStoryChapters(), 2);
  resetStoryUnlockState();
  applyStoryDiscovery('ヒッチコック', new Date(), '70');
  assert.equal(atlasSpread('70', '火星人').chapter, undefined);
  assert.equal(atlasSpread('70', '海へ').chapter, undefined);
  assert.equal(countUnlockedStoryChapters(), 1);
});

test('每一节单独列出原文出处，只有登记过的完整地址能打开', async () => {
  const { sectionReferences } = await import('../dist/browser/desktop/story/section-references.js');
  const { sections } = await import('../dist/browser/desktop/story/story-volumes.js');
  assert.deepEqual(Object.keys(sectionReferences).sort(), sections.map(s => s.key).sort());
  for (const refs of Object.values(sectionReferences)) {
    assert.ok(refs.length > 0);
    assert.equal(new Set(refs.map(ref => ref.url)).size, refs.length);
    for (const { label, url } of refs) {
      assert.ok(label.trim());
      assert.equal(isTrackReference(url), true);
      assert.equal(isTrackReference(url + '?redirect'), false);
      assert.equal(isTrackReference(url.replace('https:', 'http:')), false);
    }
  }
});

test('每一首旧存档里的实听曲目都能找到自己的分节，只有该节有拾得日期', async context => {
  const values = storage(context);
  const { loadStoryUnlockState, canReadChapter } = await import('../dist/browser/desktop/story/story-unlock.js');
  const { sections } = await import('../dist/browser/desktop/story/story-volumes.js');
  const pages = exhibition().filter(p => p.chapterKey);
  for (const page of pages) {
    const { source } = sections.find(s => s.key === page.chapterKey);
    const stamp = { unlockedAt: '2026.11.28', songTitle: page.track };
    values.set(STORY_UNLOCK_STORAGE_KEY, JSON.stringify({ chapters: { [source]: stamp } }));
    const state = loadStoryUnlockState();
    assert.deepEqual(state.chapters, { [page.chapterKey]: stamp }, page.track);
    for (const part of sections) assert.equal(canReadChapter(state, part.key), source === part.source, page.track);
  }
});

test('连读可跨双专辑，遇未解锁章节停下，别册不加入故事，预览不写回', async context => {
  const values = storage(context);
  const { storyArcs, timelineEntries, readingRun } = await import('../dist/browser/desktop/story/story-timeline.js');
  const pages = exhibition();
  const arcs = storyArcs(timelineEntries(pages, pages.find(p => !p.chapterKey)));
  const { entries } = arcs.find(a => a.albums[0].id === '6');
  const state = { chapters: {}, keepsakes: {} };
  const unlocked = [3, 5, 6, 7, 9];
  for (const i of unlocked) state.chapters[entries[i].chapter.key] = { unlockedAt: '2026.12.14', songTitle: entries[i].scene.track };
  assert.equal(readingRun(entries, 4, state, false), undefined);
  for (const at of [5,6,7]) {
    const run = readingRun(entries, at, state, false);
    assert.equal(run.start, 5);
    assert.deepEqual(run.pages.map(p => p.key), ['amy-piano', 'elma-journey', 'elma-lake']);
  }
  assert.equal(readingRun(entries, 3, state, false).pages.length, 1);
  for (const arc of arcs) {
    const all = readingRun(arc.entries, 0, state, true);
    if (arc.entries[0].chapter.key === 'appendix') assert.equal(all, undefined);
    else assert.deepEqual(all.pages, arc.entries.map(e => e.chapter));
  }
  assert.equal(values.has(STORY_UNLOCK_STORAGE_KEY), false);
  assert.equal(Object.keys(state.chapters).length, unlocked.length);
});

test('繁中界面保留《幻燈》原章名，艾米和艾尔玛各节都能回到官方原件', async context => {
  const values = storage(context);
  values.set('desktop-language', 'zh-TW');
  const { chapters } = await import('../dist/browser/desktop/story/story-timeline.js');
  const { sectionReferences } = await import('../dist/browser/desktop/story/section-references.js');
  const { atlasText } = await import('../dist/browser/desktop/story/atlas-text.js');
  assert.equal(atlasText('第二章「踊る動物」以器乐曲为主。'), '第二章「踊る動物」以器樂曲為主。');
  assert.equal(chapters.find(c => c.key === 'animals').title, '踊る動物');
  assert.equal(chapters.find(c => c.key === 'portrait').title, '夏の肖像');
  assert.equal(chapters.find(c => c.key === 'second-person').title, '寫給老師');
  for (const { key, id } of chapters.filter(c => c.id === '6' || c.id === '2')) {
    const original = id === '6' ? 'moonlight' : 'elma';
    assert.equal(sectionReferences[key][0].url, 'https://yorushika.com/feature/' + original);
  }
});

test('曲名与出处指向同一首歌，画集和书信的延伸材料不互串', async () => {
  const { sectionReferences: refs } = await import('../dist/browser/desktop/story/section-references.js');
  const { connections } = await import('../dist/browser/desktop/story/story-interviews.js');
  for (const [from, to] of [['summer', 'encore-rebirth'], ['encore-rebirth', 'summer-promise']]) {
    assert.ok(connections.some(r => r.from === from && r.to === to));
    assert.ok(refs[from].some(r => r.url === 'https://music.fanplus.co.jp/liveReport/2021011653832584c.html'));
  }
  for (const [key, title, n] of [['creation', '春泥棒', 43], ['creation', '風を食む', 44], ['creation-moon', '嘘月', 45]]) {
    assert.equal(atlasSpread('18', title, true).chapter?.key, key);
    assert.equal(refs[key].find(r => r.label === title)?.url, 'https://yorushika.com/lyrics/detail/' + n + '/');
  }
  for (const key of ['animals', 'animals-studio', 'animals-lily']) {
    assert.ok(refs[key].some(r => r.url === 'https://diskgarage.com/digaonline/liverepo/199825'));
  }
  assert.ok(refs['second-person'].some(r => r.url === 'https://ototoy.jp/feature/2026030402/1'));
});

test('曲间呼应在同一故事内双向可达，只指向可读版本，每侧最多一条', async context => {
  const values = storage(context);
  const { echoes, songEchoes } = await import('../dist/browser/desktop/story/song-echoes.js');
  const { storyArcs, timelineEntries } = await import('../dist/browser/desktop/story/story-timeline.js');
  const pages = exhibition();
  const arcs = storyArcs(timelineEntries(pages, pages.find(p => p.chapterKey)));
  const id = p => p.album.id + ':' + (p.index + 1);
  const pairs = new Set();
  for (const locale of ['zh-CN', 'zh-TW', 'ja', 'en']) {
    values.set('desktop-language', locale);
    for (const arc of arcs) {
      const group = arc.entries.flatMap(e => e.songs);
      for (const here of group) {
        const links = songEchoes(here, group);
        assert.equal(new Set(links.map(e => e.forward)).size, links.length, here.track);
        for (const { target, source, label, forward, passage } of links) {
          assert.ok(label.trim() && passage.trim() && isTrackReference(source), here.track + source);
          assert.notEqual(target, here);
          assert.ok(songEchoes(target, group).some(e => e.target === here && e.forward !== forward));
          assert.deepEqual(songEchoes(here, [target]), []);
          assert.deepEqual(songEchoes(here, [here]), []);
          pairs.add(id(here) + '>' + id(target));
        }
      }
    }
  }
  assert.equal(pairs.size, echoes.length * 2);
  for (const expected of ['6:4>2:4','6:11>2:11','70:11>70:20','70:20>70:21','15:7>18:2','8:3>8:7']) {
    assert.ok(pairs.has(expected), expected);
  }
  assert.ok(!pairs.has('7:3>15:4'));
  assert.equal(trackReferences('15', 3).source, 'https://yorushika.com/lyrics/detail/34/');
  assert.equal(trackReferences('15', 10).source, 'https://yorushika.com/lyrics/detail/39/');
  assert.deepEqual([...values.keys()], ['desktop-language']);
});

test('向日葵是可搜索的独立插页，不虚构唱片或将下划线当作歌名', async () => {
  const { matchesSunflower } = await import('../dist/browser/desktop/story/atlas-sunflower.js');
  for (const input of ['向日葵', 'ひまわり', 'ヒマワリ', 'Sunflower', 'n-buna 向日葵', 'Himawari']) {
    assert.equal(matchesSunflower(input), true, input);
  }
  for (const input of ['_', '  ', '向日葵 ヨルシカ', '向日葵 LIVE']) assert.equal(matchesSunflower(input), false, input);
  assert.ok(!exhibition().some(p => p.track === '向日葵'));
  assert.equal(sunflowerVideo, 'https://www.youtube.com/watch?v=sh-_Arc_Rh0');
  assert.ok(isTrackReference(sunflowerVideo));
  assert.ok(!isTrackReference(sunflowerVideo + '&list=extra'));
  assert.ok(!isTrackReference(sunflowerVideo.replace('sh-_Arc_Rh0', 'unknown')));
});
