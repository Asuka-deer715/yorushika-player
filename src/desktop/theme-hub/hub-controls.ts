import {interfaceLanguage,t} from '../localization/i18n.js';

export const hubText=(zh:string,ja:string,en:string)=>interfaceLanguage()==='ja'?ja:interfaceLanguage()==='en'?en:t(zh);

export function node<K extends keyof HTMLElementTagNameMap>(tag:K, text='', cls='') {
  const el=document.createElement(tag);
  el.className=cls; el.textContent=text;
  return el;
}
export function action(label:string, fn:()=>void, cls='home-text-link') {
  const b=node('button',t(label),cls);
  b.type='button'; b.onclick=fn;
  return b;
}

export function hubEmpty(title:string,body:string,button?:HTMLButtonElement) {
  const box=node('div','','hub-empty');
  box.append(node('h3',title),node('p',body));
  if(button)box.append(button);
  return box;
}

export function hubModal(host:HTMLElement,title:string,focus:()=>HTMLElement|undefined,finish:()=>void) {
  const element=node('dialog','','edit-dialog hub-dialog');
  const heading=node('h2',title);
  heading.id='community-package-detail';
  element.setAttribute('aria-labelledby',heading.id);
  const body=node('div','','hub-dialog-body');
  const footer=node('div','','actions hub-dialog-actions');
  const done=action(hubText('完成','閉じる','Done'),()=>element.close(),'quiet');
  done.autofocus=true;
  element.append(heading,body,footer);
  host.append(element);
  let closed=false;
  function dispose(restore=false){
    if(closed)return;
    closed=true;
    if(element.open)element.close();
    element.remove();
    finish();
    if(restore)focus()?.focus({preventScroll:true});
  }
  element.addEventListener('close',()=>dispose(true),{once:true});
  element.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
  return {element,body,footer,done,dispose,open:()=>element.showModal()};
}

export function hubFacts(facts:readonly (readonly [string,string])[]) {
  const rows=node('dl','','hub-facts');
  for(const [field,value] of facts){
    const row=node('div');row.append(node('dt',field),node('dd',value));rows.append(row);
  }
  return rows;
}
