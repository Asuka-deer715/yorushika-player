import type { BilibiliVideoState, OnlineSource } from '../../shared/online-sources.js';

/** B 站独立队列；不会改写音乐队列，也不会因迟到的旧播放状态推进。 */
export class BilibiliQueue {
  private items: OnlineSource[] = [];
  private key = '';
  private finished = '';
  private seenPlaying = '';
  get entries(): readonly OnlineSource[] { return this.items; }
  get current(): OnlineSource|undefined { return this.items.find(item=>item.key===this.key); }
  get index(): number { return this.items.findIndex(item=>item.key===this.key); }
  reset(source?: OnlineSource): void {
    this.items=source?[source]:[];this.key=source?.key??'';this.finished='';this.seenPlaying='';
  }
  update(key:string, rows: readonly OnlineSource[]): boolean {
    if(key!==this.key || !rows.some(row=>row.key===key))return false;
    const items=[...new Map(rows.filter(row=>row.platform==='bilibili'&&row.key==='bilibili:'+row.remoteId+':'+row.part).map(row=>[row.key,row])).values()];
    if(!items.some(row=>row.key===key))return false;
    const changed=JSON.stringify(items)!==JSON.stringify(this.items);
    if(changed)this.items=items;
    return changed;
  }
  canStep(dir: -1|1): boolean { const n=this.index+dir;return this.index>=0&&n>=0&&n<this.items.length; }
  select(key:string): OnlineSource|undefined {
    const item=this.items.find(row=>row.key===key);if(!item)return;
    if(this.key!==key){this.key=key;this.finished='';this.seenPlaying='';}return item;
  }
  step(dir: -1|1): OnlineSource|undefined {return this.canStep(dir)?this.select(this.items[this.index+dir].key):undefined;}
  ended(state: BilibiliVideoState): OnlineSource|undefined {
    if(state.key!==this.key||!state.ready||!state.active)return;
    if(!state.ended){if(!state.paused&&state.position!==undefined&&state.duration!==undefined&&state.position<state.duration-1){this.finished='';this.seenPlaying=this.key;}return;}
    if(this.seenPlaying!==this.key||this.finished===this.key||!this.canStep(1))return;
    this.finished=this.key;
    return this.step(1);
  }
}
