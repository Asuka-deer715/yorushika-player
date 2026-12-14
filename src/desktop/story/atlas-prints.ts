// Original paired illustrations. Only the fixed album sequence is used to select a print.
// The handwritten captions belong to the illustrations, not to the lyrics or the diary.
const repeat = (n: number, mark: (i: number) => string) => Array.from({ length: n }, (_, i) => mark(i)).join('');
const night = '#142b44';
const paper = '#fff6db';
const blue = '#365d76';

function water(x: number, y: number) {
  return `<g transform="translate(0 ${y})">
    <path fill="#507c90" opacity=".48" d="M0 0h360v${270 - y}H0Z"/>
    ${repeat(44, i => `<path d="M${i * 137 % 352} ${(i * 31) % (270 - y)}h${i * 37 % 42 + 4}" stroke="${i % 3 ? night : paper}" opacity=".38"/>`)}
    ${repeat(Math.min(16, Math.floor((270 - y) / 5)), i => `<path d="M${x - 20 + (i * 47 % 26)} ${i * 5}h${14 + i * 7 % 21}" stroke="${paper}" stroke-width="2" opacity=".72"/>`)}
  </g>`;
}

function skyline(y: number) {
  return `<g transform="translate(0 ${y})">
    ${repeat(15, i => `<g transform="translate(${i * 25} -${(i * 33) % 56})">
      <path fill="${i % 2 ? night : '#294459'}" d="M0 0h26v235H0zM3 0v-5h8v5M18 0v-13h1v13"/>
      <path stroke="#ffda91" opacity=".7" stroke-width="3" stroke-dasharray="4 3" d="M4 7h14M12 20h9M4 39h7M13 68h9"/>
    </g>`)}
  </g>`;
}

function rain() {
  return `<g stroke="#f2f7ea" opacity=".59">
    ${repeat(87, i => `<path d="M${i * 103 % 360} ${i * 61 % 271}l-2 ${4 + i % 16}"/>`)}
  </g>`;
}

function bubbles() {
  return repeat(19, i => `<g transform="translate(${74 + (i * 83 % 203)} ${75 + ((i * i * 19 + i * 7) % 200)}) scale(${.15 + i % 6 / 8})">
    <circle r="8" stroke="#d4f6ed" stroke-opacity=".48" fill="#d4f6ed" fill-opacity=".06"/>
    <path d="M-6 0q0-5 5-6" stroke="white" stroke-width="2" fill="none"/>
  </g>`);
}

function submerged() {
  return `<g fill="#a3fff2">
    <path opacity=".21" d="M192 57 14 270h33L199 60 92 270h93l22-210 97 210h18L215 54Z"/>
    <path opacity=".14" d="M179 48 0 196v22L191 55 65 270h20L201 52l-5 218h17L209 60l126 210h25v-32L222 49Z"/>
    <ellipse cx="201" cy="64" rx="133" ry="44" opacity=".14"/>
    ${repeat(28, i => `<ellipse cx="201" cy="62" rx="${14 + 7 * i}" ry="${4 + i * 2.3}" transform="rotate(${i % 6 - 5} 201 62)"
      fill="none" stroke="${i % 3 ? '#b7eae0' : '#286b84'}" opacity=".49" stroke-width="${i % 4 + 1}" stroke-dasharray="${3 + (i * 7) % 31} 11 3 ${17 + i}"/>`)}
    <circle cx="201" cy="62" r="27" fill="${paper}" opacity=".8"/>
    <circle cx="201" cy="62" r="21" fill="white" opacity=".89"/>
  </g>` + bubbles();
}

function indigo() {
  const bridge = `<path d="M-2 7 234 199 162 194 -2 124ZM20 116l22 11v144H17Zm104 68h12v87h-13Z"/>
    <path fill="none" stroke="currentColor" stroke-width="2" d="M-3 13 178 173M-4 110 157 190M-3 -12 235 195M40 26v21m24 1v18m20 0v17m20 0v16m19 1v15m15 1v11m14 1v9m14 2v9m11 1v9m10 1v7m10 2v6"/>`;
  return `<g fill="#fffcee">
    <path d="M360 68Q338 48 314 56Q298 40 276 52Q253 53 247 72L189 79 360 81ZM360 95Q317 80 307 110Q269 119 274 140Q237 136 230 149L186 159H360Z"/>
    <path d="M0 260V159q23-28 55 7 30-13 48 19 24-8 32 15H360V270Z"/>
    <path d="M38 43h83l-33-3m27 10h48l-19-2M145 89h129l-63-4M215 113h89l-27-3"/>
    <circle cx="201" cy="62" r="22"/><circle opacity=".42" cx="194" cy="57" r="24"/>
  </g>
  <path fill="#7fbcce" d="M0 237 96 213 158 219 214 202 237 211 316 186 360 192V270H0Z"/>
  <g fill="#207aa8" color="#207aa8" opacity=".36" transform="translate(6 -5)">${bridge}</g>
  <g fill="#122e50" color="#122e50">${bridge}</g>
  <path d="M0 26 206 193 162 191 0 113Z" fill="#244f74"/>
  <path stroke="#4f92af" stroke-width="2" d="M0 51 172 188M0 92 155 188M18 65l-13 28m48 3-10 16m42 8-8 13m32 9-6 8m28 8-4 4"/>
  <path fill="#112e4c" d="M-1 202 246 223 362 191V270H-1Z"/>
  <path stroke="#112e4c" stroke-width="2" fill="none" d="M296 222V105m-15 6h39m-33 9h27M365 60Q300 143 196 217M366 92Q261 176 165 114"/>
  <g fill="#fff9e4">${repeat(15, i => `<path transform="translate(${80 + i * 87 % 265} ${110 + i * 41 % 147}) rotate(${i * 37}) scale(${.3 + i % 4 / 3})" d="M0 0q8-6 14-3Q9 3 0 0"/>`)}</g>`;
}

function cityNight(elma: boolean) {
  const sparks = (x: number, y: number, radius: number, color: string) =>
    `<g transform="translate(${x} ${y}) scale(${radius / 100})" stroke="${color}" fill="none">
      ${repeat(55, i => `<path transform="rotate(${i * 137.5})" d="M0 10q4 42 0 ${68 + i * 7 % 25}" stroke-dasharray="1 3 26 5 9 6 20 2" stroke-width="1.7"/>`)}
    </g>`;
  return (elma ? sparks(224, 126, 108, '#ffb489') + sparks(224, 126, 65, '#fff1ad') + sparks(69, 104, 45, '#f1d5d2')
    : `<circle fill="${paper}" cx="224" cy="70" r="29"/><path fill="#e4c1b5" d="M117 83h145l-81 3ZM185 60h145l-94 5Z"/>`)
    + skyline(elma ? 158 : 195) + `<path d="M0 193H360V270H0Z" fill="#0e1a2e"/>
    <path d="M0 196H360M0 236H360" stroke="${blue}"/>
    ${elma ? '' : `<g fill="none" stroke="#e9b995" stroke-width="2">
      <circle cx="81" cy="219" r="23"/><circle cx="154" cy="219" r="23"/>
      <path d="M81 219l23-30 13 30h-36l24-1 31-28h-32l-4-9m-9 0h19m7 38 21-28m16 28-23-44h18q9 5 0 9"/>
    </g>`}
  `;
}

function coffee(elma: boolean) {
  return (elma ? sunsetInlet() : '') + `<path d="M0 133 136 118 360 128V270H0Z" fill="#886647"/>
    ${repeat(9, i => `<path stroke="#c2956e" d="M0 ${138 + i * 18}l360 -${i * 5}"/>`)}
    <g transform="${elma ? 'translate(360 340) rotate(180) scale(1 .83)' : 'translate(0 -10)'}">
      <path fill="#efe1c2" d="M117 126 273 147 221 263 51 229Z"/>
      <path d="M121 139l118 17m-123-9 67 10m-71-2 99 15m-104-7 91 14m-95-6 60 11m-67 5 100 18m-105-10 85 17" stroke="${blue}" stroke-dasharray="7 2 12 3 15 1"/>
      <path fill="${night}" d="M119 217l11-7 94-32 3 6-95 32Z"/>
    </g>
    <g transform="${elma ? 'translate(360 26) scale(-1 1)' : 'translate(0 -10)'}">
      <ellipse cx="280" cy="194" rx="57" ry="23" opacity=".26"/>
      <ellipse fill="#faead1" cx="270" cy="186" rx="57" ry="23"/>
      <path d="M229 137q4 58 41 55 38 0 42-55" fill="#c6bfab"/>
      <path d="M307 151q43-17 16 14-7 8-22 6" stroke="#efe1c2" fill="none" stroke-width="7"/>
      <ellipse cx="270" cy="138" rx="41" ry="17" stroke="#fff6df" stroke-width="5" fill="#5f392c"/>
      <path stroke="#dfab7c" stroke-width="3" fill="none" d="M247 131q27-11 49 3"/>
      ${elma ? `<path fill="${paper}" d="M247 138q11-14 32-6 22-3 21 6-26 16-53 0"/>` : ''}
    </g>
    ${elma ? `<path d="M0 0H360V27q-30 25-60 0t-60 0-60 0-60 0-60 0-60 0" fill="#263e43"/>
      <path fill="#f6efcc" opacity=".16" d="M119 0h80L51 270H0v-58ZM260 0h26L135 270h-26Z"/>` + rain()
      : `<path fill="#294559" d="M0 0H24V270H0ZM0 98H360V108H0ZM100 0H110V104H100Z"/>`}`;
}

function forest() {
  const pine = (x: number, size: number) => `<path transform="translate(${x} 198) scale(${size})"
    d="M0-52l-6 13 3-1-7 12 5-2-8 13 7-2-10 14 15-3v8h2v-8l16 3-10-13 6 1-9-13 5 2-7-12 4 1Z"/>`;
  return `<circle cx="112" cy="79" r="29" fill="${paper}"/>
    <path opacity=".38" d="M0 107 98 158 157 133 204 147 320 108 360 118V198H0Z"/>
    <g fill="#213e3a">
      <path d="M160 198l40-11 25-4 20-5 39 6 28-7 48 5v19H160Z"/>
      <path d="M224 184v-34l11-37 10 37v5l27 12v19Zm11-70v-12m-5 6h10" stroke="#213e3a"/>
      <path d="M226 150h18m-11 1v9m4-9v9m16 12v5m6-5v5m6-5v5" stroke="#ffdcad" stroke-width="2"/>
      ${pine(188, 1)}${pine(204, 1.22)}${pine(280, 1.35)}${pine(298, 1.1)}${pine(327, 2.5)}${pine(356, 2.8)}
      ${pine(9, 3.7)}${pine(49, 1.94)}
    </g>
    <path fill="#78855d" d="M0 189Q120 201 239 190L360 185V270H0Z"/>
    <path fill="#b9ae75" d="M231 190Q165 202 176 219T113 270H187Q218 243 198 221T238 190Z"/>
    <path fill="#405c46" d="M0 186Q100 193 161 229L0 204ZM360 184L191 239Q250 231 360 210Z"/>
    <path fill="#183937" d="M0 205Q94 223 141 270H0ZM360 219Q300 225 226 270H360Z"/>
    <path fill="#183937" d="${repeat(48, i => `M${i * 41 % 146 + (i % 2 ? 214 : 0)} 270q0 -${i % 7 + 9} -5 -${i * 7 % 23 + 15}q9 9 10 36Z`)}"/>`;
}

function panes() {
  return skyline(196) + `<path d="M0 228 181 190 360 220V270H0Z" fill="#73939b"/>
    <path d="M81 270 181 190 160 270M304 270 181 190 241 270" fill="${paper}" opacity=".57"/>
    <path d="M0 0h19v270H0ZM112 0h9v235h-9ZM0 220H360V270H0ZM0 54h360v6H0Z" fill="${night}"/>
      <path d="M45 239 247 230 298 257 98 270Z" fill="${paper}"/>
    ${rain()}`;
}

function verdigris() {
  const street = `<path fill="#468573" d="M0 0h13v12l15-5 16 32 27 1 15 63-9 88L0 202ZM360 0h-29l-17 42-24 4-14 60-6 57 90 20Z"/>
    <path fill="#315859" d="M0 112l79-24 27 18v57L0 197ZM360 84l-56-15-38 49v48l94 23Z"/>
    <path fill="#8b9e94" d="M0 199 180 140 360 189v81H0Z"/>
    <path stroke="#4a6664" fill="none" d="M0 242 360 235M0 205 360 201M0 220 360 217M0 188H360M40 270 179 144M119 270 181 144M260 270 185 144M336 270 188 144M171 270 180 144"/>
    <path fill="#f2efdf" opacity=".48" d="M152 160 70 270H0v-24ZM204 170l116 100h-57Z"/>`;
  return street + `<path fill="#2c5d51" d="M0 139h360v131H0ZM174 0h10v151h-10ZM0 0h360v22H0Z"/>
    <path fill="#f9ffed" opacity=".88" d="M0 0H92Q60 76 259 135q-23-4-41 15-16-7-49 7Q98 174 0 105Z"/>
    <path fill="#c3dac4" d="M34 0q20 132 180 151Q71 131 71 0"/>
    ${repeat(3, i => `<g transform="translate(${i * 129 - 12} 0)">
      <path d="M19 183v87m79-78v73M4 192h109" stroke="#172e29" stroke-width="7"/>
      <path fill="#b4875e" d="M0 190 14 165h93l9 25Z"/>
      <path d="M25 270v-63h63v63" stroke="#151d1c" stroke-width="6" fill="none"/>
      <path d="M21 209h71v26H21Z" fill="#956449"/></g>`)}`;
}

function manuscript(date: string) {
  return `<g transform="rotate(-9 180 135)">
    <path d="M48 269V54H314V270" fill="#9d896b"/><path d="M43 270V47H307V270" fill="${paper}"/>
    <path d="M43 97H307M43 204H307" stroke="#d5c19f"/>
    <text x="264" y="79" font-family="Georgia,serif" font-size="18" text-anchor="end" fill="${night}">${date}</text>
    ${repeat(6, i => `<path d="M79 ${119 + i * 13}q60 -2 ${192 - i * 43 % 66} 0"
      fill="none" stroke="${blue}" stroke-width="2" stroke-dasharray="3 2 7 1 13 3 4 1 19 2 3 1 4 5"/>`)}
    <path d="M147 252l9-12 120-94 4 6-118 95Z" fill="${night}"/>
    <path d="M151 251l11-4-6-7Z" fill="#bd8c46"/>
  </g>`;
}


function morning() {
  return `<circle cx="221" cy="91" r="36" fill="#fff9d5"/>
    <path fill="#679580" d="M0 139 71 173 168 124 287 148 360 125V270H0Z"/>
    <path fill="#345a53" d="M0 151 205 201 306 161 360 155V270H0Z"/>
    <path d="M0 0h41l-9 135 11 135H0ZM340 270l-14-270h34v270Z" fill="#142e34"/>
    <path d="M124 174h89v12h-89Zm7 9v55m75-55 5 55m-82-62-11-66h9l9 66m-11-55h62v5h-61m62-6 11 61" fill="#63442e" stroke="#503f34" stroke-width="6"/>
    ${repeat(82, i => `<ellipse cx="${(i * 97) % 359}" cy="${i * 13 % 54}" rx="26" ry="12"
      fill="${['#326058','#2f564d','#8aa27a','#527960'][i % 4]}" transform="rotate(${i % 7 - 3} 180 135)"/>`)}
    ${repeat(45, i => `<ellipse cx="${(i * 61) % 359}" cy="${(i * i * 13 + 93) % 268}" rx="${i % 5 + 1}" ry="2"
      fill="${paper}" opacity=".85" transform="rotate(-24 180 135)"/>`)}`;
}

function keys(elma: boolean) {
  return `<g transform="rotate(-12 180 180)">
    <path d="M-60 141H418V292H-60Z" fill="${elma ? '#ebe4c8' : '#c6885a'}"/>
    ${repeat(19, i => `<path d="M${i * 25 - 46} 141v126" stroke="#593d35"/>` +
      ([2, 6].includes(i % 7) ? '' : `<path d="M${i * 25 - 53} 141v74h14v-74Z" fill="#182536" opacity="${elma ? 1 : .46}"/>`))}
  </g>`;
}

// Stage motifs are credited separately from the recordings in atlas-evidence.
// 月光 再演, Tokyo. A projection above stone steps, and rings of light.
function moonSteps() {
  return `<circle fill="#d8ebe7" opacity=".06" cx="190" cy="90" r="112"/>
    <path fill="#fff2cf" d="M115 36A84 84 0 1 0 268 99A92 92 0 0 1 115 36Z"/>
    ${repeat(71, i => `<circle fill="#fff4dc" opacity="${.19 + i % 5 * .1}" cx="${(i * 137) % 359}" cy="${i * i * 73 % 202}" r="${i%4*.22+.34}"/>`)}
    <path d="M0 248H57V228H96V209H137V189H267V210H360V270H0Z" fill="#162c45"/>
    ${repeat(5, i => {
      const x = 136-i*40, y = 189+i*20;
      return `<path d="M${x} ${y}h${130+i*67}l15 7H${x-17}Z" fill="${i%2?'#6087a2':'#7496aa'}"/>
        <path d="M${x+12} ${y+9}h${124+64*i}m-93 0v10m-62-10v10" stroke="#2e485f"/>
        <path d="M${x+6} ${y+4}h${109+i*78}" stroke="#e1ebe3" stroke-dasharray="18 7 42 12 6 8" opacity=".67"/>`;
    })}`;
}

function afterRain() {
  return `<path fill="#8bd8eb" opacity=".15" d="M90 0h62L64 270H0ZM263 0h20l69 270H229Z"/>
    ${repeat(14, i => `<ellipse cx="177" cy="143" rx="${9+15*i}" ry="${6+i*8.6}" fill="none"
      stroke="${i%3?'#ebffff':'#6bdeed'}" stroke-width="${i%4===1?3:1}" opacity="${.75-i*.035}"
      transform="rotate(-8 177 143)" stroke-dasharray="${65+i*9} 6 12 4 25 2"/>`)}
    ${repeat(36,i=>`<path d="M${i*123%362} ${i*i*53%272}l-6 12" stroke="#d5f9fa" stroke-width="1.3" opacity=".54"/>`)}
    <path d="M177 69q-21 44-21 58a21 21 0 0 0 42 0q0-15-21-58" fill="#8cdff0" stroke="#e5ffff" stroke-width="1.5"/>
    <path fill="none" stroke="white" stroke-width="3" d="M169 109q-15 32 9 32"/>`;
}

// In the live film a figure walks the shore. Its identity is left unstated.
function seafront() {
  return `<path fill="#85ac9a" d="M0 112 63 99 94 106 148 82 181 101 252 111V131H0Z"/>
    <path fill="#37747e" d="M0 115H360V270H0Z"/>
    ${repeat(77, i => `<path d="M${i*113%365} ${117+i*i*29%156}h${i%29+2}" stroke="#d1f4dd" opacity=".55"/>`)}
    <path fill="#b2d6c4" d="M256 114Q12 157 188 189T68 270H0V115Z"/>
    <path fill="#e1d6b8" d="M252 114Q0 157 175 190T40 270H0V115Z"/>
    <path fill="#344e47" d="M0 0 22 35 58 64 65 94 155 114 49 135 0 171Z"/>
    <path fill="#7a9476" d="M0 52 42 95 109 113 40 119Z"/>
    <g transform="translate(113 163)" fill="#243d3b">
      <circle cy="-21" r="3.4"/><path d="M-4-16Q0-21 4-17L6-7H-7Z"/>
      <path fill="none" stroke="#243d3b" stroke-width="2.5" d="M-1-8-5 1M1-8 5 1M-2-15-8-9"/>
      <path opacity=".47" d="M-6 1 6 0-28 8Z"/>
    </g>
    ${repeat(9, i=>`<ellipse fill="#7a745c" cx="${108-i*6+i%2*5}" cy="${171+i*5.7}" rx="1.4" ry="2" transform="rotate(28 ${108-i*6} ${171+i*5.7})"/>`) }`;
}

// 月と猫のダンス, Ariake. Keep the café in the foreground of the sunset.
function sunsetInlet() {
  return `<circle cx="162" cy="98" r="23" fill="#c4523e"/>
    <path fill="#d7875b" d="M0 98H360V151H0Z"/>
    <path fill="#a94e37" d="M0 67 35 61 74 84 88 81 140 100H0ZM360 55 312 67 288 62 189 101H360Z"/>
    <path fill="#703536" d="M0 89 62 96 112 109H0ZM360 74 239 106H360Z"/>
    ${repeat(29, i=>`<path d="M${i*119%350} ${100+i*11%38}h${i*9%32}" stroke="#fbe6c0" opacity=".68"/>`)}`;
}

// 前世, 2024. Two lanes and a guitarist sketched in a European street.
function parade() {
  const house = (x: number, y: number, w: number, color: string) =>
    `<g transform="translate(${x} ${y}) scale(${w/80})">
      <path fill="${color}" d="M0 0 39-41 80 0V160H0Z"/>
      <path fill="#713e37" d="M-5 0 39-44 83-1 83 6 38-35-5 7Z"/>
      <path fill="#453833" d="M30 160V110a11 11 0 0 1 22 0v50Z"/>
      ${repeat(6,i=>`<g transform="translate(${11+i%3*23} ${18+Math.floor(i/3)*40})">
        <path fill="#3e4b50" stroke="#f5dfb5" stroke-width="2" d="M0 0h13v23H0Z"/>
        <path stroke="#e6cfb2" d="M6 0v23M0 10h13"/></g>`)}
    </g>`;
  return `<path fill="#b9afa0" d="M0 140H360V270H0Z"/>
    ${repeat(21,i=>`<path d="M0 ${146+i*i*.32}H360" stroke="#887961" stroke-dasharray="${2+i*.45} ${2+i*.12}" opacity=".63"/>`)}
    ${house(43,66,51,'#9b5138')}${house(240,78,45,'#d99768')}${house(-38,14,115,'#b36b56')}
    ${house(270,35,80,'#c78451')}${house(330,8,110,'#88766e')}${house(132,35,73,'#e4c691')}
    <path fill="#493833" opacity=".37" d="M0 215 77 195 138 235 203 182 360 237V270H0Z"/>
    <g fill="none" stroke="#fffdec" transform="translate(157 207) rotate(-8)" stroke-width="2">
      <circle cy="-41" r="6"/><path d="M-12-16V-28Q-4-41 8-32L14-25 1-16M-4-13-7-1h6M0-14 5 0h6"/>
      <path fill="#a0603d" d="M-4-26Q4-34 7-24L24-32 26-29 9-20Q10-11 4-14Q-8-6-11-14Q-18-25-4-26Z"/>
      <circle cy="-20" r="3"/>
    </g>`;
}

// Each pair shares a track number. The two scenes have independent sources in atlas-evidence.
function printScene(n: number, elma: boolean) {
  const moon = `<circle cx="226" cy="88" r="26" fill="${paper}"/>`;
  switch (n) {
    case 1: return elma ? skyline(174) + water(211, 184) +
      `<path d="M0 0H360V270H0ZM39 43v170q0 20 20 20h242q20 0 20-20V43q0-20-20-20H59Q39 23 39 43Z" fill-rule="evenodd" fill="${night}"/>
      <path d="M145 23h75L90 233H39ZM234 23h13L127 233h-12Z" fill="#fff" opacity=".21"/>` : manuscript('8/31');
    case 2: return elma ? moonSteps() : indigo();
    case 3: return cityNight(elma);
    case 4: return coffee(elma);
    case 5: return elma ? moon + water(226, 123) + `<path fill="#d0ae86" d="M0 158Q95 248 360 235V270H0Z"/>`
      : moon + skyline(163) +
        `<g transform="translate(95 103) rotate(22) scale(.75)">${manuscript('7/13')}</g>`;
    case 6: return (elma ? keys(true) : bubbles() +
      `<g transform="rotate(25 167 140)" fill="${night}"><path d="M156 235q-98 20-57-39 25-22 15-43-9-32 36-28 50-4 37 33-7 20 13 38 41 55-44 39ZM144 147V33h-4V5h20V33h-4v114Z"/>
      <circle cx="150" cy="174" r="17" fill="#ca9772"/><path d="M148 14v193m5-193v193M137 10h5m-5 7h5m-5 7h5m16 0h6m-6-7h6m-6-7h6m-20 15h12m-12 11h12m-12 10h12m-12 10h12m-12 10h12m-12 10h12m-12 10h12m-12 10h12m-12 10h12m-12 10h12" stroke="${paper}"/></g>`);
    case 7: return elma ? afterRain() : panes();
    case 8: return elma ? seafront() : verdigris();
    case 9: return skyline(139) + `<path d="M0 251 161 149 204 149 360 251V270H0Z" fill="#b56158"/>
      <path d="M67 270 163 149M288 270 204 149" stroke="#f3b481" stroke-width="3"/>` +
      (elma ? `<path fill="#0b2036" fill-rule="evenodd" d="M0 0H360V270H0ZM185 58a84 84 0 1 0 1 0Z"/>`
        : `<path fill="${night}" stroke="#ffa78b" d="M-8 100H116L-5 134Z"/>`);
    case 10: return elma ? forest() : keys(false) + `<g transform="translate(21 -13) scale(.85)">${manuscript('5/6')}</g>`;
    case 11: return elma
      ? skyline(196) + `<circle cx="203" cy="143" r="46" fill="${paper}"/>` +
        repeat(16, i => `<path d="M0 ${i*5+107}h360" stroke="#de856b" opacity=".55" stroke-width="1.6"/>`)
      : parade();
    case 12: return elma
      ? `<g transform="translate(1 -4)">${manuscript('エイミー')}</g>`
      : morning();
    case 13: return elma ? `<g transform="translate(-145 -6) scale(1.35)">${submerged()}</g>` :
      `<g transform="translate(45 8) rotate(9) scale(.91)">${manuscript('4/10')}</g>`;
    case 14: return elma ? water(226, 145) +
      `<path d="M180 201q0-15 16-15v-11h15v11h21q17 0 23 14l17-8v21l-18-8q-6 11-22 11h-29q-23 0-23-15" fill="#16364d" opacity=".83"/>`
      : `<path d="M0 0h20v270H0ZM84 0h15v156H84ZM0 91H360v8H0Z" fill="${night}"/>` + keys(false);
    default: return '';
  }
}

const palettes = [
  ['#113655', '#97674c', '#579097', '#efd89d'],
  ['#0059ab', '#76cef0', '#132846', '#35607b'],
  ['#101f3d', '#b57975', '#102c47', '#63434f'],
  ['#6e96a3', '#f2ce99', '#ce733f', '#ffe9bc'],
  ['#20253c', '#97776e', '#a98780', '#ffc985'],
  ['#915e74', '#e5b390', '#294663', '#729593'],
  ['#355077', '#7291a5', '#174388', '#4bb8ca'],
  ['#71a18a', '#fff2c7', '#81b2aa', '#d1e7bb'],
  ['#5d384f', '#ff805c', '#671f36', '#ffc78f'],
  ['#29423e', '#b2aa79', '#759989', '#f0e8bf'],
  ['#86a9aa', '#faf4dc', '#a48595', '#ffe2a8'],
  ['#99b49d', '#fff8bf', '#8ab8ce', '#feecce'],
  ['#324967', '#9e7981', '#becbc5', '#0c5368'],
  ['#558ba7', '#f1e7cc', '#43838e', '#ffe3b4'],
];

export type PrintLayer = 'page' | 'stop' | 'scene' | 'echo' | 'zoom';
export function printMarkup(trackNumber: number, elma: boolean, cover = false, layer: PrintLayer = 'page') {
  const colors = palettes[trackNumber - 1];
  if (!Number.isInteger(trackNumber) || !colors) return '';
  const id = 'print-' + (elma ? 'e' : 'a') + trackNumber + (cover ? '-cover' : '') + (layer === 'page' ? '' : '-' + layer);
  return `<svg viewBox="0 0 360 270" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${id}" x2="0" y2="1">
        <stop stop-color="${colors[elma ? 2 : 0]}"/><stop offset=".68" stop-color="${colors[elma ? 3 : 1]}"/>
      </linearGradient>
      <filter id="${id}-grain"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <path fill="url(#${id})" d="M0 0h360v270H0Z"/>
    ${printScene(trackNumber, elma)}
    <path filter="url(#${id}-grain)" opacity=".31" d="M0 0h360v270H0Z"/>
  </svg>`;
}
