import test from 'node:test';
import assert from 'node:assert/strict';
import {mountPlatformAccount} from '../dist/browser/desktop/shell/platform-account-view.js';

test('QQ 和酷狗账号面板提供独立微信入口，取消后清除主进程扫码会话',async()=>{
  class Element {
    constructor(tag='div'){this.tag=tag;this.children=[];this.isConnected=true;this.textContent='';}
    setAttribute(){} append(...nodes){this.children.push(...nodes);} replaceChildren(...nodes){this.children=nodes;}
  }
  const oldDocument=globalThis.document,oldWindow=globalThis.window,oldStorage=globalThis.localStorage;
  try {
    globalThis.localStorage={getItem:()=> 'zh-CN'};
    globalThis.document={createElement:tag=>new Element(tag)};
    for(const platform of ['qq','kugou']){
      const requests=[], cancellations=[];
      globalThis.window={platformAccounts:{status:async()=>({loggedIn:false}),qr:async(p,m)=>{requests.push([p,m]);return 'data:image/png;base64,QQ==';},poll:()=>new Promise(()=>{}),cancelQr:async p=>{cancellations.push(p);}}};
      const host=new Element();mountPlatformAccount(host,platform);await new Promise(r=>setImmediate(r));
      const [,status,area]=host.children;
      assert.equal(area.children.length,2);
      assert.doesNotMatch(area.children.map(element=>element.textContent).join(' '),/手机号/);
      assert.equal(area.children[1].textContent,'微信扫码登录');area.children[1].onclick();await new Promise(r=>setImmediate(r));
      assert.deepEqual(requests,[[platform,'wechat']]);assert.match(status.textContent,/微信扫码/);
      assert.match(area.children[2].textContent,platform==='qq'?/切换 QQ 扫码/:/切换酷狗扫码/);
      area.children[2].onclick();await new Promise(r=>setImmediate(r));
      assert.deepEqual(requests,[[platform,'wechat'],[platform,'default']]);
      assert.equal(area.children[2].textContent,'切换微信扫码');
      area.children[1].onclick();await new Promise(r=>setImmediate(r));assert.deepEqual(cancellations,[platform,platform]);
    }
  } finally {globalThis.document=oldDocument;globalThis.window=oldWindow;globalThis.localStorage=oldStorage;}
});
