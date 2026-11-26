type Backdrop={r:number;g:number;b:number;a:number};

// Native caption buttons sit above Chromium's top layer, so mirror modal backdrops there.
export function syncDialogTitlebar():void {
  let previous='';
  const update=()=>{
    const layers:Backdrop[]=[];
    for(const dialog of document.querySelectorAll<HTMLDialogElement>('dialog:modal:not(.first-run-setup)')){
      const color=getComputedStyle(dialog,'::backdrop').backgroundColor;
      const match=color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/);
      if(match)layers.push({r:Number(match[1]),g:Number(match[2]),b:Number(match[3]),a:match[4]===undefined?1:Number(match[4])});
    }
    const next=JSON.stringify(layers);
    if(next!==previous){previous=next;void window.appearance.setDialogBackdrops(layers);}
  };
  const containsDialog=(node:Node)=>node instanceof Element&&(node.matches('dialog')||!!node.querySelector('dialog'));
  new MutationObserver(records=>{
    if(records.some(record=>record.type==='attributes'||[...record.addedNodes,...record.removedNodes].some(containsDialog)))update();
  }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  update();
}
