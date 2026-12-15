/** Reveal the original cards once each as they enter the horizontal viewport. */
export function animateStoryTimeline(viewport: HTMLElement, track: HTMLElement, signal: AbortSignal) {
  if (localStorage.getItem('story-animation-skip') === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const nodes = Array.from(track.querySelectorAll<HTMLElement>('.story-node'));
  track.classList.add('story-animating');
  nodes.forEach(node => node.classList.add('story-awaiting'));
  let reached = 0;
  const extendLine = () => {
    if (!track.scrollWidth) return;
    const visibleEnd = Math.min(track.scrollWidth, viewport.scrollLeft + viewport.clientWidth);
    reached = Math.max(reached, visibleEnd / track.scrollWidth);
    track.style.setProperty('--story-line-progress', String(reached));
  };
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const node = entry.target as HTMLElement;
      node.classList.remove('story-awaiting');
      node.classList.add('story-revealed');
      observer.unobserve(node);
    }
  }, { root: viewport, threshold: 0.15 });
  nodes.forEach(node => observer.observe(node));
  viewport.addEventListener('scroll', extendLine, { passive: true, signal });
  const frame = requestAnimationFrame(extendLine);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  }, { once: true });
}
