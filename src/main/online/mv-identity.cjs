// 仅比较明确的完整曲名与歌手；不移除 Live、Remix 等版本信息。
const key=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'');
const titleKey=value=>key(String(value??'').replace(/\s*[\[（(【]\s*(?:official\s*)?(?:music\s*)?(?:video|mv)\s*[\]）)】]\s*$/i,''));
function uniqueMatchingMv(track, candidates) {
 const title=key(track?.title);const artists=new Set((track?.artists??[]).map(key).filter(Boolean));
 if(!title||!artists.size)return null;
 const ids=new Set();
 for(const item of candidates){if(!item?.id||item.ugc||item.short||titleKey(item.title)!==title)continue;const performers=(item.artists??[]).map(key);if(performers.some(name=>artists.has(name)))ids.add(String(item.id));}
 return ids.size===1?[...ids][0]:null;
}
module.exports={uniqueMatchingMv};
