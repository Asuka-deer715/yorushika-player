import test from 'node:test';
import assert from 'node:assert/strict';
import {
  displayCatalogTitle, catalogTitleKey, localizedSongName, sameSongTitle,
} from '../dist/browser/shared/song-aliases.js';
import { buildAlbumQueue } from '../dist/browser/desktop/catalog/album-queue.js';
import { catalogMatches } from '../dist/browser/desktop/catalog/catalog-matching.js';
import {
  catalogEntry, matchesWords, searchCatalog, searchLocalSongs, searchWords,
} from '../dist/browser/desktop/search/catalog-index.js';
import { exhibition, findPage, uniqueEdition } from '../dist/browser/desktop/story/atlas-editions.js';

const ids = query => searchCatalog(query).map(hit => hit.page.album.id);
const audio = name => ({ id: name, kind: 'audio', name, url: 'local-media://test', missing: false });

test('图录与顶部搜索都能按正式显示名及收录专辑找到每首作品，保留同名曲的发行位置', () => {
  for (const page of exhibition()) {
    const { title, collection, keys } = catalogEntry(page);
    assert.ok(matchesWords(searchWords(title), keys), title);
    assert.ok(matchesWords(searchWords(collection), keys), collection);
    assert.ok(searchCatalog(title).some(hit => hit.page === page), title);
    assert.ok(ids(collection).includes(page.album.id), collection);
  }
  assert.deepEqual(ids('希区柯克').sort(), ['7', '70']);
  assert.equal(searchCatalog('芙莉莲')[0].heading, '晴る');
  assert.equal(searchCatalog('幻灯')[0].heading, '幻燈');
  assert.equal(searchCatalog('幻灯 第二夜')[0].heading, '第二夜');
  assert.equal(searchCatalog('星光 灯星')[0].heading, 'スターライト');
});

test('旧归类键和正式曲名双向定位，不改变路由、归类键或用户文件名', () => {
  for (const [id, artist, old, title] of [
    ['10', 'n-buna', '始発カフカ', '始発とカフカ'],
    ['30', 'ヨルシカ', '第ニ夜', '第二夜'],
    ['collab-s-toki', '下村陽子 × suis', '時をめくる指', '#時をめくる指'],
  ]) {
    assert.equal(displayCatalogTitle(old), title);
    assert.equal(catalogTitleKey(title), old);
    assert.equal(localizedSongName(old, 'ja'), title);
    assert.equal(localizedSongName(old, 'zh'), title);
    assert.ok(sameSongTitle(title, old));
    const page = findPage(id, title);
    assert.equal(page.track, id==='collab-s-toki' ? title : old);
    assert.equal(findPage(id, old), page);
    assert.equal(uniqueEdition({ title, artist }), page);
    assert.equal(uniqueEdition({ title, artist: 'Other' }), undefined);
    assert.equal(uniqueEdition({ title: title + ' (Live)', artist }), undefined);
    assert.deepEqual(ids(old), ids(title));
    assert.ok(catalogMatches(audio(artist + ' - ' + title), page.album, page.track));
    const [queued] = buildAlbumQueue(id, page.album.name, artist, [page.track], () => []);
    assert.equal(queued.name, artist + ' - ' + title);
    assert.equal(queued.routing.title, page.track);
    const file = audio(artist + ' - ' + old);
    const [local] = buildAlbumQueue(id, page.album.name, artist, [old], () => [file]);
    assert.equal(local, file);
    assert.equal(local.name, artist + ' - ' + old);
  }
  assert.equal(findPage('30', '始発とカフカ'), undefined);
  assert.equal(displayCatalogTitle('時をめくる指 (Live)'), '時をめくる指 (Live)');
  assert.equal(catalogTitleKey('__proto__'), '__proto__');
});

test('合作可查共同专辑、另一位署名、繁简别称、影视与游戏，但这些关键词不是播放身份', () => {
  assert.deepEqual(ids('AMNJK'), ['collab-n-tono', 'collab-s-romance']);
  assert.deepEqual(ids('平畑彻也 AMNJK suis'), ['collab-s-romance']);
  assert.deepEqual(ids('V'), ['collab-n-balk', 'collab-s-balk']);
  assert.deepEqual(ids('泽野弘之 BALK'), ids('澤野弘之 B∀LK'));
  assert.deepEqual(ids('BALK'), ids('V'));
  assert.deepEqual(ids('Whose Blue TK'), ['collab-s-Synchrome']);
  assert.deepEqual(ids('ULTRAPANIC Eve'), ['collab-s-宇宙の季節']);
  assert.deepEqual(ids('Eve'), ['collab-s-宇宙の季節', 'collab-s-heikousen', 'collab-s-風のアンセム']);
  assert.deepEqual(ids('ガールズブルー ハッピーサッド'), ['collab-n-seishun', 'collab-n-gairo']);
  assert.deepEqual(ids('三月的幻想 烟'), ['collab-n-kemuri']);
  assert.deepEqual(ids('翻動時光的手指'), ['collab-s-toki']);
  assert.deepEqual(ids('花与水饴 始发与卡夫卡'), ['10']);
  assert.deepEqual(ids('刀剑神域 蓝井艾露'), ['collab-n-shinzo']);
  assert.deepEqual(ids('雪初音'), ['collab-n-star-night-snow']);
  assert.deepEqual(ids('块魂'), ['collab-s-suiseibiyori']);
  assert.deepEqual(ids('平行線 Eve'), ['collab-s-heikousen']);
  assert.deepEqual(ids('平行线'), ids('平行線'));
  assert.equal(uniqueEdition({ title: '平行线', artist: 'Eve' }), undefined);
  assert.equal(uniqueEdition({ title: 'AMNJK', artist: '平畑徹也' }), undefined);
  assert.equal(uniqueEdition({ title: '芙莉莲', artist: 'ヨルシカ' }), undefined);
  assert.equal(uniqueEdition({ title: '平行線', artist: 'suis' }), undefined);
  assert.equal(uniqueEdition({ title: 'B∀LK', artist: 'SawanoHiroyuki[nZk]' }), undefined);
});

test('本地搜索支持旧名、中文名和确切的歌手资料，错误艺人或不明版本不借用专辑', () => {
  const kafka = audio('n-buna - 03 始発カフカ.mp3');
  const night = audio('ヨルシカ - 第ニ夜');
  const guest = audio('平畑徹也 - 遠野');
  const records = [kafka, night, guest, audio('Other - 遠野'), audio('遠野'),
    audio('平畑徹也 - 遠野 (Live)'), audio('ヨルシカ - ヒッチコック'),
    { ...guest, kind: 'mv' }];
  assert.deepEqual(searchLocalSongs(records, '始発とカフカ'), [kafka]);
  assert.deepEqual(searchLocalSongs(records, '始發與卡夫卡'), [kafka]);
  assert.deepEqual(searchLocalSongs(records, '幻灯 第二夜'), [night]);
  assert.deepEqual(searchLocalSongs(records, 'AMNJK'), [guest]);
  assert.deepEqual(searchLocalSongs(records, '二人称'), []);
  assert.deepEqual(searchLocalSongs(records, 'Other'), [records[3]]);
  const prefixed = { ...night, sourcePath: '/songs/第ニ夜.flac' };
  assert.deepEqual(searchLocalSongs([prefixed], '幻灯 第二夜'), []);
  assert.deepEqual(searchLocalSongs([prefixed], '第二夜'), [prefixed]);
});

test('首次检索后仍能搜到远端新歌，不生成空白图录或误解锁旧专辑', async () => {
  const { applyRemoteReleases } = await import('../dist/browser/desktop/catalog/catalog-data.js');
  const release = (id, name, track) => ({
    id, name, tracks: [track], category: 'band', date: '2026-12-20', source: 'https://yorushika.com/',
  });
  const earlier = findPage('6', '藍二乗');
  const pages = exhibition().length;
  assert.deepEqual(ids('新曲テスト'), []);
  const song = release('remote-apple-999', '新作テスト', '新曲テスト');
  assert.equal(applyRemoteReleases([song, song]), 1);
  assert.deepEqual(ids('新曲テスト'), [song.id]);
  assert.equal(findPage(song.id, '新曲テスト'), undefined);
  const second = release('remote-apple-1000', '別盤テスト', '藍二乗');
  applyRemoteReleases([second]);
  assert.ok(ids('藍二乗').includes(second.id));
  assert.equal(uniqueEdition({ title: '藍二乗', artist: 'ヨルシカ' }), undefined);
  assert.equal(uniqueEdition({ title: '藍二乗', artist: 'ヨルシカ', album: second.name }), undefined);
  assert.equal(findPage('6', '藍二乗'), earlier);
  assert.equal(exhibition().length, pages);
});
