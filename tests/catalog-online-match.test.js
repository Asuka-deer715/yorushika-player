import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../dist/browser/desktop/online/catalog-online-match.js',import.meta.url),'utf8');
const {findCatalogOnlineMatch}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

test('在线匹配只自动播放歌名和歌手唯一吻合的结果',()=>{
 const song={id:'123',title:'春泥棒',artist:'ヨルシカ',album:'創作',cover:''};
 assert.equal(findCatalogOnlineMatch([song],'春泥棒','ヨルシカ')?.id,'123');
 assert.equal(findCatalogOnlineMatch([{...song,artist:'其他歌手'}],'春泥棒','ヨルシカ'),null);
 assert.equal(findCatalogOnlineMatch([song,{...song,id:'456'}],'春泥棒','ヨルシカ'),null);
 assert.equal(findCatalogOnlineMatch([song],'春泥棒',''),null);
});
