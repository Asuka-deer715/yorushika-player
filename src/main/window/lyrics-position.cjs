const fs=require('node:fs');
const path=require('node:path');
function visiblePosition(value,displays){
 if(!value||!Number.isSafeInteger(value.x)||!Number.isSafeInteger(value.y)||Math.abs(value.x)>100000||Math.abs(value.y)>100000)return null;
 // 顶部解锁按钮应落在可用桌面内，允许歌词窗口部分超出边界。
 return displays.some(({workArea:w})=>value.x+380>=w.x&&value.x+380<w.x+w.width&&value.y+20>=w.y&&value.y+20<w.y+w.height)?{x:value.x,y:value.y}:null;
}
function createLyricsPositionStore(directory,screen){const file=path.join(directory,'desktop-lyrics-position.json');return {
 load(){try{return visiblePosition(JSON.parse(fs.readFileSync(file,'utf8')),screen.getAllDisplays())}catch{return null}},
 save(bounds){try{if(!Number.isSafeInteger(bounds.x)||!Number.isSafeInteger(bounds.y))return;fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(file,JSON.stringify({x:bounds.x,y:bounds.y}),'utf8')}catch{/* 窗口位置不可写时不影响播放 */}}
};}
module.exports={visiblePosition,createLyricsPositionStore};
