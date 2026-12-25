/** Metadata probe for the active playback route; it never opens another stream. */
export async function probeOnlineQuality(source:string,signal?:AbortSignal):Promise<string>{
  const url=new URL(source);url.searchParams.set('probe','quality');
  try{
    const timeout=AbortSignal.timeout(3500);
    const res=await fetch(url,{method:'HEAD',signal:signal?AbortSignal.any([signal,timeout]):timeout});
    return res.ok?res.headers.get('X-Audio-Quality')??'unknown':'unknown';
  }catch{return 'unknown';}
}
export function waitForQualityMedia(media:HTMLMediaElement,signal:AbortSignal):Promise<boolean>{
  return new Promise(resolve=>{
    const finish=(ok:boolean)=>{
      clearTimeout(timeout);
      media.removeEventListener('canplay',ready);
      media.removeEventListener('error',failed);
      signal.removeEventListener('abort',failed);
      resolve(ok);
    };
    const ready=()=>finish(true),failed=()=>finish(false),timeout=setTimeout(failed,12000);
    media.addEventListener('canplay',ready);
    media.addEventListener('error',failed);
    signal.addEventListener('abort',failed);
    if(signal.aborted)failed();
  });
}
