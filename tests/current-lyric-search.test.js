import test from 'node:test';
import assert from 'node:assert/strict';
import {indexCurrentLyrics} from '../dist/browser/desktop/lyrics/current-lyric-search.js';

const song = () => ({offset:250, tracks:{
  original:[
    {time:8,text:'｜朝露《あさつゆ》 を 数える'},
    {time:1,text:'朝露を数える'},
    {time:11,text:'{向日葵|ひまわり}の温室'},
    {time:16,text:'白いコップとＡＢＣ'},
    {time:null,text:'旁注　小熊🎐'},
  ],
  translation:[{time:1,text:'数一数 朝露'},{time:8,text:'数一数早晨的露珠'}],
  romaji:[{time:8,text:'Asatsuyu o kazoeru'}],
}});

test('本曲搜索按时间排序，同秒多轨去重，保留重复唱段并且只计一次偏移',()=>{
  const lyrics=song(), original=structuredClone(lyrics), find=indexCurrentLyrics(lyrics);
  assert.deepEqual(find('朝露').map(row=>row.time),[1.25,8.25]);
  assert.deepEqual(find('朝露を数').map(row=>row.time),[1.25,8.25]);
  assert.equal(find('数一数早晨')[0].time,8.25);
  assert.equal(find('ASATSUYUOKAZOERU')[0].time,8.25);
  assert.deepEqual(lyrics,original);
});
test('显式假名与日文底文均可搜，控制符不作为正文，半角、全角和组合假名规范化',()=>{
  const find=indexCurrentLyrics(song());
  assert.equal(find('あさつゆを')[0].time,8.25);
  assert.equal(find('ひまわりの温室')[0].time,11.25);
  assert.equal(find('向日葵の')[0].text,'向日葵の温室');
  assert.equal(find('ｺｯﾌﾟとabc')[0].time,16.25);
  assert.equal(find('コッフ\u309a')[0].time,16.25);
  for(const q of ['　','', '《','|','|ひまわり','^.*$'])assert.deepEqual(find(q),[]);
});
test('无时间歌词可查阅但不产生虚构跳转，负偏移不跳到零前；没有歌词时为空',()=>{
  const data=song(); data.offset=-3000;
  const find=indexCurrentLyrics(data);
  assert.deepEqual(find('小熊🎐'),[{time:null,text:'旁注　小熊🎐'}]);
  assert.equal(find('朝露')[0].time,0);
  assert.deepEqual(indexCurrentLyrics({offset:0,tracks:{original:[],translation:[],romaji:[]}})('朝露'),[]);
});
