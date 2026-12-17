import {type TimingPack} from '../../shared/lyric-timing-pack.js';
import {applyTimingPack,checkTimingPack,openTimingCalibration} from '../lyrics/timing-calibration.js';
import {safeTimingIdentity} from '../lyrics/timing-model.js';
import {formatText,t,translateMarkup} from '../localization/i18n.js';
import type {Player} from '../playback/player.js';
import {hubMatches,timingSongCandidate} from './hub-browser.js';
import {action,hubEmpty,hubFacts,hubModal,hubText as c,node} from './hub-controls.js';
import {readTimingFile,readTimingShelf,timingDuration,updateTimingShelf} from './timing-shelf.js';

const local=c; // UI strings are localized; song and pack names are never rewritten.
export function mountTimingHub(host:HTMLElement,player:Player) {
  host.innerHTML=translateMarkup(`
    <div class="hub-section-intro">
      <div class="hub-current"></div>
      <div class="hub-actions">
        <button type="button" class="home-text-link" data-calibrate>逐字校准</button>
        <button type="button" class="secondary" data-import-timing>导入时间轴</button>
        <input type="file" accept=".json,application/json" hidden>
      </div>
    </div>
    <div class="hub-browse-tools">
      <div class="hub-filters" role="group" aria-label="时间轴筛选"></div>
      <div class="hub-search-controls"><input type="search" placeholder="搜索歌曲、歌手或作者"></div>
    </div>
    <div class="hub-status-row"><div class="hub-catalog-status"></div><div class="hub-count"></div></div>
    <div class="hub-notice" role="status"></div>
    <div class="timing-rows"></div>
    <div class="hub-foot"><span>时间轴不含歌词原文或音频，仅保存在本机。</span><small>.yoru-timing.json · v1 · 128 KB</small></div>
  `);
  const get=<E extends HTMLElement=HTMLElement>(selector:string)=>host.querySelector<E>(selector)!;
  const search=get<HTMLInputElement>('[type=search]'),file=get<HTMLInputElement>('[type=file]');
  const rows=get('.timing-rows'),current=get('.hub-current'),notice=get('.hub-notice');
  search.setAttribute('aria-label',search.placeholder);
  get('.hub-catalog-status').textContent=local('只显示本机导入的时间轴，不联网，也不会上传歌词。',
    'ローカルに取り込んだタイミングのみ表示します。通信や歌詞のアップロードは行いません。',
    'Only local timing files are shown. No network or lyric uploads.');
  const say=(message='')=>{notice.textContent=message;};
  const storageError=()=>say(t('无法保存时间轴，请检查本地存储空间。'));
  const failure=()=>t('暂时无法核对，请打开播放页加载歌词后再试。');
  let packs:TimingPack[]=[];
  let onlyCandidate=false,alive=true;
  let detail:ReturnType<typeof hubModal>|undefined,changeDetail=()=>{};
  const lifecycle=new AbortController();
  try{packs=readTimingShelf(localStorage);}
  catch{say(t('本地时间轴列表损坏，未覆盖原有数据。'));}
  const filters=[
    action(local('全部本地','すべてのローカル項目','All local files'),()=>{onlyCandidate=false;render();},'hub-filter'),
    action(local('当前曲目的候选','現在の曲の候補','Candidates for this song'),()=>{onlyCandidate=true;render();},'hub-filter'),
  ];
  get('.hub-filters').append(...filters);

  function probable(pack:TimingPack) {
    try{return !!player.current&&player.current.kind==='audio'&&timingSongCandidate(safeTimingIdentity(player.current),pack.track);}
    catch{return false;}
  }
  const pointCount=(pack:TimingPack)=>pack.lines.reduce((n,l)=>n+l.anchors.length,0);
  function render(){
    if(!alive)return;
    current.textContent=player.current?formatText('当前歌曲：{1}',player.current.name):t('尚未选择歌曲');
    filters.forEach((b,index)=>b.setAttribute('aria-pressed',String((index===1)===onlyCandidate)));
    const results=packs.filter(p=>(!onlyCandidate||probable(p))&&hubMatches(search.value,p.name,p.author,p.track.title,p.track.artist));
    get('.hub-count').textContent=local('找到 ','検索結果：','Timing files: ')+results.length+local(' 份','件','');
    rows.replaceChildren();
    for(const pack of results){
      const row=node('article','','hub-card');
      const info=node('div','','hub-details');
      info.append(node('strong',pack.track.title),node('small',pack.track.artist+' · '+timingDuration(pack.track.durationMs)));
      info.append(node('small',pack.name+' · '+pack.author+' · '+formatText('{1} 行 · {2} 个时间点',pack.lines.length,pointCount(pack))));
      const badge=node('div','','hub-badges');
      badge.append(node('span',local('本机导入','ローカルから取り込み','Local import')),
        node('span',probable(pack)?local('同曲候选 · 待核对','同じ曲の候補・要照合','Song candidate · Check needed'):
          local('时间轴 v1','タイミング v1','Timing v1')));
      info.append(badge);
      const buttons=node('div','','hub-actions');
      const open=action(local('详情与核对','詳細・照合','Details & check'),()=>inspect(pack,open),'secondary');
      open.dataset.timingDetail='';
      buttons.append(open);row.append(info,buttons);rows.append(row);
    }
    if(results.length)return;
    if(search.value.trim()){
      rows.append(hubEmpty(local('没有找到匹配的时间轴','一致するタイミングがありません','No matching timing files'),
        local('试试歌曲、歌手或作者的部分名称。','曲名・歌手名・作者名の一部で検索してください。','Try part of the song, artist, or author name.'),
        action(local('清除搜索','検索をクリア','Clear search'),()=>{search.value='';render();search.focus();})));
    }else if(onlyCandidate){
      rows.append(hubEmpty(local('当前歌曲没有本地候选','この曲の候補がありません','No local candidates for this song'),
        player.current?local('候选按曲名和歌手筛选。即使同名，也需要核对时长和歌词版本。',
          '候補は曲名と歌手で絞ります。同名でも時間と歌詞の照合が必要です。','Candidates are filtered by song and artist. Duration and lyrics still need checking.'):
          local('先在播放器选一首歌，或切回查看全部已导入时间轴。','曲を選ぶか、取り込んだタイミングをすべて表示してください。','Select a song, or switch back to all imported timing files.'),
        action(local('查看全部本地文件','すべてのローカル項目を見る','Show all local files'),()=>{onlyCandidate=false;render();})));
    }else{
      rows.append(hubEmpty(local('还没有导入时间轴','タイミングが未登録です','No timing files imported'),
        local('导入他人分享的 JSON，或在逐字校准中制作。导入不会更改歌曲，核对后由你确认应用。',
          '共有された JSON を取り込むか、文字単位の調整で作成できます。曲に適用するには照合と確認が必要です。',
          'Import a shared JSON file or create one in word timing calibration. Nothing changes until you check and apply.'),
        action(t('导入时间轴'),()=>file.click(),'secondary')));
    }
  }
  function inspect(pack:TimingPack,trigger?:HTMLElement) {
    detail?.dispose();
    let revision=0;
    let state:'initial'|'checking'|'matched'|'applying'|'applied'='initial';
    const card=hubModal(host,pack.track.title,()=>trigger?.isConnected?trigger:search,()=>{
      revision++;detail=undefined;changeDetail=()=>{};
    });
    detail=card;
    const detailHeader=node('p',pack.track.artist+' · '+pack.name,'hub-detail-note');
    const result=node('p','','hub-detail-status');result.setAttribute('role','status');
    const facts=hubFacts([
      [local('作者','作者','Author'),pack.author],
      [local('来源','提供元','Source'),local('本机导入 · 时间轴 v1','ローカル取り込み · v1','Local import · Timing v1')],
      [local('录音时长','録音時間','Recording length'),timingDuration(pack.track.durationMs)],
      [local('校准内容','調整内容','Contents'),formatText('{1} 行 · {2} 个时间点',pack.lines.length,pointCount(pack))],
    ]);
    const caution=node('p',local('必须与当前歌曲的录音时长和原文歌词相符。应用会替换这首歌的现有校准。',
      '現在の曲の長さと元の歌詞に一致する必要があります。適用するとこの曲の調整を置き換えます。',
      'Recording length and original lyrics must match. Applying replaces this song’s existing timing adjustment.'),'hub-detail-note');
    card.body.append(detailHeader,facts,caution,result);
    async function verify(){
      const applying=state==='matched';
      if(!applying&&state!=='initial'&&state!=='applied')return;
      const version=++revision;
      state=applying?'applying':'checking';paint();
      const problem=await (applying?applyTimingPack(pack):checkTimingPack(pack)).catch(failure);
      if(!alive||!card.element.isConnected||revision!==version)return;
      if(problem){state='initial';result.textContent=t(problem);}
      else if(applying){state='applied';result.textContent=formatText('已为《{1}》应用时间轴。',pack.track.title);}
      else{
        state='matched';
        result.textContent=local('曲目、时长和歌词版本一致。请确认是否应用。',
          '曲、長さ、歌詞の版が一致しました。適用するか確認してください。',
          'Song, duration and lyric version match. Confirm to apply.');
      }
      paint();
      card.footer.querySelector<HTMLElement>('[data-timing-primary]')?.focus({preventScroll:true});
    }
    function paint(){
      const busy=state==='checking'||state==='applying';
      if(busy)result.textContent=local('正在核对歌曲与歌词版本…','曲と歌詞の版を照合中…','Checking the song and lyric version…');
      const check=action(state==='matched'?t('确认应用'):local('核对当前歌曲','現在の曲と照合','Check current song'),()=>void verify(),'primary');
      check.dataset.timingPrimary='';
      check.disabled=busy||!player.current||player.current.kind!=='audio';
      const save=action(t('导出时间轴'),()=>void (async()=>{
        try{if(await window.themeHub.exportTimingPack(pack)&&card.element.isConnected)result.textContent=t('已导出时间轴');}
        catch{if(card.element.isConnected)result.textContent=t('导出失败，请使用未占用的 JSON 文件名。');}
      })(),'quiet');
      const remove=action(t('移出列表'),()=>{
        try{packs=updateTimingShelf(localStorage,pack,true);card.element.close();render();say(t('已移出列表，不影响歌曲的现有校准。'));}
        catch{result.textContent=t('无法保存时间轴，请检查本地存储空间。');}
      },'quiet');
      remove.disabled=busy;
      card.footer.replaceChildren(remove,save,card.done,check);
    }
    changeDetail=()=>{
      revision++;state='initial';
      result.textContent=player.current?.kind==='audio'?local('当前播放或歌词已更新，请重新核对。',
        '再生または歌詞が変更されました。再度照合してください。','The current song or lyrics changed. Check again.'):
        local('请先选择并打开歌曲的播放页。','曲を選び、再生画面を開いてください。','Select a song and open Now Playing first.');
      paint();
    };
    if(player.current?.kind!=='audio')result.textContent=local('请先选择并打开歌曲的播放页。',
      '曲を選び、再生画面を開いてください。','Select a song and open Now Playing first.');
    paint();card.open();
  }

  search.oninput=render;
  get('[data-calibrate]').onclick=()=>void openTimingCalibration().catch(()=>say(failure()));
  get('[data-import-timing]').onclick=()=>file.click();
  file.onchange=async()=>{
    const input=file.files?.[0];file.value='';
    if(!input)return;
    let p:TimingPack;
    try{p=await readTimingFile(input);}
    catch(error){
      if(!alive)return;
      const reason=error instanceof Error?error.message:'';
      say(t(['anchor','line','lines'].includes(reason)?'时间点无效，请检查行号、字序和时间顺序。':'请选择不超过 128 KB 的 v1 时间轴 JSON。'));
      return;
    }
    if(!alive)return;
    try{packs=updateTimingShelf(localStorage,p);}
    catch{storageError();return;}
    search.value='';onlyCandidate=false;
    say(local('已保存到本机，还未应用到歌曲。','ローカルに保存しました。曲には未適用です。','Saved locally. Not applied to the song.'));
    render();inspect(p);
  };
  let item=player.current?.id;
  const onPlayer=()=>{if(item!==player.current?.id){item=player.current?.id;changeDetail();}render();};
  player.addEventListener('change',onPlayer,{signal:lifecycle.signal});
  window.addEventListener('lyric-calibration-reset',()=>{changeDetail();render();},{signal:lifecycle.signal});
  render();
  return ()=>{alive=false;lifecycle.abort();detail?.dispose();};
}
