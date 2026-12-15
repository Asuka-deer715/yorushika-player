// Original vignettes for 幻燈 and 二人称, in catalog order. Captions identify
// a motif or, on instrumental pages, the duration of the recording.
type Plate = readonly [caption: string, sky: string, horizon: string, draw: () => string];
const ink = '#122c41';
const cream = '#fff6db';
const rust = '#ad493a';
const sun = '#ffce84';
const pine = '#1f4c4c';

const path = (color: string, d: string, opacity = 1) =>
  `<path fill="${color}" opacity="${opacity}" d="${d}"/>`;
const line = (color: string, d: string, width = 1, opacity = 1) =>
  `<path stroke="${color}" fill="none" stroke-width="${width}" opacity="${opacity}" d="${d}"/>`;
const disk = (color: string, x: number, y: number, r: number, opacity = 1) =>
  `<circle fill="${color}" cx="${x}" cy="${y}" r="${r}" opacity="${opacity}"/>`;
const at = (x: number, y: number, angle: number, scale: number, shapes: string) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${shapes}</g>`;
const repeat = (n: number, shape: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => shape(i)).join('');

function tide(y: number, color: string, reflection?: number) {
  return path(color, `M0 ${y}H360V270H0Z`) +
    repeat(38, i => line(i % 3 ? cream : ink, `M${i * 83 % 360} ${y + i * 29 % (270 - y)}h${4 + i * 51 % 57}`, 1.4, .31)) +
    (reflection === undefined ? '' : repeat(16, i =>
      line(cream, `M${reflection + (i * 37 % 50) - 34} ${y + 3 + i * 5}h${8 + i * 45 % 37}`, 2.5, .8)));
}

function motes(color: string, count: number, depth = 270) {
  return repeat(count, i => disk(color, (i * 71 + 23) % 359, (i * i * 19 + 7) % depth, (i % 7 + 2) / 5, .75));
}

function gulls(x: number, y: number, color = ink) {
  return at(x, y, 0, 1, repeat(5, i =>
    at(i * 26, (i * 27) % 46, -22 + i * 13 % 37, 1.3 - i * .15,
      path(color, 'M-14-5Q-7-6 0 0Q5-11 15-9Q6-7 1 4Q-4-2-14-5'))));
}

function flower(x: number, y: number, size: number, color: string, petals = 6) {
  return at(x, y, x % 46, size,
    repeat(petals, i => at(0, 0, i * 360 / petals, 1,
      path(color, 'M0 0C-21-16-8-34 0-29C10-33 20-14 0 0'))) +
    disk('#d69449', 0, 0, 7) + disk('#803f2d', 1, 1, 4));
}

function reeds(x: number, y: number, color: string) {
  return at(x, y, 0, 1, repeat(20, i => at(i * 43 % 112, 0, (i * 17) % 57 - 28, .44 + (i * 29 % 67) / 64,
    path(color, 'M0 6Q4-48-20-92Q8-55 3 6M0 5Q9-42 19-45L3 5'))));
}

function ridge(color: string, height: number) {
  return path(color, `M0 ${height}l35 7 53 24 30 5 55-14 54 18 44-14 21-2 68-38V270H0Z`);
}

function postcard(x: number, y: number, angle: number, scale: number) {
  return at(x, y, angle, scale, path(cream, 'M0 0H96V58H0Z') +
    path('#96aba3', 'M0 0 48 41 96 0 48 35ZM0 58 33 26 29 26ZM96 58 65 25 62 26Z'));
}

function blossoms(color: string) {
  return repeat(33, i => at(i * 73 % 359, 18 + i * i * 17 % 250, i * 77, .4 + (i % 4) / 5,
    path(color, 'M0 0Q-12 1-13-7L-10-6-8-9Q-1-7 0 0')));
}

function cloud(x: number, y: number, scale: number) {
  return at(x, y, 0, scale,
    path(cream, 'M-105 0Q-99-10-82-9Q-80-30-59-27Q-61-65-32-68Q-17-105 16-85Q36-84 42-56Q70-64 73-35Q96-37 97-15L142-8Z') +
    path('#b0d6d9', 'M-112 0Q-59-12-44-9Q-42-25-13-22Q8-40 20-30Q44-31 56-18L120-10Z') +
    path(cream, 'M-76 11 101 4 155 10ZM-146-38l69-4-18 5ZM42-70l55-3-21 4Z', .75));
}

function leaf(x: number, y: number, angle: number, scale: number, color: string) {
  return at(x, y, angle, scale, path(color, 'M0 0Q-7-18 24-43Q36-9 0 0') +
    line(cream, 'M0 2 19-31', .95, .45));
}

function wind(x: number, y: number, angle: number) {
  return at(x, y, angle, 1, repeat(8, i => line(cream,
    `M${11 * i} ${i * 7}q85 -83 154 -31t186 -29`, i % 3 + .4, .6)));
}

function shoe(x: number, y: number, angle: number, scale: number) {
  return at(x, y, angle, scale,
    path(cream, 'M1 1 34 4 60 27Q96 29 87 48H-3Z') +
    path('#78989a', 'M0 0 33 4Q12 23 0 0') +
    line('#30516d', 'M-2 41H88M27 13H41M34 21H53M44 29H61', 3));
}

function city(color: string, windows: string) {
  return repeat(18, i => at(i * 21 - 6, -(i * 43 % 57), 0, 1,
    path(color, 'M0 0H23V140H0ZM3 0V-8H10V0Z') +
    repeat(5, j => line(windows, `M${4 + i * 17 * j % 11} ${6 + j * 13}v6`, 3, (i + j) % 4 / 4))));
}

function umbrella(x: number, y: number) {
  return at(x, y, -14, 1, line(ink, 'M0-76V45Q19 66 23 43', 5) +
    path('#f3aa40', 'M-110 9Q-96-56 0-68Q93-61 110 9Q75-7 49 10Q0-13-52 9Q-80-6-110 9Z') +
    path('#ffdb6d', 'M-52 9Q-36-51 0-68Q31-35 49 10Q0-13-52 9Z'));
}

function rain(count: number) {
  return repeat(count, i => line(cream, `M${(i * 119) % 359} ${i * 41 % 270}l-8 24`, .95, .45));
}

function butterflyWing() {
  return path(ink, 'M-20-25Q-63-61-103-66Q-102-17-65-3Q-89 15-65 58Q-18 61-4 8Z') +
    path(sun, 'M-19-14-88-52Q-72-15-42-13ZM-12 10-60 8Q-70 24-54 43Z') +
    line(ink, 'M-11-5-52-46M-8 3-60 23M-6-20Q-14-71-41-74', 3) +
    repeat(8, i => disk(cream, -97 + i * 5, -52 + i * 13, 2.1));
}

// 2024 月と猫のダンス · DI:GA, live stills captioned チノカテ and 又三郎.
// https://diskgarage.com/digaonline/liverepo/199825
function studio() {
  const piano = path('#251e24', 'M0 115L139 106V149L154 163V207H0Z') +
    line('#6e4a36', 'M0 118L138 109M0 126L132 117M9 166L139 154', 2) +
    at(-10, 160, -4, 1,
      path('#e4bc8e', 'M0 0H148L160 10H0Z') +
      repeat(31, i => line('#302328', `M${i * 5} 0l4 10`) +
        ([0, 3].includes(i % 7) ? '' : line('#231e22', `M${i * 5} 0l2 6`, 2.7)))) +
    at(73, 116, -5, 1,
      path('#f5d5a1', 'M-38-15Q-12-20 0-11Q15-20 37-16L39 29Q9 26 0 33Q-11 27-38 30Z') +
      line('#956443', 'M0-11V32M-38 31H39', 2) +
      repeat(3, i => repeat(5, j => line('#915836', `M-33 ${i * 11 + j * 1.5 - 7}l28 1m10 0l28-2`, .6, .87))) +
      repeat(18, i => disk('#603c30', (i % 2 ? 5 : -33) + i * 7 % 27, Math.floor(i / 6) * 11 + i * 17 % 6 - 6, 1)));
  const easel = line('#5c3526', 'M186 20V187M168 112L146 201M201 114L222 196', 6) +
    line('#eeb571', 'M188 20V61M170 112L149 201M204 114L226 196', 1.8) +
    path('#774830', 'M146 55H222L229 138H140Z') +
    path('#e3b47a', 'M149 53H219L225 134H142Z') +
    line('#915d3d', 'M135 137H234M175 54H195', 7) + line('#e9b675', 'M135 134H234M176 51H194', 2);
  return at(13, 16, -3, 1,
    path('#573028', 'M-4-3H113V79H-4Z') + path('#bd905f', 'M0 0H109V74H0Z') +
    repeat(5, i => line('#875432', `M${6 + 23 * i} 1V73M1 ${8 + 15 * i}H108`, .7, .5)) +
    path('#746446', 'M2 9L33 4 47 13 34 25 23 25 32 37 52 42 36 69 29 43 8 33ZM56 11L82 4 107 10 98 32 91 23 79 39 68 24 73 36 64 58 53 44 48 29 63 19Z')) +
    line('#603328', 'M245 13H294V51H245ZM308 37H362V125H308Z', 6) +
    line('#e6a563', 'M250 18H289V46H250ZM313 42H360V119H313Z', 1.5) +
    easel + piano +
    path('#fff0b7', 'M292 0H351L117 234H0ZM360 28V60L216 204H180Z', .18) +
    motes('#ffe5a7', 36, 172) +
    path('#8a4d32', 'M0 189L360 178V270H0Z') +
    path('#c27844', 'M0 244L228 182 360 178 115 270H0Z', .71) +
    path('#47282b', 'M8 242L187 217 236 228 43 252ZM161 256L266 223 298 232 244 253Z', .72) +
    at(86, 225, -6, .94,
      path('#623235', 'M0-8L105-12 143 16 38 23 0 3Z') +
      path('#c18f66', 'M2-6L38 13 139 8V15L38 20 2 2Z') +
      path('#f3d6a1', 'M0-8L105-17 143 8 38 14Z')) +
    path('#8f3031', 'M28 189L76 187 69 221 36 223Z') +
    line('#ffe5b0', 'M26 177L79 175 70 221 36 223ZM34 186L39 212', 2) +
    line('#273e34', 'M259 188Q264 117 213 85M263 184Q271 63 317 77M259 170Q273 93 264 48', 3.5) +
    leaf(259, 158, -99, 1.08, '#344e39') + leaf(268, 133, 36, 1.13, pine) +
    leaf(264, 111, -62, .82, '#4a643d') +
    path('#294945', 'M241 155H280V180C332 247 278 253 244 245Q199 236 241 180Z') +
    path('#4b796c', 'M249 159V186Q224 224 241 237Q256 243 271 240L263 158Z') +
    line('#a9b996', 'M242 158H279M251 167V186Q237 206 237 215', 3) +
    flower(264, 47, 1.1, cream, 7) + flower(311, 76, .83, '#ffeccd', 5) +
    at(210, 87, -39, 1, path('#e1c59d', 'M-24 5Q0 24 22 7L13-5H-17Z') +
      repeat(8, i => at(0, 0, -91 + i * 23, 1, path(cream, 'M0 0Q-21-16-9-31L-3-26 0-34Q14-23 0 0')))) +
    path(cream, 'M199 188Q204 178 219 184L227 181Q219 194 199 188Z');
}

function gale() {
  const hand = path('#754747', 'M88 275L138 176Q139 158 130 146L100 114Q99 106 108 107L138 126Q145 129 143 119L136 73Q136 66 142 66Q148 68 149 76L158 109Q159 113 162 108L167 54Q168 46 174 47Q181 49 180 58L177 106Q178 111 182 105L198 60Q202 54 207 57Q212 59 209 68L196 114Q196 119 201 113L219 87Q224 81 228 85Q232 89 228 96L207 132Q203 154 177 185L146 275Z') +
    path('#c37e5c', 'M137 270L167 182Q198 149 206 131L228 89 205 119 188 132 208 62 184 114 171 124 175 52 161 128 142 72 149 129Q149 141 135 135Q154 156 149 178L111 270Z') +
    line('#ffd194', 'M147 269L177 184Q203 150 207 132L228 93M196 110L209 65M178 101L180 56M140 125L105 106', 1.8) +
    line('#653e49', 'M151 165L168 138M166 177L185 151M160 93L164 95M188 91L193 93M205 112L210 116', 1.3, .58);
  return path('#c1e2ee', 'M0 54L93 30 44 54 0 71ZM179 34L319 2 237 28ZM38 117L127 94 114 101Z', .65) +
    cloud(4, 166, 1.12) + cloud(361, 128, 1.19) + cloud(276, 171, .64) +
    path('#f4f6e3', 'M0 169Q22 135 76 143Q124 132 144 156L219 169Q239 131 298 151L360 138V213H0Z') +
    path('#5a9684', 'M0 165Q69 202 180 197T360 154V270H0Z') +
    at(-34, 136, -15, 1.2, line(cream, 'M0 0Q68-34 169-16T355-25M53 31Q91 1 179 9T330-11', 2.5, .65)) +
    repeat(11, i => leaf(i * 79 % 365, 20 + i * 41 % 158, -107 + i * 47 % 168, .21 + i % 5 / 12, i % 2 ? pine : '#779642')) +
    at(255, 78, 58, .78, disk('#dfa853', 0, 0, 29) + disk('#f3c75f', -11, -16, 21) +
      line('#704835', 'M-12-33-15-48', 4) + leaf(-15, -40, -91, .81, pine) +
      path('#ffdf86', 'M-20-8Q-26-22-12-32Q-18-25-14-11Z')) +
    repeat(2, i => at(i ? 306 : 69, i ? 146 : 119, i ? 71 : -33, .92,
      disk('#385936', 0, 0, 16) + disk('#91a957', -4, -4, 12) + line(pine, 'M0-13V-23', 3))) +
    path('#16493f', 'M0 205Q132 243 360 193V270H0Z') +
    reeds(20, 292, '#326246') + reeds(217, 285, '#255847') + hand +
    reeds(-33, 278, '#0d393b') + reeds(273, 282, '#123939') +
    repeat(20, i => at(i * 89 % 366, 279, 25 + i * 7 % 28, .41 + i % 9 / 9,
      path('#182f34', 'M0 0Q-23-66 0-102Q-7-59 7 0Z')));
}

// 2024 前世 · DI:GA, 忘れてください. The empty frame belongs to the backdrop,
// the bookshelf, steaming coffee and pen holder to the stage.
// https://diskgarage.com/digaonline/liverepo/212065
function roseStudy() {
  const spines = ['#774440', '#b47961', '#dfa886', '#876162', '#9e4f47', '#c79383'];
  const shelf = path('#633737', 'M0 0H99V207H0Z') +
    repeat(3, row => at(2, 55 + 66 * row, 0, 1,
      repeat(8, i => at(i * 11, 0, i > 5 ? -10 : 0, 1,
        path(spines[(i + row * 3) % 6], `M0 0V-${34 + (i * 7 + row * 13) % 19}h10V0Z`) +
        line('#f7d2a2', 'M1-28H8M1-6H8M1-9H8', .95, .75))) +
      path('#ab7459', 'M-3 0H94V5H-3Z'))) +
    path('#895340', 'M92 0H105V200H92Z') + line('#cc8d72', 'M91 0V192', 2);
  const frame = at(155, 35, -3, 1,
    line('#905554', 'M6 9H158V109H6Z', 17, .26) +
    line('#704037', 'M0 0H152V100H0Z', 15) +
    line('#bf8766', 'M-4-4H156V104H-4ZM5 5H147V95H5Z', 2) +
    line('#d29874', 'M-6-6L6 6M146 6L158-6M-6 106L6 94M146 94L158 106', 1.3));
  return shelf + frame +
    path('#f8ddc8', 'M360 0H288L105 187H218ZM358 28L235 200H266L360 71Z', .2) +
    motes('#ffd6ba', 42, 192) +
    path('#95585a', 'M0 192L360 179V270H0Z') +
    path('#d7947d', 'M0 258L213 184 358 180 148 270H0Z', .73) +
    line('#6f4442', 'M0 256L360 230M41 203L305 192M0 217L196 208', 1.5, .6) +
    path('#663c41', 'M20 243L101 203 132 218 53 248ZM93 255L216 201 313 217 225 244Z', .62) +
    at(82, 157, -4, 1,
      repeat(5, i => at(i * 8, 27, i * 10 - 22, .8 + i * 7 % 5 / 10,
        path(i % 2 ? '#6a3440' : '#2f4447', 'M-3 0V-82H3V0Z') +
        path('#e5b077', 'M-3-82L0-94 3-82Z') + line(cream, 'M-1-82V-45', .85, .65))) +
      path('#51615d', 'M-8 0H42L37 61Q17 70-5 61Z') +
      path('#849788', 'M6 2H40L35 59Q19 67 9 61Z') +
      line('#ecd3a3', 'M-9 2H43M-5 52Q13 58 37 52', 3)) +
    '<ellipse cx="251" cy="217" rx="76" ry="19" fill="#b57769"/><ellipse cx="251" cy="213" rx="76" ry="17" fill="#ffdec5"/>' +
    line('#e9b59e', 'M283 164Q342 151 319 187Q308 201 289 192', 11) +
    path('#d69885', 'M199 158H293Q291 202 270 215Q236 225 218 211Q201 198 199 158Z') +
    path('#f6ceba', 'M218 168L292 161Q290 200 270 213Q231 225 218 168Z') +
    '<ellipse cx="246" cy="159" rx="47" ry="13" fill="#fff2db"/><ellipse cx="246" cy="160" rx="41" ry="9" fill="#62342f"/>' +
    line('#e6ac82', 'M226 155Q250 151 271 157M238 166Q256 170 277 163', 1.7) +
    path('#fff1dc', 'M241 149C196 112 283 95 243 46C301 93 212 119 241 149M256 146Q239 128 283 99Q249 130 256 146', .77) +
    at(155, 225, -33, .67, leaf(6, -4, 6, 1.13, '#516045') +
      path('#c76b32', 'M0 0C36 31 12 65-14 55Q-51 43-15 6Z') +
      path('#f8af55', 'M0 0C29 27 14 49-9 49C-37 43-21 9 0 0Z') +
      line('#894531', 'M-12 48-4 54-1 49', 3));
}

// 幻燈. LYRICS numbers refer to yorushika.com/lyrics/detail/{number}/.
// Other source URLs are beside the corresponding entries in notes-books.ts.
const paintings: Plate[] = [
  // 夏の肖像 · LYRICS 46, flower after rain and dappled light
  ['Sunflecks', '#327966', '#eed89e', () =>
    disk('#fee2a3', 252, 78, 45) +
    path(cream, 'M228 0 19 239 156 207 255 0ZM268 0 144 270 222 270 283 0Z', .24) +
    repeat(32, i => leaf(i * 137 % 369, 5 + (i * 23 % 84), i * 81 % 270, .64 + (i % 7) / 7, i % 3 ? pine : '#426f4c')) +
    reeds(-18, 280, '#617952') + reeds(251, 289, '#678451') +
    line(pine, 'M158 270Q166 198 132 146M165 213Q198 143 256 131', 5) +
    leaf(164, 225, -84, 1.47, pine) + leaf(182, 183, 31, 1.24, pine) +
    flower(137, 148, 1.74, cream, 5) + flower(267, 126, .72, '#ffc48c') +
    motes(cream, 39) + reeds(177, 327, pine)],
  // 都落ち · LYRICS 47, boat leaving at daybreak and gulls
  ['Departure', '#697590', '#ffd09a', () =>
    disk(cream, 258, 107, 36) + ridge('#83788a', 119) + tide(153, '#587687', 258) +
    gulls(60, 46, '#353c56') +
    line(ink, 'M39 203Q150 184 204 189M95 191V77M60 183 95 87 180 183', 2.8) +
    path(cream, 'M101 84V177L177 171Q118 135 101 84M87 101V176H49Z') +
    path('#b05238', 'M88 81 48 84 88 95Z') +
    path(ink, 'M30 193Q117 202 208 179L176 207 64 212Z') +
    line('#aec4b1', 'M58 221H192M20 229H94M79 235H157M178 217H245', 2.6) +
    path('#303849', 'M301 168 360 147V270H211L269 232 338 220 281 199Z')],
  // ブレーメン · LYRICS 48, paired footsteps and rain
  ['March', '#57798b', '#e9c493', () =>
    path('#335869', 'M0 158 360 81V270H0Z') +
    rain(95) + repeat(9, i => at(54 + i * 29, 231 - i * 13, 0, 1,
      `<ellipse rx="${18 + i * 2}" ry="${6 + i / 4}" stroke="${cream}" fill="none" stroke-width="1.8" opacity=".52"/>`)) +
    repeat(2, i => repeat(6, j => at(41 + i * 109 + j * 35, 264 - j * 31 + (j % 2 ? -12 : 0),
      j % 2 ? 21 : 48, 1.24 - j * .096,
      path(i ? '#ffc285' : cream, 'M-8 12H7L5 21H-8ZM-8 8Q-16-22-1-22Q14-22 7 8Z', .9)))) +
    wind(-15, 102, -10)],
  // チノカテ · LYRICS 49, the book, white flowers and the glass at sunset
  ['Still life', '#784131', '#db975a', studio],
  // 雪国 · LYRICS 50, the snowy town and the reflection in soup
  ['Reflection', '#294c6b', '#bfced7', () =>
    ridge('#637782', 72) + ridge('#dce3e2', 100) + motes(cream, 80) +
    path(ink, 'M0 0H30V155H0ZM300 0H319V159H300ZM0 140H360V158H0Z') +
    path('#96594b', 'M0 154H360V270H0Z') +
    line('#713f39', 'M7 182H359M0 243H321', 2) +
    path('#dddbbb', 'M77 185Q105 259 177 249Q255 249 284 186Z') +
    '<ellipse fill="#f8f0dc" cx="180" cy="183" rx="104" ry="33"/>' +
    '<ellipse fill="#bd7c42" cx="180" cy="184" rx="94" ry="25"/>' +
    path('#726153', 'M117 181Q134 166 151 175Q174 192 142 200Q118 193 117 181ZM184 176Q202 159 225 169L240 192Q220 203 195 193Z', .78) +
    line('#f5d89b', 'M99 186Q146 173 182 189T254 178M125 199L184 193', 3) +
    repeat(3, i => at(138 + 39 * i, 168, 3, 1, line(cream, 'M0 0C23-23-32-58 3-89', 4, .43)))],
  // 月に吠える · LYRICS 51, the beast in a city street under the moon
  ['Howl', '#0a223c', '#6b84a5', () =>
    motes(cream, 43, 178) + disk(cream, 240, 94, 68) + at(0, 217, 0, 1, city('#293856', '#ffbf7f')) +
    path('#101f31', 'M0 191 89 185 215 190 313 244 360 234V270H0Z') +
    path('#101f31', 'M74 192Q82 179 109 176Q90 151 116 141L136 117 129 93 147 105 177 86 180 93 157 116 151 148 164 182 173 186H153L137 160 130 177 143 184H92Z') +
    line('#f7d5a9', 'M141 108 177 86M157 117 152 144') +
    line('#465776', 'M90 203 23 250M142 196 89 270M164 193 144 242', 2)],
  // 451 · LYRICS 52, a stack of burning paper
  ['Cinders', '#15283d', '#b44230', () =>
    motes(sun, 45, 192) +
    path('#d34c24', 'M65 230Q122 178 87 49Q137 88 159 160Q190 106 179 12Q243 105 202 173L291 104 258 219Z') +
    path(sun, 'M132 227Q108 182 124 128L170 196 196 104 202 197 243 168 221 240Z') +
    repeat(9, i => at(15 + i * 149 % 330, 21 + i * 27 % 135, i * 29, .4 + i % 3 * .25, path(cream, 'M0 0 36 2 20 28Z'))) +
    path(ink, 'M0 216L175 242 360 219V270H0Z') +
    path(cream, 'M47 184Q107 156 180 215Q255 158 314 184L330 222Q239 203 180 248Q125 209 30 222Z') +
    line('#704337', 'M180 217V243M63 191Q123 187 159 218M58 201Q110 191 158 226M199 218Q233 188 300 190M205 223Q244 198 306 199', 2)],
  // パドドゥ · LYRICS 53, a dance for two in the schoolyard
  ['Courtyard', '#193752', '#d88679', () =>
    motes(cream, 53, 77) + path('#25374a', 'M0 105 225 57H360V195H0Z') +
    repeat(3, i => repeat(11, j =>
      at(30 * j + 17, 109 - j * 2 + i * 28, -4, 1, path((i + j) % 7 ? '#415569' : sun, 'M0 0H21V18H0Z') + line(ink, 'M10 0V18', 1)))) +
    path('#8c796a', 'M0 178 360 148V270H0Z') +
    '<ellipse cx="195" cy="221" rx="134" ry="33" stroke="#fcdfb8" fill="none" stroke-width="2"/>' +
    line('#eaccaa', 'M75 270 273 159', 2) +
    // Two small silhouettes in a wide schoolyard, joined at the hands.
    at(196, 198, -5, .71,
      path('#5c504f', 'M-112 88-45 35-31 33-65 90ZM-49 94-20 35-8 30-32 92Z', .4) +
      path(ink, 'M-35-25Q-31-30-25-27L-12-19 2-20 3-16-13-13-23-17-21-2-12 12-5 29-1 33-12 33-25 12-30 7-39 21-48 34H-59L-51 29-40 9-37-2-37-16-54-6-70-8-70-11-55-11Z') +
      disk(ink, -30, -34, 8) +
      path(ink, 'M19-3L28-8 36 13 61 25 64 30 53 28 29 19 22 10 11 27 13 34 5 33 5 25Z') +
      path(cream, 'M1-20L13-23Q20-31 29-26L46-17 65-21 68-18 47-11 34-15C34-1 41 1 59 9Q43 25 4 12Q21-1 21-21L12-17 1-16Z') +
      disk(ink, 24, -34, 8) + path(ink, 'M24-41Q32-42 35-34T52-27Q41-19 29-29Z'))],
  // 又三郎 · LYRICS 54, green walnuts and a quince in the wind
  ['Gale', '#145590', '#9ed5e2', gale],
  // 靴の花火 · LYRICS 55. Keep the view of the receding town and the light.
  ['Sparks', '#0f203c', '#675374', () =>
    motes(cream, 27, 190) +
    at(134, 105, 0, 1, repeat(52, i => at(0, 0, i * 137.51, .59 + (i * 31 % 41) / 100,
      line(i % 3 ? '#ffcd93' : '#ec8f7d', 'M0-14Q2-48 6-62', 1.3, .76) +
      line(cream, 'M7-66l2-6m2-5 1-2', 1.5) + disk(sun, 13, -85, 1.6)))) +
    at(257, 158, 0, .55, repeat(38, j => at(0, 0, j * 9.47, .72 + j * 7 % 29 / 100,
      line('#f8bbb0', 'M0-8V-39m0-4v-13m0-5v-2', 2.3) + disk(cream, 0, -68, 2)))) +
    path('#393956', 'M0 187L38 191 107 216 175 202 251 216 303 202 360 194V270H0Z') +
    at(0, 253, 0, .78, city('#1f2d48', '#fcd995')) +
    at(245, 257, 0, .94, city('#1f2d48', '#fcd995')) +
    path('#111d34', 'M0 214L55 215 65 233 150 251 265 232 360 216V270H0Z') +
    repeat(37, i => disk(sun, i * 61 % 360, 244 + (i * 13 % 24), i % 3 ? .7 : 1.3, .8))],
  // 老人と海 · LYRICS 56, loose laces and shoes by the water
  ['Laces', '#689698', '#f7d4a2', () =>
    cloud(240, 76, .82) + tide(114, '#297386') + gulls(53, 42) +
    path('#c5a279', 'M0 161Q167 158 360 218V270H0Z') +
    line(cream, 'M0 157Q147 151 360 212M0 170Q159 169 325 211', 3) +
    shoe(97, 167, 17, 1.2) + shoe(177, 163, 21, 1.2) +
    line('#493b36', 'M125 202C99 200 109 227 60 222Q47 223 40 238M202 207C225 242 304 223 314 246', 2.7)],
  // さよならモルテン · LYRICS 57, the goose in the borrowed book
  ['Migration', '#508594', '#ffe8be', () =>
    ridge('#6d967f', 153) + ridge('#436a70', 185) +
    repeat(6, i => at(24 + 51 * i, i % 2 ? 69 : 34, -8, .49, path('#345666', 'M-18-10Q1-5 5 4Q17-19 40-15Q15-11 6 12Z'))) +
    path(cream, 'M101 143Q93 120 47 60Q104 70 166 122L175 121Q199 83 211 43Q228 115 199 129Q210 137 241 111Q271 88 288 108L306 118 278 120Q221 145 195 156Q132 177 99 157L61 164Z') +
    path('#c69059', 'M283 110 313 118 282 120Z') + disk(ink, 277, 106, 2) +
    path('#b6b7af', 'M57 67 114 113 77 78 121 109 91 80 147 116ZM85 146Q164 161 193 144Q148 171 112 156Z') +
    reeds(243, 283, '#324856')],
  // いさな · LYRICS 58, a fin swimming past a window
  ['Soundings', '#81b8b7', '#103c59', () =>
    path('#e0f3de', 'M170 0 27 245 230 0ZM236 0 162 247 195 210 260 0ZM273 0 351 235 300 0Z', .29) +
    path(ink, 'M280 140Q227 79 126 121Q112 92 88 105L101 125Q77 143 61 104Q49 75 12 81Q19 117 51 122Q33 133 40 162L70 133Q96 177 132 172Q165 191 183 224L189 181Q254 202 281 171Q304 163 280 140Z') +
    path('#79a5a8', 'M199 158Q237 183 286 164Q267 192 201 176Z') + disk(cream, 249, 136, 3) +
    repeat(13, i => disk(cream, 280 + i * 19 % 39, 126 - i * 9, i % 4 + 1, .4)) +
    path('#1a3446', 'M0 0H19V270H0ZM343 0H360V270H343ZM0 232H360V270H0ZM52 0H61V238H52Z') +
    line('#577784', 'M14 229H349', 4)],
  // 左右盲 · LYRICS 59, mug and book on opposite sides
  ['Which hand', '#76888c', '#e8d7b5', () =>
    path(cream, 'M0 0H116L0 166ZM175 0H279L132 184H23Z', .48) +
    path('#9e694c', 'M0 181H360V270H0Z') +
    at(167, 162, -9, .81,
      path('#263445', 'M-3 12 101-1 222 16V118L115 104 0 119Z') +
      path(cream, 'M0 9Q63-14 109 7Q142-19 220 10L215 109Q158 89 114 100Q55 87 7 110Z') +
      line('#82744c', 'M112 98 109 8', 2.8) +
      repeat(10, i => line('#607479', `M${25 + i * 7} 15v${44 + i * 7 % 39}M${129 + i * 7} 14v${35 + i * 3 % 37}`, 1.2, .84))) +
    line(ink, 'M66 147Q19 135 28 173Q33 193 74 180', 10) +
    path(ink, 'M49 124H136L126 199Q92 215 60 197Z') +
    '<ellipse cx="92" cy="124" rx="44" ry="12" fill="#fff6db"/><ellipse cx="92" cy="125" rx="37" ry="9" fill="#693e29"/>' +
    line(cream, 'M81 108C53 77 122 70 90 24M107 107Q92 92 112 68', 2.7, .65)],
  // アルジャーノン · LYRICS 60, the tree at the heart of the maze
  ['Labyrinth', '#40615d', '#749e86', () =>
    repeat(6, i => at(180, 135, 0, 1, line('#1b4446',
      `M${-172 + i * 16} ${122 - i * 16}v${-244 + i * 32}h${316 - i * 32}m24 0v${244 - i * 32}h${-180 + i * 16}m-21 0h${-132 + i * 16}`, 6))) +
    path('#713e31', 'M158 213 175 158 176 125 136 83 177 111 200 78 187 125 191 168 220 206 187 195 174 207Z') +
    repeat(27, i => disk(i % 3 ? '#afbd7b' : '#8f9d51',
      182 + Math.round(62 * Math.cos(i * 2.4) * Math.sqrt(i / 27)),
      103 + Math.round(39 * Math.sin(i * 2.4) * Math.sqrt(i / 27)), 12 + i % 11, .96)) +
    motes(cream, 50)],
];

// Disc 2 of https://ototoy.jp/_/default/p/3874966 lists the durations.
// Keep the instrumental pages as simple chapter leaves. Duration stays in
// the photo margin. The type is set from a fixed list, never a library tag.
function nocturne(numeral: string, seconds: number, sky: string, horizon: string): Plate {
  const time = `${Math.floor(seconds / 60)}′${String(seconds % 60).padStart(2, '0')}″`;
  return [time, sky, horizon, () =>
    `<text lang="ja" text-anchor="middle" font-family="Hiragino Mincho ProN, Yu Mincho, serif" font-size="24" fill="${cream}">` +
    `<tspan x="180" y="103">第</tspan><tspan x="180" y="143">${numeral}</tspan><tspan x="180" y="183">夜</tspan></text>`];
}

const nights: Plate[] = [
  // 第一夜 · LYRICS 61, clouds above the hill and white lilies
  ['Lily', '#1d3050', '#599399', () =>
    cloud(80, 78, .63) + motes(cream, 20, 120) + ridge('#154357', 163) +
    path('#406573', 'M49 270 96 195 134 171 153 195 178 270Z') +
    line('#8dab87', 'M198 270Q181 171 245 94M190 253Q145 233 151 180', 4) +
    path('#8dab87', 'M198 241Q225 166 320 164Q271 220 198 241M194 204Q175 182 153 116Q205 124 194 204Z') +
    at(234, 100, -15, 1, repeat(6, i => at(0, 0, 60 * i, 1, path(cream, 'M0 0Q-23-17-4-66Q21-36 0 0Z'))) +
      repeat(6, i => at(0, 0, 60 * i, .5, line('#a39949', 'M0 0-8-25', 2) + disk(rust, -8, -26, 4))))],
  nocturne('二', 253, '#15283d', '#395364'),
  nocturne('三', 231, '#1f253b', '#51445a'),
  nocturne('四', 202, '#153337', '#416260'),
  nocturne('五', 220, '#3a273b', '#89594e'),
  nocturne('六', 146, '#2e293b', '#5d564c'),
  nocturne('七', 193, '#152841', '#53566f'),
  nocturne('八', 181, '#192f31', '#475e55'),
  nocturne('九', 143, '#352339', '#754457'),
  nocturne('十', 228, '#312938', '#88624e'),
];

// 二人称, from the first letter to the sea of sand.
const letters: Plate[] = [
  // 早朝、郵便受け · Apple Music, envelope in the mailbox
  ['Mail', '#344d5e', '#efca99', () =>
    path(cream, 'M0 0H167L0 162ZM192 0H288L97 184H0Z', .25) +
    path('#945743', 'M58 24H299V238H58Z') +
    path('#77383a', 'M58 58H299L271 87H78Z') +
    line('#e09058', 'M72 25H285M56 239H302', 4) +
    path(ink, 'M85 72H265V101H85Z') +
    path('#914237', 'M58 105H299V239H58Z') +
    postcard(107, 88, 4, 1.46) +
    line('#743636', 'M66 118H95M256 118H289V231H66V118', 3) +
    disk(ink, 174, 204, 7) + line(cream, 'M173 200V207', 2) + motes(cream, 19)],
  // 雲になる · LYRICS 75, a path through fields and a cumulus cloud
  ['Clouds', '#1476a4', '#90d3df', () =>
    cloud(84, 147, .66) + cloud(236, 171, 1.77) + cloud(85, 194, 1) +
    path('#5e8e61', 'M0 231Q125 177 360 192V270H0Z') +
    path(pine, 'M0 248Q172 222 361 210V270H0Z') +
    path('#d9c191', 'M23 270 145 222 219 205 338 193 276 207 155 234 107 270Z') +
    reeds(200, 318, pine) + reeds(-23, 286, pine)],
  // 花も騒めく · LYRICS 76, flowers in noon rain
  ['Rustle', '#466a66', '#ede6ba', () =>
    repeat(13, i => at(i * 29, 290, i * 23 % 30 - 14, .5 + i * 7 % 8 / 13, line(pine, 'M0 0Q-99-40 0-218', 3) +
      path(pine, 'M-43-86Q-91-62-123-148Q-84-138-43-86M-42-103Q-31-160 9-161Q3-120-42-103') +
      flower(0, -214, i % 2 ? 1.2 : .7, i % 3 === 1 ? '#e87056' : cream))) +
    blossoms('#f9ddb6') + rain(70)],
  // 魔性 · LYRICS 77, curtains and red light over the city
  ['Backlight', '#b53938', '#f8985c', () =>
    disk('#ffc38c', 190, 140, 82, .74) + at(0, 205, 0, 1, city('#752c3f', '#ffb77c')) +
    path('#351d38', 'M0 230H360V270H0ZM0 0H49V270H0ZM334 0H360V270H334Z') +
    repeat(10, i => at(16 + i * 21, -4, 0, 1, path(i % 3 ? '#942735' : '#b93f49',
      'M-11 0Q-7 158 89 223Q68 242 52 220Q55 229 29 236Q-6 189-38 207Q11 112-11 0', .72))) +
    path('#f58364', 'M350 0H244Q263 148 147 175Q158 201 204 200Q223 220 313 234L350 209Z', .83) +
    line('#f9aa79', 'M287 0Q290 182 185 190M310 0Q296 154 229 207', 3, .7)],
  // プレイシック · LYRICS 73, sunflowers and an umbrella in sunshine
  ['Sunshower', '#396990', '#e2d5a9', () =>
    disk('#ffdf9b', 218, 71, 52) + cloud(55, 92, .76) +
    at(0, 216, 0, 1, city('#325362', '#c4cda2')) + umbrella(162, 122) +
    repeat(3, i => at(27 + 130 * i, 212 + i * 19, -8 + 2 * i, .81 + i / 7,
      line(pine, 'M0 0V97', 6) + leaf(0, 57, 24, .76, pine) + flower(0, 0, 1.53, '#e8ac37', 21) + disk('#672f27', 0, 0, 19)))],
  // ポスト春 · LYRICS 83, a monochrome street, traffic signal and flowers
  ['Four', '#4d535a', '#d6d6c9', () =>
    at(0, 176, 0, 1, city('#6a6d6a', '#cfccc1')) +
    path('#282f34', 'M0 33 93 64V171H144L0 233ZM360 45 229 98 213 168 360 216Z') +
    path('#576065', 'M0 233 144 171H213L360 216V270H0Z') +
    repeat(9, i => at(9 + i * 42, 236, 0, 1, path('#d9d6c5', 'M0 0 36-31H56L32 0Z'))) +
    line('#1c282e', 'M235 218V38H198M202 45H237', 6) +
    path('#172731', 'M147 20H213V57H147Z') +
    repeat(3, i => disk(i === 1 ? cream : '#47505a', 162 + i * 18, 39, 7)) +
    blossoms('#f3ead9')],
  // 太陽 · Apple Music, the sun as a butterfly
  ['Butterfly', '#8d3f43', '#ffb467', () =>
    disk('#ffb15f', 182, 137, 117, .5) + disk('#ffdf80', 182, 137, 93) +
    path('#f49b53', 'M88 88 322 78 131 95ZM180 127 275 105 359 116Z', .68) +
    at(180, 136, -13, 1.17,
      butterflyWing() + `<g transform="scale(-1 1)">${butterflyWing()}</g>` +
      line(ink, 'M0-26V33', 11) + disk(ink, 0, -25, 6)) + motes(cream, 52)],
  // 晴る · LYRICS 65, downpour below a bright sky
  ['Clearing', '#509bc7', '#d8ddcc', () =>
    cloud(52, 117, 1) + cloud(302, 132, 1.45) +
    ridge('#4a8080', 144) + tide(181, '#7ea4ab') +
    line('#bdd6c7', 'M116 223Q133 206 183 219T261 214M109 232Q140 223 218 231', 4) +
    path(cream, 'M91 34 143 67 266 245 183 246ZM192 98 249 111 316 226Z', .23) +
    rain(139) + reeds(-31, 294, pine) + reeds(289, 297, pine) +
    flower(78, 216, .85, cream, 5) + flower(306, 205, .62, cream, 5)],
  // 忘れてください · LYRICS 67, a loquat from the garden
  ['Loquat', '#b98185', '#e5b4a4', roseStudy],
  // 修羅 · LYRICS 72, a runner exposed to the wind
  ['Asura', '#4c667d', '#e28762', () =>
    ridge('#745161', 78) + ridge('#463c51', 114) + tide(171, '#405775') +
    wind(-40, 127, -6) + wind(-106, 124, 17) +
    path('#17273b', 'M0 259 354 199 360 270H0Z') +
    at(231, 184, 9, .71,
      disk(ink, 14, -51, 9) +
      path(ink, 'M9-45Q-4-38-11-25L-25-15-61-9Q-50-1-25-2L-8 2-19 28-52 26-55 36-50 42-47 33-16 37Q-9 38-4 28L7 12 28 27 36 58 47 57 44 53 41 52 39 23 14 0 16-26 29-11 48-31 51-39 46-41 41-32 30-22 21-42Z') +
      path(ink, 'M6-39L-27-28-49-8-46-5-24-20 4-24Z')) +
    reeds(-37, 288, ink)],
  // 火星人 · Shoshimin, n-buna’s final paragraph on Hagiwara’s cat and crescent
  ['Crescent', '#111e36', '#6e4254', () =>
    motes(cream, 54, 186) + disk('#ca7256', 248, 68, 37) +
    path('#a34d49', 'M213 64Q234 48 269 73Q249 74 232 84ZM248 35Q269 37 279 56Z') +
    path(cream, 'M52 37C52 94 115 101 137 47Q89 97 52 37Z') +
    path('#121a30', 'M0 223Q140 213 213 221T360 212V270H0Z') +
    path('#121a30', 'M116 221Q125 148 192 168Q221 173 246 121L248 85 271 102 299 94 295 121 308 132Q291 146 272 145L243 176 251 219 266 225H235L219 190Q194 217 205 229H127Z') +
    line('#121a30', 'M142 217C53 221 94 147 91 109Q90 97 85 97', 13) +
    disk('#ffdc87', 287, 119, 2.5) +
    line(cream, 'M291 129 321 121M292 132 323 131M292 135 320 141', 1.2) +
    line('#984e47', 'M246 122 250 90 267 103M128 186Q147 160 186 168', 2)],
  // ルバート · the dancing figure in the composer's note, and the tambourine
  // in the 2024 前世 report. An anonymous cropped gesture, not a portrait.
  ['Rubato', '#22293b', '#9c4d43', () =>
    path('#ffc582', 'M234 0H352L167 270H0V235Z', .13) +
    path(cream, 'M295 0H318L99 270H29Z', .055) +
    motes('#fcdca2', 32, 250) +
    at(248, 124, 26, 1.56, disk('#af653d', 0, 0, 38) + disk(cream, 0, 0, 35) + disk('#643735', 0, 0, 32) +
      repeat(8, i => at(0, 0, 45 * i, 1, path('#ffc97c', 'M-7-38Q0-44 7-38L6-33H-6Z') +
        line(cream, 'M-5-38H5', 2)))) +
    path('#f7d4b0', 'M184 0L211 35Q217 44 230 49L254 58Q263 57 270 63L283 74Q284 80 277 78L264 68 267 75 258 71 250 67Q233 64 213 60Q204 58 196 52L139 0Z') +
    path('#ce846f', 'M249 64L264 68 267 75Z') +
    path('#1d2135', 'M0 0H164L150 17 80 57 0 34Z') +
    path('#a73832', 'M0 8Q53 36 141 0H150Q85 57 0 33Z') +
    path('#f8ebd2', 'M0 23Q76 45 149 0C122 105 139 182 292 257L274 270H0Z') +
    path('#dfb997', 'M0 51Q84 38 135 12Q70 64 0 70ZM0 133Q47 110 127 30Q87 122 0 188ZM134 38Q107 199 232 270H174Q98 182 134 38Z') +
    path('#a93228', 'M0 220Q56 205 83 175Q51 219 0 232ZM171 175Q205 221 292 256L285 263Q191 220 171 175Z')],
  // 火葬 · LYRICS 78, the bathroom mirror and a point of light
  ['Mirror', '#3c3a4b', '#988372', () =>
    path('#172744', 'M0 0H360V19H0ZM0 207H360V270H0Z') +
    line(ink, 'M36 0V222M330 0V213M0 173H360', 6) +
    path('#8c9292', 'M72 20H298V185H72Z') +
    path('#d1d2bb', 'M79 26H290L80 157ZM173 177 291 80 291 117 220 178Z', .61) +
    path('#455364', 'M85 185Q100 166 148 149L154 135C108 93 131 36 180 37Q240 40 219 115L211 136 220 151 267 184Z') +
    disk('#202b42', 184, 117, 8) + disk(sun, 189, 111, 12, .21) + disk(cream, 189, 111, 3) +
    path(cream, 'M45 211H307L267 257H91Z') +
    line('#496572', 'M163 211V172H185V189M89 219H258', 6) +
    line('#ceb895', 'M82 200H306', 4)],
  // アポリア · Apple Music, an ascending balloon
  ['Ascent', '#113d57', '#95afa3', () =>
    motes(cream, 41, 144) + disk(cream, 62, 98, 16) + cloud(48, 214, .64) +
    at(204, 98, 6, 1,
      path('#ce6245', 'M-17 77C-34 55-89 25-73-36C-60-108 57-113 73-38C87 8 59 48 20 77Z') +
      path('#ffdb9e', 'M-11 77C-27 50-77-43-22-80Q-10-86 0-85C-35-61-26-6-6 77ZM15 77Q83-13 26-81Q38-79 45-72Q99-18 21 76Z') +
      line('#96352b', 'M-5-84Q-21-38 4 77M-72-15Q4 16 74-15M-65 23Q0 52 68 22', 1.4) +
      path(ink, 'M-17 78H20V85H-17ZM-12 108H14L10 124H-9Z') +
      line(ink, 'M-17 83-10 110M18 83 12 110', 2)) +
    cloud(25, 253, 1.1) + cloud(329, 241, .82)],
  // へび · Apple Music and LYRICS 70, snake after winter, clouds and flowers
  ['Coil', '#456a5a', '#c8bd72', () =>
    reeds(37, 289, '#44623b') + reeds(219, 278, pine) +
    path('#263d39', 'M-10 178 366 135V238H-10Z') +
    line('#b6a46a', 'M0 192 355 149M46 238 305 202', 2) +
    line('#f5d78f', 'M30 275C98 106 336 294 295 159C283 86 169 154 126 115S172 35 220 65', 26) +
    line('#aa7443', 'M30 275C98 106 336 294 295 159C283 86 169 154 126 115S172 35 220 65', 4) +
    path('#f5d78f', 'M195 60Q229 28 249 78Q237 101 195 60Z') + disk(ink, 231, 66, 3) +
    cloud(68, 65, .58) + flower(83, 181, .59, '#a99ac5') + flower(38, 144, .56, '#bbafe1')],
  // うめき · LYRICS 79, a dwindling pencil and a cracked eggshell
  ['Pencil', '#27354c', '#997455', () =>
    path('#b8926f', 'M0 126 360 95V270H0Z') +
    path(cream, 'M4 170 232 98 360 183 78 270Z') +
    line('#907552', 'M77 216Q99 178 122 219T163 184M171 180Q185 145 208 172', 2) +
    at(147, 144, -19, 1, path('#a65743', 'M0 0H80V18H0Z') +
      path('#e0b572', 'M0 0-27 9 0 18Z') + path(ink, 'M-19 6-28 9-19 12Z') +
      line('#e29f55', 'M0 5H81M66 1V18', 3)) +
    path('#ffedc3', 'M235 218Q249 243 290 215Q310 201 318 180L301 185 285 164 274 181 256 164 240 198Z') +
    path('#c8b182', 'M240 198 256 164Q247 221 300 200L316 188Q277 259 235 218Z') +
    disk(cream, 93, 62, 31) + motes(cream, 22, 100)],
  // 啄木鳥 · LYRICS 80, woodpecker from the title
  ['Tapping', '#4b6d66', '#d3bd7c', () =>
    motes('#e5d591', 35) + path('#dfddbe', 'M76 0H146L118 270H22Z') +
    repeat(17, i => line('#494541', `M${77 - 3 * i} ${15 * i}h${(i * 29 % 59) + 4}`, 4)) +
    path(ink, 'M132 106 175 95Q188 41 229 67Q251 86 219 130L235 232Q170 182 176 149L160 113Z') +
    path('#e5dec1', 'M174 110 203 87 198 101 215 94Q202 127 219 159Q185 146 174 110Z') +
    path('#d35339', 'M191 72Q216 43 240 72Z') +
    line(cream, 'M207 146 219 157M208 159 222 173M210 171 223 184', 3) +
    line(ink, 'M178 134 127 143M191 166 129 172', 3) + disk(cream, 193, 91, 3)],
  // ヒッチコック · OTOTOY and LYRICS 8, a letter and blue sky
  ['Letter', '#2574a1', '#daefea', () =>
    cloud(118, 146, 1.62) +
    path('#224365', 'M0 0H25V270H0ZM0 142H360V156H0ZM218 0H226V144H218ZM0 177H360V270H0Z') +
    path(cream, 'M358 0H259Q280 105 106 105L132 127 168 126 196 149Q287 168 328 77Z', .91) +
    path('#bbd7d1', 'M315 0Q320 113 172 127Q294 135 315 0Z') +
    line('#0b2338', 'M89 203V270M257 201V270M129 270V213M72 214H271', 9) +
    path('#bf9261', 'M104 184H248L284 213H64Z') +
    postcard(156, 183, -4, .44)],
  // 月光浴 · Apple Music and LYRICS 63, a fish in moonlight
  ['Moonbath', '#102639', '#366781', () =>
    motes(cream, 42, 102) + disk(cream, 201, 64, 36) + tide(120, '#15415b', 201) +
    path('#aacac1', 'M185 111 31 270H172L221 114ZM224 118 232 270H285Z', .24) +
    at(171, 189, -9, 1, path('#092339', 'M-64-6Q-20-51 37-24L91 0Q56 25 22 20L-7 48-12 25Q-42 22-64 9L-111 36-102 0-111-39Z') +
      path('#7ca7ac', 'M-53 5Q39 15 86-2Q22 45-53 5Z') +
      line('#ad9584', 'M-35-23Q-26-16-14-22T17-19M37-21Q21-12 35 10', 2) + disk(cream, 56, -4, 3.2)) +
    repeat(11, i => disk('#b3c5b7', 262 + i * 19 % 22, 175 - i * 6, 1 + i % 3, .8))],
  // 千鳥 · LYRICS 81, plovers, wind, petals and sea
  ['千鳥', '#697f95', '#ffc997', () =>
    disk('#f6f1cf', 99, 86, 41, .58) + cloud(257, 83, .48) + tide(125, '#638e9a') +
    path('#d2b286', 'M0 201Q126 235 360 156V270H0Z') +
    wind(-10, 109, 2) + blossoms(cream) +
    line(cream, 'M0 201Q126 235 360 156', 3) +
    repeat(4, i => at(44 + i * 82, 233 - i * 11, -7, 1 - i * .04,
      line(ink, 'M0-10 5 12M4-10 17 8', 2) +
      path(ink, 'M-33-25Q-9-19 10-30Q19-43 29-28L42-25 29-24Q10 7-33-25Z') +
      path(cream, 'M-19-15Q4-13 15-25L24-21Q13-3-19-15Z') + disk(cream, 21, -30, 1.5)))],
  // 櫂 · LYRICS 82, a borrowed oar
  ['Oar', '#406969', '#0f404f', () =>
    repeat(14, i => `<ellipse cx="90" cy="171" rx="${29 + i * 21}" ry="${14 + 10 * i}" stroke="#a6cec1" fill="none" opacity=".57" stroke-width="1.5" stroke-dasharray="41 17 27 17"/>`) +
    path('#6e4535', 'M197-1H360V126L315 135Z') +
    line('#cca573', 'M209 0 320 128M239 4 341 115M307 0 360 70', 5) +
    at(190, 117, -38, 1, path('#c98d57', 'M-166-21H-57L-26-7H194V6H-26L-57 21H-166Z') +
      path('#e7bc78', 'M-162 1H166V4H-45L-62 17H-162Z')) +
    line('#bddcd2', 'M0 218Q87 237 163 196M34 204H135M5 230H69', 3)],
  // 海へ · Apple Music, an imagined sea of sand
  ['Sand sea', '#7e8496', '#f8da94', () =>
    path('#efcb83', 'M0 113Q144 178 227 110L294 88 360 139V270H0Z') +
    path('#ac6941', 'M0 134Q152 159 296 87Q231 107 156 185H0Z') +
    path('#eeb062', 'M0 96Q116 190 360 125V270H0Z') +
    path('#d78c51', 'M-5 96Q73 178 210 170L84 216 0 221Z') +
    path('#ffd687', 'M0 193Q88 235 360 140V270H0Z') +
    path('#ab593f', 'M92 270Q167 198 360 140V270Z') +
    repeat(20, i => line('#f2bd77', `M${102 + i * 23} 274q57 -88 310 -127`, 1.2, .68)) +
    wind(4, 100, 2) + motes(cream, 56)],
];

const lantern = [...paintings, ...nights];

function lookup(id: string, index: number): Plate | undefined {
  if (!Number.isInteger(index)) return;
  return id === '30' ? lantern[index] : id === '70' ? letters[index] : undefined;
}

export function bookInscription(id: string, index: number): string {
  return lookup(id, index)?.[0] ?? '';
}

export function bookPrint(id: string, index: number, uid: string): string {
  const plate = lookup(id, index);
  if (!plate || !/^[A-Za-z0-9_-]+$/.test(uid)) return '';
  const [, sky, horizon, draw] = plate;
  return `<svg viewBox="0 0 360 270" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${uid}" x2="0" y2="1">
        <stop stop-color="${sky}"/><stop offset=".77" stop-color="${horizon}"/>
      </linearGradient>
      <filter id="${uid}-grain"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <path fill="url(#${uid})" d="M0 0h360v270H0Z"/>
    ${draw()}
    <path filter="url(#${uid}-grain)" opacity=".31" d="M0 0h360v270H0Z"/>
  </svg>`;
}
