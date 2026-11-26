import type {Player} from '../playback/player.js';
import type {MediaRecord} from '../../shared/library.js';
import type {StoryClip} from './personal-story-store.js';

/** Preview through the existing player and stop at the chosen end without creating an audio file. */
export function playStoryClip(player:Player,clip:StoryClip,records:MediaRecord[],report:(message:string)=>void){
 const item=records.find(record=>record.id===clip.mediaId&&record.kind==='audio'&&!record.missing);
 if(!item){report('找不到片段对应的音乐，请重新关联文件。');return;}
 const target=player.audio;let active=true;
 const cleanup=()=>{if(!active)return;active=false;target.removeEventListener('timeupdate',onTime);target.removeEventListener('ended',cleanup);player.removeEventListener('play-session',cleanup);};
 const onTime=()=>{if(player.current?.id!==item.id){cleanup();return;}if(target.currentTime>=clip.end){target.pause();cleanup();}};
 void player.play(item,records.filter(record=>record.kind==='audio'&&!record.missing),clip.start);
 target.addEventListener('timeupdate',onTime);target.addEventListener('ended',cleanup);player.addEventListener('play-session',cleanup);return ()=>{if(active&&player.current?.id===item.id)target.pause();cleanup();};
}
