import test from 'node:test';
import assert from 'node:assert/strict';
import { ThemeManager, contrast, presets } from '../dist/browser/desktop/settings/theme.js';

const stub = (prefs) => {
  globalThis.localStorage = {
    getItem: k => prefs.get(k) ?? null,
    setItem: (k, v) => prefs.set(k, v),
    removeItem: k => prefs.delete(k),
  };
  const doc = {
    style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
    dataset: {},
  };
  globalThis.document = { documentElement: doc };
  return doc;
};

test('Cool-toned Toubou palette is registered with accessible contrast and persists across sessions', () => {
  const toubou = presets.find(row => row.id === 'toubou');
  assert(toubou, 'expected toubou preset');
  assert(contrast(toubou.text, toubou.bg) >= 7);
  assert(contrast(toubou.muted, toubou.bg) >= 4.5);
  assert(contrast(toubou.accent, toubou.bg) >= 4.5);
  assert(contrast(toubou.accent, toubou.surface) >= 4.5);

  const prefs = new Map([['desktop-theme', 'toubou'], ['listening-mode', 'inkflow']]);
  const doc = stub(prefs);
  const manager = new ThemeManager(async () => {});
  assert.equal(manager.current.id, 'toubou');
  assert.equal(doc.dataset.theme, 'toubou');
  assert.equal(doc.style['--bg'], toubou.bg);
  assert.equal(prefs.get('listening-mode'), 'inkflow');
});

test('Unknown saved theme id still safely falls back to the Paper palette', () => {
  const prefs = new Map([['desktop-theme', 'nonexistent-theme']]);
  const doc = stub(prefs);
  const manager = new ThemeManager(async () => {});
  assert.equal(manager.current.id, 'paper');
  assert.equal(doc.style['--bg'], presets[0].bg);
});
