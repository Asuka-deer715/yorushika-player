export interface StoryClip {mediaId:string;start:number;end:number}
export interface PersonalStory {id:string;title:string;text:string;createdAt:string|null;updatedAt:string;clip:StoryClip|null;fontSize?:number;fontColor?:string;images?:string[];richText?:string;lineStyles?:{size:number;color:string}[]}
const key='personal-stories-v2',legacy='personal-story-v1';
export function readStories():PersonalStory[]{
 try{const saved=localStorage.getItem(key);if(saved!==null){const parsed=JSON.parse(saved);return Array.isArray(parsed)?parsed.filter(item=>item&&typeof item.id==='string'&&typeof item.title==='string'&&typeof item.text==='string'):[];}
 const old=JSON.parse(localStorage.getItem(legacy)||'{}');if(typeof old.title==='string'||typeof old.text==='string'){if(!old.title?.trim()&&!old.text?.trim())return [];const migrated:PersonalStory={id:crypto.randomUUID(),title:old.title||'',text:old.text||'',createdAt:null,updatedAt:new Date().toISOString(),clip:null};localStorage.setItem(key,JSON.stringify([migrated]));return [migrated];}}catch{}
 return [];
}
export function saveStories(stories:PersonalStory[]){localStorage.setItem(key,JSON.stringify(stories));}
export function parseClipTime(value:string):number|null{
 const input=value.trim();if(/^\d+(?:\.\d+)?$/.test(input))return Number(input);
 const match=input.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/);if(!match||Number(match[2])>=60)return null;return Number(match[1])*60+Number(match[2]);
}
export function formatClipTime(seconds:number){return `${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;}
