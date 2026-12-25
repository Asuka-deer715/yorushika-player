
'use strict';
const {artistKeywordRank}=require('./artist-query-match.cjs');
const pageSize = 20;
const lookupLimit = 20;
const ttl = 3 * 60_000;
const artworkHosts = new Set(['p1.music.126.net','p2.music.126.net','p3.music.126.net','p4.music.126.net']);
const word = value => typeof value === 'string' ? value.trim().slice(0,300) : '';
const keyFor = value => word(value).normalize('NFKC').toLowerCase();
function idOf(value) {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) return '';
  return (typeof value === 'number' || typeof value === 'string') && /^[1-9]\d{0,19}$/.test(String(value)) ? String(value) : '';
}
function count(value) {
  const n = Number(value);
  return value != null && value !== '' && Number.isSafeInteger(n) && n >= 0 ? n : null;
}
function cover(value) {
  try {
    const url = new URL(value);
    if (!['http:','https:'].includes(url.protocol) || url.username || url.password || url.port || !artworkHosts.has(url.hostname)) return '';
    url.protocol = 'https:';
    url.hash = '';
    return url.href;
  } catch { return ''; }
}
function publishedAt(value) {
  const ms = Number(value);
  if (!Number.isSafeInteger(ms) || ms <= 0 || ms > 8.64e15) return '';
  return new Date(ms).toISOString().slice(0,10);
}
function artistCredit(value) {
  return (Array.isArray(value) ? value : value ? [value] : [])
    .map(row => word(row?.name)).filter(Boolean).join(' / ');
}

function createNeteaseArtistCatalog(invoke) {
  const found = new Map(), pending = new Map();
  async function request(method,args,stage) {
    try {
      const value = await invoke(method,args);
      if (value?.body?.code !== 200) throw Error('catalog status');
      return value.body;
    } catch { throw Error('网易云音乐'+stage+'暂不可用'); }
  }
  async function credits(query,type,field) {
    try {
      const body = await request('cloudsearch',{keywords:query,type,offset:0,limit:lookupLimit},'歌手搜索');
      const result = body.result;
      if (Array.isArray(result?.[field])) return result[field];
      const size = type === 100 ? result?.artistCount : result?.songCount;
      return size === 0 || result == null || !Object.keys(result).length ? [] : null;
    } catch { return null; }
  }
  async function resolve(query,key) {
    const list = await credits(query,100,'artists');
    const artists = new Map();
    const exact = (place,row) => {
      const id = idOf(row?.id), name = word(row?.name);
      const alias = [row?.alias,row?.aliases,row?.alia].flatMap(value => Array.isArray(value) ? value : []);
      const rank = Math.max(artistKeywordRank(name,query), ...alias.map(value=>Math.min(3,artistKeywordRank(value,query))));
      if (id && name && rank) place.set(id,{id,name,rank});
    };
    for (const row of list ?? []) exact(artists,row);
    const strongest = rows => {
      const max = Math.max(0,...rows.map(row=>row.rank));
      return rows.filter(row=>row.rank===max).map(({id,name})=>({id,name}));
    };
    const candidates = strongest([...artists.values()]);
    if (candidates.length === 1) return {artist:candidates[0],candidates};
    // Separate duplicate display names using exact track credits instead of choosing the first hit.
    const songs = await credits(query,1,'songs');
    const corroborated = new Map();
    for (const song of songs ?? []) for (const row of Array.isArray(song?.ar) ? song.ar : Array.isArray(song?.artists) ? song.artists : []) {
      const candidate = candidates.find(candidate => candidate.id === idOf(row?.id));
      if (candidate) corroborated.set(candidate.id,artists.get(candidate.id));
      else if (!candidates.length) exact(corroborated,row);
    }
    const matching = strongest([...corroborated.values()]);
    if ((!list || !songs) && !candidates.length && !matching.length) throw Error('网易云音乐歌手搜索暂不可用');
    return {artist:matching.length===1 ? matching[0] : null,candidates:candidates.length ? candidates : matching};
  }
  async function exactArtist(query) {
    const key = keyFor(query);
    const cached = found.get(key);
    if (cached && cached.until > Date.now()) return cached.artist;
    if (pending.has(key)) return pending.get(key);
    const task = resolve(query,key).then(artist => {
      if (artist.candidates.length) {
        found.delete(key); found.set(key,{artist,until:Date.now()+ttl});
        if (found.size > 80) found.delete(found.keys().next().value);
      }
      return artist;
    }).finally(() => pending.delete(key));
    pending.set(key,task);
    return task;
  }
  async function releases(query,offset=0,selectedId) {
    if (typeof query !== 'string' || !query.trim() || query.trim().length > 60 ||
      !Number.isSafeInteger(offset) || offset < 0 || offset > 10000 || (selectedId !== undefined && (typeof selectedId !== 'string' || !idOf(selectedId)))) throw Error('无效的网易云歌手目录查询');
    query = query.trim();
    const result = await exactArtist(query);
    const artist = selectedId === undefined ? result.artist : result.candidates.find(row => row.id === selectedId);
    if (!artist) {
      return selectedId === undefined && result.candidates.length > 1
        ? {artist:{id:'',name:query},items:[],total:null,next:null,choices:result.candidates} : null;
    }
    const body = await request('artist_album',{id:artist.id,offset,limit:pageSize},'专辑目录');
    if (idOf(body.artist?.id) !== artist.id || !Array.isArray(body.hotAlbums)) throw Error('网易云音乐专辑目录暂不可用');
    const items = body.hotAlbums.flatMap(row => {
      const id = idOf(row?.id), title = word(row?.name);
      return id && title ? [{id,title,artist:artistCredit(row.artists??row.artist)||artist.name,date:publishedAt(row.publishTime),cover:cover(row.picUrl??row.blurPicUrl)}] : [];
    });
    const total = count(body.total) ?? count(body.artist.albumSize);
    const next = offset + body.hotAlbums.length;
    const more = typeof body.more === 'boolean' ? body.more : total !== null ? next < total : body.hotAlbums.length >= pageSize;
    if (more && (!body.hotAlbums.length || !items.length)) throw Error('网易云音乐专辑目录分页暂不可用');
    return {artist,items,total,next:more && next <= 10000 ? next : null};
  }
  async function tracks(id) {
    if (typeof id !== 'string' || !idOf(id)) throw Error('无效的网易云专辑编号');
    const body = await request('album',{id},'专辑曲目');
    const album = body.album, songs = body.songs ?? album?.songs;
    if (idOf(album?.id) !== id || !Array.isArray(songs)) throw Error('网易云音乐专辑曲目暂不可用');
    const name = word(album.name), albumCover = cover(album.picUrl??album.blurPicUrl);
    const items = songs.flatMap(row => {
      const trackId = idOf(row?.id), title = word(row?.name);
      if (!trackId || !title) return [];
      return [{id:trackId,title,artist:artistCredit(row.ar??row.artists)||artistCredit(album.artists??album.artist),album:name,cover:albumCover}];
    });
    const total = count(album.size) ?? count(album.songCount) ?? count(body.total);
    return {items,total,complete:items.length === songs.length && (total === null || items.length >= total)};
  }
  return {releases,tracks};
}
module.exports = { createNeteaseArtistCatalog };
