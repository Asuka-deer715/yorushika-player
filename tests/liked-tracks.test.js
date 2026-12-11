import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdtempSync,rmSync} from 'node:fs';import path from 'node:path';
const require=createRequire(import.meta.url);const {CollectionStore}=require('../dist/main/collection/collection-store.js');
import {readFileSync} from 'node:fs';import vm from 'node:vm';
test('酷狗真实v2 FileHash/Image字段可映射有效歌曲，不再误用数字MixSongID',()=>{
 const code=readFileSync(new URL('../src/main/online/platform-accounts.cjs',import.meta.url),'utf8');const start=code.indexOf('function mapKugouTrack(');const map=vm.runInNewContext('('+code.slice(start,code.indexOf('/** 保守解析',start))+')',{URL});
 const result=map({FileHash:'a'.repeat(32),MixSongID:123,SongName:'春泥棒',SingerName:'ヨルシカ',Image:'http://imge.kugou.com/cover/{size}/abc.jpg'});
 assert.equal(result.id,'a'.repeat(32));assert.equal(result.cover,'https://imge.kugou.com/cover/500/abc.jpg');
});
test('我喜欢支持三平台与本地，无media外键要求，精确ID去重，重启保留/取消',()=>{
 const dir=mkdtempSync(path.resolve('.runtime/likes-test-')),file=path.join(dir,'data.sqlite');let store=new CollectionStore(file);
 const rows=['netease:123','qq:ABC','kugou:'+'a'.repeat(32),'11111111-1111-1111-1111-111111111111'].map(id=>({id,name:'作者 - 同名不同版本',kind:'audio',url:'https://untrusted.invalid',missing:false,routing:{title:'同名不同版本',artist:'作者'}}));
 try{for(const row of rows)store.setLikedTrack(row,true);store.setLikedTrack(rows[0],true);assert.equal(store.likedTracks().length,4);assert.ok(store.likedTracks().every(r=>r.url.startsWith('local-media://')));store.close();store=new CollectionStore(file);assert.equal(store.likedTracks().length,4);store.setLikedTrack(rows[0],false);assert.equal(store.likedTracks().length,3);assert.throws(()=>store.setLikedTrack({...rows[0],id:'../secret'},true));assert.throws(()=>store.setLikedTrack({...rows[0],kind:'mv'},true));}finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
