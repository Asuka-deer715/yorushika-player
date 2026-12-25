
import type { ArtistCatalogChoice, PlatformAccountsApi, QqArtistRelease, QqArtistReleases, QqReleaseTracks } from '../../shared/platform-accounts.js';
import type { NeteaseTrack } from '../../shared/netease.js';
import { onlineAlbumArtwork } from './result-artwork.js';
import { loadSourceOrder,type SourceId } from '../online/source-routing.js';
import { SOURCE_NAMES } from '../shell/unified-search.js';
import { icon } from '../components/icons.js';
import { formatText,t } from '../localization/i18n.js';

const works = {
  'zh-CN':['在线发行','正在查找歌手与发行…','在线发行暂不可用','专辑曲目暂不可用','平台只返回了部分曲目','返回在线发行'],
  'zh-TW':['線上發行','正在查找歌手與發行…','線上發行暫不可用','專輯曲目暫不可用','平台只回傳了部分曲目','返回線上發行'],
  ja:['オンライン作品','アーティストと作品を検索中…','オンライン作品を取得できません','収録曲を取得できません','配信元から一部の曲のみ取得しました','オンライン作品へ戻る'],
  en:['Online releases','Looking up artist releases…','Online releases are unavailable','Album tracks are unavailable','The provider returned only part of the track list','Back to online releases'],
} as const;
import { interfaceLanguage } from '../localization/i18n.js';
const selectionWords={
  'zh-CN':['有同名歌手，请选择','也可查看歌曲结果中的歌手','发行 {1} 张','歌手编号 {1}'],
  'zh-TW':['有同名歌手，請選擇','也可查看歌曲結果中的歌手','發行 {1} 張','歌手編號 {1}'],
  ja:['同名のアーティストを選択','曲の検索結果にあるアーティスト','作品 {1} 件','アーティスト ID {1}'],
  en:['Choose between artists with the same name','Artists credited in song results','{1} releases','Artist ID {1}'],
} as const;
const selectWord=(i:0|1|2|3)=>(selectionWords[interfaceLanguage() as keyof typeof selectionWords]??selectionWords['zh-CN'])[i];
const word=(i:0|1|2|3|4|5)=>(works[interfaceLanguage() as keyof typeof works]??works['zh-CN'])[i];
function node<K extends keyof HTMLElementTagNameMap>(tag:K,klass='',text=''){
  const e=document.createElement(tag);e.className=klass;if(text)e.textContent=text;return e;
}
function button(text:string,cb:()=>void,klass='result-action'){
  const e=node('button',klass,text);e.type='button';e.onclick=cb;return e;
}
function kugouJacket(cover:string){try{const url=new URL(cover);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&['imge.kugou.com','imgessl.kugou.com','img.kugou.com'].includes(url.hostname)?url.href:'';}catch{return '';}}
function artFor(cover:string,provider:SourceId){
  const art=node('span','result-art');art.innerHTML=icon('disc');
  const url=provider==='kugou'?kugouJacket(cover):onlineAlbumArtwork({platform:provider,cover});
  if(url){const img=node('img');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.onload=()=>art.replaceChildren(img);img.src=url;}
  return art;
}

/** External releases are provider data, not inferred from the hand-curated story atlas. */
export class OnlineArtistWorks {
  readonly element=node('section','result-section');
  private data?:QqArtistReleases|null;
  private releases=new Map<string,QqArtistRelease>();
  private wantsEmpty=false;
  private mode:'all'|'catalog'|'hidden'='hidden';
  private active?:QqArtistRelease;
  private tracks?:QqReleaseTracks;
  private failure=false;
  private trackFailure=false;
  private loading=false;
  private abortedList=false;
  private autoFilled=false;
  private provider:SourceId=loadSourceOrder()[0]??'qq';
  private requestVersion=0;
  private hint?:string;
  private lastArtistQuery?:string;
  private artistCandidates:string[]=[];
  private selectedArtistId?:string;
  private chosenArtistName?:string;

  suggestArtists(names:string[],exactHint?:string){
    this.artistCandidates=names;
    if(!this.hint&&exactHint)this.hint=exactHint;
    if(!this.loading&&this.shouldUseHint()){this.clearSelection();void this.load();}
    else this.render();
  }
  private shouldUseHint(){
    if(!this.hint||this.lastArtistQuery===this.hint||this.chosenArtistName||this.active)return false;
    const key=(s:string)=>s.normalize('NFKC').replace(/\s+\([^()]+\)\s*$/u,'').toLowerCase().replace(/[\p{Z}\p{P}]+/gu,'');
    if(!this.data?.artist.id)return true;
    const artist=key(this.data.artist.name);
    // A strongly corroborated full song credit beats an unrelated fuzzy artist
    // hit, but never replaces a literal artist match or a manual choice.
    return artist!==key(this.query)&&artist!==key(this.hint);
  }
  private clearSelection(){
    this.requestVersion++;this.data=undefined;this.releases.clear();
    this.active=undefined;this.tracks=undefined;this.failure=false;this.loading=false;this.lastArtistQuery=undefined;this.abortedList=false;this.autoFilled=false;
  }
  private chooseArtist(name:string){
    this.clearSelection();this.chosenArtistName=name;this.selectedArtistId=undefined;void this.load();
  }
  private chooseIdentity(choice:ArtistCatalogChoice){
    const query=this.lastArtistQuery??this.query;
    this.clearSelection();this.chosenArtistName=query;this.selectedArtistId=choice.id;void this.load();
  }

  private selectSource(provider:SourceId){
    if(this.provider===provider)return;
    this.clearSelection();this.provider=provider;this.selectedArtistId=undefined;
    void this.load();
  }

  constructor(private query:string,private api:PlatformAccountsApi|undefined,
    private viewAll:()=>void,private play:(provider:SourceId,tracks:NeteaseTrack[],index:number)=>void){
    this.element.dataset.section='external-releases';
    this.element.hidden=true;
    if(api?.artistReleases)void this.load();
  }
  show(mode:'all'|'catalog'|'hidden',wantsEmpty=false){
    this.wantsEmpty=wantsEmpty;
    if(mode!=='catalog'&&this.mode==='catalog'){this.active=undefined;this.tracks=undefined;}
    this.mode=mode;this.render();this.fillTab();
  }
  private fillTab(){
    if(this.mode!=='catalog'||this.autoFilled||this.loading||!this.data?.next)return;
    this.autoFilled=true;
    void this.load(false,true);
  }
  private async load(retry=false,fill=false){
    if(this.loading||!this.api?.artistReleases||this.abortedList)return;
    const version=this.requestVersion,provider=this.provider;
    const artistQuery=this.chosenArtistName??(this.data?.artist.id?this.lastArtistQuery:undefined)??this.hint??this.query;
    this.lastArtistQuery=artistQuery;
    this.failure=false;this.loading=true;this.render();
    try{
      for(let page=0;page<(fill&&!retry?6:1);page++){
        const offset=this.data?.next??0;
        const response=await this.api.artistReleases(artistQuery,offset,provider,this.selectedArtistId);
        if(version!==this.requestVersion)return;
        const earlier=this.releases.size;
        if(!response){this.data=null;break;}
        if(this.data&&response.artist.id!==this.data.artist.id)throw Error('artist mismatch');
        for(const release of response.items)this.releases.set(release.id,release);
        this.data=response;
        // Avoid a spinning UI on repeated or malformed provider pages.
        if(response.next!==null&&(response.next<=offset||earlier===this.releases.size)){this.abortedList=true;this.failure=true;break;}
        if(response.next===null)break;
      }
    }catch{if(version===this.requestVersion)this.failure=true;}
    finally{if(version===this.requestVersion){
      this.loading=false;this.render();
      if(this.shouldUseHint()){this.clearSelection();void this.load();}
      else if(!this.failure)this.fillTab();
    }}
  }
  private async open(release:QqArtistRelease){
    this.active=release;this.tracks=undefined;this.trackFailure=false;this.render();
    try{
      if(!this.api?.releaseTracks)throw Error('unavailable');
      const result=await this.api.releaseTracks(release.id,this.provider);
      if(this.active===release)this.tracks=result;
    }catch{if(this.active===release)this.trackFailure=true;}
    finally{if(this.active===release)this.render();}
  }
  private render(){
    const show=this.mode!=='hidden'&&(Boolean(this.data)||this.mode==='catalog'&&(!!this.api?.artistReleases||this.loading||this.failure||this.wantsEmpty));
    this.element.hidden=!show;
    if(!show)return;
    const head=node('div','result-heading');
    if(this.active){
      const release=this.active;
      head.append(node('h2','',release.title),node('small','',release.artist+' · '+SOURCE_NAMES[this.provider]),
        button('‹ '+word(5),()=>{this.active=undefined;this.tracks=undefined;this.render();}));
      this.element.replaceChildren(head);
      const status=node('div','result-status');status.setAttribute('role','status');
      if(this.trackFailure)status.append(word(3),button(t('重试'),()=>void this.open(release)));
      else if(!this.tracks)status.textContent=t('加载中…');
      else {
        const tracks=this.tracks.items;
        if(!this.tracks.complete)status.textContent=word(4);
        else if(!tracks.length)status.textContent=t('没有找到匹配的在线歌曲，可尝试换个关键词。');
        tracks.forEach((track,index)=>{
          const main=button('',()=>this.play(this.provider,tracks,index),'result-main');
          const art=node('span','result-row-art');art.innerHTML=icon('play');
          main.setAttribute('aria-label',t('播放')+' '+track.title+' · '+track.artist);
          main.append(art,node('span','result-name',track.title),node('small','result-meta',track.artist));
          const item=node('div','result-entry');item.append(main);this.element.append(item);
        });
      }
      if(status.hasChildNodes())this.element.append(status);
      return;
    }
    head.append(node('h2','',word(0)+(this.data?' · '+this.data.artist.name:'')));
    if(this.data?.artist.id)head.append(node('small','',SOURCE_NAMES[this.provider]+' · '+this.releases.size+(this.data.total===null?'':' / '+this.data.total)));
    if(this.mode==='all'&&this.data)head.append(button(t('全部作品')+' ›',this.viewAll));
    this.element.replaceChildren(head);
    if(this.mode==='catalog'){
      const sources=node('div','result-filters result-source-tabs');
      for(const provider of ['qq','netease','kugou'] as const){
        const tab=button(SOURCE_NAMES[provider],()=>this.selectSource(provider),'result-tab');
        tab.dataset.provider=provider;tab.setAttribute('aria-pressed',String(provider===this.provider));sources.append(tab);
      }
      this.element.append(sources);
    }
    if(this.data?.choices?.length){
      const picker=node('div','result-artist-suggestions');picker.append(node('p','',selectWord(0)));
      for(const choice of this.data.choices){
        const detail=choice.description||(choice.releaseCount!==undefined?formatText(selectWord(2),choice.releaseCount):formatText(selectWord(3),choice.id));
        const item=button('',()=>{this.viewAll();this.chooseIdentity(choice);},'result-artist-option');
        item.append(node('span','',choice.name),node('small','',detail));picker.append(item);
      }
      this.element.append(picker);
    }else if(!this.data&&!this.loading&&this.mode==='catalog'&&this.artistCandidates.length){
      const picker=node('div','result-artist-suggestions');picker.append(node('p','',selectWord(1)));
      for(const name of this.artistCandidates)if(name!==this.lastArtistQuery)picker.append(button(name,()=>this.chooseArtist(name),'result-artist-option'));
      if(picker.children.length>1)this.element.append(picker);
    }
    const strip=node('div','result-covers');
    const items=[...this.releases.values()];
    for(const release of this.mode==='catalog'?items:items.slice(0,4)){
      const item=button('',()=>{this.viewAll();void this.open(release);},'result-cover');
      item.title=release.title+' · '+release.artist;
      item.setAttribute('aria-label',release.title+' · '+release.artist);
      item.append(artFor(release.cover,this.provider),node('span','result-album',release.title),node('small','',release.date.slice(0,4)));
      strip.append(item);
    }
    if(strip.hasChildNodes())this.element.append(strip);
    const status=node('div','result-status');status.setAttribute('role','status');
    if(this.loading)status.textContent=word(1);
    else if(!this.failure&&!this.data){status.append(t('没有匹配的专辑或作品'),button(t('重试'),()=>void this.load(true)));}
    else if(this.failure){status.append(word(2));if(!this.abortedList)status.append(button(t('重试'),()=>void this.load(true)));}
    else if(this.mode==='catalog'&&this.data?.next)status.append(button(t('加载更多'),()=>void this.load()));
    if(status.hasChildNodes())this.element.append(status);
  }
}
