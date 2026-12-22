/** 已核对的跨平台署名与版本字段差异；不做模糊歌手匹配。 */
const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const unravel='unravel (n-buna from ヨルシカ Remix Exhibition edit)';
const ash='ASH feat. Vaundy (n-buna from ヨルシカ Remix)';
const pops='ポップス';
// QQ 与酷狗正式专辑中已核对的曲名写法；只在同专辑与歌手校验下使用。
const qqAlbum='だから僕は音楽を辞めた';
const dateTitleAliases:Record<string,string>={'8/31':'8I31','7/13':'7I13','5/6':'5I6','4/10':'4I10'};
const qqTitles:Record<string,string>={...dateTitleAliases,'詩書きとコーヒー':'诗书きとコーヒー'};
export function canonicalArtist(value:string):string {
 const normalized=key(value);
 if(['yorushika','夜鹿','ヨルシカ'].includes(normalized))return 'ヨルシカ';
 // 平台的正式署名与简写是同一位演唱者；不接受其他演唱者的同名翻唱。
 if(['suis','suisfromヨルシカ','suisfromyorushika'].includes(normalized))return 'suis';
 // 平台对同一位虚拟歌手使用简中、繁中或日文名称。
 if(['初音未来','初音未來','初音ミク','hatsunemiku'].includes(normalized))return '初音ミク';
 // QQ 使用中文官方艺人名；不能因此接受单独 TK、n-buna 或其他翻唱署名。
 if([key('TK from 凛として時雨'),key('TK from 凛冽时雨')].includes(normalized))return key('TK from 凛として時雨');
 if([key('つばきファクトリー'),'tsubakifactory'].includes(normalized))return key('つばきファクトリー');
 if([key('クリープハイプ'),'creephyp'].includes(normalized))return key('クリープハイプ');
 return normalized;
}
export function editionTitleMatches(actual:string,album:string|undefined,wanted:string):boolean {
 if(key(actual)===key(wanted))return true;
 // Exact published guest credits, with their source release kept intact.
 const published=[
  ['遠野','遠野 feat. n-buna from ヨルシカ','AMNJK'],
  ['先日はロマンス','先日はロマンス feat. suis from ヨルシカ','AMNJK'],
  ['その群青が愛しかったようだった','その群青が愛しかったようだった (feat. ヤギヌマカナ)','CHUNITHM ALL JUSTICE COLLECTION episodeⅠ 3'],
 ];
 if(published.some(([name,alias,release])=>key(name)===key(wanted)&&key(alias)===key(actual)&&key(album??'')===key(release)))return true;
 // QQ's Summer Grass #1 carries this exact translation in the displayed title.
 // Do not strip generic parentheticals: the Piano Ver. is a different recording.
 if(key(album??'')===key('夏草が邪魔をする')&&key(wanted)===key('夏陰、ピアノを弾く')&&
    key(actual)===key('夏陰、ピアノを弾く (晚夏，奏鸣钢琴)'))return true;
 if(key(album??'')===key(qqAlbum)&&Object.entries(qqTitles).some(([original,alias])=>key(wanted)===key(original)&&key(actual)===key(alias)))return true;
 // 只接受官方标注 n-buna 制作的ポップス，不把其他制作版本当成同曲。
 if(key(wanted)===key(pops)&&key(actual)===key('ポップス (Prod. n-buna from ヨルシカ)'))return true;
 // 合作歌手已由上层artist栏核对；兼容QQ同一Remix单曲发行省略feat.的曲名。
 if(key(wanted)===key(ash)&&key(actual)===key('ASH (n-buna from ヨルシカ Remix)'))return true;
 // QQ 把版本说明放在专辑名，曲名只叫 unravel；须有完整版本证据才放行。
 return key(wanted)===key(unravel)&&key(actual)==='unravel'&&key(album??'')===key(unravel);
}
/** 搜索词与身份校验分离：召回用短词，选曲仍核对完整版本与演唱者。 */
export function recoverySearchQuery(title:string,artist:string,platform?:string):string {
 const aliases=platform==='qq'?qqTitles:platform==='kugou'?dateTitleAliases:undefined;
 if(canonicalArtist(artist)==='ヨルシカ'&&aliases&&Object.hasOwn(aliases,title))return `${aliases[title]} ${artist}`;
 return key(title)===key(unravel)?'unravel n-buna':key(title)===key(ash)?'ASH Nulbarich':`${title} ${artist}`;
}

/** The platform provides distinct original releases for these exact catalogue requests. */
export function distinctRecordingAlbum(title:string,album?:string):string|undefined {
 if(!album)return undefined;
 const editions: ReadonlyArray<readonly [string,readonly string[]]>= [
  ['靴の花火',['夏草が邪魔をする','幻燈']],
  ['ヒッチコック',['負け犬にアンコールはいらない','二人称']],
  ['ex ダーリン',['ex ダーリン','ex ダーリン (弾き語り)','死ぬまで一生愛されてると思ってたよ']],
  ['最後の心臓',['BIG WORLD']],
  ['宇宙の季節',['ULTRAPANIC']],
 ];
 const names=editions.find(([track])=>key(track)===key(title))?.[1];
 return names?.find(value=>key(value)===key(album));
}

/** Catalog evidence: the same first-party instrumental release is spelled
 * differently on QQ and NetEase. Never treat arbitrary same-name files as it. */
export function verifiedYuudachiInstrumental(
 track:{id:string;title:string;artist:string;album?:string}, title:string, artist:string, albumHint?:string,
):boolean {
 const album='カーテンコールが止む前に';
 if(key(title)!==key('夕立ち(inst)')||canonicalArtist(artist)!=='nbuna'||canonicalArtist(track.artist)!=='nbuna'||
    key(track.album??'')!==key(album)||(albumHint&&key(albumHint)!==key(album)))return false;
 const published:Record<string,string>={ '000mXi6D1utZgG':'夕立ち', '28917379':'夕立(inst)' };
 return Object.hasOwn(published,track.id)&&key(track.title)===key(published[track.id]);
}

// These delegated title / localized credit forms are accepted only for
// the matching original release and its verified provider ID.
const exactEditions=[
 ['灯星','haruka nakamura × suis','灯星','003yFbzN3nwuCx','灯星','中村遥 / suis from ヨルシカ','2720058153','灯星','haruka nakamura / suis'],
 ['スターライト','haruka nakamura × suis','灯星','003XUsyF0JwCeP','スターライト','中村遥 / suis from ヨルシカ','2720063154','スターライト','haruka nakamura / suis'],
 ['この夏の光','haruka nakamura × suis','灯星','004Wo4pA1dhKg9','この夏の光','中村遥 / suis from ヨルシカ','2720058994','この夏の光','haruka nakamura / suis'],
 ['最後の心臓','MONDO GROSSO × suis','BIG WORLD','003Z55di2FHq4K','最後の心臓［Vocal : suis(ヨルシカ)］','Mondo Grosso / suis from ヨルシカ'],
 // Track 1 is vocal; the provider's track 2 has an '(Inst.)' title and is NOT equivalent.
 ['#時をめくる指','下村陽子 × suis','ゆうちょPayオリジナルイメージソング #時をめくる指','004VPW093mFonE','#時をめくる指','下村阳子 / suis from ヨルシカ','1439303389','#時をめくる指','下村陽子 / suis'],
 ['少年時代 (あの夏のルカ ver.)','suis','少年時代 (あの夏のルカver.)','001G40o343WUxv','少年時代','suis from ヨルシカ'],
 ['風のアンセム','Eve × suis','風のアンセム','004amW0141W2fR',"Wind's Anthem (feat. suis From Yorushika)",'Eve / suis from ヨルシカ','3360818623','風のアンセム feat. suis from ヨルシカ','Eve / suis',"Wind's Anthem (feat. suis From Yorushika)",'風のアンセム feat. suis from ヨルシカ'],
 ['宇宙の季節','Lanndo × Eve × suis','ULTRAPANIC','0000OVos2y44Fu','宇宙の季節 feat. Eve,suis (fromヨルシカ)','ぬゆり / Eve / suis from ヨルシカ','2000068901','宇宙の季節 (feat. Eve & suis from ヨルシカ)','ぬゆり / Eve / suis'],
] as const;
const artistSet=(s:string)=>s.split(/\s*[×/&、，,]\s*/u).map(canonicalArtist).filter(Boolean).sort().join('|');
type EditionTrack={id:string;title:string;artist:string;album?:string};
function findExactEdition(title:string,artist:string,album?:string){
 return exactEditions.find(([name,credited,release])=>key(name)===key(title)&&artistSet(credited)===artistSet(artist)&&(!album||key(release)===key(album)));
}
export function verifiedEditionTrack(track:EditionTrack,title:string,artist:string,album?:string):boolean{
 const e=findExactEdition(title,artist,album);
 if(!e)return false;
 return (key(track.album??'')===key(e[9]??e[2])&&track.id===e[3]&&key(track.title)===key(e[4])&&artistSet(track.artist)===artistSet(e[5]))||
  (e[6]!==undefined&&key(track.album??'')===key(e[10]??e[2])&&track.id===e[6]&&key(track.title)===key(e[7])&&artistSet(track.artist)===artistSet(e[8]));
}
export function verifiedQqEdition(title:string,artist:string,album?:string):EditionTrack|null{
 const e=findExactEdition(title,artist,album);
 return e?{id:e[3],title:e[4],artist:e[5],album:e[9]??e[2]}:null;
}
