import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewSession } from '../dist/browser/desktop/video/film-shelf.js';

function playerFixture(paused = false) {
  const player = new EventTarget();
  const media = Object.assign(new EventTarget(), {
    paused, currentTime: 37, plays: 0,
    pause() { this.paused = true; },
    async play() { this.plays++; this.paused = false; this.dispatchEvent(new Event('play')); },
  });
  player.media = media;
  const session = previewSession(player, () => session.close());
  return { player, media, session };
}

test('浏览候选不暂停，连续预览关闭后只恢复一次，不触发重新选曲', () => {
  const { media, session } = playerFixture();
  assert.equal(media.paused, false);
  session.begin();
  session.begin();
  assert.equal(media.paused, true);
  session.close();
  session.close();
  assert.equal(media.plays, 1);
  assert.equal(media.currentTime, 37);
});

test('原曲本已暂停、自然结束或切换了媒体时不主动续播', () => {
  for (const reason of ['paused','ended','switched']) {
    const { player, media, session } = playerFixture(reason === 'paused');
    session.begin();
    if (reason === 'ended') media.ended = true;
    if (reason === 'switched') player.media = {};
    session.close();
    assert.equal(media.plays, 0);
  }
});

test('外部切歌或媒体键恢复播放时预览让出控制，不抢回旧曲', async () => {
  for (const reason of ['play-request','play-session','resume']) {
    const { player, media, session } = playerFixture();
    session.begin();
    if (reason === 'resume') await media.play();
    else player.dispatchEvent(new Event(reason));
    session.close();
    assert.equal(media.plays, Number(reason === 'resume'));
  }
});

test('外部播放器接手后关闭放映厅，不同时恢复歌曲', () => {
  const { media, session } = playerFixture();
  session.begin();
  session.interrupt();
  session.close();
  assert.equal(media.plays, 0);
  assert.equal(media.paused, true);
});
