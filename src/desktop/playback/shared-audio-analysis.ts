import type {Player} from './player.js';

export type AudioFrame = {bins: Uint8Array; energy: number; low: number; available: boolean};
type Listener = (frame: AudioFrame) => void;
// Reused until the next frame. null clears the display immediately.
type SpectrumListener = (db: Float32Array | null, sampleRate: number, now: number) => void;

export class SharedAudioAnalysis {
  private listeners = new Set<Listener>();
  private spectra = new Set<SpectrumListener>();
  private audio?: AudioContext;
  private analyser?: AnalyserNode;
  private detail?: AnalyserNode;
  private db?: Float32Array<ArrayBuffer>;
  private source?: MediaStreamAudioSourceNode;
  private stream?: MediaStream;
  private track?: MediaStreamTrack;
  private active?: HTMLMediaElement;
  private frame = 0;
  private last = 0;
  private retryAfter = 0;
  private bins = new Uint8Array(128);
  private motion = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private player: Player) {
    player.addEventListener('change', this.sync);
    for (const media of [player.audio, player.video]) media.addEventListener('playing', this.sync);
    player.addEventListener('play-session', () => {
      // Player reuses the same audio element across tracks, including online sources.
      this.retryAfter = 0;
      if (this.active || this.frame) this.clear();
    });
    document.addEventListener('visibilitychange', this.sync);
    this.motion.addEventListener('change', this.sync);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener({bins: this.bins, energy: 0, low: 0, available: false});
    this.sync();
    return () => { this.listeners.delete(listener); this.sync(); };
  }

  subscribeSpectrum(listener: SpectrumListener): () => void {
    this.spectra.add(listener);
    listener(null, 0, 0);
    if (this.source && !this.detail) this.connectSpectrum();
    this.sync();
    return () => {
      this.spectra.delete(listener);
      if (!this.spectra.size && this.detail) {
        this.source?.disconnect(this.detail);
        this.detail = undefined;
      }
      this.sync();
    };
  }

  private connectSpectrum() {
    if (!this.audio || !this.source || !this.spectra.size) return;
    // Same capture, same context. The 256-point analyser used by themes/BPM is unchanged.
    try {
      const node = this.audio.createAnalyser();
      node.fftSize = 4096;
      node.smoothingTimeConstant = 0; // Per-region envelopes live in SpectrumLevels.
      this.db ??= new Float32Array(node.frequencyBinCount);
      this.source.connect(node);
      this.detail = node;
    } catch (error) {
      console.warn('播放栏频谱不可用，播放不受影响', error);
    }
  }

  private clear() {
    cancelAnimationFrame(this.frame);
    this.frame = this.last = 0;
    this.source?.disconnect();
    this.source = this.detail = undefined;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = this.track = this.active = undefined;
    this.bins.fill(0);
    for (const listener of this.listeners) listener({bins: this.bins, energy: 0, low: 0, available: false});
    for (const listener of this.spectra) listener(null, 0, 0);
  }

  private get observing() { return this.listeners.size > 0 || this.spectra.size > 0; }

  private draw = (now: number) => {
    this.frame = 0;
    if (!this.analyser || !this.active || this.active.paused || this.active.error ||
        this.track?.readyState === 'ended' || document.hidden || this.motion.matches || !this.observing) {
      this.clear();
      return;
    }
    this.frame = requestAnimationFrame(this.draw);
    if (now - this.last < 33) return;
    this.last = now;
    if (this.listeners.size) {
      this.analyser.getByteFrequencyData(this.bins);
      let sum = 0, low = 0;
      for (let i = 1; i < 90; i++) {
        sum += this.bins[i];
        if (i < 12) low += this.bins[i];
      }
      const sample = {bins: this.bins, energy: sum / (89 * 255), low: low / (11 * 255), available: true};
      for (const listener of this.listeners) listener(sample);
    }
    if (this.detail && this.db && this.audio) {
      const available = this.audio.state === 'running' && !this.track?.muted;
      if (available) this.detail.getFloatFrequencyData(this.db);
      for (const listener of this.spectra) listener(available ? this.db : null, this.audio.sampleRate, now);
    }
  };

  private sync = () => {
    const media = this.player.current ? this.player.media : null;
    if (!this.observing || !media || media.paused || media.error || document.hidden || this.motion.matches) {
      if (this.active || this.frame) this.clear();
      return;
    }
    if (this.active === media && this.source) {
      if (this.audio?.state === 'suspended') void this.audio.resume().catch(() => {});
      if (!this.frame) this.frame = requestAnimationFrame(this.draw);
      return;
    }
    // 'play' can precede the first decoded frame. Don't start the no-track
    // backoff before HAVE_CURRENT_DATA; 'playing' retries on the same element.
    if (media.readyState < 2 || performance.now() < this.retryAfter) return;
    this.clear();
    try {
      const capture = media as HTMLMediaElement & {captureStream?: () => MediaStream};
      if (!capture.captureStream) { this.retryAfter = performance.now() + 3000; return; }
      const stream = capture.captureStream();
      const track = stream.getAudioTracks()[0];
      if (!track) {
        stream.getTracks().forEach(t => t.stop());
        this.retryAfter = performance.now() + 1000;
        return;
      }
      this.stream = stream;
      this.track = track;
      this.audio ??= new AudioContext();
      this.analyser ??= this.audio.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = .72;
      this.source = this.audio.createMediaStreamSource(stream);
      this.source.connect(this.analyser);
      this.connectSpectrum();
      this.active = media;
      void this.audio.resume().catch(() => {});
      this.frame = requestAnimationFrame(this.draw);
    } catch (error) {
      this.retryAfter = performance.now() + 3000;
      this.clear();
      console.warn('音频分析不可用，播放不受影响', error);
    }
  };
}
