import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFICIAL_MARK_DATA_URL, isOfficialMarkSrc } from '../dist/browser/desktop/shell/official-mark.js';
import { createGalleryImage } from '../dist/browser/desktop/gallery/gallery-placeholder.js';

const source = file => readFileSync('src/desktop/' + file, 'utf8');

test('offline startup, catalog, gallery and bookshelf never request the missing external mark', () => {
  const files = ['index.html', 'app.ts', 'shell/intro.ts', 'catalog/catalog-grid.ts',
    'catalog/catalog-timeline.ts', 'gallery/gallery-placeholder.ts', 'story/nbuna-bookshelf.ts', 'story/story-writing-tools.ts'];
  const broken = files.filter(file => /renderer\/yorushika-official-(?:mark\.svg|album\.jpeg)/.test(source(file)));
  assert.deepEqual(broken, []);
  assert.match(source('index.html'), /img-src [^;]*data:/);
  assert.match(source('app.ts'), /\.mini-art img.*\.src\s*=\s*OFFICIAL_MARK_DATA_URL/);
});

test('intro paths match the four parts of the built-in image and keep the theme filter color', () => {
  const html = source('index.html');
  const svg = decodeURIComponent(OFFICIAL_MARK_DATA_URL.split(',')[1]);
  assert.match(svg, /fill="#eef1ef"/);
  const paths = Array.from(svg.matchAll(/<path d="([^"]+)"/g), match => match[1]);
  assert.equal(paths.length, 4);
  for (const [i, path] of paths.entries()) {
    assert.equal(html.match(new RegExp('<path id="パス_' + (15 + i) + '"[^>]* d="([^"]+)"'))?.[1], path);
  }
});

test('gallery gets a usable placeholder while older playlist references still count as placeholders', t => {
  globalThis.document = { createElement: () => ({ style: {} }) };
  t.after(() => { delete globalThis.document; });
  const image = createGalleryImage();
  assert.equal(image.src, OFFICIAL_MARK_DATA_URL);
  assert.equal(image.style.objectFit, 'contain');
  assert.ok(isOfficialMarkSrc(image.src));
  assert.ok(isOfficialMarkSrc('../renderer/yorushika-official-mark.svg'));
  assert.ok(!isOfficialMarkSrc('data:image/jpeg;base64,Zm9v'));
});
