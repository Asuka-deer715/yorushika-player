export interface InkflowRect { left:number;top:number;right:number;bottom:number }
export interface InkflowSize { width:number;height:number }

/** The stage clips descendants even where there is still space in the window. */
export function inkflowMenuBounds(stage: InkflowRect, viewport: InkflowSize, inset=7): InkflowRect {
  return {
    left:Math.max(0,stage.left)+inset, top:Math.max(0,stage.top)+inset,
    right:Math.min(viewport.width,stage.right)-inset, bottom:Math.min(viewport.height,stage.bottom)-inset,
  };
}
const clamp=(value:number,min:number,max:number)=>Math.min(Math.max(min,value),Math.max(min,max));

export function fitInkflowMenu(bounds: InkflowRect, anchor: InkflowRect, menu: InkflowSize, rtl=false) {
  const gap=6;
  const width=Math.min(menu.width,Math.max(0,bounds.right-bounds.left));
  const maximumHeight=Math.max(0,bounds.bottom-bounds.top);
  const above=clamp(anchor.top-gap-bounds.top,0,maximumHeight);
  const below=clamp(bounds.bottom-anchor.bottom-gap,0,maximumHeight);
  const opensAbove=menu.height<=above || (menu.height>below && above>=below);
  const height=Math.min(menu.height,opensAbove?above:below);
  const alignment=rtl?anchor.left:anchor.right-width;
  const fallback=rtl?anchor.right-width:anchor.left;
  const valid=(left:number)=>left>=bounds.left&&left+width<=bounds.right;
  const left=valid(alignment)?alignment:valid(fallback)?fallback:clamp(alignment,bounds.left,bounds.right-width);
  const top=clamp(opensAbove?anchor.top-gap-height:anchor.bottom+gap,bounds.top,bounds.bottom-height);
  return {left,top,width,height,opensAbove};
}
