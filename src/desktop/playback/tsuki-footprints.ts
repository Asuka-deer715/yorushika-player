/**
 * 「月を歩いている」主题专属底部赤脚足印进度条：
 * - 无损叠加在原生 #seek 之上，仅在 data-theme="tsuki" 时由 CSS 激活显示；
 * - 完整保留原生 range 的拖动预览、释放定位（防连续 Range 取消）与键盘无障碍操作；
 * - 切回其他主题时自动隐藏，与自定义滑块图案/进度条颜色互不干扰。
 */
export function mountTsukiFootprintSeek(seekInput: HTMLInputElement): () => void {
  const host = document.createElement('span');
  host.className = 'tsuki-seek-host';
  seekInput.before(host);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'tsuki-footprint-svg');
  svg.setAttribute('viewBox', '0 0 520 24');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');

  // 微弧月面虚点小径
  const road = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  road.setAttribute('d', 'M 8 13 Q 260 8.5 512 13');
  road.setAttribute('fill', 'none');
  road.setAttribute('stroke', 'currentColor');
  road.setAttribute('stroke-opacity', '0.16');
  road.setAttribute('stroke-width', '1');
  road.setAttribute('stroke-dasharray', '2 5');
  svg.append(road);

  const FOOT_COUNT = 22;
  const nodes: Array<{ g: SVGGElement; frac: number; baseTransform: string }> = [];

  for (let i = 0; i < FOOT_COUNT; i++) {
    const frac = i / (FOOT_COUNT - 1);
    const x = 12 + frac * 496;
    const arcY = 12.2 - Math.sin(frac * Math.PI) * 2.1;
    const isLeft = i % 2 === 0;
    const y = arcY + (isLeft ? -3.0 : 3.0);
    const angle = isLeft ? -7 : 7;
    const baseTransform = `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${angle})`;

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('transform', baseTransform);
    g.innerHTML = `<ellipse cx="-1.5" cy="0" rx="2.3" ry="1.4" fill="currentColor"/><ellipse cx="2.2" cy="0" rx="3.0" ry="1.8" fill="currentColor"/><circle cx="6.1" cy="${isLeft ? '0.68' : '-0.68'}" r="0.7" fill="currentColor"/><circle cx="5.9" cy="${isLeft ? '-0.58' : '0.58'}" r="0.5" fill="currentColor"/>`;
    svg.append(g);
    nodes.push({ g, frac, baseTransform });
  }

  host.append(svg, seekInput);

  let lastRenderedStep = -1;

  const syncFootprints = () => {
    if (document.documentElement.dataset.theme !== 'tsuki') return;
    const raw = Number(seekInput.value) || 0;
    const progress = Math.max(0, Math.min(1, raw / 1000));
    let activeIdx = 0;
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].frac <= progress + 0.005) activeIdx = i;
    }
    if (activeIdx === lastRenderedStep && raw > 0) return;
    lastRenderedStep = activeIdx;

    nodes.forEach((node, idx) => {
      if (raw <= 0 && idx === 0) {
        node.g.style.opacity = '0.45';
        node.g.setAttribute('transform', node.baseTransform);
      } else if (idx < activeIdx) {
        const age = activeIdx - idx;
        const op = Math.max(0.22, 0.84 - age * 0.036);
        node.g.style.opacity = op.toFixed(2);
        node.g.setAttribute('transform', node.baseTransform);
      } else if (idx === activeIdx) {
        node.g.style.opacity = '1';
        node.g.setAttribute('transform', `${node.baseTransform} scale(1.26)`);
      } else {
        node.g.style.opacity = '0.09';
        node.g.setAttribute('transform', node.baseTransform);
      }
    });
  };

  seekInput.addEventListener('input', syncFootprints);
  const rootObserver = new MutationObserver(() => {
    lastRenderedStep = -1;
    syncFootprints();
  });
  rootObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  syncFootprints();
  return syncFootprints;
}
