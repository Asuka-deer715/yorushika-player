import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alignedReading, annotate, validLines, makeLexicon } from '../src/main/lyrics/kana-worker.cjs';
import { install, cached, verified } from '../src/main/lyrics/kana-dictionary.cjs';
import { createKanaService } from '../src/main/lyrics/kana-ipc.cjs';

test('local kana keeps okurigana, full-width Japanese offsets, and rejects mismatches', () => {
  assert.deepEqual(alignedReading('名作', 'めいさく', 2), {start:2,end:4,text:'めいさく'});
  assert.deepEqual(alignedReading('読む', 'よむ', 0), {start:0,end:1,text:'よ'});
  assert.deepEqual(alignedReading('お手紙', 'おてがみ', 0), {start:1,end:3,text:'てがみ'});
  assert.equal(alignedReading('読む', 'よみ', 0), null);
  assert.equal(alignedReading('来る', 'る', 0), null);
  assert.equal(alignedReading('走り出す', 'はしりだす', 0), null);
  assert.equal(alignedReading('名作', '<rt>', 0), null);
});

test('original Japanese only, no guess for ambiguous/missing entries, indices survive emoji', () => {
  const raw = Object.freeze(['🎐名作を読む', '明日', '名作']);
  const lexicon = new Map([['名作','めいさく'], ['読む','よむ'], ['明日','']]);
  const seg = new Intl.Segmenter('ja', {granularity:'word'});
  const rows = annotate(raw,lexicon,seg);
  assert.deepEqual(rows[0], [{start:2,end:4,text:'めいさく'}, {start:5,end:6,text:'よ'}]);
  assert.deepEqual(rows[1], []);
  assert.equal(rows[2][0].text,'めいさく');
  assert.deepEqual(annotate(['名作'],lexicon,seg),[[]]);
  assert.deepEqual(annotate(['纯中文', '新名作'],lexicon,seg),[[],[]]);
  assert.equal(raw[0], '🎐名作を読む');
});

test('limits for worker requests and compressed dictionary', async () => {
  for (const input of [null, {}, [1], ['a'.repeat(513)], Array(1001).fill('a'), Array(130).fill('a'.repeat(512))]) {
    assert.equal(validLines(input),false);
  }
  assert.equal(verified(Buffer.alloc(5916009)), false);
  assert.throws(() => makeLexicon(Buffer.from('no pack')));
  const svc = createKanaService(join(tmpdir(), 'no-kana-' + process.pid), () => assert.fail('unexpected network'));
  assert.equal(await svc.ready(),false);
  assert.equal(await svc.annotate(['名作を読む']),null);
  assert.equal(await svc.annotate(['a'.repeat(513)]),null);
  svc.close();
});

test('installation rejects redirects, wrong origin, truncated or oversized data without writing', async () => {
  const dir = await mkdtemp(join(tmpdir(),'kana-check-'));
  try {
    const file=join(dir,'test.dat.gz');
    for (const patch of [{redirected:true},{url:'https://example.invalid/'},{},
        {headers:new Headers({'content-length':'99999999'})},{body:[Buffer.alloc(5916010)]}]) {
      await assert.rejects(install(file, async (url, init) => {
        assert.equal(init.credentials,'omit'); assert.equal(init.redirect,'error');
        return {ok:true,status:200,url,headers:new Headers(),body:[Buffer.alloc(1)],...patch};
      }));
    }
    assert.deepEqual(await readdir(dir),[]);
    assert.equal(await cached(file),null);
  } finally { await rm(dir, {recursive:true,force:true}); }
});

// Optional integration path for the pinned dictionary; the normal test suite never downloads a pack.
test('pinned IPADIC: one installation, cold worker start, a second offline worker and no lyric upload',
  {skip: !process.env.YORU_TEST_IPADIC}, async () => {
    const dir=await mkdtemp(join(tmpdir(),'kana-pack-'));
    let requests=0;
    const service=createKanaService(dir,async (url,opts)=>{
      assert.ok(!opts.body); requests++;
      const data=await readFile(process.env.YORU_TEST_IPADIC);
      assert.equal(url, 'https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/tid_pos.dat.gz');
      // Electron's net.fetch can leave Response.url empty despite a successful direct response.
      return {url:'',ok:true,status:200,headers:new Headers(),body:[data]};
    });
    try {
      assert.deepEqual(await Promise.all([service.download(),service.download()]),[true,true]);
      for (let i=0;i<2;i++) {
        assert.ok(await service.ready());
        assert.ok(await service.download());
        const rows=await service.annotate(['古い名作を読む','明日','東京','名作']);
        assert.deepEqual(rows[0].map(r=>r.text),['ふる','めいさく','よ']);
        assert.deepEqual(rows[1],[]); assert.deepEqual(rows[2],[]);
        assert.deepEqual(rows[3], [{start:0,end:2,text:'めいさく'}]);
        service.close();
      }
      assert.equal(requests,1);
    } finally { service.close(); await rm(dir,{recursive:true,force:true}); }
  });
