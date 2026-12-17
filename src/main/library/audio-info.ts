import {spawn} from 'node:child_process';
import {extname} from 'node:path';
import type {AudioInfo} from '../../shared/library';

export async function readAudioInfo(binary:string|null,path:string):Promise<AudioInfo>{
 const base:AudioInfo={path,format:extname(path).slice(1).toUpperCase()||null,codec:null,sampleRate:null,bitDepth:null,channels:null,bitrate:null};
 if(!binary)return base;
 return new Promise(resolve=>{
  let output='',done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timer);const line=output.split(/\r?\n/).find(row=>/Stream #.*Audio:/.test(row));if(line){base.codec=line.match(/Audio:\s*([^,\s]+)/)?.[1]??null;base.sampleRate=Number(line.match(/(\d+) Hz/)?.[1])||null;base.channels=line.match(/\b(mono|stereo|\d+(?:\.\d+)?(?:\([^)]*\))? channels?|\d+\.\d+)\b/i)?.[1]??null;const bits=line.match(/\((\d+) bit\)/)?.[1]??(base.codec?.startsWith('pcm_')?base.codec.match(/(?:s|u|f)(8|16|24|32|64)/)?.[1]:undefined);base.bitDepth=bits?Number(bits):null;base.bitrate=Number(line.match(/(\d+) kb\/s/)?.[1])||null;}resolve(base);};
  let child;try{child=spawn(binary,['-hide_banner','-i',path],{windowsHide:true,stdio:['ignore','ignore','pipe']});}catch{resolve(base);return;}
  const timer=setTimeout(()=>{child.kill();finish();},8000);child.stderr?.on('data',chunk=>{if(output.length<100000)output+=String(chunk).slice(0,100000-output.length);});child.on('error',finish);child.on('close',finish);
 });
}
