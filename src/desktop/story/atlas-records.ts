// Original woodcut-style scenes in release order. The small English inscriptions
// are marginal notes for the illustrations. They do not translate the song titles.
type Scene = readonly [inscription: string, sky: string, horizon: string, draw: () => string];

const ink = '#142c42';
const fir = '#1c4a4b';
const cream = '#fff6dc';
const dusk = '#282536';
const coral = '#dc6a54';
const brass = '#e3b975';
const paper = '#f3deb0';
const repeat = (n: number, mark: (i: number) => string) => Array.from({ length: n }, (_, i) => mark(i)).join('');
const cut = (fill: string, d: string) => `<path fill="${fill}" d="${d}"/>`;
const line = (color: string, d: string, width = 1) =>
  `<path stroke="${color}" stroke-width="${width}" fill="none" d="${d}"/>`;
const oval = (fill: string, x: number, y: number, rx: number, ry = rx) =>
  `<ellipse fill="${fill}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const place = (x: number, y: number, angle: number, scale: number, marks: string) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${marks}</g>`;
const wash = (alpha: number, marks: string) => `<g opacity="${alpha}">${marks}</g>`;

const clouds = cut('#fffbe9', 'M-10 143q24-54 66-48 20-57 56-45 34 6 39 36 28-7 30 20 28 0 36 23l91 12Z') +
  cut('#c9e5df', 'M-10 144q6-21 42-20 40-33 70-5 38-15 57 3l75 18Z') +
  cut(cream, 'M106 144l171-9 47 4ZM219 94l56-6 48 4Z');

// Keep variations in the three 2024 stage studies stable across redraws and thumbnails.
function plateNoise(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function grass(color: string, height: number) {
  return cut(color, repeat(61, i => {
    const h = Math.round(height * (.28 + i * 31 % 73 / 100));
    return `M${i * 6 - 8} 275q12-${h / 2} ${i * 19 % 57 - 31}-${h}q27 ${h / 2} 11 ${h}Z`;
  }));
}

function flecks(color: string, count: number) {
  return repeat(count, i => place(i * 121 % 347, i * 73 % 271, i * 37, .35 + (i % 4) / 4,
    cut(color, 'M0 0Q5-6 12-2Q7 3 0 0')));
}

function flower(color: string, center: string, petals: number) {
  return repeat(petals, i => place(0, 0, 360 * i / petals, 1 - i % 3 * .04,
    cut(color, 'M0 0Q-22-38-3-42L0-39 3-42Q22-38 0 0') +
    wash(.27, line(center, 'M-1-7l-2-22M2-12l2-16')))) + oval(center, 0, 0, 8);
}

const pole = cut(ink, 'M-3 0h6l3 210H-6ZM-24 9h48v4h-48ZM-20 21h40v3h-40Z') +
  line(ink, 'M-19 4v6M-12 4v6M13 4v6M19 4v6', 3);

function summerKeys() {
  return place(155, -38, 0, .94, clouds) +
    cut(fir, 'M0 0h21v205H0ZM278 0h7v162h-7ZM0 147H360v123H0Z') +
    place(159, 183, -10, 1,
      cut(ink, 'M-194-39H220V98H-194Z') + cut(cream, 'M-194-8H220V68H-194Z') +
      repeat(18, i => place(i * 23 - 173, -8, 0, 1, line(ink, 'M0 0v76', 1.6) +
        ([2, 6].includes(i % 7) ? '' : cut(ink, 'M-7 0H7V46H-7Z'))))) +
    wash(.3, cut('#f8ffe8', 'M156 0h63L90 270H0V201ZM270 0h15L170 270h-37Z')) +
    repeat(43, i => place(i * 61 % 153 - 12, i * 83 % 110 - 28, i * 53, .7 + i % 5 * .08,
      cut([fir, '#46725c', '#789561'][i % 3], 'M-33 0Q-3-23 32 0Q7 18-33 0'))) +
    wash(.32, repeat(14, i => oval(fir, i * 31 % 140, 183 + i * 47 % 72, 18, 7)));
}

function orchid() {
  const blossom = repeat(5, i => place(0, 0, i * 72, 1,
    cut(i % 2 ? '#f3bdb1' : cream, 'M0 0C-21-22-51-76-31-82Q-23-102-3-92Q10-106 24-83C52-78 21-31 0 0') +
    wash(.53, line('#c47989', 'M0-5Q-4-40-21-68M0-8Q9-54 1-78M4-8Q13-33 20-60')))) +
    cut('#a33b67', 'M0 0C-48-21-29 21-38 36Q-30 60-14 49Q2 63 13 47Q44 59 34 24C24 3 46-22 0 0') +
    cut('#fdc864', 'M0-8Q-21-19-9 17L-3 12 0 30 8 13 12 18Q22-26 0-8') + oval(cream, 1, -8, 9, 13);
  return line('#a4b779', 'M-8 258Q99 59 275 89M60 155Q55 105 26 65', 7) +
    cut(fir, 'M4 277Q106 147 298 168Q189 251 4 277M86 278Q264 170 368 228V278Z') +
    place(236, 100, 17, .88, blossom) + place(124, 145, -25, 1.17, blossom) + flecks('#efd4bf', 11);
}

// The aquarium refers to the opening film of the 2021 concert of the
// same name. The record's instrumental was not listed as the opening song.
function zense() {
  const sardine = cut('#b1e2dd', 'M-16 0Q-6-5 8-1L14-4 13 0 14 4 8 1Q-4 5-16 0Z') +
    cut('#477f90', 'M-15 0Q-5-3 9 0Q1 4-15 0Z');
  return wash(.11, cut('#cffcfa', 'M110 0H193L-25 231V182ZM202 0H231L-5 270H-40ZM248 0H324L51 270H32Z')) +
    wash(.3, repeat(30, i => line('#c8f3e3', `M${i*47%362} ${1 + i*i*17%34}l${9+i*21%52}-2`, 1.2))) +
    repeat(63, i => {
      const x = (i * 83) % 382 - 12;
      const spread = (i * 53 % 67 - 33) * (.72 + Math.sin(x / 89) * .33);
      return place(x, 236 - 43 * Math.sin(x / 127) - x * x / 1390 + spread,
        -24 + x / 22 + i * 17 % 13, .22 + (i * 19 % 31) / 53, wash(.38 + i % 6 / 10, sardine));
    }) +
    '<text x="184" y="116" text-anchor="middle" lang="ja" font-family="Hiragino Mincho ProN, Yu Mincho, serif" font-size="26" letter-spacing="9" fill="#f4f4db">前世</text>';
}

function falling() {
  return '<text x="180" text-anchor="middle" lang="ja" font-family="Hiragino Mincho ProN, Yu Mincho, serif" font-size="26" fill="#fcf7e6"><tspan y="112">落</tspan><tspan x="180" y="168">下</tspan></text>';
}

function platform() {
  return place(47, -41, 3, 1.2, clouds) + cut(ink, 'M0 0H360V17L0 79ZM298 11H313V238H298Z') +
    cut('#b7906a','M0 181 360 158V270H0Z') + line(cream,'M0 204 360 171',5) +
    place(180,128,-9,1, cut(cream, 'M-97-65H97V43L73 65H-97Z') + cut('#d3b48c','M73 65V43H97Z') +
      line('#989e86','M-74 21H69M-74 34H26') +
      `<text x="0" y="5" fill="${ink}" font-size="43" text-anchor="middle" font-family="serif">10:00</text>`);
}

function crimsonOrchid() {
  return wash(.6, repeat(22,i=>line(cream,`M${i*20} 0l-73 270`))) +
    place(7,2,0,1,orchid().replaceAll('#f3bdb1','#c23442').replaceAll(cream,'#eb5650')) +
    repeat(5, i => oval('#f7e6c6', 116+i*41, 61+i*47%141, 2, 4));
}

function flight() {
  // 飛行 is the title of an instrumental. Five strokes mark its place on the record.
  return place(69,-23,0,1,clouds) + place(-10,162,0,1,clouds) +
    repeat(5,i=>line(cream,`M-3 ${237+i*9}Q159 ${177+i*18} 360 ${15+i*8}`,2)) +
    `<text x="181" y="133" text-anchor="middle" font-size="48" letter-spacing="12" font-family="serif" fill="${ink}">飛行</text>`;
}

// 靴の花火 · the nightjar named alongside the morning sky.
function nightjar() {
  return wash(.62, cut('#ffdfae', 'M0 164L141 151 86 159 235 165 238 171 0 170ZM157 132L315 116 360 119V124Z')) +
    cut(ink, 'M71 131Q113 81 161 87L168 86Q172 78 182 79L186 73 188 81Q196 82 195 89C231 91 257 103 290 145Q238 117 207 114L193 110 188 108 183 116 182 156 159 151 169 115 166 106Q135 103 71 131Z') +
    cut(cream, 'M107 105L119 99 121 103ZM247 113L261 123 246 118Z') +
    cut('#83626a', 'M0 201L71 185 136 200 183 188 261 211 324 178 360 165V270H0Z') +
    cut('#30334a', 'M0 212L60 218 113 236 219 219 299 227 360 214V270H0Z') + grass('#232d3d', 28);
}

function ghost() {
  return nightStop() + cut(fir,'M0 0H42L31 270H0Z') +
    repeat(33, i=>oval(i%3 ? fir : '#2e594c', i*43%170, i*27%46, 24,15)) +
    wash(.18,cut(ink,'M0 0H151L300 270H0Z'));
}

function shadeStop() {
  return place(-30,2,0,1.1,bus()) + wash(.28,cut('#bc5553','M0 0H360V270H0Z')) +
    repeat(13,i=>line('#ffe3be',`M0 ${111+i*11}h${27+i*77%128}`,2));
}

function myrtle() {
  const spray=repeat(12,i=>place(i*41%80-40,i*63%80-40,i*45,.27+i%3*.09,flower(i%2? '#ee8f97':'#c44471',brass,6)));
  return flecks(cream,38) + line('#402f3a','M58 277Q190 153 233 71M147 182L112 95M214 111L288 141',6) +
    place(99,85,-6,.84,spray) + place(224,66,-4,1.19,spray) + place(290,158,15,.73,spray) +
    repeat(7,i=>place(72+i*21, 254-i*23,-29+i%2*101,.85,cut(fir,'M0 0Q-47-18-80 5Q-37 34 0 0Z')));
}

function priceTag() {
  return place(-15,-43,0,1.2,clouds) + cut(ink,'M0 269L28 122 127 87H233L332 122 360 270Z') +
    cut('#f8f2da','M48 270L55 139 139 87H220L310 135 320 270Z') +
    line('#516474','M119 103Q175 179 244 103M57 148L106 270M307 148L258 270',4) +
    place(176,193,8,1,cut('#b04c35','M-69-29H69V29H-69Z') +
      `<text x="0" y="12" font-family="serif" fill="${cream}" font-size="31" text-anchor="middle">青春</text>`);
}

function schoolyard() {
  return place(203,-19,0,1,clouds) + cut('#bdc4a5','M0 85H360V177H0Z') +
    repeat(2,j=>repeat(15,i=>cut(ink,`M${i*25} ${94+j*41}h19v29h-19Z`))) +
    cut('#caab7c','M0 177H360V270H0Z') + line(cream,'M0 228H360M45 270L110 179M113 270L152 179',3);
}

function translucent() {
  return schoolyard()+wash(.39,oval(cream,211,100,18,22)+cut(cream,'M178 270V149Q178 122 211 122T244 149V270Z'));
}

function nightStop() {
  return bus() + wash(.68, cut('#09193b', 'M0 0H360V270H0Z')) +
    repeat(21, i => wash(.5, oval(cream, i * 71 % 357, 7 + i * i * 31 % 66, i % 3 ? .7 : 1)));
}

function clearDay() {
  return nightStop() + wash(.09, oval(cream,225,56,43)) + oval(cream,225,56,32) +
    wash(.75, repeat(7,i=>line(cream,`M${201+i*8} 74q10 17 1 33t3 32`,1.5)));
}

function sleep() {
  return schoolyard()+wash(.35,cut('#333557','M0 0H360V270H0Z')) +
    place(176,62,0,.91,repeat(40,i=>place(0,0,i*9,1,line(i%3?paper:coral,'M0-8v-25m0-6v-12m0-7v-4',2)))) +
    oval('#a3b6b0',213,224,97,13) + line(cream,'M169 218h79m-33 5h53m-95 5h16',2);
}

const summer: Scene[] = [
  ['Shade', '#528d98', '#e2e5c0', summerKeys],
  ['Cattleya', '#192f54', '#4e8d83', orchid],
  ['10:00', '#72aab6', '#f6d4aa', platform],
  ['Cattleya', '#2e80b1', '#c7e4d5', crimsonOrchid],
  ['Flight', '#1f68aa', '#8bcce3', flight],
  ['ヨダカ', '#3c4a72', '#fda680', nightjar],
  ['Bus stop', '#456497', '#9192af', ghost],
];

const blocks = repeat(13, i => place(30 * i, -(i * 47 % 63), 0, 1,
  cut(i % 3 ? ink : '#2d4355', 'M0 0h32v166H0ZM7-8h17v9H7Z') +
  repeat(3, j => line(i % 4 ? brass : '#8c9592', `M5 ${j * 11 + 8}h4m6 0h8`, 3))));

function bus() {
  return place(0, -21, 0, .97, clouds) + cut('#6e996e', 'M0 172 192 113 218 119 332 102 360 91v179H0Z') +
    cut('#507f6a', 'M0 140Q127 124 359 206V270H0Z') + cut('#b8ae8f', 'M0 187 360 183v87H0Z') +
    line(ink, 'M89 80v136M139 185h143m-134 4v25m124-27v26', 7) +
    cut('#b47147', 'M141 155h137v20H141Zm0 20-6 12h152l-9-12Z') + line(cream, 'M143 165H277M141 177h138') +
    oval(ink, 89, 71, 35) + oval(brass, 89, 71, 32) + cut(coral, 'M57 66h64v12H57Z') +
    cut(cream, 'M75 107h27v49H75Z') + repeat(6, i => line(ink, `M79 ${112 + i * 7}h19`)) +
    grass(fir, 48) + flecks(cream, 13);
}

const afterHours: Scene[] = [
  ['ZENSE', '#328e9a', '#0b2442', zense],
  ['Summer', '#241730', '#9a5a50', shadeStop],
  ['Myrtle', '#143e63', '#c06d5c', myrtle],
  ['Youth', '#6f929a', '#f4cf94', priceTag],
  ['Falling', '#25354c', '#587989', falling],
  ['Translucent', '#4087a8', '#c4e3d8', translucent],
  ['海月', '#1362ae', '#b3dff3', clearDay],
  ['Fireworks', '#71919c', '#d7dfd5', sleep],
  ['Waiting', '#388cb0', '#ded9a5', bus],
];

// Repeated keyboard and collage shapes follow the track-by-track interviews for 盗作 and 創作.
function keyboard() {
  return cut(dusk,'M-20-25H401V138H-20Z') +cut(cream,'M0 0H396V125H0Z') +
    repeat(18,i=>place(i*22,0,0,1,line(ink,'M0 0V125',2) +
      ([0,3].includes(i%7)?'':cut(dusk,'M-7 0H7V78H-7Z'))));
}

function confession() {
  return oval(cream,178,105,77)+place(-26,203,-10,1.12,keyboard()) +
    repeat(17,i=>line('#dbb17b',`M${i*21} ${84+i*29%61}v${i*37%48}`,2));
}

function noon() {
  return oval(cream,235,85,45) + cut(ink,'M0 172L360 126V270H0Z') +
    repeat(3,j=>repeat(8,i=>place(9+i*53-j*25,173+j*48-i*5,0,1,
      cut(j%2?'#614141':'#324152','M0 0L24-19L49 0V35H0Z') +
      cut((i+j)%3?brass:coral,'M12 6h10v14H12ZM29 6h9v14h-9Z'))));
}

function station() {
  return cut(ink,'M0 0H360V26H0ZM252 26h11v195h-11ZM47 26h14v195H47ZM0 210H360V270H0Z')+
    cut('#a07660','M0 171H360V210H0Z')+line(cream,'M0 194H360',3)+
    cut(cream,'M99 58H256V127H99Z')+line(ink,'M119 58V0M234 58V0',5)+
    `<text x="177" y="107" text-anchor="middle" font-size="42" fill="${ink}">駅</text>`+flecks(cream,19);
}

function theatre() {
  const frame = cut(dusk,'M0 0H360V270H0Z') + cut('#ede0c2','M27 25H333V174H27Z');
  return frame + repeat(3,i=>repeat(8,j=>place(j*53-i*9,195+i*30,0,1,
    cut(i%2 ? '#812f38':'#bc5553','M0 60V0Q25-10 48 0V60Z'))));
}

function lateShow() {
  return theatre()+cut('#23314f','M27 25H333V174H27Z')+oval(cream,104,86,28) +
    place(27,133,0,.67,blocks) + repeat(2,j=>repeat(17,i=>cut(cream,`M${3+i*22} ${j*251+5}h10v9h-10Z`)));
}

function collage() {
  return repeat(8,i=>place(i*51-60,i*97%210-12,i*31%125-65,.58+i%3*.16,
    i%2 ? keyboard() : cut(i%3?cream:brass,'M-20 0H139V90H-20Z')+
    repeat(8,j=>line(ink,`M-5 ${j*8+16}h${60+j*43%74}`,2))));
}

function lavender() {
  const stem = line(fir,'M0 140V-65',3)+repeat(15,i=>oval(i%2?'#b69ae4':'#7e74cc',i%2?5:-5,i*5-70,6,11));
  return cut('#ebc99a','M0 0H360V227H0Z')+cut(ink,'M0 37H360V46H0ZM216 0H228V235H216Z')+
    repeat(7,i=>place(153,173,i*11-32,.72+i%4*.13,stem))+
    cut('#b8604b','M88 158H217L199 240H106Z')+line('#fad09f','M90 171H214',6);
}

function gymnopedie() {
  return place(-38,212,-12,1.2,keyboard())+oval(cream,122,64,36)+
    repeat(3,i=>line(cream,`M182 ${54+i*11}h${106-i*15}`,2));
}

function vinyl() {
  return place(189, 132, 25, 1, oval(dusk, 0, 0, 121) +
    repeat(22, i => `<circle r="${50 + i * 3.2}" stroke="#5f5360" fill="none"/>`) +
    wash(.22, cut('#e7c691', 'M-39 113L0 0 65-100Q40-116 13-119L-17 118ZM46-110L0 0 0 120L32 115Z')) +
    oval(coral, 0, 0, 42) + oval(paper, 0, 0, 6) +
    line('#ecd8a2', 'M-28-11h56m-50 5h44m-42 23h39')) +
    repeat(10, i => cut(dusk, `M${107 + i * 17} 216v${32 + i * 29 % 66}q4 8 8 0V208Z`)) +
    cut(cream, 'M310 23h27v35l-51 111-16-7 45-110Z') + oval(dusk, 324, 36, 9);
}

function crows() {
  return oval('#ed9f66',172,135,79)+place(0,191,0,1,blocks)+
    repeat(6,i=>place(45+i*54,i*61%132+38,i*47%29-15,.47+i%4*.12,
      cut(dusk,'M-46-17Q-7-16 0 1Q14-22 46-23Q32-9 9 5L6 15H-6L-9 6Z')));
}

function windChime() {
  // 逃亡 — a glass bell under the eaves, the night festival down the slope.
  const glass = 'M-43 21C-63-13-38-54 0-54S63-13 43 21Q0 35-43 21Z';
  return cut(ink, 'M0 0H360V32L0 18ZM0 180Q110 186 360 243V270H0Z') +
    wash(.63, repeat(26, i => oval(i % 3 ? brass : coral, i * 83 % 361, 191 + i * 83 % 361 / 6 + i * 13 % 24, 2 + i % 4))) +
    line(dusk, 'M211 20V57', 2) + place(211, 57, 8, 1,
      oval(coral, 0, 0, 5) + line(dusk, 'M0 0V72', 2) +
      place(0, 54, 0, 1, wash(.38, cut('#98cfcc', glass)) + line(cream, glass, 2) +
        line(cream, 'M-43 21Q0 9 43 21M-39-9Q-37-30-19-39', 2) +
        oval(cream, -41, 0, 2, 4) + oval(brass, 0, 20, 7, 12)) +
      place(0, 86, 22, 1, line(dusk, 'M0 0V22', 2) +
        cut(cream, 'M-13 19H13Q5 60 21 111L-7 106Q-19 60-13 19Z') +
        oval(coral, 0, 26, 2) + line(coral, 'M-8 89L16 92M-7 95L18 98', 2)));
}

function duskField() {
  return oval(cream,214,170,53)+place(20,31,0,.8,clouds)+
    cut('#b76647','M0 130Q80 99 360 201V270H0Z')+grass(fir,80)+grass(dusk,39);
}

// 花に亡霊 · 前世 2024. An album of night photographs on unprinted paper.
// The same hand-drawn marks are grouped by ink to keep the SVG tree small.
function fireworkPrints() {
  const random = plateNoise(1514);
  function burst(x: number, y: number, size: number, inks: string[], fall: number) {
    const trails = inks.map(() => '');
    let embers = '';
    for (let i = 0; i < 89; ++i) {
      const a = (i * 2.39996) + random() * .065;
      const r = (.44 + random() * .56) * (i % 5 === 0 ? .54 : 1);
      const dx = r * Math.cos(a);
      const dy = r * Math.sin(a);
      const point = (t: number) => Math.round(100 * dx * t) + ' ' +
        Math.round(100 * (dy * t + fall * t * t * t));
      const start = .04 + random() * .32;
      const end = .68 + random() * .22;
      const k = Math.floor(random() * inks.length);
      trails[k] += 'M' + point(start) + 'Q' + point((start + end) / 2) + ' ' + point(end);
      embers += 'M' + point(end + .055) + 'L' + point(end + .082);
      if (i % 3 === 0) embers += 'M' + point(.97) + 'l1 2';
    }
    return place(x, y, 0, size / 100,
      wash(.14, oval(inks[0], 0, 0, 41)) +
      trails.map((d, i) => line(inks[i], d, i ? 1.85 : 2.15)).join('') +
      line('#fff1be', embers, 2.8) + oval(cream, 0, 0, 5));
  }
  const print = (x: number, y: number, angle: number, scale: number, bg: string, sky: string) =>
    place(x, y, angle, scale,
      wash(.16, cut('#544636', 'M-79-51H86V67H-79Z')) +
      cut('#fffdf1', 'M-82-56H82V61H-82Z') + cut(bg, 'M-77-51H77V51H-77Z') +
      wash(.17, repeat(18, i => line('#cbb8b3', 'M' + Math.floor(random() * 96 - 75) + ' ' +
        (27 + Math.floor(random() * 22)) + 'h' + (6 + i * 31 % 48), .7))) + sky);
  return print(246, 73, 10, 1.04, '#172b41',
      burst(-38, 3, 24, ['#89d6cf', cream], .54) + burst(23, -6, 46, ['#f7cd73', '#f09a61'], .32)) +
    print(92, 77, -12, .95, '#27344b',
      burst(-14, -5, 47, ['#e67667', '#ffb389', cream], .17) + burst(38, 6, 29, ['#88e3d1', cream], .26)) +
    print(96, 198, 8, .97, '#18273b',
      burst(-29, -12, 41, ['#9bede1', '#92b5ef'], .45) + burst(28, 4, 32, [brass, '#faa482'], .33)) +
    print(268, 190, -15, .94, '#28243c',
      burst(17, -12, 45, ['#ee837c', '#d5a2eb', '#f7b469'], .38) + burst(-37, 12, 23, [cream, brass], .43)) +
    place(177, 134, -5, 1, wash(.27, cut(dusk, 'M-56-38H62V46H-56Z')) +
      cut('#101519', 'M-59-42H59V42H-59Z') +
      burst(3, -3, 40, ['#ff5d52', '#ffd063', '#6fe6c3', '#ca95ff'], .18) +
      burst(-35, 11, 18, ['#ffad61', '#ff6256'], .31));
}

function nightWalk() {
  return oval(cream, 214, 68, 25) + repeat(31, i => oval(paper, i * 127 % 361, i * 61 % 144, 1)) +
    cut(fir, 'M0 116 80 165 234 147 360 127V270H0Z') +
    cut(ink, 'M0 149 183 173 360 139V270H0Z') + cut('#746980', 'M47 270 188 169 201 169 308 270Z') +
    line('#c9b896', 'M115 269 192 169M200 169 263 269', 2) +
    repeat(6, i => place(19 + i * 31, 23 + i * 25, 0, 1.25 - i * .183, pole)) +
    line(ink, 'M0 5 160 146M0 16 160 148') + grass(dusk, 31) +
    repeat(20, i => oval('#ffe087', i * 131 % 358, 142 + i * 29 % 113, i % 3 + 1));
}

const stolen: Scene[] = [
  ['Confession', '#251f32', '#b98358', confession],
  ['Night', '#ad5134', '#f9ba6f', noon],
  ['Station', '#96515c', '#efb76c', station],
  ['Night show', '#302234', '#a34c43', lateShow],
  ['Morning', '#90634c', '#efb36c', collage],
  ['Replica', '#598083', '#e8c69b', theatre],
  ['Lavender', '#25273f', '#30555d', lavender],
  ['Gymnopédie', '#442b2e', '#342228', gymnopedie],
  ['Borrowed', '#bd8969', '#e6bb82', vinyl],
  ['Crows', '#825b68', '#ffbd81', crows],
  ['Festival', '#6e3d56', '#ffad76', windChime],
  ['Dusk', '#9e644d', '#ffdda2', duskField],
  ['Night Walk', '#112643', '#686689', nightWalk],
  ['Fireworks', '#f8f2df', '#e8ddc7', fireworkPrints],
];

function bouquet() {
  return wash(.35, cut(cream, 'M0 13 130 0 360 250V270H276Z')) +
    place(179, 126, 19, 1,
      repeat(9, i => place(0, 82, -34 + i * 8, 1, line(fir, 'M0 50V-141', 4) +
        cut(fir, 'M0-41Q-27-47-29-113Q-1-87 0-41M0-47Q10-77 41-109Q30-55 0-47'))) +
      repeat(10, i => place(i * 53 % 168 - 83, i * 73 % 92 - 78, 61 * i, .48 + i % 3 * .11,
        flower([cream, coral, '#f5b75f', '#cc7793'][i % 4], dusk, 6 + i % 3))) +
      cut('#d7ae7c', 'M-89-18 79 20 7 118H-19Z') + cut('#f2d2a0', 'M-52 59 83-14 10 118H-16Z') +
      line(coral, 'M-29 78Q4 86 33 72M5 80Q41 46 44 71Q37 87 5 80Q-77 53-43 90Q-23 101 5 80Q23 106 79 96', 4));
}

// 春泥棒 · 前世 2024. Coral crape myrtle after the blackout, with falling petals.
function springMyrtle() {
  const random = plateNoise(1802);
  const stems = cut('#1a5153', 'M137 237Q172 221 161 181Q156 158 132 145L98 126 86 103 ' +
    'L105 122Q139 136 151 150Q141 126 146 91Q150 131 164 142Q177 151 176 178 ' +
    'Q194 138 181 86Q198 114 191 147Q221 125 225 84Q231 101 222 119L254 100 ' +
    'Q246 113 230 120Q197 138 191 166Q175 229 210 236L185 234 170 240 161 235Z') +
    line('#527967', 'M154 233Q190 211 164 159M181 230Q170 190 188 147M199 142L214 128', 2.6) +
    line('#bdb785', 'M161 231Q178 206 168 175M175 187Q181 163 188 150M159 149Q149 134 150 129', 1.3) +
    line(fir, 'M139 145Q108 120 115 87M125 140Q88 136 68 112M106 124L100 95' +
      'M145 107L128 63M144 99L164 70M182 110L156 82M186 116L204 62M212 131L256 128 275 95' +
      'M216 128Q254 141 280 121M225 96L249 61M225 96L212 75', 3);
  const crown = [
    [78, 108, .76], [113, 100, 1], [105, 71, .78], [143, 68, 1.09], [165, 94, .82],
    [177, 49, .94], [208, 69, .91], [236, 74, 1], [222, 103, .83], [260, 102, 1.05],
    [279, 125, .66], [144, 117, .64], [193, 112, .5], [91, 127, .47], [246, 130, .54],
  ];
  const foliage = ['#145054', '#236b64', '#418878', '#72a58a'];
  const reds = ['#b43d3c', '#df5144', '#ef7359', '#ffab78'];
  const marks = (colors: string[], count: number, petal: boolean) => {
    const d = colors.map(() => '');
    for (let i = 0; i < count; ++i) {
      const a = random() * 2 * Math.PI;
      const r = Math.sqrt(random());
      const x = Math.round(Math.cos(a) * r * (petal ? 16 : 33));
      const y = Math.round(Math.sin(a) * r * (petal ? 12 : 22));
      const index = Math.max(0, Math.min(3, Math.floor(1.58 + random() * 1.85 - y / 9 - .9)));
      d[index] += 'M' + x + ' ' + y + (petal
        ? 'q-4-5 0-4q5-3 4 3l-3 3Z'
        : (x > 0 ? 'q1-7 13-6q-4 6-13 6Z' : 'q-11-2-12-8q11 1 12 8Z'));
    }
    return d.map((path, i) => path ? cut(colors[i], path) : '').join('');
  };
  return wash(.35, line('#558886', 'M92 238H247M113 244H190M204 244H224M68 241H98', 2)) +
    stems + crown.map(([x, y, s]) => place(x, y, x % 33 - 18, s, marks(foliage, 57, false))).join('') +
    crown.map(([x, y, s], i) => place(x - 6, y - 13, i * 29, s,
      marks(reds, 32, true) + place(16, -5, 0, .75, marks(reds, 20, true)))).join('') +
    repeat(26, i => place(48 + Math.round(random() * 261), 104 + Math.round(random() * 141),
      i * 53, .45 + random() * .67, cut([coral, '#f28b6b', '#bf4542', '#d5a252'][i % 4],
        'M-4-1Q1-5 5-2L4 1Q-1 4-4-1Z')));
}

function sound() {
  return repeat(61,i=>line(cream,`M${6*i} 100 v${Math.sin(i*.67)*Math.cos(i*.11)*74}`,3))+
    place(-24,197,-6,1.06,keyboard());
}

function shelf() {
  return repeat(3,i=>cut('#5e7869',`M0 ${i*91+69}H360v12H0Z`))+
    place(170,136,-9,1.32,cut('#dc6353','M0 36C-79-22-25-55 0-25C25-55 79-22 0 36')+
      place(40,12,15,.68,cut(brass,'M-46-19H46V19H-46Z')+
      `<text y="10" text-anchor="middle" font-size="28" fill="${dusk}">¥15</text>`))+
    line(cream,'M0 177H360M0 84H360',2);
}

// 嘘月 · 前世 2024. The lunar limb fills one side of the frame.
// Crater rims grow flatter towards the limb. Fine cuts follow its curvature.
function lunarSurface() {
  const random = plateNoise(1805);
  const striations = line('#727e7b', 'M-24 1L-31 0M-20 9L-32 14M-12 17L-19 26M4 19L5 26M18 12L27 17M22 0L32-1M16-14L20-18M9-16L13-28M-5-20L-7-26M-14-15L-23-22', .7);
  const crater = (x: number, y: number, radius: number) => {
    const dx = x - 321;
    const dy = y - 245;
    const tilt = Math.round(Math.atan2(dy, dx) * 180 / Math.PI + 90);
    const depth = Math.max(.18, Math.sqrt(Math.max(0, 1 - (dx * dx + dy * dy) / (218 * 218))));
    return place(x, y, tilt, radius / 20,
      '<g transform="scale(1 ' + depth.toFixed(2) + ')">' +
      (radius > 10 ? wash(.64, striations) : '') +
      cut('#f0ecd2', 'M-22 2Q-24-8-15-14L-13-17-7-18-4-21 11-18Q25-8 22 4L19 7 19 11Q14 19-2 21L-16 15Z') +
      oval('#929789', -1, -2, 19, 17) +
      cut('#46535c', 'M-19-2Q-8-19 6-13Q17-10 16 10Q9 19-6 13Q12 2 2-6Q-9-9-19-2Z') +
      (radius > 10 ? line('#74807b', 'M-15 1L-10 9M-12-3L-6 10M-9-5L-2 9M-5-6L1 5M-1-6L3 3', .75) +
        cut('#c9c6ad', 'M-9 5L-5-1-3 0-1-2 3 5-2 3Z') +
        line('#d4d4b9', 'M-14-12Q-5-19 5-15M10-13L17-6M-22 9L-18 13', .9) : '') +
      line('#fdf7e4', 'M-14 9Q-6 17 6 12M-22-7L-15-16 0-20', 1.2) +
      '</g>');
  };
  const maria = cut('#9da9a5', 'M137 149L160 121 187 116 191 131 215 135 209 158 245 171 ' +
    'L230 187 204 183 189 210 155 198 153 176 130 166ZM217 71L251 52 281 58 276 70 295 91 ' +
    'L264 104 259 122 226 115 234 99 213 87ZM292 186L337 169 367 179V242L345 245 322 226 306 230Z');
  const ticks = ['', '', ''];
  let pits = '';
  for (let i = 0; i < 620; ++i) {
    const x = 103 + Math.floor(random() * 260);
    const y = 26 + Math.floor(random() * 249);
    const distance = Math.hypot(x - 321, y - 245);
    if (distance > 211) continue;
    const scale = 1 + Math.round(random() * 7);
    ticks[i % 3] += 'M' + x + ' ' + y + 'l' + Math.round((245 - y) / 220 * scale) +
      ' ' + Math.round((x - 321) / 220 * scale);
    if (i % 27 === 0) pits += crater(x, y, 2 + i % 5);
  }
  // Broken spokes of pale ejecta around the largest crater.
  const rays = repeat(84, i => {
    const angle = i * 2.4;
    const length = 48 + Math.floor(random() * 82);
    const x = Math.round(length * Math.cos(angle));
    const y = Math.round(length * Math.sin(angle));
    return 'M277 211l' + x + ' ' + y;
  });
  return oval('#ecebd8', 321, 245, 218) + oval('#c9cabb', 324, 248, 217) +
    maria + wash(.22, line(cream, rays, 1.55)) +
    wash(.27, cut('#556064', 'M176 275Q170 234 199 210L187 231 195 225 201 249 219 244 227 255 247 245 276 268Z' +
      'M357 128L336 127 315 138 298 115 287 107 309 79 320 65 368 48Z')) +
    wash(.7, line(cream, ticks[0], 1.6) + line('#757e7b', ticks[1]) + line('#afad99', ticks[2], 2)) +
    line('#f8f4dc', 'M110 223Q111 190 130 152M155 110Q218 36 311 33', 2) +
    wash(.78, pits) + crater(174, 144, 24) + crater(131, 175, 10) + crater(239, 91, 13) +
    crater(277, 211, 36) + crater(239, 237, 9) + crater(194, 259, 12) + crater(344, 89, 19);
}

const creation: Scene[] = [
  ['Bouquet', '#1e5658', '#8cb59f', bouquet],
  ['前世 · 百日紅', '#e7ede2', '#fdf4dc', springMyrtle],
  ['Sound', '#3f6886', '#76a59c', sound],
  ['¥15', '#4c94c0', '#9fdbde', shelf],
  ['Moon', '#101a2a', '#242f3a', lunarSurface],
];

const albums = new Map([['8', summer], ['7', afterHours], ['15', stolen], ['18', creation]]);

export function recordInscription(id: string, index: number): string {
  return albums.get(id)?.[index]?.[0] ?? '';
}

export function recordPrint(id: string, index: number, uid: string): string {
  const scene = albums.get(id)?.[index];
  if (!scene || !Number.isInteger(index) || !/^[a-zA-Z0-9_-]+$/.test(uid)) return '';
  const [, sky, horizon, draw] = scene;
  return `<svg viewBox="0 0 360 270" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${uid}" x2="0" y2="1">
        <stop stop-color="${sky}"/><stop offset=".73" stop-color="${horizon}"/>
      </linearGradient>
      <filter id="${uid}-grain"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <path fill="url(#${uid})" d="M0 0h360v270H0Z"/>
    ${draw()}
    <path filter="url(#${uid}-grain)" opacity=".31" d="M0 0h360v270H0Z"/>
  </svg>`;
}
