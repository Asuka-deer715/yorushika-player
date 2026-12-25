// Native progress samples anchor the same monotonic clock read by the scene on each frame.
const inkflowMobile = (() => {
  let sampledAt = performance.now();
  return {
    anchor() { sampledAt = performance.now(); },
    position(seconds, paused, duration) {
      if (paused) return seconds;
      const now = seconds + (performance.now() - sampledAt) / 1000;
      return duration > 0 ? Math.min(duration, now) : now;
    },
  };
})();
