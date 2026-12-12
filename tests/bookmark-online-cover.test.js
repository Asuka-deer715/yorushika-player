import test from 'node:test';
import assert from 'node:assert/strict';
import {onlineCover,catalogCoverForName} from '../dist/browser/desktop/online/online-cover.js';

test('只有曲名的在线书签可按目录识别歌手并读取同 ID 在线封面',async()=>{
 let query;
 globalThis.window={catalogCoverCache:{get:async()=>'',save:async(_key,url)=>url},platformAccounts:{search:async()=>[]}};
 const api={searchPlatformLyrics:async(_platform,title,artist)=>{query={title,artist};return [{id:'123',title,artist,cover:'https://p1.music.126.net/cover.jpg'}]}};
 assert.equal(await onlineCover(api,'123','雲と幽霊'),'https://p1.music.126.net/cover.jpg');
 assert.deepEqual(query,{title:'雲と幽霊',artist:'ヨルシカ'});
});

test('旧本地书签的雲と幽霊可按目录取得专辑封面，陌生歌手不能误用',async()=>{
 globalThis.window={catalogCoverCache:{get:async()=> 'data:image/png;base64,YWJj'}};
 assert.equal(await catalogCoverForName({},'ヨルシカ - 雲と幽霊'),'data:image/png;base64,YWJj');
 assert.equal(await catalogCoverForName({},'其他歌手 - 雲と幽霊'),'');
});
