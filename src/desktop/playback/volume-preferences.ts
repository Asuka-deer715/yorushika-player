export interface VolumeState {volume:number;muted:boolean;previousVolume:number}
const key='desktop-volume-state';
const valid=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
const percent=(value:number)=>Math.min(100,Math.max(0,value));

/** 音量按百分比存储；0 是有效值，静音后仍保存可恢复的正音量。 */
export class VolumePreferences {
 state:VolumeState={volume:75,muted:false,previousVolume:75};
 constructor(private storage:Pick<Storage,'getItem'|'setItem'>){
  try{
   const saved=JSON.parse(storage.getItem(key)??'null');
   if(saved&&valid(saved.volume)){
    const volume=percent(saved.volume);
    const previousVolume=valid(saved.previousVolume)&&saved.previousVolume>0?percent(saved.previousVolume):volume>0?volume:75;
    this.state={volume:saved.muted===true?0:volume,muted:saved.muted===true||volume===0,previousVolume};
   }
  }catch{/* 存储不可用或旧数据损坏时使用默认值，不阻止播放。 */}
 }
 setVolume(value:number){
  if(!valid(value))return this.state;
  const volume=percent(value);
  this.state={volume,muted:volume===0,previousVolume:volume>0?volume:this.state.previousVolume};return this.save();
 }
 toggleMute(){return this.setVolume(this.state.muted?this.state.previousVolume:0);}
 private save(){try{this.storage.setItem(key,JSON.stringify(this.state));}catch{/* 磁盘/存储写入失败时，本次会话仍可调音量。 */}return this.state;}
}
