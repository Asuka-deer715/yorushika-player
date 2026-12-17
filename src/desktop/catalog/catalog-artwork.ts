import type { CollectionApi } from '../../shared/collection.js';
import { normalize, type Release } from './catalog-data.js';
import { sameSongTitle } from '../../shared/song-aliases.js';
import {canonicalArtist,recoverySearchQuery} from '../online/track-editions.js';
import {recoveryTrackCandidates} from '../online/track-identity.js';
import {verifiedReleaseCovers} from './verified-release-covers.js';
import {advanceSingleCovers} from './advance-singles.js';
const cache = new Map<string, Promise<string>>();
let running = 0;
const waiting: Array<() => void> = [];
const baseTitle = (value: string) => value.replace(/\s*[（(\[]?(?:feat\.?|ft\.?)\s+[^)）\]]+[)）\]]?$/i, '').trim();
const artistKey = canonicalArtist;
export function releaseCover(api: CollectionApi, release: Release): Promise<string> {
  // 水奏楽 is a campaign score. No standalone sleeve has been verified.
  if (release.id === 'collab-n-suisogaku') return Promise.resolve('');
  const existing = cache.get(release.id);
  if (existing) return existing;
  const task = (async () => {
    if (running >= 3) await new Promise<void>(resolve => waiting.push(resolve));
    running++;
    try {
      const saved = await window.catalogCoverCache.get(release.id).catch(() => '');
      if (saved) return saved;
      const verified=advanceSingleCovers[release.id] ?? verifiedReleaseCovers[release.id];
      if(verified){try{return await window.catalogCoverCache.save(release.id,verified);}catch{/* 官方图暂不可达时再查平台。 */}}
      if (release.advanceSingleOf) return '';
      const title = baseTitle(release.tracks[0] ?? release.name);
      const artist = release.artist ?? (release.category === 'band' ? 'ヨルシカ' : release.category === 'nbuna' ? 'n-buna' : release.category === 'suis' ? 'suis' : '');
      const candidates = await api.searchPlatformLyrics('netease', title, artist).catch(()=>[]);
      const eligible = candidates.filter(item => item.cover && sameSongTitle(baseTitle(item.title), title) &&
        (!artist || item.artist.split(/\s*[\/／、&,，×]\s*/u).some(name => artistKey(name) === artistKey(artist))));
      const expectedAlbum = normalize(baseTitle(release.album ?? release.name));
      const exact = eligible.find(item => normalize(baseTitle(item.album ?? '')) === expectedAlbum);
      const albums = new Set(eligible.map(item => normalize(item.album ?? '')));
      let match = exact ?? (!verified && release.tracks.length === 1 && artist && albums.size === 1 ? eligible[0] : undefined);
      // 网易云缺目录/版本时再查已登录QQ，严格身份核对后使用对应专辑图。
      if(!match&&artist){
        for(const platform of ['qq','kugou'] as const){
          const rows=await window.platformAccounts.search(platform,recoverySearchQuery(release.tracks[0]??release.name,artist,platform),'background').catch(()=>[]);
          match=recoveryTrackCandidates(rows,release.tracks[0]??release.name,artist,release.album??release.name).find(row=>row.cover) as typeof match;
          if(match)break;
        }
      }
      if (!match) return '';
      const url = new URL(match.cover!);
      if (!['y.gtimg.cn','p1.music.126.net', 'p2.music.126.net', 'p3.music.126.net', 'p4.music.126.net'].includes(url.hostname)&&!/(^|\.)kugou\.com$/i.test(url.hostname)) return '';
      url.protocol = 'https:';
      return await window.catalogCoverCache.save(release.id, url.href);
    } catch (error) {
      console.error('专辑封面获取失败：', release.name, error);
      return '';
    } finally { running--; waiting.shift()?.(); }
  })();
  cache.set(release.id, task);
  void task.then(url => { if (!url && cache.get(release.id) === task) cache.delete(release.id); });
  return task;
}
