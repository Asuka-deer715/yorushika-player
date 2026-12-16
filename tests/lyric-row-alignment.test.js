import test from 'node:test';
import assert from 'node:assert/strict';
import {playbackLyricRows} from '../dist/browser/desktop/lyrics/lyric-row-alignment.js';

const line=(time,text)=>({time,text});
const all=['original','translation','romaji'];
const rows=(original,translation=[],romaji=[],enabled=all)=>playbackLyricRows({original,translation,romaji},enabled);
const main=items=>items.filter(r=>!r.secondary);
const secondary=items=>items.filter(r=>r.secondary);
const texts=(r,k)=>r.tracks[k].map(l=>l.text);
const tally=(items,k)=>items.flatMap(r=>r.tracks[k]).map(l=>l.text).sort();

test('原文主行保留先显示原文；精确和轻微偏移的译文与罗马音同组',()=>{
 const o=[line(15.27,'一'),line(22.12,'二'),line(31.26,'三')];
 const t=[line(15.09,'译一'),line(22.12,'译二'),line(31.55,'译三')];
 const r=[line(15.06,'音一'),line(22.25,'音二'),line(31.26,'音三')];
 const result=rows(o,t,r);
 assert.deepEqual(result.map(row=>[row.time,row.secondary]),[[15.27,false],[22.12,false],[31.26,false]]);
 assert.deepEqual(result.map(row=>row.tracks.original[0]),o);
 assert.deepEqual(result.map(row=>row.tracks.translation[0]),t);
 assert.deepEqual(result.map(row=>row.tracks.romaji[0]),r);
});

test('兩個提前 .3 秒以上的譯／音，有相鄰可靠锚点和成組偏移时仍保留在原句下',()=>{
 const o=[line(0,'credit'),line(9.16,'一'),line(11.53,'二'),line(13.74,'三')];
 const t=[line(8.48,'译一'),line(10.84,'译二'),line(13.74,'译三')];
 const r=[line(8.57,'音一'),line(10.90,'音二'),line(13.67,'音三')];
 const result=rows(o,t,r);
 assert.deepEqual(main(result).map(row=>texts(row,'translation')),[[],['译一'],['译二'],['译三']]);
 assert.deepEqual(main(result).map(row=>texts(row,'romaji')),[[],['音一'],['音二'],['音三']]);
 assert.deepEqual(secondary(result),[]);
 assert.deepEqual(main(rows(o,t,r,['original','translation'])).map(row=>texts(row,'translation')),
  main(result).map(row=>texts(row,'translation')));
});

test('跨过大间隔、遇到近似等距或者抢占精确行的辅轨仍可读，保持时间顺序且不占主轴',()=>{
 const o=[line(10,'A'),line(10.2,'B'),line(13,'C'),line(16,'D'),line(16.22,'E'),line(20,'F')];
 const t=[line(9.98,'near exact'),line(10,'exact'),line(10,'same exact stamp'),line(10.105,'between'),
   line(2,'far away'),line(13.24,'less close'),line(13.10,'nearest'),line(16.11,'equidistant'),line(24,'outside')];
 const r=[line(2.05,'unpaired pronunciation'),line(20,'exact pronunciation')];
 const result=rows(o,t,r);
 assert.deepEqual(main(result).map(x=>texts(x,'translation')),[['exact','same exact stamp'],[],['nearest'],[],[],[]]);
 assert.deepEqual(secondary(result).map(x=>x.time),[2,2.05,9.98,10.105,13.24,16.11,24]);
 for(const [k,input] of [['translation',t],['romaji',r],['original',o]])assert.deepEqual(tally(result,k),input.map(l=>l.text).sort());
 assert(secondary(result).every(row=>row.tracks.original.length===0));
 const tie=rows([line(5,'A')],[line(4.9,'before'),line(5.1,'after')]);
 assert.deepEqual(main(tie).map(row=>texts(row,'translation')),[[]]);
 assert.deepEqual(secondary(tie).map(row=>row.time),[4.9,5.1]);
});

test('可靠锚点之间的唯一顺序同句可消化小偏差，不推断整轨偏移',()=>{
 const o=[line(5,'A'),line(8,'B'),line(11,'C')];
 const r=rows(o,[line(5,'a'),line(8.82,'b'),line(11,'c')]);
 assert.deepEqual(main(r).map(x=>texts(x,'translation')),[['a'],['b'],['c']]);
 const untrusted=rows(o,[line(1.8,'a'),line(4.7,'b'),line(7.62,'c')]);
 assert.equal(tally(untrusted,'translation').length,3);
 assert.equal(secondary(untrusted).length,2);
});

test('存储偏移不会重绑译文、修改原句播放时间或替换逐字校准的对象',()=>{
 const original={time:11.5,baseTime:10,text:'月',words:[{start:11.5,duration:.36,text:'月'}]};
 const translation={time:9.93,baseTime:9.93,text:'月亮'};
 const result=rows([original,line(21,'雨')],[translation]);
 assert.equal(result[0].time,11.5);
 assert.strictEqual(result[0].tracks.original[0],original);
 assert.strictEqual(result[0].tracks.translation[0],translation);
 assert.equal(translation.time,9.93);
});

test('无带轴原文时保留仅辅助轨的原有时间行，纯文本和语言开关仍照旧',()=>{
 const plain=line(null,'原文');
 const r=rows([plain],[line(3,'译一'),line(8,'译二'),line(null,'平文')],[line(3,'roman')]);
 assert.deepEqual(r.map(row=>[row.time,row.secondary]),[[3,false],[8,false]]);
 assert.deepEqual(r[0].tracks.romaji,[line(3,'roman')]);
 assert.deepEqual(rows([plain],[line(3,'隐藏')],[],['original']),[]);
 assert.deepEqual(rows([line(5,'orig')],[line(5,'hidden')],[],['original'])[0].tracks.translation,[]);
});
