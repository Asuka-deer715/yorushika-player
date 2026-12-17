const bounds = (node: HTMLElement | undefined) => {
  if (!node?.isConnected) return;
  const box = node.getBoundingClientRect();
  if (!(box.width > 0 && box.height > 0)) return;
  const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
  const parent = node.closest<HTMLElement>('.tb-exhibits');
  if (parent) {
    const frame = parent.getBoundingClientRect();
    if (cx < frame.left || cx > frame.right || cy < frame.top || cy > frame.bottom) return;
  }
  if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) return;
  return box;
};

type Placements = {
  oldBox?: DOMRect;
  departing?: HTMLImageElement;
  landing?: HTMLImageElement;
};

export function createExhibitFlights(signal: AbortSignal) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const flights = new Map<HTMLElement, Animation[]>();
  let generation = 0;
  let settleTimer = 0;

  const stop = () => {
    generation++;
    window.clearTimeout(settleTimer);
    settleTimer = 0;
    for (const [node, animations] of flights) {
      for (const animation of animations) animation.cancel();
      node.remove();
    }
    flights.clear();
  };

  const fly = (
    thumb: HTMLElement | undefined, from: HTMLElement | undefined, to: HTMLElement | undefined,
    returning: boolean, pose?: HTMLImageElement, oldBox?: DOMRect,
  ) => {
    if (motion.matches || signal.aborted || !thumb) return;
    const measured = bounds(from);
    const a = returning && measured && oldBox ? oldBox : measured, b = bounds(to);
    const thumbImage = thumb.querySelector<HTMLImageElement>('.tb-object-image');
    if (!a || !b || !thumbImage?.naturalWidth) return;
    const proxy = thumb.cloneNode(true) as HTMLElement;
    proxy.classList.add('tb-motion-proxy');
    proxy.setAttribute('aria-hidden', 'true');
    proxy.inert = true;
    Object.assign(proxy.style,{left:`${a.left}px`,top:`${a.top}px`,width:`${a.width}px`,height:`${a.height}px`});
    let overhead: HTMLImageElement | undefined;
    if (pose?.naturalWidth) {
      overhead = pose.cloneNode() as HTMLImageElement;
      proxy.append(overhead);
    }
    // Keep the two authored scene poses independent. Alpha dissolves late in
    // flight while the flight itself matches the real projected deck height.
    const shelfArtwork = proxy.querySelector<HTMLImageElement>('.tb-object-image');
    if (overhead && shelfArtwork) {
      overhead.style.opacity = returning ? '1' : '0';
      shelfArtwork.style.opacity = returning ? '0' : '1';
    }
    document.body.append(proxy);
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    const factorX = b.width / a.width, factorY = b.height / a.height;
    const transform = (x: number, y: number, sx: number, sy: number) => `translate3d(${x}px,${y}px,0) scale(${sx},${sy})`;
    const timing: KeyframeAnimationOptions = { duration: returning ? 410 : 510, easing: 'cubic-bezier(.24,.78,.27,1)', fill: 'both' };
    const animation = proxy.animate([
      { transform: transform(0, 0, 1, 1), opacity: returning && !overhead ? .66 : 1 },
      { transform: transform(dx * .78, dy * .86, 1 + (factorX - 1) * .82, 1 + (factorY - 1) * .82), opacity: 1, offset: .82 },
      { transform: transform(dx, dy, factorX, factorY), opacity: returning || overhead ? 1 : .25 },
    ], timing);
    const parts = [animation];
    if (overhead && shelfArtwork) {
      const cues = (start: number, finish: number) => [
        {opacity:start,offset:0}, {opacity:start,offset:.43}, {opacity:finish,offset:.94}, {opacity:finish,offset:1},
      ];
      parts.push(overhead.animate(cues(returning ? 1 : 0, returning ? 0 : 1), timing),
        shelfArtwork.animate(cues(returning ? 0 : 1, returning ? 1 : 0), timing));
    }
    flights.set(proxy, parts);
    return animation.finished.catch(() => {}).finally(() => { proxy.remove(); flights.delete(proxy); });
  };

  const move = (
    leaving: HTMLElement | undefined,
    entering: HTMLElement | undefined,
    platter: HTMLElement,
    repaint: (phase: 'moving' | 'done', returning: boolean) => void,
    poses: Placements,
  ) => {
    stop();
    const token = generation;
    const outgoing = fly(leaving, platter, leaving, true, poses.departing, poses.oldBox);
    const incoming = fly(entering, entering, platter, false, poses.landing);
    if (!incoming && !outgoing) {
      repaint('done', false);
      return;
    }
    repaint('moving', Boolean(outgoing));
    const done = () => {
      if (signal.aborted || token !== generation) return;
      stop();
      repaint('done', false);
    };
    settleTimer = window.setTimeout(done, 585);
    void Promise.all([outgoing, incoming]).then(done);
  };

  signal.addEventListener('abort', stop, { once: true });
  motion.addEventListener('change', () => {
    if (motion.matches) for (const animations of flights.values()) for (const animation of animations) animation.finish();
  }, { signal });
  return { move, stop };
}
