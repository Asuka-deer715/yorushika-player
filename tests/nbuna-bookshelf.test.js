import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { BOOKSHELF_ENTRIES, bookshelfPlayback } from '../dist/browser/desktop/story/nbuna-bookshelf.js';
import { releases } from '../dist/browser/desktop/catalog/catalog-data.js';

test('bookshelf preserves four original filters, old cards, and unique confirmed records',()=>{
 const ui=readFileSync(new URL('../src/desktop/story/nbuna-bookshelf.ts',import.meta.url),'utf8');
 for(const category of ['全部藏书','外国文学','日本文学','诗歌与古典']) assert.ok(ui.includes(category));
 assert.equal(BOOKSHELF_ENTRIES.length,32);
 assert.equal(new Set(BOOKSHELF_ENTRIES.map(b=>b.no)).size,32);
 assert.ok(BOOKSHELF_ENTRIES[0].book.includes('老人与海'));
});

test('new entries have safe sourced links and playback uses exact catalog artist and edition',()=>{
 const allowed=readFileSync(new URL('../src/main/main.cjs',import.meta.url),'utf8');
 const fresh=BOOKSHELF_ENTRIES.slice(13);
 for(const book of fresh){
   assert.ok(allowed.includes("'"+book.source+"'"),book.book);
   const release=releases.find(r=>r.id===book.releaseId);
   assert.ok(release,book.book);
   assert.equal(book.album,release.name);
   if(book.playTitle) assert.ok(release.tracks.includes(book.playTitle),book.playTitle);
 }
 assert.equal(bookshelfPlayback(fresh.find(b=>b.playTitle==='花降らし')).artist,'n-buna');
 assert.equal(bookshelfPlayback(fresh.find(b=>b.playTitle==='ただ君に晴れ')).artist,'ヨルシカ');
 const booklet=fresh.find(b=>b.orig==='花の咲いたカエル');
 assert.equal(bookshelfPlayback(booklet).title,'泣いた振りをした');
 assert.ok(booklet.synopsis.includes('カエルのはなし'));
 assert.equal(bookshelfPlayback(fresh.find(b=>b.orig==='やまなし')),undefined);
});
