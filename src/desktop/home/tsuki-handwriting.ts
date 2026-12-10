/** 用户提供的固定手写题字，用SVG裁切/去白蒙版复用原笔迹；不嵌入系统字体。 */
const glyphs:Readonly<Record<string,readonly [number,number]>>={
 '让':[18,80],'故':[100,80],'事':[183,74],'，':[260,33],
 '在':[338,68],'旋':[416,84],'律':[505,78],'里':[585,65],'继':[653,82],'续':[738,84],
};
let sequence=0;
export function applyTsukiHandwriting(char:HTMLElement):boolean {
 const letter=char.textContent??'',bounds=glyphs[letter];if(!bounds)return false;
 const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');
 const id='moon-hand-'+(++sequence);const [left,width]=bounds;
 svg.setAttribute('viewBox',`${left} 28 ${width} 94`);svg.setAttribute('aria-hidden','true');
 svg.style.cssText=`display:block;width:${letter==='，'?'.55':'1.35'}em;height:1.35em;overflow:hidden`;
 // 将黑色笔迹转为不透明度，白纸变透明，再以当前主题文字色着墨；不改写原图。
 const defs=document.createElementNS(ns,'defs'),filter=document.createElementNS(ns,'filter');filter.id=id;filter.setAttribute('color-interpolation-filters','sRGB');
 filter.setAttribute('filterUnits','userSpaceOnUse');filter.setAttribute('x','0');filter.setAttribute('y','0');filter.setAttribute('width','853');filter.setAttribute('height','145');
 const alpha=document.createElementNS(ns,'feColorMatrix');alpha.setAttribute('type','matrix');alpha.setAttribute('values','0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.333333 -0.333333 -0.333333 0 1');alpha.setAttribute('result','ink');
 // 去白公式的常量项会把透明像素也变为不透明；必须再乘原图 alpha。
 // 图片尚未加载或裁切区域外的 SourceAlpha=0，不能让 feFlood 染出黄色矩形。
 const preserveAlpha=document.createElementNS(ns,'feComposite');preserveAlpha.setAttribute('in','ink');preserveAlpha.setAttribute('in2','SourceAlpha');preserveAlpha.setAttribute('operator','in');preserveAlpha.setAttribute('result','letterInk');
 const flood=document.createElementNS(ns,'feFlood');flood.setAttribute('flood-color','currentColor');
 const composite=document.createElementNS(ns,'feComposite');composite.setAttribute('in2','letterInk');composite.setAttribute('operator','in');filter.append(alpha,preserveAlpha,flood,composite);defs.append(filter);
 const image=document.createElementNS(ns,'image');image.setAttribute('href','./assets/moon-handwriting/reference.png');image.setAttribute('width','853');image.setAttribute('height','145');image.setAttribute('filter',`url(#${id})`);
 svg.append(defs,image);char.setAttribute('aria-label',letter);char.replaceChildren(svg);return true;
}
