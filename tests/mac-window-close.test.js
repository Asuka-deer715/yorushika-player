import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setImmediate } from 'node:timers/promises';
import { CloseBehavior } from '../src/main/window/close-behavior.cjs';

test('remembered quit waits for the cancelled close event to finish before Electron closes windows again', async () => {
  const app = new EventEmitter();
  const win = new EventEmitter();
  const events = [];
  const close = () => win.emit('close', {preventDefault: () => events.push('cancel')});
  app.quit = () => {
    events.push('quit');
    app.emit('before-quit');
    close();
  };
  const behavior = new CloseBehavior(app, 'nonexistent-window-preferences-test.json', 'quit');
  behavior.attach(win);
  close();
  close();
  assert.deepEqual(events, ['cancel', 'cancel']);
  await setImmediate();
  assert.deepEqual(events, ['cancel', 'cancel', 'quit']);
});

test('a native Quit action supersedes an already scheduled window quit', async () => {
  const app = new EventEmitter();
  const win = new EventEmitter();
  let quits = 0;
  app.quit = () => { quits++; app.emit('before-quit'); };
  new CloseBehavior(app, 'nonexistent-window-preferences-test.json', 'quit').attach(win);
  win.emit('close', {preventDefault() {}});
  app.quit();
  await setImmediate();
  assert.equal(quits, 1);
});
