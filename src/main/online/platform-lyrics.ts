import { net } from 'electron';
import { parseLyrics, type Lyrics } from '../../shared/collection';
import type { OnlineSource } from '../../shared/online-sources';

/** 解码平台歌词文本（兼容 QQ Base64 与明文 LRC，并还原 HTML 实体）。 */
function decodeLyricText(raw: unknown, allowBase64: boolean): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  let text = raw.trim();
  if (allowBase64 && !text.startsWith('[') && /^[A-Za-z0-9+/=\r\n]+$/.test(text)) {
    try {
      const decoded = Buffer.from(text, 'base64').toString('utf8');
      if (decoded.includes('[') || decoded.includes('\n')) text = decoded;
    } catch {
      // 保留原文本
    }
  }
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export class PlatformLyrics {
  async fetch(source: OnlineSource): Promise<Lyrics['tracks']> {
    if (source.platform === 'bilibili') throw new Error('B 站视频不提供此歌词接口');
    const qq = source.platform === 'qq';
    const url = qq
      ? 'https://u.y.qq.com/cgi-bin/musicu.fcg'
      : `https://music.163.com/api/song/lyric?id=${source.remoteId}&lv=-1&tv=-1&rv=-1&yv=-1`;
    // Electron 44 的 net.fetch 携带 Referer/Origin POST QQ 音乐接口会被 ERR_BLOCKED_BY_CLIENT 拦截，使用主进程内置 fetch
    const fetchFn = qq ? globalThis.fetch : net.fetch;
    const response = await fetchFn(
        url,
        qq
          ? {
              method: 'POST',
              signal: AbortSignal.timeout(12000),
              headers: {
                'Content-Type': 'application/json',
                Referer: 'https://y.qq.com/portal/player.html',
                Origin: 'https://y.qq.com',
              },
              body: JSON.stringify({
                req_0: {
                  module: 'music.musichallSong.PlayLyricInfo',
                  method: 'GetPlayLyricInfo',
                  param: {
                    songMID: source.remoteId,
                    songID: 0,
                    trans: 1,
                    roma: 1,
                    trans_t: 0,
                    roma_t: 0,
                    qrc_t: 0,
                    crypt: 0,
                    lrc_t: 0,
                    interval: 0,
                  },
                },
                comm: { ct: 24, cv: 0, format: 'json', uin: 0 },
              }),
            }
          : { signal: AbortSignal.timeout(12000), headers: { Referer: 'https://music.163.com/' } }
      )
      .catch(() => {
        throw new Error('平台歌词请求未成功，可能为网络或平台限制；已有歌词未修改');
      });
    if (!response.ok) throw new Error(`平台请求失败（${response.status}），已有歌词未修改`);
    const payload = (await response.json()) as Record<string, any>;
    const data = qq ? payload.req_0?.data : payload;
    // 网易云优先采用带逐字起止时间的 yrc，无 yrc 时自动使用普通 lrc
    const yrcOriginal = !qq ? parseLyrics(decodeLyricText(data?.yrc?.lyric, false)) : [];
    const lrcOriginal = parseLyrics(decodeLyricText(qq ? data?.lyric : data?.lrc?.lyric, qq));
    const original = yrcOriginal.some(line => line.words?.length) ? yrcOriginal : lrcOriginal;
    const translation = qq ? data?.trans : data?.tlyric?.lyric;
    const romaji = qq ? data?.roma : data?.romalrc?.lyric;
    const tracks = {
      original,
      translation: parseLyrics(decodeLyricText(translation, qq)).filter(line => line.text.trim() !== '//'),
      romaji: parseLyrics(decodeLyricText(romaji, qq)).filter(line => line.text.trim() !== '//'),
    };
    if (!tracks.original.length) throw new Error('平台没有返回可用歌词，可能为纯音乐或接口受限；已有歌词未修改');
    return tracks;
  }
}
