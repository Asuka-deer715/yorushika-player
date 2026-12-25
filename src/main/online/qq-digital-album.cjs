'use strict';

const LIMIT = 512 * 1024;
const ID = /^[a-zA-Z0-9]{1,80}$/;

function hasQqDigitalAlbumPayFlag(html, id) {
  if (!ID.test(id)) return false;
  const marker = /window\.__INITIAL_DATA__\s*=\s*/.exec(html);
  if (!marker) return false;
  const start = marker.index + marker[0].length;
  const end = html.indexOf('</script>', start);
  if (end === -1) return false;
  try {
    // QQ serializes some optional fields as bare undefined. Normalize outside string literals only; never evaluate page scripts.
    const json = html.slice(start,end).trim().replace(/;$/,'').replace(/"(?:[^"\\]|\\[\s\S])*"|\bundefined\b/g, token=>token==='undefined'?'null':token);
    const data = JSON.parse(json);
    const song = Array.isArray(data.songList) && data.songList.find(row => row?.mid === id);
    const pay = song?.pay;
    // This is a catalog label, not proof of the current account's entitlement.
    return pay?.payplay === 1 && Number.isSafeInteger(pay.payalbumprice) && pay.payalbumprice > 0;
  } catch {
    return false;
  }
}

function createQqDigitalAlbumCheck(fetchPage) {
  const cache = new Map();
  return async id => {
    if (!ID.test(id)) return false;
    const hit = cache.get(id);
    if (hit && hit.until > Date.now()) return hit.paid;
    try {
      // Only a public metadata page, never auth cookies, redirects or playable URLs.
      const url = 'https://y.qq.com/n/ryqq_v2/songDetail/' + id;
      const response = await fetchPage(url, {credentials:'omit',redirect:'error',signal:AbortSignal.timeout(2200)});
      if (!response.ok || Number(response.headers.get('content-length')) > LIMIT || !response.body) {
        await response.body?.cancel();
        return false;
      }
      const reader = response.body.getReader();
      const utf = new TextDecoder();
      let html = '', length = 0;
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          length += part.value.byteLength;
          if (length > LIMIT) { await reader.cancel(); return false; }
          html += utf.decode(part.value, {stream:true});
        }
        html += utf.decode();
      } finally { reader.releaseLock(); }
      const paid = hasQqDigitalAlbumPayFlag(html,id);
      if (paid) {
        cache.delete(id);
        cache.set(id,{paid,until:Date.now()+15*60*1000});
        if(cache.size>128) cache.delete(cache.keys().next().value);
      }
      return paid;
    } catch {
      return false;
    }
  };
}

module.exports = {hasQqDigitalAlbumPayFlag,createQqDigitalAlbumCheck};
