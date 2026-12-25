const modes=new Set(['standard','high','lossless']);
function readQuality(request){const v=new URL(request.url||'local-media://unused').searchParams.get('quality');return modes.has(v)?v:'default';}
const levels={default:['standard'],standard:['standard'],high:['exhigh','standard'],lossless:['lossless','exhigh','standard']};
const qqLevels=(mode,start)=>mode==='lossless'?['flac','320','128']:mode==='standard'?['128']:mode==='high'||start!=='128'?['320','128']:['128'];
function qqDelivered(s){return ['flac','ape'].includes(s?.quality)?'lossless':s?.quality==='320'?'high':['128','m4a'].includes(s?.quality)?'standard':'unknown';}
function neteaseDelivered(s){const rated={standard:'standard',higher:'standard',exhigh:'high',lossless:'lossless',hires:'lossless'};return Object.hasOwn(rated,s?.level)?rated[s.level]:Number(s?.br)>0&&Number(s.br)<=320000?(Number(s.br)>=256000?'high':'standard'):'unknown';}
const kugouLevels=mode=>mode==='lossless'?['flac','320','128']:mode==='standard'?['128']:['320','128'];
// Report only quality metadata supplied by the response, never the request or URL extension.
function kugouDelivered(data){
 const quality=String(data?.quality??'').trim().toLowerCase();
 const format=String(data?.extName??data?.ext_name??data?.format??'').trim().toLowerCase();
 const bitrate=Number(data?.bitRate??data?.bitrate??data?.bit_rate);
 const kbps=bitrate>10000?bitrate/1000:bitrate;
 if(['flac','ape','alac'].includes(format))return 'lossless';
 if(['flac','ape','alac'].includes(quality)&&!['mp3','aac','m4a','ogg'].includes(format))return 'lossless';
 if(Number.isFinite(kbps)&&kbps>0&&kbps<=320)return kbps>=256?'high':'standard';
 if(quality==='320')return 'high';
 if(quality==='128')return 'standard';
 return 'unknown';
}
function qualityProbe(request,delivery){return request.method==='HEAD'&&new URL(request.url||'local-media://unused').searchParams.get('probe')==='quality'?new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'X-Audio-Quality','X-Audio-Quality':delivery||'unknown'}}):null;}
module.exports={readQuality,levels,qqLevels,qqDelivered,neteaseDelivered,kugouLevels,kugouDelivered,qualityProbe};
