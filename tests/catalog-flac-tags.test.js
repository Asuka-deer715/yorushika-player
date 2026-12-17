import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFlacCatalogTags} from '../dist/main/library/flac-catalog-tags.js';
import {LibraryStore} from '../dist/main/library/library-store.js';
import {releases} from '../dist/browser/desktop/catalog/catalog-data.js';
import {catalogMatches,catalogMatchWithOverrides,createTaggedCatalogIndex,taggedCatalogTarget} from '../dist/browser/desktop/catalog/catalog-matching.js';

const u32=value=>{const b=Buffer.alloc(4);b.writeUInt32LE(value);return b;};
const field=value=>{const bytes=Buffer.from(value);return Buffer.concat([u32(bytes.length),bytes]);};
const block=(type,data)=>{const b=Buffer.alloc(4);b[0]=type;b.writeUIntBE(data.length,1,3);return Buffer.concat([b,data]);};
const fixture=values=>Buffer.concat([Buffer.from('fLaC'),block(0,Buffer.alloc(34)),block(6,Buffer.alloc(97)),block(132,Buffer.concat([field('vendor'),u32(values.length),...values.map(field)])),Buffer.from('frame')]);
const rawTags=['artist=ヨルシカ','album=盗作','title=春ひさぎ'];
const tags={artist:'ヨルシカ',album:'盗作',title:'春ひさぎ'};
const parse=bytes=>parseFlacCatalogTags(async(offset,length)=>bytes.subarray(offset,offset+length),bytes.length);

test('reads only FLAC comment metadata and skips image/audio bytes',async()=>{
 const raw=fixture(rawTags),access=[];
 const result=await parseFlacCatalogTags(async(offset,length)=>{access.push([offset,length]);return raw.subarray(offset,offset+length);},raw.length);
 assert.deepEqual(result,tags);
 assert.ok(access.every(([offset,length])=>offset+length<=raw.length-5 && !(offset<143&&offset+length>46)));
});

test('missing, conflicting, malformed and truncated FLAC tags are ignored',async()=>{
 assert.equal(await parse(fixture(rawTags.slice(0,2))),null);
 assert.equal(await parse(fixture([...rawTags,'ARTIST=other'])),null);
 assert.equal(await parse(fixture(['ARTIST=x\u0000y',...rawTags.slice(1)])),null);
 assert.equal(await parse(fixture(rawTags).subarray(0,-6)),null);
});

test('trusted tags match exact edition, never arbitrary album, alternate recording, or ambiguous target',()=>{
 const album=releases.find(row=>row.id==='15');
 for(const title of ['春ひさぎ','花人局']){
  const local={name:'ヨルシカ - '+title,sourcePath:'music/'+title+'.flac',kind:'audio'};
  assert.equal(catalogMatches(local,album,title),false);
  assert.equal(catalogMatches({...local,catalogTags:{...tags,title}},album,title),true);
  assert.equal(catalogMatches({...local,catalogTags:{...tags,title:title+' (カラオケ)'}},album,title),false);
  for(const albumTag of ['别的专辑','盗作 カラオケ','盗作 Off Vocal']){
   assert.equal(catalogMatches({...local,catalogTags:{...tags,title,album:albumTag}},album,title),false);
  }
 }
 const alt={...album,id:'different',name:'另一张专辑'};
 assert.equal(taggedCatalogTarget(tags,createTaggedCatalogIndex([album,alt]))?.releaseId,'15');
 assert.equal(taggedCatalogTarget(tags,createTaggedCatalogIndex([album,{...alt,name:album.name}])),null);
});

test('manual exclusions and assignments override the metadata result',()=>{
 const album=releases.find(row=>row.id==='15'),record={kind:'audio',catalogTags:tags};
 assert.equal(catalogMatchWithOverrides(record,album,tags.title,undefined,true),false);
 assert.equal(catalogMatchWithOverrides(record,album,tags.title,{releaseId:'2',track:tags.title},false),false);
 assert.equal(catalogMatchWithOverrides(record,album,tags.title,{releaseId:'15',track:tags.title},false),true);
});

test('tag cache is stable across repeat scans and is discarded at relink',()=>{
 const store=new LibraryStore(':memory:');
 try{
  const file='fixture.flac';
  store.add(file,'fixture','audio');
  store.setCatalogTags(file,tags);
  const first=store.list();
  assert.equal(first[0].tagTitle,tags.title);
  store.setCatalogTags(file,tags);
  assert.deepEqual(store.list(),first);
  store.relink(first[0].id,'new.flac');
  assert.equal(store.list()[0].tagTitle,null);
 }finally{store.close();}
});
