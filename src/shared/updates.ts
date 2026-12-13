export interface UpdateState {status:'idle'|'checking'|'available'|'downloading'|'ready'|'error';currentVersion:string;supported?:boolean;checked?:boolean;version?:string;notes?:string;size?:number;received?:number;error?:string}
export interface UpdatesApi {state():Promise<UpdateState>;check(channel:'stable'|'preview'):Promise<UpdateState>;download():Promise<UpdateState>;cancel():Promise<UpdateState>;install():Promise<void>;onState(listener:(state:UpdateState)=>void):()=>void}
declare global {interface Window {updates:UpdatesApi}}
