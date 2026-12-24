import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeRecordingSize, nativeRecordingFrame, NATIVE_SCENE_MAX_SIDE, NATIVE_SCENE_MAX_PIXELS }
  from '../dist/browser/desktop/playback/native-scene-recording.js';

test('native recording uses decoded source dimensions including valid odd dimensions', () => {
  for (const [width, height] of [[813, 551], [1921, 1013], [3840, 2160], [480, 800]]) {
    assert.deepEqual(nativeRecordingSize({ width, height }), { width, height, scaled: false });
  }
  assert.equal(nativeRecordingSize({ width: Number.NaN, height: 720 }), null);
  assert.equal(nativeRecordingSize({ width: 0, height: 720 }), null);
});

test('very large sources are proportionally reduced within the encoder budget', () => {
  const source = { width: 6400, height: 4400 };
  const output = nativeRecordingSize(source);
  assert.equal(output.scaled, true);
  assert.ok(Math.max(output.width, output.height) <= NATIVE_SCENE_MAX_SIDE);
  assert.ok(output.width * output.height <= NATIVE_SCENE_MAX_PIXELS);
  assert.ok(Math.abs(output.width / output.height - source.width / source.height) < .002);
});

test('source framing keeps all content in a visible window and the stop strip outside', () => {
  const source = { width: 800, height: 1220 };
  const view = { width: 1000, height: 700 };
  const frame = nativeRecordingFrame({ left: 100, top: 80, width: 1200, height: 700 }, view, source);
  assert.ok(frame);
  assert.ok(Math.abs(frame.crop.width / frame.crop.height - source.width / source.height) < 1e-12);
  assert.ok(frame.crop.left >= 100 && frame.crop.top >= 80);
  assert.ok(frame.crop.left + frame.crop.width <= view.width);
  assert.ok(frame.crop.top + frame.crop.height <= frame.stopY);
  assert.equal(frame.stopY, 656);
  assert.equal(nativeRecordingFrame({ left: 100, top: 80, width: 30, height: 50 }, view, source), null);
});
