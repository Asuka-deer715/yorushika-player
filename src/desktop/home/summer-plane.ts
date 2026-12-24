/** The tour can resume after a reload. The paper plane gets only the first opening. */
export function playSummerPlane(introCompleted: boolean): (() => void) | void {
  if (!window.macDesktop) return;
  try {
    if (localStorage.getItem('summer-plane-seen')) return;
    localStorage.setItem('summer-plane-seen', 'true');
    if (!introCompleted || localStorage.getItem('home-entrance-mode') === 'off') return;
  } catch { return; }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || document.hidden || document.querySelector('.intro, dialog[open], [aria-modal="true"]')) return;
  const header = document.querySelector<HTMLElement>('#page .home-top-meta, #page .tsuki-home-top');
  const title = header?.querySelector('h1');
  const date = header?.querySelector('span');
  if (!header || !title || !date) return;

  // Allow half a wing span plus a gutter on either side. Land beside the date.
  const right = date.offsetWidth + 48;
  const width = Math.min(700, header.clientWidth - title.offsetWidth - 48 - right);
  if (width < 120) return;
  const lift = Math.min(86, width * .2);
  const curve = `M0 63 C${width * .32} ${63 - lift} ${width * .64} 65 ${width} 65`;
  const flight = document.createElement('div');
  flight.className = 'home-summer-plane';
  flight.setAttribute('aria-hidden', 'true');
  flight.style.right = `${right}px`;
  flight.style.width = `${width}px`;
  flight.style.setProperty('--flight-path', `path("${curve}")`);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const trail = document.createElementNS(svg.namespaceURI, 'path');
  trail.setAttribute('d', curve);
  svg.append(trail);
  flight.append(svg);
  header.append(flight);

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const stop = () => { listeners.abort(); flight.remove(); };
  motion.addEventListener('change', stop, options);
  document.addEventListener('visibilitychange', stop, options);
  window.addEventListener('resize', stop, options);
  window.addEventListener('keydown', event => { if (event.key === 'Escape') stop(); }, options);
  return stop;
}
