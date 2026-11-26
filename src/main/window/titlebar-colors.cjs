const defaults={color:'#f5f5f1',symbolColor:'#202c35'};

function blend(color,layers){
  let rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  for(const {r,g,b,a} of layers) rgb=rgb.map((value,index)=>Math.round(value*(1-a)+[r,g,b][index]*a));
  return '#'+rgb.map(value=>value.toString(16).padStart(2,'0')).join('');
}
function captionColors(colors=defaults,layers=[]){
  return {color:blend(colors.color,layers),symbolColor:blend(colors.symbolColor,layers)};
}
module.exports={captionColors,defaults};
