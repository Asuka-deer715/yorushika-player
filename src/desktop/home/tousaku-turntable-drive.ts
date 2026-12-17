type OnDeck = 'idle' | 'object' | 'vinyl';

/** A visual motor only. No dependency on playback calls or on the audio clock. */
export function createTurntableDrive(
  deck: HTMLElement,
  rotors: {object: HTMLElement; vinyl: HTMLElement},
  signal: AbortSignal,
) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let kind: OnDeck = 'idle';
  let isRunning = false;
  let rotation: Animation | undefined;
  let frame = 0;
  let guard = 0;
  const startTime = 670;
  const stopRamp = () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(guard);
    frame = 0;
    guard = 0;
  };
  const dispose = () => {
    stopRamp();
    rotation?.cancel();
    rotation = undefined;
  };

  function paint(changed: boolean) {
    stopRamp();
    deck.dataset.arm = isRunning && kind !== 'idle' ? 'engaged' : 'parked';
    if (changed || kind === 'idle' || reduced.matches) dispose();
    if (kind === 'idle') { deck.dataset.drive = 'idle'; return; }
    if (reduced.matches) { deck.dataset.drive = 'reduced'; return; }
    if (!rotation) {
      rotation = rotors[kind].animate([{transform:'rotate(0deg)'}, {transform:'rotate(360deg)'}], {
        duration: kind === 'vinyl' ? 1800 : 5000,
        iterations: Infinity,
        easing: 'linear',
      });
      rotation.pause();
      rotation.currentTime = 0;
    }
    if (!isRunning) {
      rotation.pause();
      deck.dataset.drive = 'paused';
      return;
    }

    const motor = rotation;
    const start = performance.now();
    motor.updatePlaybackRate(.06);
    motor.play();
    deck.dataset.drive = 'starting';
    const cruise = () => {
      if (motor !== rotation || !isRunning || signal.aborted) return;
      stopRamp();
      motor.updatePlaybackRate(1);
      deck.dataset.drive = 'steady';
    };
    const tick = (time: number) => {
      if (motor !== rotation || !isRunning || signal.aborted) return;
      const p = Math.max(0, Math.min(1, (time - start) / startTime));
      if (p === 1) { cruise(); return; }
      // A continuous rate increase, without resetting the current rotation.
      motor.updatePlaybackRate(.06 + .94 * (p * p * (3 - 2 * p)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Electron may stop compositor callbacks when occluded.
    guard = window.setTimeout(cruise, startTime + 120);
  }

  function update(next: OnDeck, running: boolean) {
    const change = next !== kind;
    if (!change && running === isRunning) return;
    kind = next;
    isRunning = running;
    paint(change);
  }

  reduced.addEventListener('change', () => paint(true), {signal});
  signal.addEventListener('abort', dispose, {once:true});
  deck.dataset.arm = 'parked';
  deck.dataset.drive = 'idle';
  return update;
}
