/**
 * 轻量级实时 BPM 测算器（零额外解码、本地与在线曲目通用）：
 * - 直接复用 SharedAudioAnalysis 的低频能量（底鼓/贝斯频段），计算正向能量突增（Spectral Flux）；
 * - 动态阈值捕捉鼓点峰值时间戳，折叠至人耳常见节奏区间 [70, 180] BPM 并按分桶投票取稳态值；
 * - 估算稳定后按曲目 ID 写入 localStorage 缓存（上限 200 首），下次播放第 0 秒即生效；
 * - 无鼓点散板/纯钢琴曲目自动保持舒缓默认节奏（88 BPM），绝不乱跳。
 */

const CACHE_KEY = 'yorushika-track-bpm-cache';
const MAX_CACHE_ENTRIES = 200;
const DEFAULT_BPM = 88;
const MIN_BPM = 70;
const MAX_BPM = 180;

type BpmCache = Record<string, number>;

function readCache(): BpmCache {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') as BpmCache;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCache(trackId: string, bpm: number): void {
  if (!trackId) return;
  try {
    const cache = readCache();
    cache[trackId] = Math.round(bpm);
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHE_ENTRIES) {
      for (const k of keys.slice(0, keys.length - MAX_CACHE_ENTRIES)) delete cache[k];
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* 忽略存储异常 */
  }
}

/** 将候选 BPM 通过倍速/半速折叠至 [70, 180] 区间 */
function foldBpm(raw: number): number {
  let v = raw;
  while (v > 0 && v < MIN_BPM) v *= 2;
  while (v > MAX_BPM) v /= 2;
  return v;
}

export class BpmEstimator {
  private trackId = '';
  private currentBpm = DEFAULT_BPM;
  private locked = false;
  private prevLow = 0;
  private avgFlux = 0;
  private lastPeakMs = 0;
  private peaks: number[] = [];

  get bpm(): number {
    return this.currentBpm;
  }

  /** 切歌时重置测算状态，优先命中本地缓存。 */
  setTrack(trackId: string): number {
    if (trackId === this.trackId) return this.currentBpm;
    this.trackId = trackId;
    this.prevLow = 0;
    this.avgFlux = 0;
    this.lastPeakMs = 0;
    this.peaks.length = 0;

    const cached = trackId ? readCache()[trackId] : undefined;
    if (typeof cached === 'number' && cached >= MIN_BPM && cached <= MAX_BPM) {
      this.currentBpm = cached;
      this.locked = true;
    } else {
      this.currentBpm = DEFAULT_BPM;
      this.locked = false;
    }
    return this.currentBpm;
  }

  /** 喂入一帧音频低频能量（33ms 周期），返回当前平滑 BPM。 */
  update(low: number, available: boolean, nowMs = performance.now()): number {
    if (!available || this.locked) return this.currentBpm;

    const flux = Math.max(0, low - this.prevLow);
    this.prevLow = low;
    this.avgFlux = this.avgFlux * 0.92 + flux * 0.08;

    // 动态阈值抓底鼓瞬态峰值，最小间隔 250ms（上限 240 BPM）
    if (flux > Math.max(0.025, this.avgFlux * 1.48) && nowMs - this.lastPeakMs > 250) {
      this.lastPeakMs = nowMs;
      this.peaks.push(nowMs);
      if (this.peaks.length > 18) this.peaks.shift();

      if (this.peaks.length >= 8) {
        const estimated = this.solveBpm();
        if (estimated !== null) {
          this.currentBpm += (estimated - this.currentBpm) * 0.35;
          // 攒满 16 个鼓点后认为已稳定，锁定并缓存，后续不再消耗算力
          if (this.peaks.length >= 16) {
            this.currentBpm = Math.round(this.currentBpm);
            this.locked = true;
            writeCache(this.trackId, this.currentBpm);
          }
        }
      }
    }
    return this.currentBpm;
  }

  /** 对相邻鼓点间隔做倍速折叠后，按 4 BPM 分桶投票取众数均值。 */
  private solveBpm(): number | null {
    const buckets = new Map<number, { count: number; sum: number }>();
    for (let i = 1; i < this.peaks.length; i++) {
      const dt = this.peaks[i] - this.peaks[i - 1];
      if (dt < 250 || dt > 1800) continue;
      const bpm = foldBpm(60_000 / dt);
      const bin = Math.round(bpm / 4) * 4;
      const entry = buckets.get(bin);
      if (entry) {
        entry.count++;
        entry.sum += bpm;
      } else {
        buckets.set(bin, { count: 1, sum: bpm });
      }
    }
    let best: { count: number; sum: number } | null = null;
    for (const entry of buckets.values()) {
      if (!best || entry.count > best.count) best = entry;
    }
    if (!best || best.count < 3) return null;
    return best.sum / best.count;
  }
}
