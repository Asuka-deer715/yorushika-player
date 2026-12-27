import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const require = createRequire(import.meta.url);
const { parseCatalogUpdates, syncCatalogUpdates } = require('../src/main/catalog/catalog-updates.cjs');
const { fetchCommunityFanart } = require('../src/main/catalog/community-fanart.cjs');

test('远端缺少必要字段时保留有效缓存，合法空列表仍可更新', async () => {
  const root=resolve('.runtime/tests');mkdirSync(root,{recursive:true});const dir=mkdtempSync(join(root,'invalid-remote-'));
  try {
    const catalog=join(dir,'catalog.json');const fanart=join(dir,'fanart.json');
    const oldCatalog=JSON.stringify({releases:[],descriptions:{saved:'保留'}});
    const oldFanart=JSON.stringify({items:[{id:'1',title:'作品',author:'作者',imageUrl:'https://fanart.yorushika-player.workers.dev/images/1'}]});
    writeFileSync(catalog,oldCatalog);writeFileSync(fanart,oldFanart);
    const response=text=>async()=>({ok:true,text:async()=>text});
    await syncCatalogUpdates(catalog,response('{}'));await fetchCommunityFanart(fanart,response('{}'));
    assert.equal(readFileSync(catalog,'utf8'),oldCatalog);assert.equal(readFileSync(fanart,'utf8'),oldFanart);
    let cancelled=false;const oversized=async()=>({ok:true,body:{getReader:()=>({read:async()=>({done:false,value:new Uint8Array(512*1024+1)}),cancel:async()=>{cancelled=true;},releaseLock:()=>{}})}});
    await syncCatalogUpdates(catalog,oversized);assert.equal(cancelled,true);assert.equal(readFileSync(catalog,'utf8'),oldCatalog);
    const fresh=await fetchCommunityFanart(fanart,response('{"items":[]}'));assert.equal(fresh.items.length,0);
  } finally {rmSync(dir,{recursive:true});}
});

test('parseCatalogUpdates 清洗远程目录并过滤非法协议与无效条目', () => {
  const parsed = parseCatalogUpdates({
    version: 1,
    updatedAt: '2026-12-20',
    releases: [
      {
        id: 'remote-apple-999',
        name: '新曲テスト',
        date: '2026-12-20',
        category: 'band',
        tracks: ['新曲テスト'],
        source: 'https://music.apple.com/album/999',
      },
      {
        id: 'bad-date',
        name: '无效日期',
        date: 'not-a-date',
        category: 'band',
        tracks: ['x'],
      },
    ],
    descriptions: { 'remote-apple-999': '2026 年冬发行的新单曲。' },
    appleMusicUrls: {
      'remote-apple-999': 'https://music.apple.com/album/999',
      evil: 'javascript:alert(1)',
    },
  });

  assert.equal(parsed.releases.length, 1);
  assert.equal(parsed.releases[0].id, 'remote-apple-999');
  assert.equal(parsed.descriptions['remote-apple-999'], '2026 年冬发行的新单曲。');
  assert.equal(parsed.appleMusicUrls['remote-apple-999'], 'https://music.apple.com/album/999');
  assert.equal(parsed.appleMusicUrls.evil, undefined);
});

test('syncCatalogUpdates 联网同步写盘缓存，离线时自动回退本地缓存', async () => {
  const root = resolve('.runtime/tests');
  mkdirSync(root, { recursive: true });
  const dir = mkdtempSync(join(root, 'catalog-updates-'));
  const cacheFile = join(dir, 'catalog-updates.json');
  try {
    const payload = {
      version: 1,
      updatedAt: '2026-12-20',
      releases: [
        {
          id: 'remote-apple-1001',
          name: '冬の詩',
          date: '2026-12-20',
          category: 'band',
          tracks: ['冬の詩'],
          source: 'https://music.apple.com/album/1001',
        },
      ],
      descriptions: { 'remote-apple-1001': '冬日新单曲。' },
      appleMusicUrls: { 'remote-apple-1001': 'https://music.apple.com/album/1001' },
    };

    const calls = [];
    const online = await syncCatalogUpdates(cacheFile, async url => {
      calls.push(url);
      if (url.includes('/Yorushika-Player/')) return {ok:false};
      return {ok:true,text:async()=>JSON.stringify(payload)};
    });
    assert.equal(calls.length,2);
    assert.match(calls[0], /Yorushika-Player/);
    assert.match(calls[1], /Asuka-deer715/);
    assert.equal(online.releases.length, 1);
    assert.equal(online.releases[0].name, '冬の詩');

    // 新仓库迁移完成后直接使用新地址，不请求旧地址。
    const migrated = [];
    const updated = await syncCatalogUpdates(cacheFile, async url => {
      migrated.push(url);
      return {ok:true,text:async()=>JSON.stringify(payload)};
    });
    assert.deepEqual(migrated, ['https://raw.githubusercontent.com/Yorushika-Player/yorushika-player/main/catalog-updates.json']);
    assert.deepEqual(updated, online);
    // 新源返回非目录 JSON 时也应回退，而不覆盖缓存。
    const invalid = [];
    const recovered = await syncCatalogUpdates(cacheFile, async url => {
      invalid.push(url);
      return {ok:true,text:async()=>url.includes('/Yorushika-Player/')?'{}':JSON.stringify(payload)};
    });
    assert.equal(invalid.length,2);
    assert.deepEqual(recovered,online);

    // 模拟断网，验证无报错且返回上次缓存
    const offline = await syncCatalogUpdates(cacheFile, async () => {
      throw new Error('offline');
    });
    assert.equal(offline.releases.length, 1);
    assert.equal(offline.descriptions['remote-apple-1001'], '冬日新单曲。');
  } finally {
    rmSync(dir, { recursive: true });
  }
});
