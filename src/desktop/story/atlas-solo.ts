// Three suites of original illustrations. Each track occupies a plate in its
// own release. The numbered notes in notes-records.ts carry the source URLs.
const blue = '#17314b';
const black = '#242038';
const white = '#fff5d5';
const mint = '#89c6b7';
const gold = '#eeb565';
const rose = '#db6570';
const green = '#20545b';
const peach = '#f5cfad';

const repeat = (count: number, mark: (i: number) => string) => Array.from({ length: count }, (_, i) => mark(i)).join('');
const shape = (color: string, path: string) => `<path d="${path}" fill="${color}"/>`;
const pen = (color: string, path: string, width = 1) =>
  `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const dot = (color: string, x: number, y: number, radius: number, h = radius) =>
  `<ellipse fill="${color}" cx="${x}" cy="${y}" rx="${radius}" ry="${h}"/>`;
const at = (x: number, y: number, marks: string, scale = 1, tilt = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${scale})">${marks}</g>`;
const glaze = (marks: string, alpha = .35) => `<g opacity="${alpha}">${marks}</g>`;

function stars(color = white, n = 31) {
  return repeat(n, i => dot(color, (i * 71) % 361, (i * 137) % 253, i % 3 + .55));
}

function flower(color: string) {
  return repeat(6, i => at(0, 0, shape(color, 'M0 0Q-11-12-4-19L0-17 4-19Q10-12 0 0'), 1, i * 60)) + dot(gold, 0, 0, 4);
}

function field(color: string) {
  return shape(color, 'M0 214Q151 241 360 206V270H0Z' + repeat(44, i =>
    `M${i * 9 - 14} 249Q${i * 9 + 4} 220 ${i * 9 - 36} ${161 + i * 17 % 69}q53 46 35 99Z`));
}

function water(y: number, color: string, x: number) {
  return at(0, y, shape(color, 'M0 0H360V200H0Z') +
    glaze(repeat(49, i => pen(blue, `M${i * 61 % 351} ${i * 37 % 170}h${4 + i * 23 % 53}`))) +
    repeat(21, i => pen(white, `M${x - i + i * 17 % 31} ${i * 7 + 3}h${4 + i * 23 % 24}`, 1.7)));
}

const rain = glaze(repeat(82, i => pen(white, `M${i * 143 % 377} ${i * 37 % 295 - 22}l-10 31`)), .56);
const sky = shape(white, 'M-6 126Q15 71 54 80Q72 22 119 46Q154 45 169 95Q213 74 245 118L331 125ZM215 71L335 63 288 73Z') +
  shape('#c2e7de', 'M0 137Q26 108 72 114Q95 75 144 105Q185 103 206 128Z');
const hills = shape('#486a77', 'M-1 172 70 131 134 169 189 157 301 113 360 139V270H0Z') +
  shape('#254a61', 'M0 146 162 201 246 172 360 193V270H0Z');
const city = repeat(15, i => at(i * 25, 204 - i * 53 % 82,
  shape(i % 2 ? black : blue, 'M0 0H29V165H0ZM10-10h8V1h-8Z') +
  repeat(5, j => pen(i % 3 ? gold : mint, `M4 ${j * 10 + 7}h6m5 0h4`, 3))));
const curtains = shape('#842f48', 'M0 0H92Q102 82 30 153L76 270H0ZM360 0H254Q266 134 328 153L269 270H360Z') +
  pen('#b9535b', 'M35 0Q35 69 11 130M72 0Q73 70 31 128M283 0Q278 84 332 129M327 0Q309 69 341 120', 6) +
  pen(gold, 'M0 142 37 147M321 146 360 136', 7);
const umbrella = shape(rose, 'M-101 0Q-72-76 0-72Q68-76 101 0Q80-23 56 0Q30-22 0 0Q-28-23-56 0Q-84-22-101 0Z') +
  pen('#8a3654', 'M-56 0Q-46-52 0-72Q46-55 56 0M0 0v-81', 2) + pen(black, 'M0-8v85q0 27 20 13l4-11', 5);
const gate = pen('#843344', 'M-63 76V-44M63 76V-44M0-46V-14', 12) +
  pen('#cf6045', 'M-92-43H92M-82-16H82', 10) + pen(black, 'M-104-56Q0-44 104-56', 8);
const posts = repeat(4, i => at(46 + i * 91, 90 + i * 28,
  pen(black, 'M0 202V0Q0-27 28-27V-18', 4) + dot(gold, 28, -13, 8) +
  glaze(dot(peach, 28, -13, 23)) + shape(blue, 'M14-16L24-28H32L42-16Z'), 1.55 - i * .38));
const bell = pen('#ab6957', 'M0-105V55', 2) + glaze(dot(white, 0, -9, 45, 38), .65) +
  dot(blue, 0, 25, 38, 7) + at(7, -11, flower(rose), .86) +
  shape(peach, 'M-13 38H17Q6 97 54 139L18 133Q-28 84-13 38');
const busStop = pen(black, 'M0 0V179', 7) + dot(white, 0, 0, 34) + dot('#ac514e', 0, 0, 29) +
  shape(white, 'M-29-9H29V9H-29ZM-24 42H24V111H-24Z') +
  repeat(7, i => pen(blue, 'M-16 ' + (52 + i * 8) + 'h12m4 0h16', 2));
const topFloor = shape(blue, 'M0 155H251V270H0Z') + pen(black, 'M0 108H251V159H0', 6) +
  repeat(15, i => pen(black, 'M' + i * 17 + ' 108v48', 3)) +
  repeat(5, i => shape(i === 2 ? peach : black, 'M' + (i * 48 + 10) + ' 179h37v59h-37Z'));
const silhouette = dot(black, 0, -56, 8) + shape(black, 'M-4-51Q-12-40-8-27L-12 0H-6L0-24 4 0H10L8-39Q5-52-4-51');
const wingedInsect = shape(black, 'M0-4Q-56-75-93-49Q-68-8-38 5Q-71 19-37 56Q-14 47 0 15Q14 47 37 56Q71 19 38 5Q68-8 93-49Q56-75 0-4Z') +
  pen(gold, 'M0 31V-13L-12-32M0-13L11-32M-44-14-16-4M44-14 16-4M0 4-33 39M0 4 33 39', 2) +
  dot(peach, -53, -28, 7) + dot(peach, 53, -28, 7) + dot(rose, -33, 20, 4) + dot(rose, 33, 20, 4);

const palettes = {
  velvet: ['#2e2440', '#c06451'], evening: ['#2c4767', '#d08869'], frost: ['#5b8eaa', '#c6e2d3'],
  noon: ['#1268ae', '#95dce4'], rain: ['#344866', '#8cb9bd'], deep: ['#1a274c', '#625982'],
  dawn: ['#50567f', '#ecb48e'], lagoon: ['#74cccb', '#164363'], forest: ['#285858', '#8bb177'],
  honey: ['#ba4a36', '#ffcf85'], print: ['#93614f', '#d2af76'], jade: ['#16344c', '#438078'],
};
type Plate = readonly [caption: string, tint: keyof typeof palettes, paint: () => string];

const theatre: Plate[] = [
  // 01 一人きりロックショー · opening show, solo guitar on stage as emblem
  ['Solo', 'velvet', () => curtains + glaze(shape(white, 'M203 0 83 228H284L227 0Z')) +
    dot(gold, 181, 232, 94, 14) + at(165, 135,
      shape(black, 'M-19-18Q-38 0-39-23Q-52 6-35 31Q-76 96-7 96Q62 93 31 32Q55 2 24-31Q30 1 12-15ZM-9-23V-86H-14V-114H11V-86H6V12Z') +
      shape(white, 'M-11-3Q-48 4-14 32L24 70Q41 35 16 24Z') + pen(peach, 'M-5-102V64M0-102V64M5-102V64') +
      pen(rose, 'M-20 21H16M-20 34H16M-20 64H16', 5), .96, 14)],
  // 02 スロイド · opening sky, sheep clouds
  ['Clouds', 'noon', () => repeat(6, i => at(i * 81 - 18, 68 + (i * 31 % 84),
    dot('#c1e0db', 0, 8, 55, 13) + dot(white, -21, 0, 28, 16) +
    dot(white, 0, -6, 27, 24) + dot(white, 22, 0, 19, 13), .65 + i % 3 * .22)) +
    hills + shape(blue, 'M0 156L188 198V270H0ZM206 199L360 169V270H206Z') +
    pen(mint, 'M0 177L188 219M206 221L360 190', 4)],
  // 03 透明エレジー · highest storey, solitary shadow
  ['Shadow', 'jade', () => stars() + dot(white, 284, 65, 36) + glaze(city, .54) +
    topFloor + at(157, 154, silhouette, 1.15) +
    glaze(shape(black, 'M142 155H172L84 270H9Z'), .56)],
  // 04 アイラ · rotating globe
  ['Globe', 'deep', () => stars(white, 46) +
    pen(gold, 'M180 199V240M125 241H235', 9) +
    at(180, 116, pen(peach, 'M0-96A96 96 0 0 0 0 96M0-102V102', 4) +
      dot('#2687a0', 0, 0, 82) + shape(mint, 'M-62-45L-19-66 19-53 24-28 2-20 1-5-14 1-15 32-39 16-49-13ZM20 8L53 2 59 20 38 52 26 73 13 34Z') +
      glaze(pen(white, 'M-82 0H82M-68-45H68M-68 45H68M0-82Q-91 0 0 82Q91 0 0-82M0-82V82', 2)), 1, 24)],
  // 05 また雨が降ったら · night umbrella and lamps
  ['Rain', 'rain', () => city + water(197, '#567085', 114) + at(171, 124, umbrella, 1.13, 9) + rain],
  // 06 七月、影法師、藍色、ロッカー · drawing paper under stage lights
  ['Indigo', 'deep', () => curtains + at(172, 144,
    shape(white, 'M-92-76H92V76H-92Z') + shape('#345177', 'M-84-67H84V67H-84Z') +
    dot(rose, 20, 13, 29) + shape(blue, 'M-84 14L-21 37 84 5V67H-84Z'), .94, -8) +
    glaze(shape(peach, 'M11 0H48L229 270H98ZM297 0H321L248 270H150Z'), .31)],
  // 07 夕立ち(inst) · track list, shower over town
  ['Downpour', 'frost', () => dot(white, 202, 78, 33) + city + rain + pen(blue, 'M0 102Q195 170 360 28M0 120Q158 188 360 42M262 27V270M236 60H289', 3)],
  // 08 背景、夏に溺れる · wind chime and bouquet
  ['Chime', 'frost', () => sky + hills + field(green) +
    repeat(8, i => at(62 + i * 33, 224 + i * 77 % 48, flower(i % 2 ? white : peach), .78 + i % 3 * .24)) +
    at(187, 83, bell, .95) + pen(blue, 'M0 2H360', 18)],
  // 09 カーテンコールが止む前に · backstage, swallow and floating fish
  ['Swallow', 'velvet', () => stars(gold) + dot(white, 188, 80, 33) + curtains +
    at(173, 125, shape(black, 'M-13 0Q-60-22-84-72Q-27-52-2-21Q14-35 28-15L40-14 25-8Q57-7 92-36Q75 6 12 8L-42 57-25 23-75 36Z') +
      shape(peach, 'M-19 10L12-10Q27 0 6 3Z'), 1, -13) +
    at(205, 199, dot(white, 0, 0, 31, 10) + shape(white, 'M-24 0L-46-12V12Z') + dot(black, 20, -2, 2), 1, -10)],
  // 10 ウミユリ海底譚 · garden of bubbles
  ['Bubbles', 'lagoon', () => glaze(shape(white, 'M11 0H78L176 270H90ZM110 0H140L302 270H216Z')) +
    repeat(22, i => at(26 + i * 67 % 321, 31 + i * 139 % 241,
      glaze(dot('#5cd0cc', 0, 0, 22)) + pen(white, 'M-15-5Q-9-19 6-15M12 13A18 18 0 0 0 15-10', 2) +
      dot(white, -8, -6, 3), .24 + (i * 13 % 19) * .08)) + field(blue)],
  // 11 ハイカラ色の · bellflowers
  ['Bellflower', 'evening', () => field(green) +
    repeat(9, i => at(i * 47 - 7, 122 + i * 63 % 117,
      pen(green, 'M0 0q-12 52 14 161', 4) +
      repeat(5, j => at(0, 0, shape(i % 2 ? '#625591' : '#a592c1', 'M0 0Q-33-16 0-49Q33-16 0 0') + pen(peach, 'M0 0V-28'), 1, j * 72)) +
      dot(white, 0, 0, 6), .7 + i % 3 * .3, i * 7 - 30))],
  // 12 夜に染まるまで · Southern Cross
  ['Southern Cross', 'deep', () => stars(white, 44) +
    pen(mint, 'M153 42L202 171M133 113L225 82', 1) +
    dot(white, 153, 42, 5) + dot(white, 202, 171, 8) + dot(gold, 133, 113, 6) +
    dot(white, 225, 82, 7) + water(192, '#3c5679', 202)],
  // 13 劇場愛歌 · spotlight and seats
  ['Spotlight', 'velvet', () => curtains +
    glaze(shape(peach, 'M103 0H132L247 211H55Z'), .45) + dot(gold, 148, 211, 98, 13) +
    repeat(2, j => at(j * 27 - 24, 198 + 39 * j, repeat(8, i => at(i * 57, i * 3,
      shape(black, 'M0 0Q24-12 49 0V71H0Z') + pen(i === 5 ? rose : '#774054', 'M3 3Q24-7 46 3', 3)))))],
  // 14 さよならワンダーノイズ · streetlights at dusk
  ['Farewell', 'evening', () => dot(gold, 211, 112, 44) + city +
    shape('#633a50', 'M0 220L360 181V270H0Z') + pen(peach, 'M0 246L360 181', 3) + posts],
];

const rails = shape(black, 'M0 270 168 142 56 270ZM306 270 179 142 360 270Z') +
  repeat(7, i => pen('#827161', `M${157 - i * 22} ${155 + i * i * 3}h${34 + 46 * i}`, 1 + i));
const coach = shape('#904143', 'M0 0h104v44H0Z') + shape(white, 'M0 31h104v4H0Z') +
  repeat(5, i => shape(gold, `M${4 + i * 20} 7h14v16h-14Z`));
const bridge = at(0, 144, repeat(4, i => at(i * 107 - 21, 0, coach)) +
  pen(black, 'M0 47H360M66 47v88M287 47v95', 9));
const letter = shape(white, 'M-110-71H110V71H-110Z') +
  pen('#bb8660', 'M-110-71L0 12 110-71M-110 71-16 1M110 71 16 1', 2) + dot(rose, 0, 7, 15);
const lights = repeat(27, i => at(i * 127 % 342, 87 + i * 173 % 170,
  glaze(dot(gold, 0, 0, 7)) + dot('#ffffaf', 0, 0, 2.7)));
const platform: Plate[] = [
  // 01 もうじき夏が終わるから · opening landmarks, shrine gate and bus stop
  ['Summer Gate', 'frost', () => sky + hills + at(129, 148, gate, 1.18) + at(290, 119, busStop, .8) + field(green) +
    repeat(9, i => at(i * 47, 229 + i * 63 % 45, flower(i % 2 ? rose : peach), .49 + i % 3 * .38))],
  // 02 無人駅 · title, empty station
  ['Empty Stop', 'rain', () => dot(white, 187, 101, 30) + hills + rails +
    shape(blue, 'M0 0H254L96 64H0ZM0 147H132L0 270Z') +
    pen(black, 'M37 10v139M71 31v117M106 39v110', 6) +
    pen(peach, 'M0 135H96M0 126H96M0 144H96', 5)],
  // 03 始発カフカ · winged insect on the window frame
  ['Window', 'dawn', () => dot(gold, 220, 78, 49) + city +
    pen(black, 'M18 0V270M344 0V270M0 209H360M73 0V209', 15) +
    shape('#a6654c', 'M0 221H360V237H0Z') + at(208, 185, wingedInsect, .37, -19)],
  // 04 ウミユリ海底譚 · underwater train
  ['Undersea', 'lagoon', () => glaze(shape(white, 'M114 0H228L100 270H0Z')) +
    at(-18, -65, bridge, 1.14, 6) + field(blue) +
    repeat(31, i => dot(mint, 15 + i * 73 % 345, 14 + i * 43 % 244, 1 + i % 4))],
  // 05 昼青 · gate in a seaside town
  ['Zenith', 'noon', () => at(46, -2, sky, 1.35) + dot(white, 53, 54, 21) +
    water(169, '#1d88ae', 55) + at(243, 143, gate, 1.45) +
    shape(blue, 'M57 270L159 220H360V270Z')],
  // 06 拝啓、夏に溺れる · cicada shell beneath umbrella
  ['Cicada', 'rain', () => hills + rain + at(185, 99, umbrella, 1.41, 2) +
    at(148, 190, dot('#845039', 0, 0, 16, 33) + dot('#623d31', 0, -25, 19, 12) +
      pen('#623d31', 'M-11-18L-24-25-37-16M11-18L24-25 37-16M-12-7L-28-3-36 9M12-7L28-3 36 9M-12 7L-25 17-30 31M12 7L25 17 30 31', 4) +
      pen(gold, 'M0-24V-3M-15 6H15M-12 15H12M-9 23H9', 2), .97, -24)],
  // 07 ヒグレギ · verdigris at dusk
  ['Twilight', 'honey', () => dot(white, 224, 113, 52) + hills + water(171, '#478876', 208) + field(black) +
    repeat(7, i => at(i * 53 - 14, 253, shape(black, 'M-3 0V-100H3V0Z') +
      dot(black, 0, -118, 24, 54), [2, 1.6, .52, .6, .22, 1.2, 1.88][i]))],
  // 08 透明エレジー · closed room and heartbeat
  ['Heartbeat', 'dawn', () => glaze(city) + shape(blue, 'M0 0H65V270H0ZM290 0H360V270H290ZM0 196H360V270H0Z') +
    pen(black, 'M0 28H360M178 0V200M62 0V200M295 0V200', 8) +
    pen(white, 'M0 228H126L139 214 151 242 164 211 179 257 191 227 209 225 226 228H360', 3)],
  // 09 夜祭前に · title, lanterns as festival emblem
  ['Lanterns', 'evening', () => hills + water(174, '#435572', 205) +
    repeat(6, i => at(i * 68 + 12, 7 + i * 4, pen(black, 'M-43 0H45M0 0V16', 3) +
      dot(i % 2 ? gold : rose, 0, 45, 24, 35) + repeat(6, j => pen('#ab433a', `M-16 ${24 + 8 * j}h32`)) +
      shape(black, 'M-10 10h20v6h-20ZM-11 74h22v6h-22Z')))],
  // 10 メリュー · umbrella at old bus stop
  ['Bus Stop', 'evening', () => dot(gold, 241, 102, 47) + hills +
    shape(blue, 'M0 218H360V270H0Z') + at(88, 84, busStop, .83) +
    at(223, 135, umbrella, .93, -16) + pen(peach, 'M0 249H360', 4)],
  // 11 着火、カウントダウン · the ten seconds in the lyrics, not a time of day
  ['Countdown', 'velvet', () => stars(peach) +
    '<text x="182" y="148" text-anchor="middle" font-family="Georgia,serif" font-size="41" letter-spacing="5" fill="#fff2ce">00:10</text>'],
  // 12 敬具 · title, formal letter
  ['Sincerely', 'print', () => pen('#835341', 'M0 51H360M0 123H360M0 205H360', 3) + at(144, 132, letter, 1, -17) +
    at(269, 133, shape(black, 'M-7-89H7V71L0 91-7 71Z') + pen(gold, 'M-7 65H7M-7-57H7', 4), 1, 31)],
  // 13 ずっと空を見ていた · gardenias on the platform
  ['Platform', 'noon', () => at(63, 22, sky) + hills + rails +
    shape(blue, 'M0 0H271L94 65H0ZM0 147H141L0 270Z') +
    pen(black, 'M50 10v139M82 31v117M113 39v110', 6) + field(green) +
    repeat(7, i => at(11 + i * 59, 211 + i * 37 % 61, flower(white), .62 + i % 3 * .35))],
  // 14 夜明けと蛍 · moon in water, fireflies from title
  ['Fireflies', 'jade', () => dot(peach, 241, 65, 29) + hills +
    water(146, '#336573', 233) + glaze(dot(peach, 241, 179, 30, 18)) +
    at(87, 209, flower(peach), 1.3, 22) + lights],
  // 15 花と水飴、最終電車 · title and gardenias
  ['Last Train', 'dawn', () => dot(gold, 78, 90, 42) + hills + bridge + field(green) +
    repeat(9, i => at(i * 43, 240 + i * 27 % 24, flower(white), .54 + i % 4 * .21))],
];

const keys = repeat(21, i => at(i * 18, 0, shape(white, 'M0 0H17V69H0Z'))) +
  repeat(20, i => [2, 6].includes(i % 7) ? '' : at(i * 18 + 13, 0, shape(black, 'M0 0H9V42H0Z')));
const sunsetBank = dot('#ffde91', 169, 142, 103) + hills + water(168, '#9c5650', 161) +
  shape(black, 'M360 180L144 224 0 244V270H360Z');
const bench = pen(blue, 'M-79-37V32M79-37V32', 9) +
  pen('#90483c', 'M-92-40H92M-92-23H92M-98 0H98', 13) + pen(gold, 'M-96-6H96', 2);
const sandal = shape('#812c4d', 'M-21 43Q-18 81 8 68Q21 62 19 41Q18 19 30-16C48-90-50-80-28-5Z') +
  shape('#d94645', 'M-17 43Q-14 72 7 62Q16 58 14 39Q12 18 24-16C38-83-40-75-23-5Z') +
  pen(peach, 'M-29-29Q-5-2 30-27M-21 13Q0-10 22 15M-19 34H17', 5);
const coachWheel = dot(black, 0, 0, 29) + dot(gold, 0, 0, 24) + dot(blue, 0, 0, 21) +
  repeat(8, i => at(0, 0, pen(gold, 'M0 0V21', 2), 1, i * 45)) + dot(peach, 0, 0, 5);
const riverGrass = shape(green, 'M0 226Q102 194 360 208V270H0Z') +
  repeat(52, i => pen(mint, 'M' + i * 7 + ' ' + (236 + i * 53 % 42) + 'l-6-12m6 12l4-8'));
const openBook = shape('#9f4b40', 'M-131-76H131V96H-131Z') +
  repeat(2, i => at(i ? 60 : -60, 0, shape(white, 'M-59-84Q0-111 59-84V87Q0 60-59 87Z') +
    repeat(9, j => pen('#a99d78', `M-44 ${j * 14 - 68}q38-18 87-1`))));
const tower = shape(blue, 'M-42 0V-133H42V0ZM-64-133 0-219 64-133Z') +
  repeat(8, i => pen('#486a77', 'M-42 ' + (i * 17 - 130) + 'h84m-' + (i % 2 ? 25 : 51) + ' 0v17'));
const petals = repeat(29, i => at(i * 47 % 372, i * 29 % 243, shape('#ffe0d2', 'M0 0Q-6-12 12-16Q12-6 0 0'), .6 + i % 4 * .14, i * 22));
const storybook: Plate[] = [
  // 01 モノローグ · SPICE, booklet over keys
  ['Monologue', 'evening', () => stars(gold, 20) + at(182, 113, openBook, .83) +
    at(0, 208, keys) + pen(rose, 'M0 204H360', 5)],
  // 02 ルラ · pumpkin carriage
  ['Pumpkin', 'jade', () => stars() + hills + field(blue) +
    at(177, 123, pen(green, 'M0-55Q-14-108 24-89T53-76', 12) +
      repeat(3, i => dot(['#d77941', '#db8845', '#e9a44f'][i], [43, -43, 0][i], 0, 50, 58)) +
      shape(blue, 'M-25 48V-7A25 25 0 0 1 25-7V48Z') + pen(gold, 'M0 42V-30M-25-4H25', 3) +
      pen(black, 'M-81 48H81', 5) + at(-59, 61, coachWheel) + at(59, 61, coachWheel))],
  // 03 三月と狼少年 · title and rockin’on, wolf motif
  ['Wolf', 'deep', () => stars() + dot(white, 182, 118, 97) + hills +
    shape(black, 'M79 270 107 134 99 44 152 86 201 82 258 38 244 115 281 270Z') +
    shape('#586481', 'M119 120 151 129 178 191 210 128 242 117 195 191 179 211 162 191Z') +
    pen(gold, 'M136 122l18 14M216 119l-17 16', 4) + dot(black, 177, 188, 14, 10)],
  // 04 歌う睡蓮 · title, water lily
  ['Water Lily', 'lagoon', () => water(44, '#276777', 234) + dot(green, 181, 184, 145, 35) +
    repeat(11, i => at(168, 173, shape(i % 2 ? peach : white, 'M0 0Q-39-51 0-101Q35-66 0 0'), 1 - i % 3 * .11, i * 15 - 75)) +
    dot(gold, 167, 160, 26, 9) + pen(mint, 'M114 226h121M142 236h59')],
  // 05 花降らし · pair of red sandals
  ['Red Sandals', 'forest', () => hills + at(117, 126, sandal, 1.13, -24) +
    at(239, 164, sandal, 1.06, 39) + petals +
    repeat(8, i => at(i * 54 - 12, 8 + i * 37 % 35, flower(peach), 1.39))],
  // 06 落花 · title, fallen blossom
  ['Fallen', 'jade', () => water(3, green, 61) +
    repeat(6, i => `<ellipse cx="163" cy="150" rx="${63 + i * 20}" ry="${28 + i * 12}" stroke="${mint}" fill="none"/>`) +
    at(154, 130, flower(rose), 2.4) + at(204, 147, flower(white), .8) + petals],
  // 07 泣いた振りをした · frog with a flower
  ['The Frog', 'lagoon', () => water(156, '#215866', 211) + dot(green, 185, 214, 146, 35) +
    at(177, 166, dot('#397660', -52, 22, 39, 20) + dot('#397660', 52, 22, 39, 20) +
      dot('#8db678', 0, -7, 71, 44) + dot('#d2cf88', 0, 6, 57, 34) +
      repeat(2, i => at(i * 73 - 36, -37, dot('#8db678', 0, 0, 22) +
        dot(white, 0, 0, 15) + dot(black, 1, -3, 9) + dot(white, 4, -5, 2))) +
      pen(blue, 'M-24 7Q0-4 24 7', 3) + pen(green, 'M0-47Q-12-86 16-100', 5) +
      shape(green, 'M-2-54Q-35-58-38-82Q-11-79-2-54Z') + at(16, -106, flower(rose), 1.48, 16))],
  // 08 白ゆき · SPICE, black-haired sleeper by the river
  ['Riverside', 'frost', () => sky + hills + water(133, '#539497', 251) + riverGrass +
    at(175, 190, bench + shape(white, 'M-46-6Q-52-34-21-31Q9-47 32-24L74-11 75-6Z') +
      dot(peach, -53, -20, 16) + shape(black, 'M-33-36Q-85-50-79-9L-93 23Q-61 15-59-15L-43-24Z'))],
  // 09 ラプンツェル · high tower and windowless room
  ['Tower', 'dawn', () => dot(white, 98, 56, 33) + hills + at(224, 240, tower) + field(black)],
  // 10 落陽 · SPICE, figure at dusk
  ['Sunset', 'honey', () => sunsetBank + at(229, 211, silhouette, 1.37) +
    pen('#9c5650', 'M217 212L132 270M236 212L206 270', 5)],
  // 11 白ゆきの独白 · SPICE, same twilight and author of fairy tales
  ['The Writer', 'evening', () => sunsetBank +
    at(164, 185, bench, .82) + at(115, 197, openBook, .23, -9) +
    at(283, 203, silhouette + shape(black, 'M-8-58Q-14-45-11-22L6-41 8-58Z'), 1.84)],
  // 12 セロ弾き群青 · title, cello
  ['Cello', 'deep', () => stars() + at(177, 137,
    shape('#a54d32', 'M0-46Q-63-44-47-8Q-27 21-57 43Q-78 97 0 98Q76 97 57 43Q27 21 47-8Q63-44 0-46') +
    shape(black, 'M-11-108H11L14 16H-14ZM-11 99-7 67H7L11 99Z') + dot('#a54d32', 0, -110, 13) +
    pen(peach, 'M-3-103V77M3-103V77M-20 36H20') + pen(black, 'M-30 6q12-8 8 15t-6 24M30 6q-12-8-8 15t6 24M0 96v33', 3) +
    pen(white, 'M-123 14 118 48', 3), 1, 12)],
  // 13 それでもいいよ。 · Gretel, lamp and picture book
  ['Lamplight', 'velvet', () =>
    at(182, 99, glaze(dot(peach, 0, 0, 95)) + glaze(dot(gold, 0, 0, 61)) +
      pen(black, 'M-24 40V-24Q-29-72 0-72Q29-72 24-24V40', 5) +
      dot(white, 0, 0, 20, 39) + shape(black, 'M-32-29L-11-53H11L32-29ZM-34 30H34V52H-34Z') +
      shape('#f28647', 'M-3 31Q-19 15 2-13Q15 15 5 31Z')) + at(178, 208, openBook, .6)],
  // 14 かぐや · moon seen through a cold window
  ['Moonwalk', 'jade', () => stars() + dot(white, 195, 109, 86) +
    glaze(dot('#cea679', 154, 83, 24) + dot('#cea679', 228, 146, 33) + dot('#cea679', 199, 169, 14)) +
    shape(blue, 'M0 0H27V270H0ZM360 0H334V270H360ZM0 217H360V270H0Z') +
    pen(black, 'M83 0V219M92 0V219M20 44H343M15 218H346', 5) + pen(mint, 'M0 227H360', 2)],
  // 15 エピローグ · SPICE, piano and the end of a film
  ['Epilogue', 'deep', () => stars(peach, 23) +
    at(159, 115, shape(black, 'M-127-64H127V64H-127Z') + shape(gold, 'M-115-48H115V48H-115Z') +
      repeat(16, i => at(-115 + i * 15, 0, shape(peach, 'M0-59H7V-53H0ZM0 52H7V58H0Z'))) +
      dot(white, 25, 0, 33) + shape('#a45041', 'M-115 4L-45 15 115-5V48H-115Z'), 1, -9) +
    at(0, 220, keys, 1.12, -5)],
];

const albums = new Map([['11', theatre], ['10', platform], ['9', storybook]]);

export function soloInscription(id: string, index: number): string {
  return albums.get(id)?.[index]?.[0] ?? '';
}

export function soloPrint(id: string, index: number, uid: string): string {
  const plate = albums.get(id)?.[index];
  if (!plate || !Number.isInteger(index) || !/^[a-zA-Z0-9_-]+$/.test(uid)) return '';
  const [, tint, paint] = plate;
  const [skyColor, horizonColor] = palettes[tint];
  return `<svg viewBox="0 0 360 270" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${uid}" x2="0" y2="1">
        <stop stop-color="${skyColor}"/><stop offset=".72" stop-color="${horizonColor}"/>
      </linearGradient>
      <filter id="${uid}-grain"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <path fill="url(#${uid})" d="M0 0h360v270H0Z"/>
    ${paint()}
    <path filter="url(#${uid}-grain)" opacity=".31" d="M0 0h360v270H0Z"/>
  </svg>`;
}
