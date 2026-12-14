import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  extractUrl,
  isAllowedExternalUrl,
  parseYouTubeHtml,
  parseSpotifyEmbedHtml,
  parseAppleMusicHtml,
  createPlaylistImporterRegistry,
} = require('../src/main/online/playlist-importers.cjs');

test('短链逐跳阻止访问非白名单地址', async () => {
  const calls=[];
  const registry=createPlaylistImporterRegistry({fetch:async (url, options)=>{calls.push([url,options.redirect]);return {status:302,headers:{get:()=> 'http://127.0.0.1/private'},body:{cancel:async()=>{}}};}});
  await assert.rejects(registry.parse('https://163cn.tv/abc'), /受信任/);
  assert.deepEqual(calls,[['https://163cn.tv/abc','manual']]);
});

test('网易云长歌单按 offset 获取全部曲目', async () => {
  const calls=[];
  const registry=createPlaylistImporterRegistry({neteaseApi:{playlist_detail:async()=>({body:{playlist:{name:'长歌单',trackCount:501}}}),playlist_track_all:async ({offset=0})=>{calls.push(offset);return {body:{songs:Array.from({length:Math.min(300,501-offset)},(_,i)=>({id:offset+i+1,name:`曲目${offset+i}`,ar:[]}))}};}}});
  const result=await registry.parse('https://music.163.com/playlist?id=12345');
  assert.equal(result.tracks.length,501);assert.deepEqual(calls,[0,300]);
});

test('extractUrl 从中文分享文案中提取合法音乐平台链接并拦截非白名单域名', () => {
  const fromShare = extractUrl('分享歌单《夜鹿精选》https://music.163.com/playlist?id=12345678（来自@网易云音乐）');
  assert.equal(fromShare?.href, 'https://music.163.com/playlist?id=12345678');

  assert.equal(extractUrl('https://evil.example.com/playlist?id=123'), null);
  assert.equal(isAllowedExternalUrl('https://open.spotify.com/track/abc123'), true);
  assert.equal(isAllowedExternalUrl('http://127.0.0.1:8080/secret'), false);
});

test('六大平台歌单解析：网易云、QQ、酷狗、YouTube Music、Spotify、Apple Music 均支持一键解析', async () => {
  const fakeYtHtml = `<html><script>var ytInitialData = ${JSON.stringify({
    metadata: { playlistMetadataRenderer: { title: 'Yorushika Best' } },
    contents: [
      {
        playlistVideoRenderer: {
          videoId: 'Sw1Flgub9s8',
          title: { runs: [{ text: '春泥棒' }] },
          shortBylineText: { runs: [{ text: 'ヨルシカ - Topic' }] },
        },
      },
    ],
  })};</script></html>`;

  const fakeSpotifyHtml = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: {
      pageProps: {
        state: {
          data: {
            entity: {
              name: 'Yorushika Night',
              trackList: [{ title: 'ただ君に晴れ', subtitle: 'ヨルシカ', uri: 'spotify:track:6abc123456' }],
            },
          },
        },
      },
    },
  })}</script></html>`;

  const fakeAppleHtml = `<html><script type="application/ld+json">${JSON.stringify({
    '@type': 'MusicPlaylist',
    name: 'Yorushika Essentials',
    track: [
      {
        name: 'だから僕は音楽を辞めた',
        byArtist: [{ name: 'ヨルシカ' }],
        url: 'https://music.apple.com/jp/song/123456',
      },
    ],
  })}</script></html>`;

  const registry = createPlaylistImporterRegistry({
    fetch: async url => {
      const s = String(url);
      if (s.includes('youtube.com/playlist')) return { ok: true, text: async () => fakeYtHtml };
      if (s.includes('open.spotify.com/embed')) return { ok: true, text: async () => fakeSpotifyHtml };
      if (s.includes('music.apple.com')) return { ok: true, text: async () => fakeAppleHtml };
      return { ok: false, status: 404, text: async () => '' };
    },
    neteaseApi: {
      playlist_detail: async () => ({ body: { playlist: { name: '夜鹿私藏' } } }),
      playlist_track_all: async () => ({
        body: { songs: [{ id: 1811921555, name: '春泥棒', ar: [{ name: 'ヨルシカ' }] }] },
      }),
    },
    qqSongListDetail: async () => ({
      cdlist: [{ dissname: 'QQ 夜鹿歌单', songlist: [{ songmid: '003abc', songname: '花に亡霊', singer: [{ name: 'ヨルシカ' }] }] }],
    }),
    kugouApi: {
      playlist_track_all: async () => ({
        body: { data: { name: '酷狗夜鹿', songs: [{ hash: 'AABBCC1122', songname: '雨とカプチーノ', singername: 'ヨルシカ' }] } },
      }),
    },
  });

  const platforms = registry.supportedPlatforms().map(p => p.id);
  assert.deepEqual(platforms, ['netease', 'qq', 'kugou', 'youtube', 'spotify', 'apple']);

  const ne = await registry.parse('https://music.163.com/#/playlist?id=987654321');
  assert.equal(ne.platform, 'netease');
  assert.equal(ne.tracks[0].mediaId, 'netease:1811921555');

  const qq = await registry.parse('https://y.qq.com/n/ryqq/playlist/765432109');
  assert.equal(qq.platform, 'qq');
  assert.equal(qq.tracks[0].mediaId, 'qq:003abc');

  const kg = await registry.parse('https://www.kugou.com/yy/special/single/556677.html');
  assert.equal(kg.platform, 'kugou');
  assert.equal(kg.tracks[0].mediaId, 'kugou:AABBCC1122');

  const yt = await registry.parse('https://music.youtube.com/playlist?list=PL1234567890abcd');
  assert.equal(yt.platform, 'youtube');
  assert.equal(yt.title, 'Yorushika Best');
  assert.equal(yt.tracks[0].artist, 'ヨルシカ');

  const sp = await registry.parse('https://open.spotify.com/playlist/37i9dQZF1DX0XUsuxWHRQd');
  assert.equal(sp.platform, 'spotify');
  assert.equal(sp.tracks[0].title, 'ただ君に晴れ');

  const am = await registry.parse('https://music.apple.com/jp/playlist/yorushika/pl.u-1234567890');
  assert.equal(am.platform, 'apple');
  assert.equal(am.tracks[0].title, 'だから僕は音楽を辞めた');
});

test('插件式 registerProvider 支持动态扩展新平台（预留插件广场接口）', async () => {
  const registry = createPlaylistImporterRegistry();
  registry.registerProvider({
    id: 'custom-test',
    name: '自定义插件源',
    match: url => (url.hostname === 'music.163.com' && url.searchParams.get('custom') ? 'c1' : null),
    importPlaylist: async () => ({
      platform: 'custom-test',
      platformName: '自定义插件源',
      playlistId: 'c1',
      title: '测试扩展歌单',
      sourceUrl: 'https://music.163.com/playlist?custom=1',
      tracks: [{ title: '藍二乗', artist: 'ヨルシカ' }],
    }),
  });
  assert.ok(registry.supportedPlatforms().some(p => p.id === 'custom-test'));
  assert.ok(typeof parseYouTubeHtml === 'function');
  assert.ok(typeof parseSpotifyEmbedHtml === 'function');
  assert.ok(typeof parseAppleMusicHtml === 'function');
});

test('歌单原名保留：过滤泛称占位标题并从页面标题或 Spotify oEmbed 还原真实原名', async () => {
  // 1. Embed 的 entity.name 为泛称“歌单”时，优先从 <title> 剥离后缀拿到真实原名
  const spotifyWithTitleTag = `<html><head><title>夜鹿深夜循环 - Spotify | Spotify</title></head><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: {
      pageProps: {
        state: {
          data: {
            entity: {
              name: '歌单',
              trackList: [{ title: '春泥棒', subtitle: 'ヨルシカ', uri: 'spotify:track:6abc123456' }],
            },
          },
        },
      },
    },
  })}</script></html>`;
  assert.equal(parseSpotifyEmbedHtml(spotifyWithTitleTag, '37i9dQZF1DX0XUsuxWHRQd').title, '夜鹿深夜循环');

  // 2. 当 Embed 页面完全没有非泛称标题时，自动回退 Spotify oEmbed 获取真实原名
  const spotifyGenericOnly = `<html><head><title>Spotify</title></head><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: {
      pageProps: {
        state: {
          data: {
            entity: {
              name: '歌单',
              trackList: [{ title: '花に亡霊', subtitle: 'ヨルシカ', uri: 'spotify:track:7def789012' }],
            },
          },
        },
      },
    },
  })}</script></html>`;
  const registry = createPlaylistImporterRegistry({
    fetch: async url => {
      const s = String(url);
      if (s.includes('/embed/playlist/')) return { ok: true, text: async () => spotifyGenericOnly };
      if (s.includes('/oembed?')) {
        return { ok: true, text: async () => JSON.stringify({ title: 'Yorushika Rainy Night' }) };
      }
      return { ok: false, status: 404, text: async () => '' };
    },
  });
  const sp = await registry.parse('https://open.spotify.com/playlist/37i9dQZF1DX0XUsuxWHRQd');
  assert.equal(sp.title, 'Yorushika Rainy Night');

  // 3. YouTube 泛称标题时从 og:title 还原真实原名
  const ytGeneric = `<html><head><meta property="og:title" content="エルマへの手紙 - YouTube Music"></head><script>var ytInitialData = ${JSON.stringify({
    metadata: { playlistMetadataRenderer: { title: 'Playlist' } },
    contents: [
      {
        playlistVideoRenderer: {
          videoId: 'Sw1Flgub9s8',
          title: { runs: [{ text: 'ノーチラス' }] },
          shortBylineText: { runs: [{ text: 'ヨルシカ' }] },
        },
      },
    ],
  })};</script></html>`;
  assert.equal(parseYouTubeHtml(ytGeneric, 'PL9999999999abcd').title, 'エルマへの手紙');
});

test('Apple Music 个人歌单：自动处理跨区 302 丢路径重定向并解析 serialized-server-data', async () => {
  const fakeSsdHtml = `<html><script type="application/json" id="serialized-server-data">${JSON.stringify({
    data: [
      {
        data: {
          sections: [
            {
              id: 'playlist-detail-header-section - pl.u-9N9L2a3F1q3jBMV',
              itemKind: 'containerDetailHeaderLockup',
              items: [{ title: 'test' }],
            },
            {
              id: 'track-list - pl.u-9N9L2a3F1q3jBMV',
              itemKind: 'trackLockup',
              items: [
                {
                  title: '爱爱爱',
                  artistName: '方大同',
                  contentDescriptor: { url: 'https://music.apple.com/cn/album/220365864?i=220365871' },
                },
                {
                  title: '飞机场的10:30',
                  subtitleLinks: [{ title: '陶喆' }],
                  contentDescriptor: { url: 'https://music.apple.com/cn/album/1416149926?i=1416149929' },
                },
              ],
            },
          ],
        },
      },
    ],
  })}</script></html>`;

  const registry = createPlaylistImporterRegistry({
    fetch: async url => {
      const s = String(url);
      // 模拟跨区 /kr/playlist/... 被 302 重定向到 /cn 首页
      if (s.includes('/kr/playlist/')) {
        return {
          ok: false,
          status: 302,
          headers: { get: name => (name.toLowerCase() === 'location' ? '/cn' : null) },
          text: async () => '',
        };
      }
      if (s.includes('/cn/playlist/test/pl.u-9N9L2a3F1q3jBMV')) {
        return { ok: true, status: 200, text: async () => fakeSsdHtml };
      }
      return { ok: false, status: 404, text: async () => '' };
    },
  });

  const am = await registry.parse('https://music.apple.com/kr/playlist/test/pl.u-9N9L2a3F1q3jBMV');
  assert.equal(am.platform, 'apple');
  assert.equal(am.title, 'test');
  assert.equal(am.tracks.length, 2);
  assert.deepEqual(
    am.tracks.map(t => `${t.title} - ${t.artist}`),
    ['爱爱爱 - 方大同', '飞机场的10:30 - 陶喆'],
  );
});
