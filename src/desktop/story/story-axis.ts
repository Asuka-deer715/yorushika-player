/** Keep the current chapter under the centre of the rail, independent of page scroll. */
export function mountStoryAxis(
  viewport: HTMLElement,
  initial: number,
  select: (index: number) => void,
  signal: AbortSignal,
  activate?: () => void,
): (index: number, focus?: boolean) => void {
  const stops = Array.from(viewport.querySelectorAll<HTMLButtonElement>('.atlas-rail > .atlas-stop'));
  if (!stops.length || signal.aborted) return () => {};
  const clamp = (n: number) => Math.min(stops.length - 1, Math.max(0, Math.round(n)));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const snap = viewport.style.scrollSnapType;
  let active = Number.isFinite(initial) ? clamp(initial) : 0;
  let width = 0;
  let seeking = false;
  let wheel = 0;
  let pointer: { id: number; x: number; left: number } | undefined;
  let dragged = false;

  function centre(node: HTMLElement) {
    const box = node.getBoundingClientRect();
    return box.left + box.width / 2;
  }
  function nearest() {
    const middle = centre(viewport);
    // Album boundaries have extra paper between the two sets of prints.
    let best = active;
    let distance = Math.abs(centre(stops[active]) - middle);
    stops.forEach((stop, index) => {
      const gap = Math.abs(centre(stop) - middle);
      if (gap < distance) { best = index; distance = gap; }
    });
    return best;
  }
  function mark(index: number) {
    const changed = active !== index;
    const onRail = stops.includes(viewport.ownerDocument.activeElement as HTMLButtonElement);
    active = index;
    stops.forEach((stop, i) => {
      stop.tabIndex = i === active ? 0 : -1;
      if (i === active) stop.setAttribute('aria-current', 'step');
      else stop.removeAttribute('aria-current');
    });
    if (changed && onRail) stops[active].focus({ preventScroll: true });
    if (changed) select(active);
  }
  function align(animate: boolean) {
    if (!viewport.clientWidth) return;
    const left = viewport.scrollLeft + centre(stops[active]) - centre(viewport);
    const smooth = animate && !reduced.matches && localStorage.getItem('story-animation-skip') !== 'true';
    seeking = smooth && Math.abs(left - viewport.scrollLeft) > 1;
    viewport.scrollTo({ left, behavior: smooth ? 'smooth' : 'instant' });
  }
  function go(index: number, focus = false) {
    if (signal.aborted || !Number.isFinite(index)) return;
    window.clearTimeout(wheel);
    wheel = 0;
    viewport.style.scrollSnapType = snap;
    const next = clamp(index);
    const changed = next !== active;
    mark(next);
    if (focus) stops[active].focus({ preventScroll: true });
    align(changed);
  }

  // Native touch and horizontal trackpad scrolling snap in CSS. Commit only at
  // the end so jumping several chapters never opens the intermediate pages.
  viewport.addEventListener('scrollend', () => {
    if (!wheel && !pointer && viewport.clientWidth) {
      const next = nearest();
      // Restoring CSS snapping can emit scrollend for the previous stop
      // while a new smooth scroll is already heading to the selected one.
      if (seeking && next !== active) return;
      seeking = false;
      if (next !== active) mark(next);
    }
  }, { signal });
  viewport.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const keys: Record<string, number> = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: stops.length - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    event.stopPropagation();
    go(keys[event.key], true);
  }, { signal });
  viewport.addEventListener('click', event => {
    if (dragged && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const stop = (event.target as Element).closest<HTMLButtonElement>('.atlas-stop');
    if (stop && stops.includes(stop)) {
      if (stop === stops[active] && activate) activate();
      else go(stops.indexOf(stop), true);
    }
  }, { capture: true, signal });

  // Disable snapping during pixel-wise movement. Otherwise the browser snaps
  // each small increment straight back to the starting chapter.
  viewport.addEventListener('wheel', event => {
    if (pointer || event.ctrlKey) return;
    seeking = false;
    if (event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const max = viewport.scrollWidth - viewport.clientWidth;
    if (event.deltaY < 0 ? viewport.scrollLeft <= 0 : viewport.scrollLeft >= max) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
    viewport.style.scrollSnapType = 'none';
    viewport.scrollLeft += event.deltaY * unit;
    window.clearTimeout(wheel);
    wheel = window.setTimeout(() => {
      const index = nearest();
      const travel = centre(viewport) - centre(stops[active]);
      // One wheel notch can be shorter than half the distance between stops.
      go(index === active && Math.abs(travel) >= 16 ? active + Math.sign(travel) : index);
    }, 110);
  }, { passive: false, signal });
  viewport.addEventListener('pointerdown', event => {
    dragged = false;
    if (wheel) go(nearest());
    seeking = false;
    if (event.button === 0 && event.pointerType === 'mouse') {
      pointer = { id: event.pointerId, x: event.clientX, left: viewport.scrollLeft };
    }
  }, { signal });
  viewport.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId || !(event.buttons & 1)) return;
    const dx = event.clientX - pointer.x;
    if (!dragged) {
      if (Math.abs(dx) <= 5) return;
      dragged = true;
      viewport.setPointerCapture(pointer.id);
      viewport.classList.add('dragging');
      viewport.style.scrollSnapType = 'none';
    }
    event.preventDefault();
    viewport.scrollLeft = pointer.left - dx;
  }, { signal });
  function release(event: PointerEvent) {
    if (pointer?.id !== event.pointerId) return;
    pointer = undefined;
    viewport.classList.remove('dragging');
    if (dragged) go(nearest());
  }
  // A press near an edge can leave the rail before drag capture starts.
  viewport.addEventListener('pointerleave', event => {
    if (!dragged) release(event);
  }, { signal });
  viewport.addEventListener('pointerup', release, { signal });
  viewport.addEventListener('pointercancel', release, { signal });
  viewport.addEventListener('lostpointercapture', release, { signal });

  const observer = new ResizeObserver(() => {
    if (width === viewport.clientWidth) return;
    width = viewport.clientWidth;
    if (!pointer && !wheel) align(false);
  });
  observer.observe(viewport);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    window.clearTimeout(wheel);
    viewport.classList.remove('dragging');
    viewport.style.scrollSnapType = snap;
  }, { once: true });
  mark(active);
  align(false);
  return go;
}
