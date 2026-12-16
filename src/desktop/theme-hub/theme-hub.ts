import {decodePack,fields,licenses,maxPackBytes,validCatalog,validPack,samePack,type HubResult,type ThemePack} from '../../shared/theme-pack.js';
import {mountRainCity} from '../playback/rain-city.js';
import {formatText,t,translateMarkup} from '../localization/i18n.js';
import {presets,type Palette,type ThemeManager} from '../settings/theme.js';
import {seedPacks} from './theme-seeds.js';
import {action,hubEmpty,hubFacts,hubModal,hubText as c,node} from './hub-controls.js';
import {browseThemes,themeEntries,type HubSource,type HubType,type ThemeEntry} from './hub-browser.js';

const title=(p:ThemePack)=>seedPacks.some(seed=>samePack(seed,p))?t(p.name):p.name;
const license=(p:ThemePack)=>p.license==='personal'?c('仅限个人使用','個人利用のみ','Personal use only'):p.license;
const origin=(key:HubSource)=>({
  bundled:c('随播放器附送','プレーヤー同梱','Included'),
  community:c('已验证的社区目录','検証済みコミュニティ','Verified community'),
  installed:c('已安装','インストール済み','Installed'),
  imported:c('从本机文件预览','ローカルファイル','Local file'),
})[key];
const format=(p:ThemePack)=>p.version===2?c('雨城动态主题 · v2','雨の街テーマ · v2','Rain City scene · v2'):
  c('六色配色 · v1','6 色パレット · v1','Six-color palette · v1');

export function mountThemeHub(host:HTMLElement,themes:ThemeManager,edit:()=>void) {
  host.innerHTML=translateMarkup(`
    <div class="hub-section-intro">
      <div class="hub-current"></div>
      <div class="hub-actions">
        <button type="button" class="secondary" data-file>导入主题包</button>
        <details class="hub-creator"><summary></summary><div class="hub-actions">
          <button type="button" class="home-text-link" data-edit>制作配色</button>
          <button type="button" class="home-text-link" data-export>导出当前配色</button>
        </div></details>
        <input type="file" accept=".json,application/json" hidden>
      </div>
    </div>
    <form class="hub-export" hidden>
      <label>配色名称<input name="name" maxlength="40" required></label>
      <label>署名<input name="author" maxlength="40" required></label>
      <label>许可<select name="license"></select></label>
      <button type="submit" class="secondary">保存文件</button>
      <button type="button" class="home-text-link" data-cancel>取消</button>
    </form>
    <div class="hub-browse-tools">
      <div class="hub-filters" role="group" aria-label="主题来源"></div>
      <div class="hub-search-controls">
        <input type="search" placeholder="搜索配色或作者">
        <select data-kind></select>
      </div>
    </div>
    <div class="hub-status-row"><div class="hub-catalog-status" role="status"></div><div class="hub-actions"><span class="hub-count"></span></div></div>
    <div class="hub-notice" role="status"></div>
    <div class="hub-grid"></div>
  `);
  const get=<E extends HTMLElement=HTMLElement>(selector:string)=>host.querySelector<E>(selector)!;
  const search=get<HTMLInputElement>('[type=search]'),file=get<HTMLInputElement>('[type=file]');
  const form=get<HTMLFormElement>('form'),current=get('.hub-current'),grid=get('.hub-grid');
  const filter=get<HTMLSelectElement>('[data-kind]'),notice=get('.hub-notice'),catalogStatus=get('.hub-catalog-status');
  const creator=get<HTMLDetailsElement>('.hub-creator');
  creator.querySelector('summary')!.textContent=c('制作与分享','制作と共有','Create & share');
  search.setAttribute('aria-label',search.placeholder);
  filter.setAttribute('aria-label',c('主题类型','テーマの種類','Theme type'));
  for(const [key,label] of [
    ['all',c('全部类型','すべての種類','All types')],
    ['palette',c('六色配色','6 色パレット','Color palettes')],
    ['scene',c('动态主题','動くテーマ','Animated themes')],
  ])filter.append(new Option(label,key));
  const rain=presets.find(p=>p.id==='rain')!;
  const bundled=[...seedPacks,...(validPack(rain?.pack)?[rain.pack]:[])];
  const installed=()=>themes.custom.map(p=>p.pack).filter(validPack);
  let remote:ThemePack[]=[], imported:ThemePack|undefined, preview:ThemePack|undefined;
  let remoteSource:HubResult['source']|undefined,remoteRevision=0,loading=false,alive=true;
  let source:HubSource|'all'='all';
  let detail:ReturnType<typeof hubModal>|undefined;
  const saved=(p:ThemePack)=>themes.findPack(p)??(validPack(rain?.pack)&&samePack(rain.pack,p)?rain:undefined);
  const say=(message='')=>{notice.textContent=message;};
  const statusFor=(key:HubSource|'all')=>key==='all'?c('全部','すべて','All'):({
    bundled:c('随附主题','同梱テーマ','Included'),
    community:c('社区目录','コミュニティ目録','Community'),
    installed:c('已安装','インストール済み','Installed'),
    imported:origin('imported'),
  })[key];
  const tabs=(['all','community','installed'] as const).map(key=>{
    const b=action(statusFor(key),()=>{source=key;render();},'hub-filter');
    b.dataset.source=key;return b;
  });
  get('.hub-filters').append(...tabs);
  const reload=action(c('检查目录','目録を更新','Check catalog'),()=>void refresh(),'home-text-link');
  reload.dataset.hubRefresh='';
  get('.hub-count').after(reload);
  const themeType=()=>filter.value as HubType;
  function showCurrent() {
    const active=themes.current;
    const pack=active.pack && bundled.find(p=>samePack(p,active.pack!));
    const name=pack?title(pack):active.id.startsWith('custom-')?active.name:t(active.name);
    const titleNow=preview?formatText('正在预览：{1}',title(preview)):formatText('当前配色：{1}',name);
    current.replaceChildren(node('strong',titleNow));
    if(!preview){
      const previous=themes.previous;
      if(previous)current.append(action('恢复上一套',()=>{if(apply(previous))say(t('已应用配色'));}));
      if(active.id!==presets[0].id)current.append(action('恢复默认配色',()=>{if(apply(presets[0]))say(t('已应用配色'));}));
    }
    get<HTMLButtonElement>('[data-export]').disabled=!!preview;
    get('[data-export]').textContent=t(active.pack?.version===2?'导出雨城主题':'导出当前配色');
  }
  function apply(p:Palette) {
    try{themes.apply(p);preview=undefined;form.hidden=true;render();return true;}
    catch{say(t('无法保存配色，请检查本地存储空间。'));return false;}
  }
  function print(p:ThemePack,full=false) {
    const panel=node('div','','hub-print'+(full?' is-detail':''));
    for(const key of fields)panel.style.setProperty('--'+key,p.colors[key]);
    const label=node('span',title(p),'hub-name');
    const swatches=node('span','','theme-swatches');swatches.setAttribute('aria-hidden','true');
    for(const key of fields){const dot=node('i');dot.style.backgroundColor=p.colors[key];swatches.append(dot);}
    panel.append(label,swatches);
    return panel;
  }
  function entrySources(entry:ThemeEntry) {
    return entry.sources.map(key=>key==='community'&&remoteSource==='cache'?
      c('已验证离线缓存','検証済みオフライン保存','Verified offline cache'):origin(key));
  }
  function open(entry:ThemeEntry,trigger?:HTMLElement) {
    detail?.dispose();
    const p=entry.pack;
    let stopRain=()=>{};
    const card=hubModal(host,title(p),()=>trigger?.isConnected?trigger:search,()=>{
      stopRain();
      if(preview){themes.preview(null);preview=undefined;}
      if(imported&&samePack(imported,p))imported=undefined;
      detail=undefined;render();
    });
    detail=card;
    const sample=print(p,true);
    const localNote=node('p',c('试用只改变当前界面，不保存。安装后仍需点「应用」才会切换。',
      '試用は保存されません。インストール後、「適用」で切り替わります。','Trying is temporary. Installing does not apply the theme.'),'hub-detail-note');
    const note=node('p','','hub-detail-status');note.setAttribute('role','status');
    card.body.append(sample,hubFacts([
      [c('作者','作者','Author'),p.author],
      [c('来源','提供元','Source'),entrySources(entry).join(' · ')],
      [c('授权','ライセンス','License'),license(p)],
      [c('兼容格式','対応形式','Format'),format(p)],
    ]),localNote,note);
    function controls(){
      const active=saved(p),inUse=active?.id===themes.current.id;
      const tryStyle=action(preview?c('停止试用','試用を終了','Stop trying'):c('试用到界面','画面で試す','Try in app'),()=>{
        try{preview=preview?undefined:p;themes.preview(preview??null);showCurrent();controls();}
        catch{note.textContent=c('无法试用此主题。','このテーマを試せません。','This theme could not be previewed.');}
      },'quiet');
      const primary=action(inUse?c('使用中','使用中','In use'):active?c('应用主题','適用','Apply theme'):c('安装主题','インストール','Install theme'),()=>{
        try {
          if(active){
            if(apply(active))note.textContent=c('已应用主题。','テーマを適用しました。','Theme applied.');
            else note.textContent=t('无法保存配色，请检查本地存储空间。');
          }else{
            themes.install(p);
            note.textContent=c('已安装，尚未应用。','インストールしました。まだ適用していません。','Installed. Not applied yet.');
            render();
          }
        }catch{note.textContent=t('无法安装，请清理已安装配色或检查存储空间。');}
        controls();card.footer.querySelector<HTMLElement>('[data-detail-primary]')?.focus({preventScroll:true});
      },'primary');
      primary.disabled=inUse;primary.dataset.detailPrimary='';
      const extra:HTMLButtonElement[]=[];
      if(active&&active!==rain&&!inUse)extra.push(action('移除配色',()=>{
        try{
          if(preview){themes.preview(null);preview=undefined;}
          themes.remove(active.id);note.textContent=t('已移除配色');render();controls();
        }catch{note.textContent=t('无法保存配色，请检查本地存储空间。');}
      },'quiet'));
      card.footer.replaceChildren(...extra,tryStyle,card.done,primary);
    }
    controls();card.open();
    if(p.version===2)stopRain=mountRainCity(sample,null,p.playback.params);
  }
  function catalogLabel() {
    if(loading)return c('正在核对社区目录…','コミュニティ目録を確認中…','Checking the community catalog…');
    if(remoteSource==='disabled')return '';
    if(remoteSource==='network')return c('已验证社区目录 · 修订 ','検証済み目録 · リビジョン ','Verified community catalog · Revision ')+remoteRevision;
    if(remoteSource==='cache')return c('离线 · 使用上次验证的目录 · 修订 ','オフライン · 検証済み目録 · リビジョン ','Offline · Last verified catalog · Revision ')+remoteRevision;
    return c('社区目录暂不可用；随附与已安装主题不受影响。',
      'コミュニティ目録に接続できません。同梱・インストール済みテーマは利用できます。',
      'Community catalog unavailable. Included and installed themes still work.');
  }
  async function refresh() {
    if(loading)return;
    loading=true;render();
    try{
      const result=await window.themeHub.list();
      if(!alive)return;
      if(result.catalog&&validCatalog(result.catalog)){
        remote=result.catalog.themes;remoteRevision=result.catalog.revision;
        remoteSource=result.source==='network'?'network':'cache';
      }else if(result.source==='disabled'){
        remote=[];remoteRevision=0;remoteSource='disabled';
      }else remoteSource=remoteRevision?'cache':'offline';
    }catch{if(!alive)return;remoteSource=remoteRevision?'cache':'offline';}
    finally{if(alive){loading=false;render();}}
  }
  function render() {
    if(!alive)return;
    showCurrent();
    for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.source===source));
    const entries=themeEntries([['imported',imported?[imported]:[]],['community',remote],['installed',installed()]]);
    const results=browseThemes(entries,source,themeType(),search.value,title,e=>[format(e.pack),...entrySources(e)]);
    const status=catalogLabel();
    catalogStatus.textContent=status;
    catalogStatus.hidden=!status;
    reload.hidden=remoteSource==='disabled';reload.disabled=loading;
    get('.hub-count').textContent=c('找到 ','検索結果：','Themes: ')+results.length+c(' 套','件','');
    grid.replaceChildren();
    for(const entry of results) {
      const p=entry.pack,inUse=saved(p)?.id===themes.current.id;
      const card=node('article','','hub-card');
      const view=action(c('查看主题','テーマを見る','View theme'),()=>open(entry,view),'hub-card-open');
      view.dataset.themeDetail='';
      view.setAttribute('aria-label',c('查看主题：','テーマを見る：','View theme: ')+title(p));
      view.replaceChildren(print(p));
      const info=node('div','','hub-details');
      info.append(node('strong',title(p)),node('small',p.author+' · '+format(p)));
      const badges=node('div','','hub-badges');
      for(const label of entrySources(entry))badges.append(node('span',label));
      if(inUse)badges.append(node('span',c('使用中','使用中','In use'),'is-current'));
      info.append(badges);
      const footer=node('div','','hub-actions');
      const details=action(c('详情与试用','詳細・試用','Details & preview'),()=>open(entry,details),'secondary');
      footer.append(details);card.append(view,info,footer);grid.append(card);
    }
    if(results.length)return;
    if(search.value.trim()||themeType()!=='all'){
      grid.append(hubEmpty(c('没有找到匹配的主题','一致するテーマがありません','No matching themes'),
        c('试试较短的名称、作者，或清除过滤条件。','短い名前や作者名で検索するか、絞り込みを解除してください。','Try a shorter name or author, or clear filters.'),
        action(c('清除筛选','絞り込みを解除','Clear filters'),()=>{search.value='';filter.value='all';render();search.focus();})));
    }else if(source==='community'){
      grid.append(hubEmpty(c('暂无公开社区主题','公開テーマはまだありません','No public themes listed'),
        remoteSource==='network'||remoteSource==='cache'?c('当前已验证目录没有条目。','検証済み目録に項目がありません。','The verified catalog has no entries.'):catalogLabel(),
        action(t('导入主题包'),()=>file.click())));
    }else grid.append(hubEmpty(c('还没有安装主题','テーマがまだありません','No themes installed'),
      c('可以导入收到的 JSON 主题包。','受け取った JSON テーマをインポートできます。','Import a JSON theme file.'),
      action(t('导入主题包'),()=>file.click())));
  }
  search.oninput=render;filter.onchange=render;
  get('[data-edit]').onclick=edit;
  get('[data-file]').onclick=()=>file.click();
  file.onchange=async()=>{
    const input=file.files?.[0];file.value='';
    if(!input)return;
    try{
      if(input.size>maxPackBytes||!/\.json$/i.test(input.name))throw Error('size');
      const p=decodePack(await input.text());
      if(!alive)return;
      imported=p;source='all';search.value='';filter.value='all';
      render();open({pack:p,sources:['imported',...(saved(p)?['installed' as const]:[])]});
      say(c('已读取文件，尚未安装或应用。','ファイルを読み込みました。まだインストール・適用していません。','File loaded. Nothing was installed or applied.'));
    }catch(error){
      if(!alive)return;
      const key=error instanceof Error?error.message:'';
      const field=/^(?:name|author|license|fields|version|requires|template|revision|id|(?:params|colors)(?:\.\w+)?|\w+ \/ \w+)$/.test(key);
      say(field?formatText('无法导入，请检查：{1}',key):t('请选择不超过 8 KB 的 v1 配色或 v2 雨城 JSON。'));
    }
  };
  const select=get<HTMLSelectElement>('[name=license]');
  for(const key of licenses)select.append(new Option(key==='personal'?t('仅限个人使用'):key,key));
  const save=async(p:ThemePack)=>{
    try{if(await window.themeHub.exportPack(p)&&alive){form.hidden=true;say(t('已导出配色'));}}
    catch{if(alive)say(t('导出失败，请使用未占用的 JSON 文件名。'));}
  };
  get('[data-export]').onclick=()=>{
    const p=themes.current;creator.open=false;
    if(validPack(p.pack)){void save(p.pack);return;}
    form.hidden=!form.hidden;
    const name=get<HTMLInputElement>('[name=name]');name.value=p.name;name.focus();
  };
  get('[data-cancel]').onclick=()=>{form.hidden=true;};
  form.onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(form);
    const colors=Object.fromEntries(fields.map(k=>[k,themes.current[k]]));
    const p={format:'yorushika-palette',version:1,name:String(data.get('name')).trim(),author:String(data.get('author')).trim(),license:data.get('license'),colors};
    if(!validPack(p)){say(t('请检查名称、署名和配色对比度。'));return;}
    void save(p);
  };
  render();void refresh();
  return ()=>{alive=false;detail?.dispose();if(preview)themes.preview(null);};
}
