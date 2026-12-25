import { displayCatalogTitle } from '../../shared/song-aliases.js';
import { collections } from '../search/catalog-terms.js';
import { atlasPlate, hasSongAtlas } from '../story/song-atlas.js';
import {buildAlbumQueue} from './album-queue.js';
import {favoriteReleases} from './catalog-favorites.js';
import {addAlbumToPlaylist} from './album-playlist.js';
import {mountCatalogGrid} from './catalog-grid.js';
import {mountCatalogTimeline} from './catalog-timeline.js';
import {catalogExcluded,excludeCatalogMatch,restoreCatalogMatches} from './catalog-exclusions.js';
import {playlistSongMenu} from '../playlists/playlist-song-menu.js';
import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import {t,formatText} from '../localization/i18n.js';
import {describeRelease,releaseAppleMusicUrl} from './release-description.js';
import {OFFICIAL_MARK_DATA_URL} from '../shell/official-mark.js';
import {hasVerifiedOfficialVideo} from './official-mv.js';
import type {CatalogVideo} from '../../shared/collection.js';
import {enhanceSelect} from '../components/soft-select.js';
import type {CatalogAssignment} from '../../shared/collection.js';
import {catalogMatchWithOverrides} from './catalog-matching.js';
import {CatalogRematch,catalogPendingMessage,catalogRemainder} from './catalog-rematch.js';
import {releaseCover} from './catalog-artwork.js';
import type {CollectionApi} from '../../shared/collection.js';
import {releases,type Category,type Release} from './catalog-data.js';
import type {MediaRecord} from '../../shared/library.js';
const categories:[Category,string][]=[['band','乐队专辑'],['nbuna','n-buna'],['suis','suis'],['collab-n','合作曲（n）'],['collab-s','合作曲（s）']];
const categoryIntro:Record<Category,{title:string;description:string}>={
 band:{title:'ヨルシカ',description:t('由创作者 n-buna 与主唱 suis 组成的日本乐队。以音乐与故事，描绘记忆、夏天和那些难以言说的心绪。')},
 nbuna:{title:'n-buna',description:t('ヨルシカ的吉他手与创作者，曾以 Vocaloid 音乐人的身份发表作品，也持续参与音乐创作。')},
 suis:{title:'suis',description:t('ヨルシカ的主唱。除了乐队作品，也以个人身份演唱及参与不同音乐人的创作。')},
 'collab-n':{title:t('n-buna · 合作作品'),description:t('收录 n-buna 与其他音乐人共同创作、制作或参与的作品。')},
 'collab-s':{title:t('suis · 合作作品'),description:t('收录 suis 与其他音乐人合作，以及作为客座歌手参与的作品。')}
};
export class CatalogView {
 private cleanup:()=>void=()=>{};private favoritesOnly=false;
 private rematch:CatalogRematch;
 private assignmentsReady=false;
 private activeOther?: {host:HTMLElement;records:MediaRecord[]};
 reset(){this.cleanup();this.selected=null;this.category='band';}
 private category:Category|'other'='band';private selected:Release|null=null;private assignments:CatalogAssignment[]=[];private videos:CatalogVideo[]=[];private loaded=false;
 private matches(record:MediaRecord,release:Release,track:string){return catalogMatchWithOverrides(record,release,track,this.assignments.find(item=>item.mediaId===record.id),catalogExcluded(record.id,release.id,track));}
 openCategory(category:Category){this.category=category;this.selected=null;this.favoritesOnly=false;}
 openRelease(id:string){const release=releases.find(item=>item.id===id);if(release){this.category=release.category;this.selected=release;}}
 constructor(private play:(item:MediaRecord,queue:MediaRecord[])=>void,private api:CollectionApi,private playOnline:(title:string,artist:string,album?:string,queue?:MediaRecord[],index?:number)=>void,private playOnlineMv:(title:string,artist:string,releaseId?:string)=>void,
  private showAtlas:(releaseId:string,track:string)=>void,rescanTags:()=>Promise<MediaRecord[]>){this.rematch=new CatalogRematch(rescanTags);}
 mount(host:HTMLElement,records:MediaRecord[]){
  if(!this.loaded){this.loaded=true;void Promise.all([this.api.catalogAssignments(),this.api.catalogVideos()]).then(([items,videos])=>{this.assignments=items;this.videos=videos;this.assignmentsReady=true;const current=this.activeOther;if(current?.host.isConnected)this.mount(current.host,current.records);else if(host.isConnected)this.mount(host,records)}).catch(()=>{this.loaded=false;if(host.isConnected)host.textContent=t('无法读取手动归类，请重新打开作品目录。');});}
  this.activeOther=this.category==='other'?{host,records}:undefined;
  this.cleanup();this.cleanup=()=>{};host.replaceChildren();const heading=document.createElement('h1');heading.textContent=this.selected?displayCatalogTitle(this.selected.name):(this.category==='other'?t('其他'):categoryIntro[this.category].title);host.append(heading);
  if(!this.selected){const note=document.createElement('p');note.textContent=this.category==='other'?t('尚未匹配到作品目录的本地歌曲。'):categoryIntro[this.category].description;host.append(note);
  const tabs=document.createElement('div');tabs.className='catalog-tabs';for(const [id,label] of [...categories,['other','其他'] as const]){const button=document.createElement('button');button.className='quiet';button.textContent=t(label);button.setAttribute('aria-pressed',String(this.category===id));button.onclick=()=>{this.category=id;this.selected=null;this.mount(host,records)};tabs.append(button);}host.append(tabs);}
  if(this.category==='other'){
   const {pending}=catalogRemainder(records,this.assignments);
   this.rematch.mount(host,this.assignmentsReady,pending,()=>this.assignments,next=>{
    const current=this.activeOther;
    if(current?.host.isConnected && this.category==='other')this.mount(current.host,next??current.records);
   });
   const playable=pending.map(item=>item.record).filter(item=>!item.missing);
   for(const pendingItem of pending){
    const item=pendingItem.record;
    const row=document.createElement('div');row.className='catalog-track';
    const text=document.createElement('div');
    const name=document.createElement('div');name.textContent=item.name;
    const reason=document.createElement('small');reason.textContent=catalogPendingMessage(pendingItem);
    text.append(name,reason);
    const play=document.createElement('button');play.className='quiet';play.textContent=item.missing?t('文件不可用'):t('播放');
    play.onclick=()=>this.play(item,playable);
    const assign=document.createElement('button');assign.className='quiet';assign.textContent=t('归类到作品');
    assign.onclick=()=>this.showAssignment(host,records,item,row);
    const actions=document.createElement('div');actions.className='catalog-track-actions';
    if(pendingItem.excluded){
     const restore=document.createElement('button');restore.className='quiet';restore.textContent=t('恢复自动匹配');
     restore.onclick=()=>{restoreCatalogMatches(item.id);this.mount(host,records);};actions.append(restore);
    }
    actions.append(assign,play,playlistSongMenu(this.api,item.id,message=>this.reportMessage(host,message)));
    row.append(text,actions);host.append(row);
   }
   return;
  }
  if(this.selected){const release=this.selected;const back=document.createElement('button');back.className='quiet';back.textContent=t('返回作品列表');back.onclick=()=>{this.selected=null;this.mount(host,records)};host.append(back);const scroll=host.closest('main');const topButton=document.createElement('button');topButton.className='catalog-back-to-top';topButton.type='button';topButton.setAttribute('aria-label',t('回到顶部'));topButton.title=t('回到顶部');topButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';topButton.hidden=true;host.append(topButton);topButton.onclick=()=>scroll?.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});const syncTop=()=>{if(!back.isConnected){scroll?.removeEventListener('scroll',syncTop);return;}const bounds=scroll?.getBoundingClientRect();topButton.hidden=back.getBoundingClientRect().bottom>=(bounds?.top??0);};scroll?.addEventListener('scroll',syncTop,{passive:true});this.cleanup=()=>scroll?.removeEventListener('scroll',syncTop);requestAnimationFrame(syncTop);const detail=document.createElement('section');detail.className='catalog-detail-intro';const artwork=document.createElement('div');artwork.className='catalog-detail-art';const cover=document.createElement('img');cover.className='catalog-detail-cover';
   if (hasSongAtlas(release.id, release.tracks[0])) {
    // If a remote cover fails, keep the local illustration available.
    const plate = atlasPlate(release);
    cover.onerror = () => {
     cover.hidden = true;
     artwork.append(plate);
    };
    cover.onload = () => {
     cover.hidden = false;
     plate.remove();
    };
   }
   cover.src=OFFICIAL_MARK_DATA_URL;cover.alt=formatText('{1} 封面',displayCatalogTitle(release.name));artwork.append(cover);void releaseCover(this.api,release).then(url=>{if(url&&cover.isConnected){cover.src=url;cover.classList.add('has-artwork');}});const info=document.createElement('div');info.className='catalog-detail-copy';const title=document.createElement('h2');title.textContent=t('关于这张作品');const description=document.createElement('p');description.textContent=describeRelease(release,'catalog');const meta=document.createElement('p');meta.className='catalog-detail-meta';meta.textContent=formatText('发行日期 · {1}　 /　 曲目 · {2}',release.date,release.tracks.length);
   const parentAlbum = releases.find(row => row.id === release.advanceSingleOf);
   const collection = parentAlbum?.name ?? collections[release.id] ?? release.album;
   const byline = release.advanceSingleOf ? uiTextTW('先行数字单曲') : release.credit?.replace('致敬专辑', uiTextTW('致敬专辑')) ?? release.artist;
   if (byline) {
    const credit = document.createElement('p');
    credit.textContent = [byline, collection !== release.name ? collection : ''].filter(Boolean).join(' · ');
    info.append(credit);
   }
   info.append(title,description,meta);
   const appleUrl = releaseAppleMusicUrl(release);
   if (appleUrl) {
    const appleLink = document.createElement('button');
    appleLink.type = 'button';
    appleLink.className = 'quiet';
    appleLink.style.marginTop = '10px';
    appleLink.textContent = uiTextTW('在 Apple Music 查看官方介绍 ↗');
    appleLink.onclick = () => { void window.playlistImport?.openExternal(appleUrl); };
    info.append(appleLink);
   }
   detail.append(artwork,info);
   host.append(detail);
   const list=document.createElement('div');
   list.className='catalog-track-list';
   // Index each track from the original library, not a flattened list of every track's matches.
   const uniqueRecords=new Map<string,MediaRecord>();
   for(const item of records){
    if(item.kind==='audio'&&!item.missing&&!uniqueRecords.has(item.id))uniqueRecords.set(item.id,item);
   }
   const byTrack=new Map(release.tracks.map(track=>[track,[...uniqueRecords.values()].filter(item=>this.matches(item,release,track))]));
   const albumArtist=release.artist??(release.category==='band'?'ヨルシカ':release.category==='nbuna'?'n-buna':release.category==='suis'?'suis':'');
   const albumQueue=buildAlbumQueue(release.id,release.album??release.name,albumArtist,release.tracks,track=>byTrack.get(track)??[]);
   const addAlbum=document.createElement('button');
   addAlbum.type='button';addAlbum.className='quiet catalog-add-album';addAlbum.textContent=t('收藏到歌单');
   addAlbum.onclick=()=>{
    const ids=release.tracks.flatMap(track=>{const item=byTrack.get(track)?.[0];return item?[item.id]:[];});
    if(!ids.length){this.reportMessage(host,t('请先导入并匹配专辑中的本地歌曲。'));return;}
    void addAlbumToPlaylist(this.api,release.name,[...new Set(ids)],release.tracks.length,message=>this.reportMessage(host,message))
     .catch(()=>this.reportMessage(host,t('无法读取歌单，请重试。')));
   };
   host.append(addAlbum);
   for(const [index,track] of release.tracks.entries()){
    const row=document.createElement('div');row.className='catalog-track';
    const label=document.createElement('span');label.textContent=String(index+1).padStart(2,'0')+'  '+displayCatalogTitle(track);row.append(label);
    const actions=document.createElement('div');actions.className='catalog-track-actions';row.append(actions);
    const matches=byTrack.get(track)??[];
    const playMatch=(item:MediaRecord)=>this.play(item,albumQueue.map((entry,i)=>i===index?item:entry));
    let play:HTMLButtonElement|undefined;
    if(release.category==='band'&&hasVerifiedOfficialVideo(track)){
     const official=document.createElement('small');official.textContent=t('有官方 MV');official.title=t('依据乐队官方网站公开资料；并非完整名单');actions.append(official);
    }
    if(!matches.length){
     const status=document.createElement('small');status.textContent=t('待收录');actions.append(status);
     const search=document.createElement('button');search.type='button';search.className='quiet';search.textContent=t('在线收听');
     search.onclick=()=>this.playOnline(track,albumArtist,release.album??release.name,albumQueue,index);actions.append(search);
    }else{
     play=document.createElement('button');play.type='button';play.className='quiet catalog-match-play';play.textContent=t('核对并播放');
     if(matches.length===1){
      const item=matches[0];play.title=t('已匹配本地文件：')+item.name;
      play.setAttribute('aria-label',t('核对并播放')+'：'+item.name);
      play.onclick=()=>playMatch(item);
     }
     actions.append(play);
    }
   if (hasSongAtlas(release.id, track)) {
    const atlas = document.createElement('button');
    atlas.type = 'button';
    atlas.className = 'quiet catalog-atlas';
    atlas.textContent = t('作品图录');
    atlas.setAttribute('aria-label', formatText('打开《{1}》的作品图录', displayCatalogTitle(track)));
    atlas.setAttribute('aria-haspopup', 'dialog');
    atlas.onclick = () => this.showAtlas(release.id, track);
    actions.append(atlas);
   }
   const more=this.addVideoMenu(host,records,row,release,track,matches,playMatch);
   if(play&&matches.length>1){
    const button=play;
    const sync=()=>button.setAttribute('aria-expanded',String(more.open));
    sync();
    more.addEventListener('toggle',sync);
    button.onclick=()=>{more.open=true;sync();more.querySelector<HTMLButtonElement>('.catalog-match-choice')?.focus();};
   }
   list.append(row);
   }
   host.append(list);return;
  }
  const favorites=favoriteReleases();const items=releases.filter(item=>item.category===this.category&&(!this.favoritesOnly||favorites.has(item.id))).sort((a,b)=>b.date.localeCompare(a.date));
  const mode=localStorage.getItem('catalog-display-mode')==='timeline'?'timeline':'grid';const switcher=document.createElement('div');switcher.className='catalog-display-switch';switcher.setAttribute('role','group');switcher.setAttribute('aria-label',t('作品展示方式'));for(const [value,label] of [['grid','封面'],['timeline','时间线']] as const){const button=document.createElement('button');button.type='button';button.className='quiet';button.textContent=t(label);button.setAttribute('aria-pressed',String(mode===value));button.onclick=()=>{if(mode===value)return;localStorage.setItem('catalog-display-mode',value);this.mount(host,records);};switcher.append(button);}const filter=document.createElement('button');filter.type='button';filter.className='quiet';filter.textContent=t('已收藏');filter.setAttribute('aria-pressed',String(this.favoritesOnly));filter.onclick=()=>{this.favoritesOnly=!this.favoritesOnly;this.mount(host,records);};switcher.prepend(filter);host.append(switcher);if(!items.length){const empty=document.createElement('p');empty.textContent=t('还没有收藏的专辑。');host.append(empty);}
  const open=(release:Release)=>{this.selected=release;this.mount(host,records);host.closest('main')?.scrollTo({top:0});};if(mode==='timeline')this.cleanup=mountCatalogTimeline(host,items,this.api,open);else mountCatalogGrid(host,items,this.api,open);
 }
 private showAssignment(host:HTMLElement,records:MediaRecord[],item:MediaRecord,row:HTMLElement){
  const previous=host.querySelector('.catalog-assign');previous?.remove();const form=document.createElement('form');form.className='catalog-assign';const label=document.createElement('span');label.textContent=formatText('为「{1}」选择作品和曲目',item.name);const releaseSelect=document.createElement('select');releaseSelect.setAttribute('aria-label',t('选择作品'));for(const release of releases){const option=document.createElement('option');option.value=release.id;option.textContent=displayCatalogTitle(release.name)+' · '+release.date;releaseSelect.append(option);}const trackHolder=document.createElement('div');let trackSelect:HTMLSelectElement;
  const renderTracks=()=>{trackHolder.replaceChildren();trackSelect=document.createElement('select');trackSelect.setAttribute('aria-label',t('选择曲目'));const release=releases.find(r=>r.id===releaseSelect.value)!;for(const track of release.tracks){const option=document.createElement('option');option.value=track;option.textContent=displayCatalogTitle(track);trackSelect.append(option);}trackHolder.append(trackSelect);enhanceSelect(trackSelect);};releaseSelect.onchange=renderTracks;const save=document.createElement('button');save.className='primary';save.textContent=t('保存归类');const cancel=document.createElement('button');cancel.type='button';cancel.className='quiet';cancel.textContent=t('取消');cancel.onclick=()=>form.remove();const status=document.createElement('span');status.setAttribute('role','status');form.append(label,releaseSelect,trackHolder,save,cancel,status);row.after(form);enhanceSelect(releaseSelect);renderTracks();form.onsubmit=event=>{event.preventDefault();save.disabled=true;void this.api.assignCatalog(item.id,releaseSelect.value,trackSelect.value).then(items=>{this.assignments=items;this.mount(host,records);}).catch(()=>{save.disabled=false;status.textContent=t('保存失败，请重试');});};
 }

 private reportMessage(host:HTMLElement,message:string){const notice=document.createElement('p');notice.setAttribute('role','status');notice.textContent=message;host.append(notice);setTimeout(()=>notice.remove(),2500);}

 private addVideoMenu(host:HTMLElement,records:MediaRecord[],row:HTMLElement,release:Release,track:string,audio:MediaRecord[],playMatch:(item:MediaRecord)=>void){
  const details=document.createElement('details');details.className='catalog-more';const summary=document.createElement('summary');summary.textContent=t('更多');details.append(summary);const panel=document.createElement('div');panel.className='catalog-more-panel';const linked=this.videos.filter(item=>item.releaseId===release.id&&item.track===track);
  if(audio.length>1)for(const item of audio){
   const choice=document.createElement('button');
   choice.type='button';choice.className='catalog-match-choice';choice.textContent=t('播放')+' · '+item.name;
   choice.title=item.sourcePath??item.name;
   choice.onclick=()=>{details.open=false;playMatch(item);};
   panel.append(choice);
  }
  audio.forEach((item,index)=>{const remove=document.createElement('button');remove.textContent=formatText('移除匹配 {1} · {2}',index+1,item.name);remove.title=item.sourcePath??item.name;remove.onclick=()=>{excludeCatalogMatch(item.id,release.id,track);this.mount(host,records);};panel.append(remove);if(this.assignments.some(a=>a.mediaId===item.id)){const unassign=document.createElement('button');unassign.textContent=audio.length>1?`${t('取消归类')} ${index+1} · ${item.name}`:t('取消归类');unassign.title=item.sourcePath??item.name;unassign.onclick=()=>{void this.api.unassignCatalog(item.id).then(items=>{this.assignments=items;this.mount(host,records)}).catch(()=>{unassign.textContent=t('操作失败，请重试')});};panel.append(unassign);}});
  for(const link of linked){const video=records.find(item=>item.id===link.videoId);if(!video)continue;const line=document.createElement('div');line.className='catalog-more-video';const play=document.createElement('button');play.textContent=formatText('播放自定义 MV · {1}',video.name);play.disabled=false;play.onclick=()=>this.play(video,[video]);const remove=document.createElement('button');remove.textContent=t('移除');remove.onclick=()=>{void this.api.removeCatalogVideo(release.id,track,video.id).then(items=>{this.videos=items;this.mount(host,records)});};line.append(play,remove);panel.append(line);}
  const add=document.createElement('button');add.textContent=t('加入自定义 MV');add.onclick=()=>{add.disabled=true;const videos=records.filter(item=>item.kind==='mv'&&!item.missing&&!linked.some(link=>link.videoId===item.id));if(!videos.length){const note=document.createElement('p');note.textContent=t('没有可关联的视频，请先导入。');panel.append(note);return;}const select=document.createElement('select');select.setAttribute('aria-label',t('选择本地 MV'));for(const video of videos){const option=document.createElement('option');option.value=video.id;option.textContent=video.name;select.append(option);}const save=document.createElement('button');save.textContent=t('确认关联');save.onclick=async()=>{save.disabled=true;try{const videoId=select.value;this.videos=await this.api.addCatalogVideo(release.id,track,videoId);if(audio.length===1)await this.api.linkVideo(audio[0].id,videoId);this.mount(host,records);}catch{save.disabled=false;save.textContent=t('保存失败，请重试');}};panel.append(select,save);enhanceSelect(select);};panel.append(add);if(audio.length){const songMenu=playlistSongMenu(this.api,audio[0].id,message=>this.reportMessage(host,message),'加入歌单',audio);panel.append(songMenu);}if(release.category==='band'&&hasVerifiedOfficialVideo(track)){const playMv=document.createElement('button');playMv.textContent=t('播放 MV');playMv.onclick=()=>{details.open=false;this.playOnlineMv(track,'ヨルシカ',release.id);};panel.append(playMv);}details.append(panel);row.querySelector('.catalog-track-actions')!.append(details);return details;
 }

}
