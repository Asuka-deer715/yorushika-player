import test from 'node:test';
import assert from 'node:assert/strict';
import { backgroundVideoClock, compositionWidth, validSongVideoUrl } from '../dist/browser/desktop/playback/inkflow-video-clock.js';

test('inkflow video wraps a short clip by song time while respecting pause and seek', () => {
  assert.deepEqual(backgroundVideoClock(0.7, 2, true), {time:.7,running:true});
  assert.deepEqual(backgroundVideoClock(1.6, 2, false), {time:1.6,running:false});
  assert.deepEqual(backgroundVideoClock(6, 2, true), {time:0,running:true});
  assert.deepEqual(backgroundVideoClock(6.25, 2, false), {time:.25,running:false});
  assert.equal(Number(backgroundVideoClock(20, 5.45, true).time.toFixed(2)),3.65);
  assert.deepEqual(backgroundVideoClock(1.99, 2, true), {time:1.96,running:false});
  assert.deepEqual(backgroundVideoClock(0.5, 2, true), {time:.5,running:true});
  assert.equal(backgroundVideoClock(0, Infinity, true),null);
});
test('16:9 fits both portrait and landscape viewports; source remains restricted to the local preview bridge', () => {
  assert.equal(compositionWidth(720, 900),720);
  assert.equal(compositionWidth(1280, 540),960);
  assert.equal(compositionWidth(0, 10),null);
  const id='63978ecd-b7a8-4d3f-964d-d6434ec67089';
  assert.equal(validSongVideoUrl('local-media://song-video-background/'+id),true);
  for(const url of ['file:///G:/video.mp4','https://example.org/video.mp4','local-media://library/'+id,'local-media://song-video-background/'+id+'?seek=0'])
    assert.equal(validSongVideoUrl(url),false);
});
