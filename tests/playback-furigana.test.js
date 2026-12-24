import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPlaybackFurigana, plainPlaybackLyric, playbackLyricSearchText, renderPlaybackFurigana } from '../src/desktop/lyrics/playback-furigana.js';

class Element {
  constructor(doc, name) {
    this.ownerDocument = doc;
    this.tagName = name;
    this.children = [];
    this.style = {};
    this.attributes = new Map();
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  get textContent() { return this.children.map(child => child.textContent).join(''); }
  set textContent(text) { this.children = [this.ownerDocument.createTextNode(text)]; }
}

function createHost() {
  const doc = {
    createTextNode: text => ({ textContent: text, tagName: '#text' }),
    createElement: name => new Element(doc, name),
  };
  return doc.createElement('p');
}

test('all three explicit conventions from lyrics cards render ordinary above-text ruby', () => {
  const host = createHost();
  const source = '風《かぜ》の｜便り《たより》と{夜|よる}';
  assert.equal(renderPlaybackFurigana(host, source, true), true);
  assert.equal(plainPlaybackLyric(source), '風の便りと夜');
  assert.deepEqual(host.children.map(child => child.tagName), ['ruby', '#text', 'ruby', '#text', 'ruby']);
  const ruby = host.children[0];
  assert.equal(ruby.style.rubyPosition, 'over');
  assert.equal(ruby.children[0].textContent, '風');
  const rt = ruby.children[1];
  assert.equal(rt.tagName, 'rt');
  assert.equal(rt.textContent, 'かぜ');
  assert.equal(rt.attributes.get('aria-hidden'), 'true');
});

test('toggle off collapses annotations to plain base and leaves immutable source/timing unchanged', () => {
  const host = createHost();
  const line = Object.freeze({time: 2, text: '風《かぜ》が吹く', words: Object.freeze([])});
  assert.equal(renderPlaybackFurigana(host, line.text, true), true);
  assert.equal(renderPlaybackFurigana(host, line.text, false), true);
  assert.deepEqual(host.children.map(child => child.tagName), ['#text']);
  assert.equal(host.textContent, '風が吹く');
  assert.deepEqual(line, {time: 2, text: '風《かぜ》が吹く', words: []});
});

test('normal Chinese book titles and unannotated Japanese never acquire fabricated readings', () => {
  const host = createHost();
  const ordinary = '《晴天》と夜風';
  assert.equal(hasPlaybackFurigana(ordinary), false);
  assert.equal(renderPlaybackFurigana(host, ordinary, true), false);
  assert.equal(host.textContent, ordinary);
  assert.equal(plainPlaybackLyric('前｜《後》'), '前《後》');
});

test('annotations are data, not HTML', () => {
  const host = createHost();
  renderPlaybackFurigana(host, '<i>{海|<img src=x>}</i>', true);
  assert.deepEqual(host.children.map(child => child.tagName), ['#text','ruby','#text']);
  assert.equal(host.children[1].children[1].textContent, '<img src=x>');
});

test('local text search can use either base or the explicit reading', () => {
  assert.deepEqual(playbackLyricSearchText('風《かぜ》の｜便り《たより》'), {base: '風の便り', readings: 'かぜのたより'});
  assert.deepEqual(playbackLyricSearchText('夜風'), {base: '夜風', readings: ''});
});