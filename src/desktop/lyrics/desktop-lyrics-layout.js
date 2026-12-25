/** 横排按歌词实际内容计算窗口高度；竖排沿用已有尺寸。 */
export function measureLyricsHeight(stage,style,toolbarHeight=0){
 const toolbarSpace=toolbarHeight>0?toolbarHeight+(parseFloat(style.rowGap)||0):0;
 const children=Array.from(stage.children).filter(child=>!child.hidden);
 return Math.ceil(children.reduce((sum,child)=>sum+child.scrollHeight,0)+Math.max(0,children.length-1)*(parseFloat(style.gap)||0)+(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0)+toolbarSpace+8);
}
export function observeLyricsLayout(root,bridge){
 const stage=root.querySelector('.lyric-stage');if(!stage)return ()=>{};const toolbar=root.querySelector('.lyric-toolbar');let frame=0;
 const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(root.classList.contains('vertical'))return;const style=getComputedStyle(root),gap=getComputedStyle(stage).gap;bridge.resizeLyrics(measureLyricsHeight(stage,{gap,paddingTop:style.paddingTop,paddingBottom:style.paddingBottom,rowGap:style.rowGap},toolbar?.offsetHeight??0))});};
 const observer=new ResizeObserver(update);for(const child of stage.children)observer.observe(child);observer.observe(root);if(toolbar)observer.observe(toolbar);const mutation=new MutationObserver(update);mutation.observe(stage,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','style']});mutation.observe(root,{attributes:true,attributeFilter:['class','style']});update();
 return ()=>{observer.disconnect();mutation.disconnect();cancelAnimationFrame(frame)};
}
