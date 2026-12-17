import {searchRecoveryCandidates} from '../dist/browser/desktop/online/recovery-search.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryTrackCandidates,matchRecoveryTrack,trackIdentity} from '../dist/browser/desktop/online/track-identity.js';
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';
import {resolveBookmarkMedia} from '../dist/browser/desktop/lyrics/bookmark-playback.js';

const row=(id,title,album,artist='ヨルシカ')=>({id,title,album,artist});
test('热门歌曲单曲/正式专辑并存不判无源，正式发行优先且ID全部保留',()=>{
 for(const [title,album] of [['春泥棒','創作'],['雨とカプチーノ','エルマ'],['ただ君に晴れ','負け犬にアンコールはいらない'],['雲と幽霊','夏草が邪魔をする'],['晴る','二人称']]){
  const tracks=[row('single',title,title),row('album',title,album),row('best',title,'BEST SELECTION')];
  assert.equal(matchRecoveryTrack(tracks,title,'夜鹿').id,'album');
  assert.deepEqual(recoveryTrackCandidates(tracks,title,'ヨルシカ').map(t=>t.id),['album','single','best']);
  assert.equal(matchRecoveryTrack(tracks,title,'ヨルシカ',title).id,'single');
  assert.equal(recoveryTrackCandidates([...tracks,tracks[0]],title,'ヨルシカ').length,3);
 }
});

test('录音室发行放宽不会接纳错歌手或LIVE/Remix/Acoustic/伴奏/翻唱/重录',()=>{
 for(const album of ['LIVE 2026','Remix','Acoustic','Instrumental','Off Vocal','カバー','翻唱','Remastered','Re-recorded','Radio Edit']){
  assert.equal(matchRecoveryTrack([row('bad','春泥棒',album)],'春泥棒','ヨルシカ'),null,album);
 }
 assert.equal(matchRecoveryTrack([row('wrong','春泥棒','創作','其他歌手')],'春泥棒','ヨルシカ'),null);
 assert.equal(matchRecoveryTrack([row('live','春泥棒 (Live)','LIVE')],'春泥棒','ヨルシカ'),null);
 const tracks=[row('a','春泥棒','发行甲'),row('b','春泥棒','发行乙')];
 assert.deepEqual(recoveryTrackCandidates(tracks,'春泥棒','ヨルシカ').map(t=>t.id),['a','b']);
 assert.equal(tracks[0].id,'a'); // 不就地改写接口数组或用户所选源。
});

function sources(){
 const searches=[],prefetched=[];
 return {searches,prefetched,deps:{records:()=>[],order:()=>['qq','kugou','netease'],connected:async p=>p!=='kugou',search:async(p,title)=>{searches.push(p);return p==='qq'?[row('SINGLE',title,title),row('ALBUM',title,'創作')]:[row('11',title,'創作'),row('12',title,title)]},mv:async()=>null,prefetch:(p,t)=>prefetched.push(p+':'+t.id)}};
}
test('失败ID逐个排除，先尝试同平台剩余发行，再跨已登录平台，耗尽才返回null',async()=>{
 const {deps,searches,prefetched}=sources();const item={id:'missing-local',name:'ヨルシカ - 春泥棒',kind:'audio',url:'',missing:true};
 deps.records=()=>[{...item,id:'old-cache',missing:false,url:'local-media://old'}];
 const excluded=new Set(),found=[];
 for(let i=0;i<4;i++){const media=await recoverSource(item,deps,excluded);assert.ok(media);found.push(media.id);excluded.add(media.id);}
 assert.deepEqual(found,['qq:ALBUM','qq:SINGLE','netease:11','netease:12']);assert.equal(await recoverSource(item,deps,excluded),null);
 assert.deepEqual(prefetched,found);assert.ok(!searches.includes('kugou'));assert.ok(!found.includes('old-cache'));
});

test('原直连在线源保持原样；只有真实失败后才切换同平台其他发行',async()=>{
 const {deps,searches}=sources();const selected={id:'qq:ALBUM',name:'ヨルシカ - 春泥棒',kind:'audio',url:'local-media://qq/ALBUM',missing:false};
 assert.equal(await recoverSource(selected,deps),selected);assert.deepEqual(searches,[]);
 assert.equal((await recoverSource(selected,deps,new Set([selected.id]))).id,'qq:SINGLE');
});

test('书名号/已知中日别名规范为目录曲名，未知同名曲不推断歌手',()=>{
 for(const name of ['《雨与卡布奇诺》','夜鹿 -「雨与卡布奇诺」','雨与卡布奇诺 - ヨルシカ'])assert.deepEqual(trackIdentity(name),{title:'雨とカプチーノ',artist:name.startsWith('夜鹿')?'夜鹿':'ヨルシカ'});
 assert.equal(trackIdentity('《不认识的歌》'),null);
 assert.equal(matchRecoveryTrack([row('cn','雨与卡布奇诺','エルマ')],'雨とカプチーノ','ヨルシカ').id,'cn');
 assert.equal(matchRecoveryTrack([row('wrong','雨与卡布奇诺','エルマ','别的歌手')],'雨とカプチーノ','ヨルシカ'),null);
});

test('书签找回跳过无效平台ID，单曲/正式专辑同时存在仍可找到合法完整源入口',async()=>{
 const {deps}=sources();deps.search=async()=>[row('bad/id','春泥棒','創作'),row('VALID','春泥棒','春泥棒')];
 const media=await resolveBookmarkMedia({id:'deleted',title:'《春泥棒》',time:42},[],{order:['qq'],connected:deps.connected,search:deps.search,linkedAudio:async()=>null});
 assert.equal(media.id,'qq:VALID');assert.equal(media.url,'local-media://qq/VALID');
});

test('同平台多个发行的MV也逐个尝试；MV耗尽回退合法音频而不是卡死',async()=>{
 const {deps}=sources();deps.order=()=>['netease'];deps.mv=async(_p,track)=>track.id==='11'?'100':'200';
 const item={id:'missing-mv',name:'ヨルシカ - 春泥棒',kind:'mv',url:'',missing:true};
 assert.equal((await recoverSource(item,deps,new Set(['netease-mv:100']))).id,'netease-mv:200');
 assert.equal((await recoverSource(item,deps,new Set(['netease-mv:100','netease-mv:200']))).id,'netease:11');
});

test('QQ verified translated title on Summer Grass track 1 keeps the intended instrumental recording',()=>{
 const title='夏陰、ピアノを弾く', album='夏草が邪魔をする', artist='ヨルシカ';
 const official={id:'0021GU8Z0LNYs9',title:'夏陰、ピアノを弾く (晚夏，奏鸣钢琴)',artist,album};
 const cover={id:'000fAKot2IjFWO',title:'夏陰、ピアノを弾く (Piano Ver.)',artist:'Piano Echoes',album:'夏陰、ピアノを弾く〜ヨルシカ・インスト集'};
 assert.deepEqual(recoveryTrackCandidates([cover,official],title,artist,album),[official]);
 assert.deepEqual(recoveryTrackCandidates([cover,{...official,album:'其他专辑'}],title,artist,album),[]);
 assert.deepEqual(recoveryTrackCandidates([{...official,title:title+' (Piano Ver.)'}],title,artist,album),[]);
});

test('two confirmed studio editions use an album-qualified QQ search and cannot replace each other',async()=>{
 const title='靴の花火',artist='ヨルシカ',original='夏草が邪魔をする',newer='幻燈';
 const oldId={id:'003uPr2p3IClnU',title,artist,album:original};
 const newId={id:'004eOzwW4A1iMK',title,artist,album:newer};
 let called=[];
 const selected=await searchRecoveryCandidates(async(_p,query,credit)=>{
  called.push([query,credit]);
  return query.startsWith(original)?[newId,oldId]:[newId];
 },'qq',title,artist,original);
 assert.deepEqual(selected,[oldId]);
 assert.deepEqual(called[0],[original+' '+title,'']);
 assert.deepEqual(recoveryTrackCandidates([newId],title,artist,original),[]);
 assert.deepEqual(recoveryTrackCandidates([oldId],title,artist,newer),[]);
 assert.deepEqual(recoveryTrackCandidates([{...oldId,title:'ヒッチコック',album:'負け犬にアンコールはいらない'}],'ヒッチコック',artist,'二人称'),[]);
});

test('Yuudachi accepts verified published instrumental IDs and rejects other same-name or vocal results',()=>{
 const title='夕立ち(inst)',artist='n-buna',album='カーテンコールが止む前に';
 const qq={id:'000mXi6D1utZgG',title:'夕立ち',artist,album};
 const netease={id:'28917379',title:'夕立(inst)',artist,album};
 const notOverridden=[{...qq,id:'other'}, {...qq,album:'別のアルバム'}, {...qq,title:'夕立ち (Vocal)'},{...qq,artist:'Other'},{...netease,title:'夕立(inst) (Live)'}];
 assert.deepEqual(recoveryTrackCandidates([...notOverridden,qq,netease],title,artist,album),[qq,netease]);
 assert.deepEqual(recoveryTrackCandidates([qq,netease],title,artist,'別のアルバム'),[]);
 assert.deepEqual(recoveryTrackCandidates([netease],'夕立ち',artist,album),[]);
});

test('verified Japanese and romanized collaboration credits keep official arrangements distinct',()=>{
 const entry={id:'004CGoxv0pbarD',title:'可能性のコンチェルト',artist:'Tsubaki Factory',album:'first bloom'};
 assert.deepEqual(recoveryTrackCandidates([entry],entry.title,'つばきファクトリー','first bloom'),[entry]);
 const electric={id:'002VEtzH0jT4Td',title:'ex ダーリン',artist:'CreepHyp',album:'ex ダーリン'};
 const acoustic={...electric,id:'003dvFBN1MEwNo',album:'ex ダーリン (弾き語り)'};
 assert.deepEqual(recoveryTrackCandidates([acoustic,electric],electric.title,'クリープハイプ',electric.album),[electric]);
 const tono={id:'001Rs6Kq4JZ',title:'遠野 feat. n-buna from ヨルシカ',artist:'平畑徹也',album:'AMNJK'};
 const romance={...tono,title:'先日はロマンス feat. suis from ヨルシカ'};
 assert.deepEqual(recoveryTrackCandidates([tono],'遠野','平畑徹也','AMNJK'),[tono]);
 assert.deepEqual(recoveryTrackCandidates([{...tono,album:'Other'}],'遠野','平畑徹也','AMNJK'),[]);
 assert.deepEqual(recoveryTrackCandidates([romance],'先日はロマンス','平畑徹也','AMNJK'),[romance]);
 const game={id:'002a6nWx3JCu9V',title:'その群青が愛しかったようだった (feat. ヤギヌマカナ)',artist:'n-buna / ヤギヌマカナ',album:'CHUNITHM ALL JUSTICE COLLECTION episodeⅠ 3'};
 assert.deepEqual(recoveryTrackCandidates([game],'その群青が愛しかったようだった','ヤギヌマカナ',game.album),[game]);
 assert.deepEqual(recoveryTrackCandidates([{...game,artist:'よみぃ'}],'その群青が愛しかったようだった','ヤギヌマカナ',game.album),[]);
});

test('verified guest credits and release identities match originals, not remixes, wrong artists, or the alternate instrumental',()=>{
 const duo={id:'003yFbzN3nwuCx',title:'灯星',album:'灯星',artist:'中村遥 / suis from ヨルシカ'};
 assert.deepEqual(recoveryTrackCandidates([{...duo,id:'wrong'},duo],duo.title,'haruka nakamura × suis','灯星'),[duo]);
 assert.deepEqual(recoveryTrackCandidates([{...duo,artist:'中村遥'}],duo.title,'haruka nakamura × suis','灯星'),[]);
 const toki={id:'004VPW093mFonE',title:'#時をめくる指',artist:'下村阳子 / suis from ヨルシカ',album:'ゆうちょPayオリジナルイメージソング #時をめくる指'};
 const inst={...toki,id:'002O4xj22r5D4T',title:'#時をめくる指 (#TOKIWOMEKURUYUBI) (Inst.)'};
 assert.deepEqual(recoveryTrackCandidates([inst,toki],toki.title,'下村陽子 × suis',toki.album),[toki]);
 const movie={id:'001G40o343WUxv',title:'少年時代',artist:'suis from ヨルシカ',album:'少年時代 (あの夏のルカver.)'};
 assert.deepEqual(recoveryTrackCandidates([{...movie,album:'編曲集'},movie],'少年時代 (あの夏のルカ ver.)','suis',movie.album),[movie]);
 const cosmos={id:'0000OVos2y44Fu',title:'宇宙の季節 feat. Eve,suis (fromヨルシカ)',artist:'ぬゆり / Eve / suis from ヨルシカ',album:'ULTRAPANIC'};
 assert.deepEqual(recoveryTrackCandidates([{...cosmos,album:'宇宙の季節'},cosmos],'宇宙の季節','Lanndo × Eve × suis',cosmos.album),[cosmos]);
});

test('Wind’s Anthem prefers the 222-second full single, never the 89-second TV opening',()=>{
 const tv={id:'001XY3sp4Y2itC',title:'風のアンセム (feat. suis from ヨルシカ|TV Version)',artist:'Eve / suis'};
 const full={id:'004amW0141W2fR',title:"Wind's Anthem (feat. suis From Yorushika)",album:"Wind's Anthem (feat. suis From Yorushika)",artist:'Eve / suis from ヨルシカ'};
 assert.deepEqual(recoveryTrackCandidates([tv,{...full,id:'other'},full],'風のアンセム','Eve × suis','風のアンセム'),[full]);
});
