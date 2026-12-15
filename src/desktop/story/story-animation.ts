// Animate the paper's contents, never the modal or the scroll position.
// Individual translate preserves the slight angle of the printed illustrations.
export function revealAtlas(layers: HTMLElement[], motion: 'enter' | 'turn') {
  if (localStorage.getItem('story-animation-skip') === 'true' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const entering = motion === 'enter';
  layers.forEach((layer, order) => {
    layer.animate([
      { opacity: entering ? 0 : 0.6, translate: entering ? '0 20px' : '0 6px' },
      { opacity: 1, translate: '0 0' },
    ], {
      duration: entering ? 500 : 160,
      delay: entering ? order * 80 : 0,
      easing: 'ease',
      fill: 'backwards',
    });
  });
}
