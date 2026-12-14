import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasVideos, pauseForAtlas } from '../dist/browser/desktop/story/atlas-screen.js';

test('图录只显示同一专辑、同一曲目显式关联的可用本地视频', () => {
  const mv = (id, fields = {}) => ({
    id, name: '藍二乗', kind: 'mv', url: 'local-media://library/' + id, missing: false, ...fields,
  });
  const records = [
    mv('concert'), mv('unassigned'), mv('wrong-record'), mv('other-song'), mv('official'),
    mv('missing', { missing: true }), mv('audio', { kind: 'audio' }),
    mv('remote', { url: 'https://example.test/video' }), mv('online', { url: 'local-media://qq-mv/id' }),
  ];
  const links = records.filter(item => item.id !== 'unassigned').map(({ id }) => ({
    videoId: id, releaseId: id === 'wrong-record' ? '2' : '6', track: id === 'other-song' ? 'エルマ' : '藍二乗',
  }));
  links.push(links[0]);
  const result = atlasVideos(records, links, '6', '藍二乗');
  assert.deepEqual(result.map(item => item.id), ['concert', 'official']);
  assert.deepEqual(atlasVideos(records, links, '6', '8/31'), []);
});

function fixture(paused = false) {
  const player = new EventTarget();
  const media = player.media = Object.assign(new EventTarget(), {
    paused, ended: false, currentTime: 27, plays: 0,
    pause() { this.paused = true; },
    async play() { this.paused = false; this.plays++; this.dispatchEvent(new Event('play')); },
  });
  let closed = 0;
  const session = pauseForAtlas(player, () => closed++);
  return { session, media, player, closed: () => closed };
}

test('预览关闭只恢复原先播放中的歌曲，不改进度，不重复恢复', () => {
  for (const reason of ['playing', 'paused', 'ended', 'switched']) {
    const { player, media, session, closed } = fixture(reason === 'paused');
    assert.equal(media.paused, true);
    if (reason === 'ended') media.ended = true;
    if (reason === 'switched') player.media = {};
    session.close();
    session.close();
    assert.equal(media.plays, Number(reason === 'playing'));
    assert.equal(media.currentTime, 27);
    assert.equal(closed(), 0);
  }
});

test('换歌请求、播放会话变化、媒体键及外部播放打断时不争抢控制权', async () => {
  for (const reason of ['play-request', 'play-session', 'media-key', 'external']) {
    const { player, media, session, closed } = fixture();
    if (reason === 'media-key') await media.play();
    else if (reason === 'external') session.interrupt();
    else player.dispatchEvent(new Event(reason));
    player.dispatchEvent(new Event('play-session'));
    session.close();
    assert.equal(closed(), 1);
    assert.equal(media.plays, Number(reason === 'media-key'));
  }
});
