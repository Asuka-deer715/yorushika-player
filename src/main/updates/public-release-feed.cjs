/** GitHub匿名API限流时读取同一仓库的公开Atom/资产页面；不需要Token或额外服务器。 */
async function publicReleaseFeed({request,readLimited,repo,currentVersion,newer,version,channel}){
 const base='https://github.com/'+repo;const options=()=>({signal:AbortSignal.timeout(15000)});
 const feed=await request(base+'/releases.atom',options());if(!feed.ok)throw Error('更新源暂时不可用，请稍后重试');const xml=(await readLimited(feed,2*1024*1024)).toString('utf8');const rows=[];
 for(const entry of xml.match(/<entry>[\s\S]*?<\/entry>/g)??[]){const link=/<link[^>]*href="([^"]+)"/.exec(entry)?.[1];const prefix=base+'/releases/tag/';if(!link?.startsWith(prefix))continue;const tag=link.slice(prefix.length);const parsed=version(tag);if(!parsed||!newer(tag,currentVersion)||(channel==='stable'&&parsed.pre))continue;
  if(channel==='stable'){const page=await request(link,options());if(!page.ok)continue;const html=(await readLimited(page,2*1024*1024)).toString('utf8');if(/>\s*Pre-release\s*</i.test(html))continue;}
  const page=await request(base+'/releases/expanded_assets/'+tag,options());if(!page.ok)continue;const html=(await readLimited(page,2*1024*1024)).toString('utf8');const assets=[];
  for(const item of html.match(/<li\b[\s\S]*?<\/li>/g)??[]){const relative=/href="([^"]+-setup\.exe)"/.exec(item)?.[1],digest=/sha256:([a-f0-9]{64})/i.exec(item)?.[1];const expected='/'+repo+'/releases/download/'+tag+'/';if(!relative?.startsWith(expected)||!digest)continue;const name=relative.slice(expected.length);if(!/^Yorushika-[0-9A-Za-z.-]+-setup\.exe$/.test(name))continue;
   const head=await request('https://github.com'+relative,{...options(),method:'HEAD'});const size=Number(head.headers.get('content-length'));void head.body?.cancel().catch(()=>{});if(!head.ok||!Number.isSafeInteger(size)||size<=0)continue;assets.push({name,size,digest:'sha256:'+digest,browser_download_url:'https://github.com'+relative});
  }
  const raw=/<content[^>]*>([\s\S]*?)<\/content>/.exec(entry)?.[1]??'';const body=raw.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,'\n').replace(/&amp;/g,'&').slice(0,12000);rows.push({tag_name:tag,prerelease:!!parsed.pre,draft:false,body,assets});if(rows.length>=3)break;
 }return rows;
}
module.exports={publicReleaseFeed};
