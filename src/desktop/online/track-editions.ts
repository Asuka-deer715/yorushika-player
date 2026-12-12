/** 已核对的跨平台署名与版本字段差异；不做模糊歌手匹配。 */
const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const unravel='unravel (n-buna from ヨルシカ Remix Exhibition edit)';
const ash='ASH feat. Vaundy (n-buna from ヨルシカ Remix)';
const pops='ポップス';
// QQ 正式专辑中已核对的曲名写法；只在同专辑与歌手校验下使用。
const qqAlbum='だから僕は音楽を辞めた';
const qqTitles:Record<string,string>={'8/31':'8I31','7/13':'7I13','5/6':'5I6','4/10':'4I10','詩書きとコーヒー':'诗书きとコーヒー'};
export function canonicalArtist(value:string):string {
 const normalized=key(value);
 if(['yorushika','夜鹿','ヨルシカ'].includes(normalized))return 'ヨルシカ';
 // 平台的正式署名与简写是同一位演唱者；不接受其他演唱者的同名翻唱。
 if(['suis','suisfromヨルシカ','suisfromyorushika'].includes(normalized))return 'suis';
 // 平台对同一位虚拟歌手使用简中、繁中或日文名称。
 if(['初音未来','初音未來','初音ミク','hatsunemiku'].includes(normalized))return '初音ミク';
 // QQ 使用中文官方艺人名；不能因此接受单独 TK、n-buna 或其他翻唱署名。
 if([key('TK from 凛として時雨'),key('TK from 凛冽时雨')].includes(normalized))return key('TK from 凛として時雨');
 return normalized;
}
export function editionTitleMatches(actual:string,album:string|undefined,wanted:string):boolean {
 if(key(actual)===key(wanted))return true;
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
 if(platform==='qq'&&canonicalArtist(artist)==='ヨルシカ'&&qqTitles[title])return `${qqTitles[title]} ${artist}`;
 return key(title)===key(unravel)?'unravel n-buna':key(title)===key(ash)?'ASH Nulbarich':`${title} ${artist}`;
}
