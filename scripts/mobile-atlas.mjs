// Bundle only the desktop catalog's editorial text and official links for offline native clients.
// Run with Node 24+ from the project root. No network or renderer required.
import { registerHooks } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';

const mobileIds = {
  2: 'elma', 6: 'dakara-boku-wa', 7: 'makeinu', 8: 'natsukusa', 9: 'tsuki-wo-aruiteiru',
  10: 'hana-to-mizuame', 11: 'curtain-call', 15: 'plagiarism', 18: 'creation',
  30: 'magic-lantern', 70: 'second-person',
};
const mobileId = id => mobileIds[id] ?? id;
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && specifier.endsWith('.js')) {
      const url = new URL(specifier.slice(0, -3) + '.ts', context.parentURL);
      if (existsSync(fileURLToPath(url))) return { shortCircuit: true, url: url.href };
    }
    return next(specifier, context);
  },
});
const { releases } = await import('../src/desktop/catalog/catalog-data.ts');
const { entry } = await import('../src/desktop/story/atlas-evidence.ts');
const { additionalBookshelfEntries } = await import('../src/desktop/story/nbuna-bookshelf-additions.ts');
const { verifiedEnglishAlbums } = await import('../src/shared/verified-english-titles.ts');
hooks.deregister();
const read = path => readFileSync(path, 'utf8');
const shelf = read('src/desktop/story/nbuna-bookshelf.ts').split('export const BOOKSHELF_ENTRIES')[1].split('...additionalBookshelfEntries')[0];
const books = Array.from(shelf.matchAll(/\{\s*no:[^}]+}/g), ([body]) =>
  Object.fromEntries(Array.from(body.matchAll(/(book|author|playTitle|releaseId|synopsis):\s*'((?:\\.|[^'\\])*)'/g), m => [m[1],m[2]])));
assert.equal(books.length, 13);
const descriptions = read('src/desktop/catalog/release-description.ts');
const links = Object.fromEntries(Array.from(descriptions.matchAll(/'([^']+)': '(https:\/\/music\.apple\.com\/album\/[^']+)'/g), m => [m[1],m[2]]));
const data = {};
for (const release of releases) {
  const { id, tracks } = release;
  const notes = {};
  for (const [index, title] of tracks.entries()) {
    const note = entry(id, index);
    if (note) notes[title] = note.slice(0, 3);
  }
  const known = verifiedEnglishAlbums[id];
  if (known) assert.deepEqual(known.tracks.map(row => row[0]), tracks);
  data[mobileId(id)] = { notes, apple: links[id], books: [] };
}
for (const {book,author,playTitle,releaseId,synopsis} of [...books, ...additionalBookshelfEntries]) {
  assert.ok(book && author && synopsis && data[mobileId(releaseId)]);
  data[mobileId(releaseId)].books.push({book,author,track:playTitle ?? '',synopsis});
}
for (const {id, advanceSingleOf, tracks} of releases) {
  if (!advanceSingleOf) continue;
  const album = data[mobileId(advanceSingleOf)];
  const title = tracks[0];
  assert.ok(album.notes[title], id);
  data[id].notes[title] = album.notes[title];
  data[id].books = album.books.filter(b => b.track === title);
}
const json = JSON.stringify(data, null, 2) + '\n';
for (const folder of ['android/app/src/main/assets', 'ios/YorushikaPlayer/YorushikaAssets']) {
  const path = folder + '/song-atlas.json';
  if (process.argv.includes('--check')) assert.equal(read(path),json,path);
  else writeFileSync(path,json);
}
const count = f => Object.values(data).reduce((sum, release) => sum + f(release), 0);
console.log(Object.keys(data).length, 'releases,', count(r => Object.keys(r.notes).length), 'notes,',
  count(r => r.books.length), 'books,', count(r => Number(!!r.apple)), 'official links');
