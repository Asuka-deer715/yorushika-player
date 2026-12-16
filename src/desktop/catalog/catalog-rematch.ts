import type {CatalogAssignment} from '../../shared/collection.js';
import type {MediaRecord} from '../../shared/library.js';
import {t,formatText} from '../localization/i18n.js';
import {releases} from './catalog-data.js';
import {catalogExcluded,hasCatalogExclusions} from './catalog-exclusions.js';
import {catalogAudioResolution} from './catalog-matching.js';

const reasonText={
 artist:'未确认原文件的歌手署名',
 album:'文件中的专辑标签不匹配',
 title:'未找到对应的目录曲目',
 ambiguous:'存在多个可能的版本，请手动归类',
 excluded:'已关闭这首歌的自动匹配',
 manual:'手动归类仍保留，此处不会替换',
 missing:'原文件不可用',
} as const;
type PendingReason=keyof typeof reasonText;
export type PendingCatalogItem={record:MediaRecord;reason:PendingReason;excluded:boolean};

export function catalogRemainder(records:MediaRecord[],assignments:CatalogAssignment[]) {
 const manual=new Map(assignments.map(item=>[item.mediaId,item]));
 const listed=new Map(releases.map(release=>[release.id,release.tracks]));
 const matched=new Set<string>(),pending:PendingCatalogItem[]=[];
 for (const record of records) {
  if (record.kind!=='audio') continue;
  const saved=manual.get(record.id);
  const resolution=catalogAudioResolution(record);
  const placement=saved??resolution.target;
  const valid=placement && listed.get(placement.releaseId)?.includes(placement.track);
  if (placement && valid && !catalogExcluded(record.id,placement.releaseId,placement.track)) {
   matched.add(record.id);
   continue;
  }
  const excluded=hasCatalogExclusions(record.id);
  const reason=record.missing?'missing':excluded?'excluded':saved?'manual':resolution.target?'title':resolution.reason;
  pending.push({record,reason,excluded});
 }
 return {matched,pending};
}

export const catalogPendingMessage=(item:PendingCatalogItem)=>t(reasonText[item.reason]);

type ScanStatus={state:'idle'|'scanning'|'failed'}|{state:'complete';added:number};
const completeText=(added:number,remaining:number)=>added
 ? formatText('新增匹配 {1} 首，仍有 {2} 首未匹配。',added,remaining)
 : remaining ? formatText('没有新增匹配。仍有 {1} 首未匹配，可按每首歌下面的提示处理。',remaining)
 : t('检查完成，没有未匹配的本地歌曲。');

export class CatalogRematch {
 private status:ScanStatus={state:'idle'};
 constructor(private rescan:()=>Promise<MediaRecord[]>) {}

 mount(host:HTMLElement,ready:boolean,unmatched:PendingCatalogItem[],getAssignments:()=>CatalogAssignment[],update:(next?:MediaRecord[])=>void) {
  const scan=document.createElement('button');
  const message=document.createElement('p');
  message.id='catalog-rematch-status';
  message.setAttribute('role','status');
  scan.type='button';
  scan.className='quiet';
  scan.title=t('重新读取本地 FLAC 标签并核对曲名，不改动原文件。');
  scan.setAttribute('aria-describedby',message.id);
  host.append(scan,message);
  this.paint(scan,message,ready,unmatched.length);
  scan.onclick=async()=>{
   if (!ready || this.status.state==='scanning') return;
   this.status={state:'scanning'};
   this.paint(scan,message,ready,unmatched.length);
   try {
    const next=await this.rescan();
    const after=catalogRemainder(next,getAssignments());
    const added=unmatched.filter(item=>after.matched.has(item.record.id)).length;
    this.status={state:'complete',added};
    update(next);
   } catch {
    this.status={state:'failed'};
    this.paint(scan,message,ready,unmatched.length);
    if (!scan.isConnected) update();
   }
  };
 }

 private paint(scan:HTMLButtonElement,message:HTMLParagraphElement,ready:boolean,remaining:number){
  const state=this.status;
  scan.disabled=!ready||state.state==='scanning';
  if (state.state==='scanning') scan.setAttribute('aria-busy','true');
  else scan.removeAttribute('aria-busy');
  scan.textContent=t(state.state==='scanning'?'正在重新匹配…':'重新匹配');
  message.textContent=state.state==='scanning'?t('正在检查本地曲名和 FLAC 标签…')
   :state.state==='failed'?t('重新匹配失败，本次未更新结果。请重试。')
   :!ready?t('正在读取手动归类…')
   :state.state==='complete'?completeText(state.added,remaining)
   :remaining?formatText('有 {1} 首待匹配。手动归类和排除记录不会被更改。',remaining)
   :t('没有未匹配的本地歌曲。');
 }
}