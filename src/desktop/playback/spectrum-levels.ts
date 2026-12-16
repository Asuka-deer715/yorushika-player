// Three octaves per region: bass 31.25–250 Hz, mids 250–2000 Hz, treble 2–16 kHz.
// Rebuild only on resize or a format change. FFT bins and screen columns are NOT 1:1.
export class SpectrumLevels {
  readonly values: Float32Array;
  private readonly edges: Float32Array;
  private readonly powers: Float32Array;
  private lastTime?: number;

  constructor(readonly sampleRate: number, readonly binCount: number, count: number) {
    this.values = new Float32Array(count);
    this.powers = new Float32Array(binCount);
    this.edges = new Float32Array(count + 1);
    const hzPerBin = sampleRate / (2 * binCount);
    const top = Math.min(16000, (binCount - 1) * hzPerBin);
    for (let i = 0; i <= count; i++) {
      this.edges[i] = Math.max(1, 31.25 * (top / 31.25) ** (i / count) / hzPerBin);
    }
  }

  reset() {
    this.values.fill(0);
    this.lastTime = undefined;
  }

  update(db: Float32Array, now: number) {
    const elapsed = this.lastTime === undefined ? 1000 / 30 : Math.max(0, now - this.lastTime);
    this.lastTime = now;
    const {powers, edges, values} = this;
    // Average power, not dB or the clipped byte values used by the theme effects.
    const end = Math.ceil(edges[values.length]);
    for (let k = 1; k <= end; k++) {
      const level = db[k];
      // Gate before aggregation too: many inaudible bins must not lift the treble floor.
      powers[k] = Number.isFinite(level) && level > -78 ? 10 ** (level / 10) : 0;
    }

    for (let i = 0; i < values.length; i++) {
      const left = edges[i], right = edges[i + 1], width = right - left;
      const center = (left + right) * .5;
      let power = 0;
      if (width < 1) {
        // Narrow bass columns interpolate adjacent bins instead of repeating DC.
        const k = Math.floor(center);
        power = powers[k] + (powers[k + 1] - powers[k]) * (center - k);
      } else {
        // Weight partial edge bins. Partial bandwidth compensation keeps a narrow
        // cymbal peak visible without making wide treble bands dominate on noise.
        for (let k = Math.floor(left + .5); k < right + .5; k++) {
          const overlap = Math.min(right, k + .5) - Math.max(left, k - .5);
          power += powers[k] * overlap;
        }
        power /= Math.sqrt(width);
      }
      const hz = center * this.sampleRate / (2 * this.binCount);
      const bass = hz < 250, high = hz >= 2000;
      const floor = bass ? -70 : high ? -78 : -74;
      const target = power > 0 ? Math.min(1, Math.max(0, (10 * Math.log10(power) - floor) / 54)) : 0;
      // Time constants in ms: bass lingers, treble transients respond and decay faster.
      const time = target > values[i] ? (bass ? 42 : high ? 16 : 28) : (bass ? 155 : high ? 75 : 110);
      const value = target + (values[i] - target) * Math.exp(-elapsed / time);
      values[i] = value < .01 ? 0 : value;
    }
    return values;
  }
}
