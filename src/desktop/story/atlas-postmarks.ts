// Small editions outside the album sequences. Each design is a combination
// of a woodblock, its inks and a focal point. No text or catalog data in the SVG.
const inks = {
  sunset: ['#a34b4b', '#ffbf7d', '#412838', '#fff1ac'],
  amber: ['#794731', '#db9760', '#302220', '#ffe9af'],
  lilac: ['#55496f', '#e3a4a1', '#212745', '#fff6db'],
  azure: ['#2573a0', '#b9e1d9', '#123555', '#f9f6e2'],
  gold: ['#927448', '#fad88e', '#38443c', '#fff8e8'],
  night: ['#0a2336', '#44678c', '#081d2d', '#ffd394'],
  mist: ['#9ca9ae', '#e7e9d9', '#29475a', '#fcf6ee'],
  jade: ['#3b7575', '#e5da9f', '#153e41', '#ffe6ba'],
  blue: ['#162c5c', '#55a2bc', '#152949', '#fff5d1'],
} as const;

const field = 'M0 0H360V270H0Z';
const cream = '#fff6d9';
const coral = '#d8664f';
const rust = '#993c33';
const cut = (paint: string, d: string, alpha = 1) => `<path fill="${paint}" opacity="${alpha}" d="${d}"/>`;
const trace = (paint: string, d: string, w = 1, alpha = 1) =>
  `<path fill="none" stroke="${paint}" stroke-width="${w}" opacity="${alpha}" d="${d}"/>`;
const disc = (paint: string, cx: number, cy: number, r: number, alpha = 1) =>
  `<circle fill="${paint}" cx="${cx}" cy="${cy}" r="${r}" opacity="${alpha}"/>`;
const put = (x: number, y: number, angle: number, size: number, marks: string) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">${marks}</g>`;
const times = (n: number, mark: (i: number) => string) => Array.from({ length: n }, (_, i) => mark(i)).join('');

function blocks(x: number, dark: string, light: string) {
  // Keep larger subjects inside the print even at the outermost focal points.
  const center = 180 + Math.round((x - 180) * .38);
  const y = 49 + x % 58;
  const sun = () => disc(light, 360 - x, y, 21 + x % 24);
  const stars = () => times(33, i => disc(light, (13 + i * 71) % 360, (i * 53 + i * i + x) % 150, .7 + i % 5 / 3));
  const city = () => times(16, i => put(i * 24, 207 - (i * 27 + x) % 68, 0, 1,
    cut(dark, 'M0 0H25V147H0ZM5 2V-9H15V2Z') +
    trace(light, i % 3 ? 'M6 15V21M16 15V21M6 40V46M16 40V46' : 'M6 12V18M16 46V52', 3, .72)));
  const horizon = () => cut(cream, 'M-3 133 128 117 169 121 355 97 197 129ZM50 69 242 78 351 69 212 82Z', .56);
  const glow = () => disc(light, x, 76, 61, .1) + disc(light, x, 76, 39, .16) + disc(light, x, 76, 20, .8);
  const paper = () => put(x, 99, x % 34 - 12, 1, cut(cream, 'M-91-17 104-50-31 56-40 16Z') +
    cut('#93b4bd', 'M-39 17 100-49-22 22-31 56Z') + cut('#42667b', 'M-31 56-22 22 2 30Z'));
  const stems = () => times(6, i => put(25 + i * 63, 288, i * 19 % 37 - 21, .44 + (x + i * 43) % 84 / 115,
    trace(dark, 'M0 0Q-20-73 0-156', 4) +
    cut(dark, 'M-9-77Q-26-127-69-130Q-66-89-9-77M-6-51Q21-67 43-105Q-9-97-6-51') +
    put(0, -151, i * 42, 1, times(5, j => put(0, 0, j * 72, 1, cut(i % 2 ? light : cream, 'M0 0Q-22-33-8-34Q16-39 0 0'))) +
      disc(i % 3 ? coral : dark, 0, 0, 6))));
  const desk = () => cut(dark, 'M0 145H360V270H0Z') +
    times(9, i => trace(light, `M0 ${148 + 15 * i}l360-${3 * i + 2}`, 1, .25));
  const ring = (ink: string, size: number, alpha = 1, width = 1) =>
    `<circle r="${size}" fill="none" stroke="${ink}" opacity="${alpha}" stroke-width="${width}"/>`;
  const at = (marks: string, rotation = 0, zoom = 1) => put(center, 135, rotation, zoom, marks);
  const glint = (paint: string) => cut(paint, 'M-6-6 0-29 6-6 29 0 6 6 0 29-6 6-29 0Z');
  const radiance = () => put(center, 135, 0, 1,
    times(24, i => put(0, 0, 15 * i, i % 2 ? 1 : .85, cut(light, 'M-1-56 0-128 4-71Z', .36))));
  const bubbles = () => times(23, i => put((i * 53 + x) % 360, (i * 113 + x) % 270, 0, .25 + i % 6 / 5,
    disc(light, 0, 0, 15, .08) + ring(light, 15, .85, 1.5) + trace(cream, 'M-12-2Q-11-13-1-12', 2)));
  const page = (paint: string) => cut(paint, 'M0 0Q43-25 105-11V111Q46 96 0 119Z') +
    times(8, i => trace(dark, `M14 ${9 + i * 11}q40-13 78-6`, 1.4, .35));
  const novel = () => put(center, 92, -4, 1, cut(dark, 'M-115-9H115V125H-115Z') +
    `<g transform="scale(-1 1)">${page(cream)}</g>` + page(light) + cut(coral, 'M71-12L79-11V98L75 92 71 98Z'));
  const staff = () => times(5, i => trace(cream, `M-15 ${i * 11 + 100}q110-40 194-4t194-4`, 1.5, .7));
  const track = (color: string, strength: number) => times(36, i =>
    trace(color, `M${9 + i * 10} 0v${((x + i * i * strength) % 29 + 5)}`, 5, .77));
  const heart = () => at(cut(coral, 'M0 77C-139-17-55-101 0-45C55-101 139-17 0 77Z') +
    trace(light, 'M-120 0H-50L-36-6-26 18-15-45 4 37 21-12 33 0H120', 3), 0, 1.12);
  const spool = () => disc(dark, 0, 0, 65) + ring(light, 58, .4) +
    times(6, i => put(0, 0, 60 * i, 1, disc(light, 36, 0, 14))) + disc(coral, 0, 0, 6);
  const crystal = () => times(6, i => put(0, 0, i * 60, 1,
    trace(cream, 'M0 0V-74M-14-60 0-47 14-60M-15-41 0-27 15-41', 3)));
  const guitar = () => at(
    cut(dark, 'M-90-47C-49-47-57-28-31-35C-6-44 9-27 8-12V12C9 27-6 44-31 35C-57 28-49 47-90 47C-145 47-145-47-90-47Z') +
    disc(coral, -30, 0, 19) + disc(cream, -30, 0, 17) + disc(dark, -30, 0, 14) +
    cut(dark, 'M-9-10H98L110-14H143V14H110L98 10H-9Z') + trace(coral, 'M-87-15V15', 6) +
    times(12, i => trace(light, `M${i * 8} -10V10`, 1.3, .4)) +
    times(6, i => trace(cream, `M-87 ${i * 2 - 5}H130`, .73) +
      disc(light, 114 + (i % 3) * 11, i < 3 ? -15 : 15, 3)), -19 - x % 25);
  const microphone = (cx = center, cy = 105, scale = 1) => put(cx, cy, 0, scale, trace(dark, 'M0 80V176', 10) +
    trace(dark, 'M-53 0V21C-53 100 53 100 53 21V0', 8) +
    cut(dark, 'M-37-20C-37-76 37-76 37-20V15C37 71-37 71-37 15Z') +
    times(7, i => trace(light, `M-28 ${i * 10 - 35}h21m14 0h21`, 4)) + disc(coral, 0, 39, 4));
  const record = (label: string) => disc(dark, 0, 0, 91) +
    times(10, i => ring(light, 35 + i * 5.5, .28)) +
    cut(light, 'M-88-11-18-6-65-63ZM77 45 5 0 87 23Z', .28) +
    disc(label, 0, 0, 31) + disc(cream, 0, 0, 5);

  return {
    flowers: () => sun() + horizon() + stems(),
    book: () => desk() + novel(),
    infinity: () => radiance() + at(trace(dark, 'M0 0C-139-180-161 180 0 0S161 180 0 0Z', 19) +
      trace(light, 'M0 0C-139-180-161 180 0 0S161 180 0 0Z', 3) + disc(coral, 0, 0, 9), -12),
    cinema: () => cut(dark, field) +
      cut(light, 'M0 3L360 33V196L0 173Z', .19) +
      cut(cream, 'M42 24L326 42V166L42 152Z') +
      disc(coral, 235, 94, 41) +
      cut(rust, 'M42 126Q120 107 175 131T326 123V166L42 152Z') +
      put(175, 115, 3, 1, disc(dark,-26,-23,13) + disc(dark,23,-19,12) +
        cut(dark,'M-43 42L-39-4Q-28-18-17-7L-1 9L14-4Q30-14 36 3L44 42H12L15 8L0 18L-17 5L-12 42Z')) +
      times(3, row => times(8, i => put(i*56-26+row*10, 188+row*36+i*2, 2, 1,
        cut(row===1?rust:'#6c3440','M-26 45V6Q-25-12 22-5L26 2V45Z') +
        trace(coral,'M-24 20V5Q-22-11 20-4',2,.67)))) +
      cut(dark,'M0 269V248Q10 222 55 221Q90 206 129 240L170 259L165 270ZM360 270V235L312 218L268 235L220 255L216 270Z') +
      disc(dark,83,187,36) + disc(dark,287,191,30) +
      trace(light,'M55 167Q83 136 111 167M262 175Q283 150 308 175',2),
    thread: () => stars() + disc(light, 242, 63, 32) +
      cut(dark,'M0 85L100 110V202H0ZM360 94L276 121V202H360Z') +
      times(4,i=>trace(light,`M${i*22} ${110+i*5}v19M${i*22+282} ${135-i*6}v16`,8,.63)) +
      cut(dark,'M0 200L180 175L360 192V270H0Z') +
      trace(cream,'M0 216L160 177M360 218L215 177',2,.55) +
      put(154,153,4,1,disc(dark,0,-32,11) +
        cut(dark,'M-13 10L-10 48H-5L1 19L10 46H16L12 10Z') +
        cut(coral,'M-12-21H10L27 8L20 11L10-4L15 15L-16 13L-12-5L-22 9L-26 4Z')) +
      trace(coral,'M169 169C188 211 234 176 270 202S263 276 228 240S287 209 370 242',3),
    film: () => put(center, 138, x % 21 - 10, 1,
      cut(dark, 'M-261-90H261V90H-261Z') +
      times(25, i => trace(cream, `M${i * 19 - 233} -82v9m0 146v9`, 8)) +
      times(3, i => put((i - 1) * 151, 0, 0, 1, cut(light, 'M-71-62H71V62H-71Z', .75) +
        cut(dark, 'M-71 17L-34 21 71-12V62H-71Z', .55) +
        disc(i === 1 ? coral : cream, 28 - i * 24, -33 + i * 11, 29)))),
    dive: () => cut(cream, 'M40 0 176 260 120 0ZM137 0 191 193 141 0ZM157 0 309 219 205 0Z', .16) +
      bubbles() + times(5, i => put(26 + i * 73, 274, (i * 21 % 27) - 14, .5 + i % 3 / 5,
        cut(dark, 'M0 0Q-51-67-26-128Q-26-65 0-43Q27-113 71-120Q39-81 17 0Z'))),
    lemon: () => desk() + at(cut('#f1978e', 'M-63-36H63L44 91H-44Z') +
      trace(cream, 'M-70-80-46 94H46L70-80Z', 5) + trace(dark, 'M26 74 73-104H114', 6) +
      put(-52, -72, 0, .96, disc(cream, 0, 0, 50) + disc('#e9bd44', 0, 0, 45) +
        times(8, i => put(0, 0, i * 45, 1, trace(cream, 'M0 0V44', 3)))) +
      times(9, i => disc(cream, -39 + i * i * 7 % 76, i * 12 - 23, 3, .55))),
    lamp: () => city() + glow() + put(x, 75, 0, 1,
      trace(dark, 'M5 0V201M-23-23H23L18 18H-18Z', 5) +
      cut(dark, 'M-35-22 0-47 35-22ZM-20 15H20V24H-20Z') + cut(light, 'M-20-19H20L16 14H-16Z')),
    smoke: () => desk() + put(0, 67, 0, 1, novel()) +
      put(center, 161, 0, 1, cut(cream, 'M0 0C-122-115 154-96-32-208C196-96-62-85 0 0', .7) +
        trace(light, 'M0 0C-80-127 166-72-67-163', 2)),
    pen: () => desk() + at(cut(cream, 'M-81-106H81V103H-81Z') +
      times(9, i => trace(dark, `M-62 ${i * 17 - 77}h${i === 8 ? 46 : 122}`, 1, .42)) +
      put(13, 68, 31, 1, cut(dark, 'M0 0-11-21-7-157H7L11-21Z') +
        trace(coral, 'M0-22V-45M0-143V-153', 17) + trace(cream, 'M0-19V-6', 1.5)), -12),
    cake: () => desk() + at(
      cut(cream, 'M-97 7 24-54 102 1V68L-97 80Z') + cut('#b67b46', 'M-97 7 102 1V68L-97 80Z') +
      trace(cream, 'M-97 33 102 27M-97 55 102 49', 10) + trace(dark, 'M23-60Q31-98 53-103', 4) +
      disc(coral, 19, -45, 21) + disc(light, 12, -52, 4)),
    cycle: () => at(spool() + times(4, i => ring(light, 82 + i * 11, .85 - .18 * i)) +
      trace(dark, 'M0 65Q124 66 179 129', 5), x % 50 - 25, 1.1),
    orbit: () => at(
      trace(cream, 'M-9-81A82 82 0 1 0 45-69', 2.5) +
      trace(dark, 'M10-59A60 60 0 1 1-35-49', 2.5) +
      disc(cream, -9, -81, 6) + disc(dark, 10, -59, 5)),
    shadow: () => cut(dark, 'M0 0H139L281 270H0Z') +
      cut(light, 'M155 0H231L360 229V270H295Z', .81) +
      cut(coral, 'M128 0H134L275 270H269Z', .72),
    staff: () => put(0, 0, x % 9 - 3, 1, staff() + put(center - 26, 144, -8, 1,
      trace(dark, 'M0 0V-87L81-69V26', 6) +
      cut(dark, 'M0-84 81-66V-46L0-64Z') +
      `<ellipse rx="23" ry="15" fill="${dark}"/><ellipse cx="81" cy="26" rx="23" ry="15" fill="${rust}"/>`)),
    mixer: () => put(center, 136, x % 20 - 10, 1, cut(dark, 'M-154-91H154V91H-154Z') +
      times(6, i => put(-120 + 48 * i, 0, 0, 1, disc(light, 0, -63, 10) +
        trace(cream, 'M0-38V70', 2) + times(10, j => trace(light, `M8 ${j * 11 - 36}h6`, 1)) +
        put(0, i * i * 13 % 95 - 26, 0, 1, cut(i % 2 ? cream : coral, 'M-13-8H13V8H-13Z'))))),
    light: () => radiance() + at(disc(cream, 0, 0, 50) + ring(light, 68, .6, 1.5) + ring(light, 92, .4)),
    diamond: () => stars() + at(cut(cream, 'M-95-40-56-78H58L95-40 0 79Z') +
      cut(dark, 'M-95-40H95L0 79ZM-56-78-31-40 0-78 31-40 58-78Z', .68) +
      cut(light, 'M-31-40H31L0 79Z') + trace(cream, 'M-95-40-31-40 0 79 31-40H95', 3) +
      put(85, -48, 0, 1, glint(light)), -9),
    duet: () => put(0, 127, 0, 1, track(dark, 7)) +
      `<g transform="translate(0 117) scale(1 -1)">${track(light, 13)}</g>` +
      at(ring(cream, 73, .8, 2) + ring(light, 82, .3, 4)),
    piano: () => radiance() + put(201, 122, -9, 1,
      cut(dark, 'M-222-24H227V183H-222Z') +
      times(17, i => put(-213 + i * 26, 0, 0, 1, cut(cream, 'M0 0H24V149H0Z') +
        (i % 7 === 0 || i % 7 === 3 ? '' : cut(dark, 'M-9 0H7V91H-9Z'))))),
    guitar: () => staff() + guitar(),
    // Two recording years, not a suggestion that either edition was on vinyl.
    takes: () => put(0, 92, 0, 1, track(dark, 3)) +
      put(0, 164, 0, 1, track(rust, 11)) + trace(dark, 'M0 139H360', 1, .5),
    second: () => at(trace(cream, 'M-26-61V61M26-61V61', 9) +
      trace(cream, 'M-49-61H-3M3-61H49M-49 61H-3M3 61H49', 3)),
    vinyl: () => desk() + at(record(coral) + trace(light, 'M118-97 102-80 66 27 43 47', 5) +
      trace(dark, 'M118-97 102-80 66 27 43 47', 2) + trace(cream, 'M58 34 42 50', 10), -4, 1.12),
    pulse: () => heart(),
    season: () => put(103, 109, 0, 1, crystal()) + stems(),
    screen: () => desk() + at(cut(dark, 'M-127-78H127V77H-127Z') +
      cut(light, 'M-114-64H65V64H-114Z') + trace(dark, 'M-55-134 0-75 50-120M-87 70V95M87 70V95', 7) +
      disc(light, 98, -43, 13) + disc(coral, 98, -5, 13) +
      times(6, i => trace(light, `M86 ${25 + 6 * i}h22`, 2)) +
      microphone(-24, -17, .39)),
    snow: () => stars() + at(crystal(), x % 30) +
      times(9, i => put((i * i * 23 + x) % 360, i * 32, 10, .26 + i % 4 / 15, glint(cream))) +
      cut(cream, 'M0 226Q111 194 192 231T360 219V270H0Z', .86),
    vr: () => at(trace(dark, 'M-105-23C-127-135 129-135 105-23', 24) +
      cut(dark, 'M-130-30Q0-52 130-30L125 49Q120 64 94 63H32Q0 13-32 63H-93Q-125 64-127 49Z') +
      times(2, i => put(i ? 63 : -63, 7, 0, 1,
        disc(light, 0, 0, 36) + disc(dark, 0, 0, 31) + ring(light, 27, .5) +
        cut(cream, 'M-20-8Q-13-23 8-20Q-7-17-20-8Z'))) +
      trace(cream, 'M-111-30Q0-47 111-30', 2), x % 19 - 9),
    arcade: () => at(cut(dark, 'M-130-96H130V42L154 93H-154L-130 42Z') +
      cut('#2447a7', 'M-118-85H118V26H-118Z') +
      times(7, i => trace(light, `M${(i - 3) * 12} -72L${(i - 3) * 33} 26`, 1, .5)) +
      trace(cream, 'M-76 8H-43M-48-19H-25M31-45H57', 4) +
      times(16, i => trace(i % 3 ? light : coral, `M${i * 16 - 120} 51v21`, 14))),
    splash: () => cut(light, 'M0 210Q98 190 181 210T360 203V270H0Z', .55) +
      at(cut(dark, 'M0-89C-4-67-36-42-36-18A36 36 0 0 0 36-18C36-42 4-67 0-89Z') +
        trace(cream, 'M-22-6Q-35-27-7-56', 4) +
        times(4, i => `<ellipse cy="68" rx="${32 + i * 29}" ry="${5 + i * 7}" fill="none" stroke="${dark}" opacity="${1 - i * .19}"/>`) +
        times(5, i => disc(light, (i % 2 ? 1 : -1) * (35 + 7 * i), 21 - 18 * i, 7 - i))),
    star: () => stars() + radiance() + at(disc(cream, 0, 0, 28, .32) + glint(light), 0, 2.2),
    comet: () => stars() + put(x, 135, -22, 1,
      cut(light, 'M0 0 310-23 109-2ZM25 7 296 2 54 9Z') + put(0, 0, 0, 1.6, glint(cream))),
    microphone: () => radiance() + microphone(),
    parallel: () => put(center, 140, -16, 1,
      times(5, i => times(3, j => put(i * 47 - 117, j * 48 - 73, 0, 1,
        cut(dark, 'M0 0H45V46H0Z') + cut('#893d39', 'M7 7H38V39H7Z') +
        cut('#cb8862', 'M0 0H45L38 7H7V39L0 46Z')))) +
      trace(light, 'M-244-17H234M-244 15H234', 4)),
    dial: () => at(disc(dark, 0, 0, 91) + disc(light, 0, 0, 81) +
      times(12, i => put(0, 0, i * 30, 1, trace(dark, 'M0-73V-59', 3))) +
      trace(dark, 'M-29-31 0 0 49-20', 5) + disc(coral, 0, 0, 5) +
      cut(cream, 'M-81 81Q-6 68 81-7L81 81Z', .8), 12),
    cloud: () => times(4, i => put(20 + i * 88, 79 + (i * 71 % 113), -13, 1 - i * .1,
      cut(cream, 'M-110 22Q-49 18-31-16Q1-53 27-8Q58-12 60 12L157 22Z', .84))) +
      times(8, i => trace(light, `M-35 ${155 + i * 18}q227 -4 430 -136`, 1.2, .6)),
    bubbles: () => bubbles() +
      at(disc(light, 0, 0, 80, .12) + ring(cream, 80, .89, 2) +
        trace(light, 'M-66-15Q-59-63-6-68', 5) + trace(cream, 'M-56-10Q-51-44-20-53', 2) +
        trace(coral, 'M65 30Q44 71-1 72', 2)),
    // 「斜陽」より · https://diskgarage.com/digaonline/liverepo/199825
    vase: () => {
      const bloom = (dx: number, dy: number, tilt: number, scale: number) =>
        put(dx, dy, tilt, scale, times(9, i => put(0, 0, 40 * i, i % 3 ? 1 : .86,
          cut(i < 4 ? '#ffe574' : '#ecad27', 'M0 2Q-12-17-2-20Q8-24 6-12L2 1Z'))) +
          disc('#a2531c', 0, 0, 6) + disc('#ffce45', 2, -2, 3));
      const glass = 'M-15 132Q-13 144-24 153L-21 218Q0 226 21 218L24 153Q13 144 15 132Z';
      return cut(cream, 'M241 0H360V195L206 181Q247 90 241 0', .64) +
        times(4, i => put(239 + 36 * i, 0, 0, 1, cut(cream, 'M0 0Q-4 110-32 188H-8Q10 101 14 0', .46))) +
        cut(light, 'M174 0H360V76L0 214V134Z', .24) +
        trace(dark, 'M-25 205C-48 59 129 72 130 193', 13, .9) +
        cut('#955231', 'M-4 244C6 146 354 146 364 244V270H-4Z') +
        cut(light, 'M-4 240C6 144 354 144 364 240V270H-4Z', .61) +
        cut(cream, 'M0 256L242 172Q305 179 337 205L112 270H0Z', .63) +
        put(x, 0, 0, 1, cut(dark, 'M17 219L-106 270H-170L-19 214Z', .43) +
          trace(light, 'M-22 222L-141 269M-5 222L-120 269M10 222L-94 266', 3, .7) +
          trace('#454628', 'M-9 215Q24 116-57 86M7 217Q-7 144 55 78M0 214Q-21 124-7 44', 2.7) +
          cut('#515128', 'M-10 115Q-45 118-56 104Q-31 97-10 115M-11 95Q3 68 21 68Q17 84-11 95M19 122Q45 99 64 106Q51 121 19 122') +
          bloom(-57, 86, -48, .84) + bloom(-7, 44, 12, 1.08) + bloom(55, 78, 39, .93) +
          cut('#b3ddd6', glass, .27) + trace('#78553a', glass, 1.4) +
          cut('#577b73', 'M-23 164Q0 169 23 164L21 217Q0 224-21 217Z', .34) +
          times(9, i => trace(i % 2 ? dark : cream, `M${i * 5 - 20} 154l${(4 - i) * .6} 62`, 2, i % 2 ? .3 : .75)) +
          trace(cream, 'M-15 132Q0 129 15 132Q0 136-15 132M-23 164Q0 169 23 164M14 140L23 153 20 218Q1 225-19 219', 2.4));
    },
    cat: () => disc(light, center, 113, 82) +
      trace(dark, 'M0 225H360', 6) +
      put(center, 221, 0, 1.05, cut(dark, 'M-27 4Q-54-14-23-71L-32-112-9-99 14-100 35-119 28-76Q12-60 26-45Q52-7 22 5Z') +
        trace(dark, 'M21-9Q78 4 81-33Q81-56 66-48', 9) +
        trace(cream, 'M-16-85L-10-83M11-83L17-85', 2) + trace(coral, 'M-18-63H18', 5)),
    flight: () => horizon() + paper() + put(x - 45, 200, 8, .54, cut(cream, 'M-87-57H87V57H-87Z') +
      trace('#a89e7b', 'M-87-57 0 15 87-57M-87 57-21 0M87 57 21 0', 2) + disc(coral, 0, 13, 12)),
    key: () => radiance() + at(
      put(-65, 0, 0, 1, ring(light, 32, 1, 12) + ring(cream, 42)) +
      trace(light, 'M-34 0H112M94 3V28M71 3V19M50 3V28', 13) +
      trace(cream, 'M-37-4H111', 2) + put(91, -11, 0, .7, glint(cream)), -37),
    wind: () => at(cut(dark, 'M-114 61Q-39 33-21-39L8-109 18-12Q24 30 108 58Q9 96-114 61Z') +
      trace(coral, 'M-59 25Q-10 54 55 24', 10), -12) +
      times(6, i => trace(light, `M-52 ${99 + 13 * i}q112 54 222 5t235 8`, 1.5, .8)),
    brass: () => stars() + at(
      trace(light, 'M-125-21H30Q68-21 68 12T30 45H-62Q-91 45-91 22T-62-1H65', 10) +
      cut(light, 'M36-7Q97-3 118-43V45Q93 4 36 6Z') + trace(cream, 'M120-47V48M-125-33V-9', 7) +
      times(3, i => trace(cream, `M${i * 21 - 41} -42V27m-7-69h14`, 6)), -18),
    moon: () => stars() + at(cut(cream, 'M27-91A96 96 0 1 0 85 43A86 86 0 0 1 27-91Z')) +
      times(4, i => disc(i === 2 ? coral : dark, 126 + i * 36, 248, 5)),
    orbits: () => stars() + times(4, i => put(center, 135, 20 + 31 * i, 1,
      `<ellipse rx="${73 + 14 * i}" ry="${22 + i * 11}" fill="none" stroke="${light}" opacity=".72"/>` +
      disc(i === 2 ? coral : cream, 73 + 14 * i, 0, 5))) + at(disc(cream, 0, 0, 23)),
  };
}
type Design = readonly [block: keyof ReturnType<typeof blocks>, palette: keyof typeof inks, focus: number, image: string];

// Each recording carries a local plate and a vector fallback. The same song
// can have two editions with different artwork and credits.
const appendix: Record<string, readonly Design[]> = {
  'band-雲を抜け風下へ私だけ': [
    ['cloud', 'azure', 154, 'kumo.webp'], // 雲を抜け風下へ私だけ · 题名中的云与风向
  ],
  'band-あぶく': [
    ['bubbles', 'blue', 136, 'abuku.webp'], // あぶく · 曲名中的气泡
  ],
  'band-茜': [
    ['film', 'sunset', 144, 'akane.webp'], // 茜 · 电影胶片与题名的茜色
  ],
  'band-斜陽': [
    ['vase', 'amber', 184, 'shayou.webp'], // 斜陽 · 有明公演的圆桌、细纹玻璃瓶和三枝黄花
  ],
  'band-テレパス': [
    ['snow', 'blue', 138, 'telepath.webp'], // テレパス · 动画名中的雪海
  ],
  'suis-猫日': [
    ['cat', 'gold', 139, 'neko-biyori.webp'], // 猫日 · 歌曲及动画名中的猫
  ],
  'suis-紙ひこうき': [
    ['flight', 'jade', 213, 'paper-plane.webp'], // 紙ひこうき · 题名中的纸飞机与邮件
  ],
  'suis-若者のすべて': [
    ['film', 'lilac', 225, 'wakamono.webp'], // 若者のすべて · 电影放映胶片
  ],
  'suis-星めぐる詩': [
    ['star', 'night', 138, 'hoshimeguri.webp'], // 星めぐる詩 · 题名中的星与文字
  ],
  'suis-Travelers': [
    ['key', 'gold', 122, 'travelers.webp'], // Travelers · 游戏副标题中的秘密钥匙
  ],
  'suis-サンサーラ': [
    ['cycle', 'jade', 205, 'samsara.webp'], // サンサーラ · 歌名的循环意象与放映卷盘
  ],
  'suis-少年時代 (あの夏のルカ ver.)': [
    ['film', 'azure', 116, 'shounen-jidai.webp'], // 少年時代 (あの夏のルカ ver.) · 电影尾卷与日语版署名
  ],
  'nbuna-Silence feat. Sarah Furukawa': [
    ['vr', 'mist', 157, 'silence-mill.webp'], // Silence · VR 动画的观看装置
  ],
  'collab-band-shadow': [['cinema', 'sunset', 173, 'shadow.webp']],
  'collab-band-unravel': [['thread', 'night', 232, 'thread.webp']],
  'collab-band-uresansan': [
    ['second', 'azure', 112, 'uresansan.webp'], // 憂、燦々 · 第二轨的编号
  ],
  'collab-band-darma': [
    ['staff', 'sunset', 202, 'darma.webp'], // DARMA GRAND PRIX · 演唱、演奏和编曲
  ],
  'collab-n-hana-yuukei': [
    ['flowers', 'sunset', 216, 'hana-yuukei.webp'], // 花に夕景 · 题名中的花与夕光
  ],
  'collab-n-seishun': [
    ['book', 'azure', 112, 'seishun.webp'], // 青春なんていらないわ · みあ的小说
  ],
  'collab-n-eien': [
    ['infinity', 'lilac', 122, 'eien.webp'], // 永遠はきらい · 题名中的永恒
  ],
  'collab-n-unravel': [
    ['film', 'night', 224, 'unravel.webp'], // unravel (n-buna from ヨルシカ Remix Exhibition edit) · 展览影像胶片拼接
  ],
  'collab-n-ao-minasoko': [
    ['dive', 'azure', 204, 'ao-minasoko.webp'], // 青に水底 · 水底、气泡与光束
  ],
  'collab-n-koi-otosu': [
    ['lemon', 'jade', 164, 'koi-otosu.webp'], // 恋を落とす · 发行名里的粉红柠檬水
  ],
  'collab-n-gairo': [
    ['lamp', 'night', 131, 'gairo.webp'], // 街路、ライトの灯りだけ · 曲名明确写到的街灯
  ],
  'collab-n-kemuri': [
    ['smoke', 'mist', 193, 'kemuri.webp'], // 煙 · 题名中的烟从书页上升起
  ],
  'collab-n-kimi-janai': [
    ['pen', 'lilac', 202, 'kimi-janai.webp'], // 君じゃない誰かと · 填词过程
  ],
  'collab-n-cake': [
    ['cake', 'gold', 126, 'cake.webp'], // ケーキを焼く · 歌名中的蛋糕与专辑名中的新月
  ],
  'collab-n-rinne': [
    ['orbit', 'gold', 224, 'rinne.webp'], // 輪廻 · 题名中的轮回
  ],
  'collab-n-fantasic': [
    ['shadow', 'blue', 125, 'fantastic.webp'], // ファンタジック · 对谈中提到的亮光与阴影
  ],
  'collab-n-concerto': [
    ['staff', 'gold', 91, 'concerto.webp'], // 可能性のコンチェルト · 曲名中的协奏与三项制作分工
  ],
  'collab-n-ash-remix': [
    ['mixer', 'mist', 130, 'ash.webp'], // ASH feat. Vaundy (n-buna from ヨルシカ Remix) · 重混调音台
  ],
  'collab-n-hikari-are': [
    ['light', 'sunset', 211, 'hikari-are.webp'], // 光あれ · 题名里的光束
  ],
  'collab-n-instant': [
    ['staff', 'jade', 227, 'instant.webp'], // インスタント · 作词、作曲、编曲三项
  ],
  'collab-n-diamonds': [
    ['diamond', 'blue', 217, 'diamonds.webp'], // Diamonds · 英文歌名中的钻石
  ],
  'collab-n-hatsukoi': [
    ['duet', 'sunset', 229, 'hatsukoi.webp'], // 初恋 · 三方合作的音轨
  ],
  'collab-n-dinosaur': [
    ['piano', 'jade', 212, 'dinosaur.webp'], // 真夏のダイナソー · 日食なつこ的钢琴
  ],
  'collab-n-chiharu': [
    ['guitar', 'jade', 221, 'chiharu.webp'], // ちはる · 客席吉他
  ],
  'collab-n-your-trip': [
    ['guitar', 'lilac', 214, 'your-trip.webp'], // your trip · 原始木吉他样带
  ],
  'collab-n-ex-darling': [
    ['takes', 'mist', 117, 'ex-darling.webp'], // ex ダーリン · 两次录音的十年间隔
  ],
  'collab-n-kiken-remix': [
    ['vinyl', 'sunset', 151, 'kiken-remix.webp'], // キケンナアソビ (n-buna from ヨルシカ Remix) · 七寸唱片背面
  ],
  'collab-n-shinzo': [
    ['pulse', 'lilac', 224, 'shinzo.webp'], // 心臓 · 题名中的心跳与动静对比
  ],
  'collab-n-tono': [
    ['guitar', 'jade', 246, 'tono.webp'], // 遠野 · 第十轨客席吉他
  ],
  'collab-n-haru-no-yume': [
    ['season', 'mist', 161, 'haru-no-yume.webp'], // 春の夢 · 片名冬与歌名春
  ],
  'collab-n-balk': [
    ['guitar', 'sunset', 216, 'balk-guitar.webp'], // B∀LK · 合作录音中的吉他
  ],
  'collab-n-hello': [
    ['screen', 'blue', 212, 'hello.webp'], // ハローハロー · 电视节目片尾
    ['staff', 'sunset', 91, 'mata-ashita.webp'], // また明日 · 第二轨与第四轨伴奏版
  ],
  'collab-n-star-night-snow': [
    ['snow', 'lilac', 141, 'star-night-snow.webp'], // スターナイトスノウ · 题名中的星与雪
  ],
  'collab-n-natsu-no-kyokai': [
    ['vr', 'gold', 88, 'natsu-no-kyokai.webp'], // 夏の境界 · VR 头显
  ],
  'collab-n-gunjou': [
    ['arcade', 'blue', 241, 'gunjou.webp'], // その群青が愛しかったようだった · 街机与群青色
  ],
  'collab-n-suisogaku': [
    ['splash', 'jade', 75, 'suisogaku.webp'], // 水奏楽 · 向上弹起的水花
  ],
  'collab-n-ポップス': [
    ['mixer', 'azure', 187, 'pops.webp'], // ポップス · 制作人与合写旋律
  ],
  'collab-n-Silence feat. Sarah Furukawa': [
    ['vr', 'jade', 179, 'silence-fire.webp'], // Silence · VR 动画的观看装置
  ],
  'collab-s-tomoshiboshi': [
    ['star', 'lilac', 231, 'tomoshiboshi.webp'], // 灯星 · 电影名中的星
    ['comet', 'night', 91, 'starlight.webp'], // スターライト · 曲名中的星光，长版延伸光尾
    ['light', 'sunset', 178, 'summer-light.webp'], // この夏の光 · 歌名中的夏日光束
  ],
  'collab-s-romance': [
    ['pen', 'lilac', 198, 'romance.webp'], // 先日はロマンス · suis 初次作词
  ],
  'collab-s-balk': [
    ['microphone', 'lilac', 144, 'balk-voice.webp'], // B∀LK · suis 演唱
  ],
  'collab-s-last-heart': [
    ['pulse', 'sunset', 175, 'last-heart.webp'], // 最後の心臓 · 歌名中的最后一颗心脏
  ],
  'collab-s-melt': [
    ['microphone', 'mist', 179, 'melt.webp'], // melt (with suis from ヨルシカ) · 录音室话筒
  ],
  'collab-s-heikousen': [
    ['parallel', 'blue', 171, 'heikousen.webp'], // 平行線 · 题名的平行线与巧克力方格
  ],
  'collab-s-toki': [
    ['dial', 'gold', 215, 'toki.webp'], // 時をめくる指 · 题名中的时间与翻页
  ],
  'collab-s-suiseibiyori': [
    ['comet', 'azure', 187, 'suiseibiyori.webp'], // 彗星日和 · 曲名中的彗星与游戏的星球
  ],
  'collab-s-風のアンセム': [
    ['wind', 'gold', 184, 'kaze.webp'], // 風のアンセム · 曲名中的风与作品题名的尖帽
  ],
  'collab-s-Synchrome': [
    ['duet', 'blue', 213, 'synchrome.webp'], // Synchrome · 两位歌手与专辑名里的蓝
  ],
  'collab-s-ソウルズ': [
    ['brass', 'blue', 165, 'souls.webp'], // ソウルズ · 客席管乐与航行主题
  ],
  'collab-s-vous': [
    ['duet', 'lilac', 113, 'vous.webp'], // vous · 双女声与交叠音轨
  ],
  'collab-s-ナイトルーティーン': [
    ['moon', 'night', 198, 'night-routine.webp'], // ナイトルーティーン · 题名的夜与四轨中的第三轨
  ],
  'collab-s-宇宙の季節': [
    ['orbits', 'night', 206, 'uchuu.webp'], // 宇宙の季節 · 题名里的宇宙与两位客席
  ],
};

export function postmarkFile(id: string, index: number) {
  return Object.hasOwn(appendix, id) ? appendix[id][index]?.[3] : undefined;
}

export function postmarkPrint(id: string, index: number, uid: string): string {
  if (!Object.hasOwn(appendix, id) || !Number.isInteger(index) || !/^[A-Za-z0-9_-]+$/.test(uid)) return '';
  const design = appendix[id][index];
  if (!design) return '';
  const [block, colors, focus] = design;
  const [sky, horizon, shadow, highlight] = inks[colors];
  return `<svg viewBox="0 0 360 270" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${uid}" x2="0" y2="1">
        <stop stop-color="${sky}"/><stop offset=".8" stop-color="${horizon}"/>
      </linearGradient>
      <filter id="${uid}-grain"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <path fill="url(#${uid})" d="${field}"/>
    ${blocks(focus, shadow, highlight)[block]()}
    <path filter="url(#${uid}-grain)" opacity=".31" d="${field}"/>
  </svg>`;
}
