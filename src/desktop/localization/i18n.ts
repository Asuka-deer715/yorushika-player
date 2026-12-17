import {translations} from './translations.js';
import {supplementalTranslations} from './supplement-translations.js';
import { Converter } from './opencc/cn2t.js';

export const toTraditional = Converter({ from: 'cn', to: 'twp' });

const taiwanTerms = new Map([
    ['首页', '首頁'],
    ['无法存取登录状态。按 ⌘Q 完全退出后重开。若钥匙串提示 Yorushika 访问自己的 Safe Storage，请自行决定是否允许。无需向他人发送密码。', '無法存取登入狀態。按 ⌘Q 完全結束後重新開啟。若鑰匙圈提示 Yorushika 存取自己的 Safe Storage，請自行決定是否允許。無需向他人傳送密碼。'],
    ['作品目録', '作品目錄'],
    ['主导航', '主選單'],
    ['关于与反馈', '關於與意見回饋'],
    ['关于与问题反馈', '關於與問題回報'],
    ['常规', '一般'],
    ['反馈地址：', '意見回饋網址：'],
    ['稳定版', '穩定版'],
    ['当前', '目前'],
    ['网易云音乐', '網易雲音樂'],
    ['连接 YouTube Music 账号', '連結 YouTube Music 帳號'],
    ['YouTube Music 账号已连接', 'YouTube Music 帳號已連結'],
    ['已连接 YouTube Music 账号。', '已連結 YouTube Music 帳號。'],
    ['QQ 音乐', 'QQ 音樂'],
    ['酷狗音乐', '酷狗音樂'],
    ['文件始终保留在原位置，不复制、不改原文件；路径变动时可随时重新关联。', '檔案會保留在原始位置。播放器不會複製或修改原檔，路徑變更後可重新連結。'],
    ['隐藏到托盘后，播放会继续；也可以通过托盘菜单退出。', '隱藏到系統匣後會繼續播放，可從系統匣選單結束播放器。'],
    ['隐藏到托盘后，音乐会继续播放。点击托盘图标可重新打开播放器。', '隱藏到系統匣後會繼續播放。按一下系統匣圖示即可重新開啟播放器。'],
    ['关闭窗口时', '關閉視窗時'],
    ['关窗后继续播放', '關閉視窗後繼續播放'],
    ['关闭窗口后，音乐会继续播放。点按程序坞图标可重新打开播放器。', '關閉視窗後仍會繼續播放。按一下 Dock 圖像即可重新開啟播放器。'],
    ['点按程序坞图标可重新打开播放器。按 ⌘Q 退出。', '按一下 Dock 圖像即可重新開啟播放器。按 ⌘Q 結束。'],
    ['隐藏到托盘', '隱藏到系統匣'],
    ['退出播放器', '結束播放器'],
    ['我的主页', '我的首頁'],
    ['我的主页（右键更换头像）', '我的首頁（按右鍵更換頭像）'],
    ['列表循环', '清單循環'],
    ['单曲循环', '單曲循環'],
]);

declare global {
  interface Window {
    interfacePreferences?: {
      readonly defaultLanguage: 'zh-CN' | 'zh-TW';
      setLanguage?(language: string): void;
    };
  }
}

export function interfaceLanguage(): string {
  return globalThis.localStorage?.getItem('desktop-language')
    ?? globalThis.window?.interfacePreferences?.defaultLanguage
    ?? 'zh-CN';
}

function toTaiwanInterfaceText(text: string): string {
  return taiwanTerms.get(text) ?? toTraditional(text).replaceAll('賬號', '帳號').replaceAll('平臺', '平台').replaceAll('鏈接', '連結');
}

export function traditionalInterfaceText(text: string): string {
  return t(text);
}

/** 繁体中文界面下将中文歌词翻译轨转为台湾繁体（直接复用内置 OpenCC，不影响日文原文与本地缓存原档）。 */
export function localizeLyricTranslation(text: string): string {
  return interfaceLanguage() === 'zh-TW' && text ? toTraditional(text) : text;
}

export function t(text: string): string {
  const language = interfaceLanguage();
  if (language === 'zh-TW') return toTaiwanInterfaceText(text);
  const entry = supplementalTranslations[text] ?? translations[text];
  if (language === 'ja') return entry?.[0] ?? text;
  if (language === 'en') return entry?.[1] ?? text;
  return text;
}


export function formatText(text:string,...values:unknown[]){return t(text).replace(/\{(\d+)\}/g,(match,index:string)=>Number(index)<=values.length?String(values[Number(index)-1]):match);}

/** Translate template markup before inserting values, so user data is never treated as UI copy. */
export function localizedMarkup(parts:TemplateStringsArray,...values:unknown[]){
 const prefix='__YORU_I18N_SLOT_';
 let markup=parts[0];for(let i=0;i<values.length;i++)markup+=`${prefix}${i}__`+parts[i+1];
 markup=translateMarkup(markup);
 return markup.replace(/__YORU_I18N_SLOT_(\d+)__/g,(_,index:string)=>String(values[Number(index)]));
}

/** Translate fixed interface markup before it is inserted; dynamic user content is untouched. */
export function translateMarkup(markup:string){
 if(!['zh-TW','ja','en'].includes(interfaceLanguage()))return markup;
 const template=document.createElement('template');template.innerHTML=markup;
 translateStaticUI(template.content);return template.innerHTML;
}
export function translateStaticUI(root:Node){
 if(!['zh-TW','ja','en'].includes(interfaceLanguage()))return;
 const visit=(node:Node)=>{
  if(node instanceof HTMLScriptElement||node instanceof HTMLStyleElement)return;
  const translate=(value:string)=>{const slots:string[]=[];const key=value.replace(/__YORU_I18N_SLOT_\d+__/g,slot=>{slots.push(slot);return `{${slots.length}}`;});return formatText(key,...slots);};
  if(node.nodeType===Node.TEXT_NODE){const value=node.textContent??'';const trimmed=value.trim();if(trimmed)node.textContent=value.replace(trimmed,translate(trimmed));}
  if(node instanceof Element)for(const attr of ['aria-label','title','placeholder','alt']){const value=node.getAttribute(attr);if(value)node.setAttribute(attr,translate(value));}
  node.childNodes.forEach(visit);
 };
 visit(root);
}
