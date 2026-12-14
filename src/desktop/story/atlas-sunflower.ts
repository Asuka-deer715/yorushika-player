import { t } from '../localization/i18n.js';
import { matchesWords, searchWords } from '../search/catalog-index.js';
import { sunflowerVideo } from './atlas-evidence.js';
import { storyText } from './story-volumes.js';

// The underscore is the upload title, never a useful music search key.
const aliases = searchWords('向日葵 ひまわり ヒマワリ Himawari Sunflower n-buna ナブナ');
export function matchesSunflower(query: string) {
  const words = searchWords(query);
  return words.length > 0 && matchesWords(words, aliases);
}

const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
function bloom() {
  return `<g>
    ${repeat(28, i => `<path transform="rotate(${i * 360 / 28}) scale(1 ${.9 + i * 7 % 13 / 80})"
      fill="${['#e9a037','#eab447','#e89932','#f8c950'][i % 4]}" d="M-6-14Q-13-34 3-49Q3-43 6-37Q11-23-1-13Z"/>`)}
    ${repeat(17, i => `<path transform="rotate(${i * 360 / 17 + 4})" fill="${i % 2 ? '#ffdb65' : '#f8c248'}"
      d="M-3-12Q-12-24 -2-${36 + i % 7}Q12-28 3-11Z"/>`)}
    <circle r="20" fill="#c27a32"/><circle r="17.8" fill="#714831"/>
    <circle r="14" fill="none" stroke="#d99b43" stroke-width="2.5" stroke-dasharray=".85 2"/>
    <circle r="10" fill="#513937"/>
  </g>`;
}

// Original block print. The shore is an illustration of the song, not a
// claim about a filming location or a scene in the album stories.
function shore() {
  return `<svg viewBox="0 0 440 374" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="sun-sea" x2="0" y2="1"><stop stop-color="#23608c"/><stop offset=".55" stop-color="#559fae"/><stop offset="1" stop-color="#a3d1bf"/></linearGradient>
    <linearGradient id="sun-sky" x2="0" y2="1"><stop stop-color="#4589af"/><stop offset="1" stop-color="#bbdcd9"/></linearGradient>
    <filter id="sun-ink"><feTurbulence type="fractalNoise" baseFrequency=".66" numOctaves="3" stitchTiles="stitch"/></filter>
  </defs>
  <path fill="url(#sun-sky)" d="M0 0H440V214H0Z"/>
  <path fill="#fff9e7" d="M184 170Q202 156 234 156Q241 134 264 135Q259 109 284 104Q281 86 301 82Q310 41 349 48Q365 49 376 69Q402 63 405 92Q434 98 441 121V184H139Z"/>
  <path fill="#dce8df" d="M242 161Q252 136 283 141Q286 120 311 122Q340 82 380 118Q400 103 440 126V183H173Z"/>
  <path fill="#fdf5df" d="M0 112Q35 99 67 120Q82 113 96 133Q128 129 136 147L209 153H0ZM35 83L187 77 136 82ZM224 129L366 121 302 129ZM88 166L300 175 158 174ZM358 148L440 134V144Z"/>
  <path fill="#91b6ba" d="M0 196L81 188 137 195 200 194 221 198 294 198 350 186 367 188 440 172V212H0Z"/>
  <path fill="#628c9d" d="M0 199L88 192 129 198 178 198 221 202H319L341 196 369 195 411 184 440 186V214H0Z"/>
  <path fill="url(#sun-sea)" d="M0 204H440V374H0Z"/>
  <path fill="#fffdee" d="M143 205H370L211 207ZM185 238L262 235 254 238ZM229 291L334 287 261 292Z"/>
  ${repeat(72,i=>`<path d="M${i * 87 % 440} ${208 + i * 31 % 116}l${6 + i * 37 % 59} ${i%3-1}" opacity=".48" stroke="${i%3 ? '#e4f0de' : '#276681'}"/>`)}
  ${repeat(51,i=>`<path d="M${230 + i * 31 % (39+i)} ${209 + i * 41 % 65}h${2 + i * 7 % 11}" stroke="#fffce5" stroke-width="${i%3===1?1.9:1}"/>`)}
  <path fill="#314f5d" d="M323 245L360 237H440V249L365 246Z"/>
  ${repeat(9,i=>`<path transform="translate(${332+i*14} ${240-i%4}) rotate(${i*47%57-28})" fill="${i%2?'#456574':'#2c495d'}" d="M-8 6L-5 0-9-5-5-7-1-3 2-11 7-9 5-2 11 1 9 5 2 3 0 8Z"/>`)}
  <path fill="#fff9e7" d="M310 246L365 244 409 249 440 247V250L378 249ZM124 314Q230 333 383 299Q414 294 440 296V374H0Z"/>
  <path fill="#e9c994" d="M80 321Q227 342 380 303L440 304V374H0Z"/>
  <path fill="#f7e7bd" d="M165 362Q301 355 440 312V374H138Z"/>
  <path fill="#315a50" d="M0 374V259Q39 266 51 313Q90 315 120 350Q171 321 207 374Z"/>
  <path fill="#23555a" d="M84 374Q120 240 108 107L117 105Q135 231 100 374Z"/>
  <path fill="#376856" d="M117 222Q61 192 18 224L2 245Q79 257 117 222M113 251Q165 183 214 234Q177 233 160 252Q125 274 113 251"/>
  <path fill="#68915c" d="M117 222Q42 181 2 245Q51 214 117 222M113 251Q141 190 214 234Q160 211 113 251"/>
  <path fill="#244c4b" d="M99 333Q155 255 238 299Q197 299 175 326Q132 363 99 333M110 298Q34 232 11 285Q36 279 54 306Q76 336 110 298"/>
  <path fill="#4b7b54" d="M103 328Q157 245 238 299Q159 282 103 328"/>
  <g transform="translate(104 112) rotate(-18) scale(1.46 1.63)">${bloom()}</g>
  <path filter="url(#sun-ink)" opacity=".28" d="M0 0H440V374H0Z"/>
  </svg>`;
}

export function sunflowerBookmark() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'atlas-sun';
  button.title = '向日葵 · n-buna';
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-haspopup', 'dialog');
  button.innerHTML = `<svg viewBox="-52 -52 104 104" aria-hidden="true">${bloom()}</svg>`;
  button.onclick = () => openSunflower(button);
  return button;
}

export function openSunflower(trigger: HTMLElement) {
  const parent = trigger.closest('dialog.song-atlas') ?? document.body;
  if (parent.querySelector('.atlas-sunflower')) return;
  const sheet = document.createElement('dialog');
  sheet.className = 'atlas-sunflower';
  sheet.setAttribute('aria-label', '向日葵 · n-buna');
  // Only the static artwork and fixed text are inserted as markup.
  sheet.innerHTML = `<article>${shore()}<section>
    <small>n-buna　 /　 2025.07</small>
    <h2 lang="ja">向日葵</h2>
    <p></p><blockquote lang="ja">「結婚してください」</blockquote>
    <button type="button" class="sun-original"></button>
    <span role="status"></span>
  </section></article>`;
  sheet.querySelector('p')!.textContent = storyText([
    '歌名之前，他只写了一行。', '曲名の前に、ただ一行。', 'Just one line before the title.',
  ]);
  const link = sheet.querySelector<HTMLButtonElement>('.sun-original')!;
  link.textContent = storyText(['听原曲', '原曲を聴く', 'Listen on YouTube']) + ' ↗';
  link.onclick = async () => {
    const status = sheet.querySelector('span')!;
    status.textContent = '';
    try { await window.storySources.open(sunflowerVideo); }
    catch { status.textContent = t('暂时无法打开资料。'); }
  };
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'sun-close';
  close.setAttribute('aria-label', t('关闭'));
  close.textContent = '×';
  close.autofocus = true;
  close.onclick = () => sheet.close();
  sheet.append(close);
  sheet.onkeydown = event => event.stopPropagation();
  sheet.onclose = () => {
    sheet.remove();
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  };
  parent.append(sheet);
  sheet.showModal();
}
