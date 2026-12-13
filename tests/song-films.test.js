import test from 'node:test';
import assert from 'node:assert/strict';
import { songFilms } from '../dist/browser/desktop/video/song-films.js';

const media = (id, name, extra = {}) => Object.freeze({
  id, name, kind: 'mv', missing: false, url: 'local-media://library/' + id, ...extra,
});
const audio = media('a', 'ヨルシカ - 春泥棒', { kind: 'audio' });
const ids = films => films.map(film => film.record.id);

test('同一首歌保留各场演出，别名、时间、场次和来源均取自实际条目', () => {
  const rows = Object.freeze([
    audio, media('mv', 'ヨルシカ - 春泥棒 (Official Music Video)'),
    media('a1', 'Yorushika - Spring Thief [LIVE 2024 春の庭]'),
    media('a2', '夜鹿 - 春泥棒 (LIVE 2025 夏の庭) [1080P]'),
    media('a3', '春泥棒 - ヨルシカ (Live 1080P)'),
    media('a4', '春泥棒', { videoCategory: 'official' }),
  ]);
  const films = songFilms(audio, rows, []);
  assert.deepEqual(films.map(({record, category, year, performance}) => [record.id, category, year, performance]), [
    ['mv', 'official', '', ''], ['a1', 'live', '2024', '春の庭'], ['a2', 'live', '2025', '夏の庭'],
    ['a3', 'live', '', ''], ['a4', 'official', '', ''],
  ]);
  assert.ok(films.every(row => row.source === 'matched'));
  assert.deepEqual(songFilms(audio, rows, []), films);
});

test('明确关联优先，重名文件按 ID 区分，同 ID 与重复 URL 只展示一次', () => {
  const rows = [
    media('auto', 'ヨルシカ - 春泥棒'), media('missing-auto', '春泥棒', { missing: true }),
    media('pinned', '个人录制', { missing: true }), media('catalog', '个人录制'),
    media('copy', '春泥棒', { url: 'local-media://library/catalog' }), audio,
  ];
  const links = Object.freeze(['nonexistent', 'pinned', 'pinned', 'a']);
  const films = songFilms(audio, rows, links, ['pinned', 'catalog']);
  assert.deepEqual(films.map(f => [f.record.id, f.source, f.record.missing]), [
    ['pinned', 'linked', true], ['catalog', 'catalog', false], ['auto', 'matched', false],
  ]);
  assert.deepEqual(songFilms(rows[0], rows, links), []);
});

test('同名异人、翻唱、混音、钢琴及拼接均不自动纳入，演出标签不能掩盖版本差异', () => {
  const names = [
    '別人 - 春泥棒 (Official MV)', '春泥棒 - 別人 (LIVE)', '別人春泥棒', '春泥棒メドレー',
    'ヨルシカ - 春泥棒 (Cover)', 'ヨルシカ - 春泥棒 [LIVE 2023 翻唱]',
    'ヨルシカ - 春泥棒 (Remix)', 'ヨルシカ - 春泥棒 (LIVE 2023 Piano)',
    'ヨルシカ - 春泥棒 + 夜行', 'ヨルシカ - 春泥棒 [LIVE 2024 MIX_Remix]',
    'ヨルシカ - 春泥棒 [LIVE 2024 + 夜行]', 'ヨルシカ - 春泥棒 [LIVE 2024 Off Vocal]',
    'ヨルシカ - 春泥棒 [LIVE 2024 カヴァー]', '夜鹿 - 春泥棒 [LIVE 2024 串烧]', 'ヨルシカ - 春泥棒 [未确认版本]',
  ];
  const rows = names.map((name, i) => media(String(i), name));
  assert.deepEqual(songFilms(audio, rows, []), []);
  assert.deepEqual(ids(songFilms(audio, rows, ['4'])), ['4']);
});

test('目录可补足唯一署名，曲库同名异人时只保留可确认的匹配', () => {
  const bare = media('bare', '春泥棒', { kind: 'audio' });
  const rows = [audio, media('author', 'ヨルシカ - 春泥棒'), media('unknown', 'Spring Thief [LIVE 2020]')];
  assert.deepEqual(ids(songFilms(bare, rows, [])), ['author', 'unknown']);
  rows.push(media('other', '別人 - Spring Thief', { kind: 'audio' }));
  assert.deepEqual(ids(songFilms(audio, rows, [])), ['author']);
  assert.deepEqual(songFilms(bare, rows, []), []);
  assert.deepEqual(songFilms({ ...bare, name: 'Unknown' }, [media('unknown', 'Unknown')], []), []);
});

test('在线曲目优先使用真实署名，拒绝同名的其他歌手和流媒体 MV', () => {
  const online = { ...audio, id: 'qq:123', routing: { artist: '別人', title: '春泥棒' } };
  const records = [
    media('y', 'ヨルシカ - 春泥棒'), media('other', '別人 - 春泥棒'), media('bare', '春泥棒'),
    media('qq-mv:1', '別人 - 春泥棒'), media('url', '別人 - 春泥棒', { url: 'local-media://netease-mv/12' }),
  ];
  assert.deepEqual(ids(songFilms(online, records, ['qq-mv:1', 'url'])), ['other']);
  assert.deepEqual(songFilms({ ...online, routing: { artist: '別人', title: '春泥棒 (Remix)' } }, records, []), []);
});
