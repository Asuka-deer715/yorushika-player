const fs=require('node:fs');
const path=require('node:path');

function createPlaybackKeyInitializer(directory){
 const file=path.join(directory,'xeapi_public_key');let pending;
 return async()=>{
  try{if(JSON.parse(fs.readFileSync(file,'utf8'))?.sk)return;}catch{}
  if(!pending){pending=(async()=>{const {getXeapiPublicKey}=require('@neteasecloudmusicapienhanced/api/util/xeapiKey');const key=await getXeapiPublicKey();if(!key?.sk)throw Error('音源配置无效');fs.writeFileSync(file,JSON.stringify(key),'utf8');})().finally(()=>{pending=null;});}
  await pending;
 };
}
module.exports={createPlaybackKeyInitializer};
