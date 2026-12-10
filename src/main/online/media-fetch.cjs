/**
 * Chromium网络栈可能在官方CDN建连时报ERR_CONNECTION_CLOSED。
 * 只在GET/HEAD建连抛错时使用Node内置fetch再试一次；不重试HTTP拒绝、
 * 不忽略取消/超时、不附带浏览器Cookie，原调用方继续校验域名/Range/完整权限。
 */
function createMediaFetch(chromiumFetch,nodeFetch=globalThis.fetch){
 return async(url,options={})=>{
  try{return await chromiumFetch(url,options);}
  catch(error){
   if(options.signal?.aborted||!['GET','HEAD'].includes(options.method??'GET'))throw error;
   return nodeFetch(url,{...options,credentials:'omit',redirect:'manual'});
  }
 };
}
module.exports={createMediaFetch};
