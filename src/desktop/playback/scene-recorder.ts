import type { Player } from './player.js';
import { t, traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type {} from '../../shared/scene-recorder.js';
import { visualCopy as copy } from './inkflow-visual-settings.js';
import { beginNativeCapture, findNativeRecordingStage, nativeRecordingSize, recordingSource } from './native-scene-recording.js';

export type RecordingResolution = '720p' | '1080p' | '1440p';
export type RecordingFps = 30 | 60;

export interface RecordingPreset {
  resolution: RecordingResolution;
  fps: RecordingFps;
}

const PRESET_STORAGE_KEY = 'scene-recorder-preset';
const RECORDING_LIMIT_BYTES = 550 * 1024 * 1024;

const RESOLUTION_META: Record<RecordingResolution, { label: string; height: number; bps: number }> = {
  '720p': { label: '720p 高清', height: 720, bps: 8_000_000 },
  '1080p': { label: '1080p 全高清', height: 1080, bps: 14_000_000 },
  '1440p': { label: '2K 超清', height: 1440, bps: 22_000_000 },
};

/** 向下取偶数，确保 H.264 yuv420p 编码器与各播放器完全兼容。 */
function toEven(value: number): number {
  const n = Math.max(2, Math.round(value));
  return n % 2 === 0 ? n : n - 1;
}

function loadPreset(): RecordingPreset {
  try {
    const raw = JSON.parse(localStorage.getItem(PRESET_STORAGE_KEY) || '{}') as Partial<RecordingPreset>;
    const resolution: RecordingResolution =
      raw.resolution === '720p' || raw.resolution === '1080p' || raw.resolution === '1440p' ? raw.resolution : '1080p';
    const fps: RecordingFps = raw.fps === 30 || raw.fps === 60 ? raw.fps : 60;
    return { resolution, fps };
  } catch {
    return { resolution: '1080p', fps: 60 };
  }
}

function savePreset(preset: RecordingPreset): void {
  try {
    localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(preset));
  } catch {
    /* 忽略本地存储异常 */
  }
}

/** 识别当前最顶层的沉浸舞台区域（只录舞台，不录播放器外壳与底部播放栏）。 */
function resolveStageElement(): HTMLElement {
  const selectors = [
    '.inkflow-scene',
    '.film-scene',
    '.train-scene',
    '.tsuki-scene',
    '.fire451-scene',
    '.listening',
    'main',
  ];
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el && el.offsetWidth > 80 && el.offsetHeight > 80) return el;
  }
  return document.body;
}

/**
 * 沉浸主题视频录制控制器（纯净舞台区域裁剪 + 无鼠标 WebContents 采集 + 纯净歌曲原声合流）：
 * - 通过 Electron WebFrameMain 内部渲染流采集，天然不包含系统鼠标指针与窗口外框；
 * - 实时按舞台元素矩形精准裁剪并输出用户选择的 720p / 1080p / 2K 高画质视频；
 * - 录制期间自动隐藏舞台内控件，仅在顶部正中红框外显示无胶囊系统字体「录制中」状态。
 */
export class SceneRecorder {
  private phase: 'idle' | 'starting' | 'recording' | 'stopping' = 'idle';
  private cancelled = false;
  private recorder: MediaRecorder | null = null;
  private rawVideoStream: MediaStream | null = null;
  private canvasStream: MediaStream | null = null;
  private audioStream: MediaStream | null = null;
  private sourceVideo: HTMLVideoElement | null = null;
  private cropCanvas: HTMLCanvasElement | null = null;
  private drawRaf = 0;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private timer = 0;
  private fullSongMode = false;
  private endTimeout = 0;
  private statusEl: HTMLElement | null = null;
  private dialogEl: HTMLDialogElement | null = null;
  private onEndedRef: (() => void) | null = null;
  private nativeCapture: ReturnType<typeof beginNativeCapture> = null;

  constructor(
    private player: Player,
    private notify: (message: string, duration?: number) => void,
  ) {}

  get active(): boolean {
    return this.phase !== 'idle';
  }

  /** 录制前弹出轻巧的清晰度与帧率配置弹窗，确认后再正式开录。 */
  openSetup(defaultFullSong = false): void {
    if (this.active) {
      this.stop();
      return;
    }
    if (!window.sceneRecorder) {
      this.notify(uiTextTW('当前环境不支持录制导出，请重启播放器后重试。'), 2600);
      return;
    }
    if (!this.player.current) {
      this.notify(uiTextTW('请先播放一首歌曲，再开始录制。'), 2200);
      return;
    }
    const nativeStage = findNativeRecordingStage() ?? null;
    const source = nativeStage && recordingSource(nativeStage);
    const nativeSize = source && nativeRecordingSize(source.size);
    if (nativeStage && !nativeSize) {
      this.notify(copy('请先添加并载入图片或视频，再录制原画幅。','画像または動画の読み込み後に録画できます。','Load an image or video before recording.'), 2800);
      return;
    }

    this.dialogEl?.remove();
    const preset = loadPreset();
    let modeFull = defaultFullSong;

    const dialog = document.createElement('dialog');
    dialog.className = 'scene-recorder-dialog';
    dialog.innerHTML = `
      <form method="dialog" class="scene-recorder-form">
        <h3>${uiTextTW('录制设置')}</h3>
        <p class="scene-recorder-hint">${nativeSize
          ? copy('仅录制原画幅、题字与歌曲原声；清晰度受预览采样限制。按 Esc 停止。','原画角、題字、曲の音声だけを録画します。画質はプレビューの描画に準じます。Escで停止。','Only the source framing, lettering, and song audio are recorded. Detail depends on the rendered preview. Esc stops recording.')
          : uiTextTW('仅录制当前主题舞台区域与歌曲纯净原声，不包含播放器外框与鼠标指针。')}</p>
        <div class="scene-recorder-field">
          <span>${uiTextTW('录制模式')}</span>
          <div class="scene-recorder-seg" data-group="mode">
            <button type="button" data-value="clip">${uiTextTW('录制当前片段')}</button>
            <button type="button" data-value="full">${uiTextTW('从头录制整首')}</button>
          </div>
        </div>
        ${nativeSize ? `<div class="scene-recorder-field"><span>${copy('输出尺寸','出力サイズ','Output dimensions')}</span><strong>${nativeSize.width} × ${nativeSize.height}${nativeSize.scaled ? ' · '+copy('超大素材等比缩减','大きい素材は同比率で縮小','Proportionally reduced') : ''}</strong></div>` : `
        <div class="scene-recorder-field">
          <span>${uiTextTW('输出清晰度')}</span>
          <div class="scene-recorder-seg" data-group="resolution">
            <button type="button" data-value="720p">720p</button>
            <button type="button" data-value="1080p">1080p</button>
            <button type="button" data-value="1440p">2K</button>
          </div>
        </div>
        `}
        <div class="scene-recorder-field">
          <span>${uiTextTW('帧率')}</span>
          <div class="scene-recorder-seg" data-group="fps">
            <button type="button" data-value="30">30 fps</button>
            <button type="button" data-value="60">60 fps</button>
          </div>
        </div>
        <div class="scene-recorder-actions">
          <button type="button" class="quiet" data-action="cancel">${uiTextTW('取消')}</button>
          <button type="button" class="primary" data-action="start">${uiTextTW('开始录制')}</button>
        </div>
      </form>
    `;

    const syncButtons = () => {
      dialog.querySelectorAll<HTMLButtonElement>('[data-group="mode"] button').forEach(btn => {
        btn.setAttribute('aria-pressed', String((btn.dataset.value === 'full') === modeFull));
      });
      dialog.querySelectorAll<HTMLButtonElement>('[data-group="resolution"] button').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.dataset.value === preset.resolution));
      });
      dialog.querySelectorAll<HTMLButtonElement>('[data-group="fps"] button').forEach(btn => {
        btn.setAttribute('aria-pressed', String(Number(btn.dataset.value) === preset.fps));
      });
    };

    dialog.querySelectorAll<HTMLButtonElement>('[data-group="mode"] button').forEach(btn => {
      btn.onclick = () => {
        modeFull = btn.dataset.value === 'full';
        syncButtons();
      };
    });
    dialog.querySelectorAll<HTMLButtonElement>('[data-group="resolution"] button').forEach(btn => {
      btn.onclick = () => {
        preset.resolution = btn.dataset.value as RecordingResolution;
        syncButtons();
      };
    });
    dialog.querySelectorAll<HTMLButtonElement>('[data-group="fps"] button').forEach(btn => {
      btn.onclick = () => {
        preset.fps = Number(btn.dataset.value) === 30 ? 30 : 60;
        syncButtons();
      };
    });

    const closeDialog = () => {
      dialog.close();
      dialog.remove();
      if (this.dialogEl === dialog) this.dialogEl = null;
    };

    dialog.querySelector<HTMLButtonElement>('[data-action="cancel"]')!.onclick = closeDialog;
    dialog.querySelector<HTMLButtonElement>('[data-action="start"]')!.onclick = () => {
      savePreset(preset);
      closeDialog();
      void this.start(modeFull, preset, nativeStage);
    };
    dialog.addEventListener('click', e => {
      if (e.target === dialog) closeDialog();
    });
    dialog.addEventListener('cancel', e => { e.preventDefault(); closeDialog(); });

    syncButtons();
    document.body.append(dialog);
    this.dialogEl = dialog;
    dialog.showModal();
  }

  /** 开始录制当前主题舞台区域与纯净歌曲原声。 */
  async start(fullSong = false, presetOverride?: RecordingPreset, selectedStage?: HTMLElement | null): Promise<void> {
    if (this.active) {
      this.stop();
      return;
    }
    if (!window.sceneRecorder) {
      this.notify(uiTextTW('当前环境不支持录制导出，请重启播放器后重试。'), 2600);
      return;
    }
    const current = this.player.current;
    if (!current) {
      this.notify(uiTextTW('请先播放一首歌曲，再开始录制。'), 2200);
      return;
    }

    const preset = presetOverride ?? loadPreset();
    const meta = RESOLUTION_META[preset.resolution];
    this.phase = 'starting';
    this.cancelled = false;

    try {
      const nativeStage = selectedStage === undefined ? findNativeRecordingStage() : selectedStage;
      if (nativeStage) {
        const source = recordingSource(nativeStage);
        this.nativeCapture = source ? beginNativeCapture(nativeStage, source, () => this.stop()) : null;
        if (!this.nativeCapture) throw new Error(copy('素材未载入或可见区域过小。','素材がないか表示領域が小さすぎます。','Media is not ready or the visible area is too small.'));
        document.body.dataset.recording = 'true';
        document.body.dataset.recordingNative = '';
        this.mountStatus(true);
      }
      // 优先通过 WebFrameMain 内部渲染管线采集（完全不含系统鼠标指针与 OS 窗口外框）
      let rawVideoStream: MediaStream;
      try {
        rawVideoStream = await navigator.mediaDevices.getDisplayMedia({
          audio: false,
          video: {
            cursor: 'never',
            frameRate: { ideal: preset.fps, max: preset.fps },
            width: { ideal: Math.max(window.innerWidth * window.devicePixelRatio, 2560) },
            height: { ideal: Math.max(window.innerHeight * window.devicePixelRatio, 1440) },
          } as MediaTrackConstraints,
        });
      } catch (error) {
        // The source-size path must remain compositor-only; never capture an
        // OS desktop/window surface as a substitute for the media rectangle.
        if (this.nativeCapture) throw error;
        const sourceId = await window.sceneRecorder.windowSourceId();
        rawVideoStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: sourceId,
              maxFrameRate: preset.fps,
              maxWidth: 3840,
              maxHeight: 2160,
            },
          } as MediaTrackConstraints,
        });
      }

      this.rawVideoStream = rawVideoStream;
      if (this.nativeCapture) {
        for (const track of rawVideoStream.getVideoTracks()) {
          track.addEventListener('ended', () => {
            if (this.rawVideoStream === rawVideoStream) this.stop();
          }, { once: true });
        }
      }
      if (this.cancelled) throw new Error(t('录制已取消'));
      const sourceVideo = document.createElement('video');
      this.sourceVideo = sourceVideo;
      sourceVideo.muted = true;
      sourceVideo.playsInline = true;
      sourceVideo.srcObject = rawVideoStream;
      await sourceVideo.play();
      if (this.cancelled) throw new Error(t('录制已取消'));
      if (!sourceVideo.videoWidth || !sourceVideo.videoHeight) {
        await new Promise<void>(resolve => {
          sourceVideo.addEventListener('loadedmetadata', () => resolve(), { once: true });
          window.setTimeout(resolve, 600);
        });
      }
      if (this.cancelled) throw new Error(t('录制已取消'));

      const native = this.nativeCapture;
      if (native) {
        // Let the control-free compositor layout paint before sampling it.
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        if (this.cancelled || this.player.current?.id !== current.id || !native.unchanged()) throw new Error(t('录制已取消'));
      }
      const stageEl = nativeStage ?? resolveStageElement();
      const initialRect = native?.crop ?? stageEl.getBoundingClientRect();
      const aspect = initialRect.width > 0 && initialRect.height > 0 ? initialRect.width / initialRect.height : 16 / 9;
      const targetHeight = native?.output.height ?? toEven(meta.height);
      const targetWidth = native?.output.width ?? toEven(targetHeight * aspect);

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d', { alpha: false, desynchronized: !native });
      if (!ctx) throw new Error(t('无法创建录制画布'));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';

      // 按目标帧率严格节流并缓存舞台矩形（避免高刷屏 120/144Hz 盲拷贝与每帧 getBoundingClientRect 强制回流）
      const frameInterval = 1000 / preset.fps;
      let lastDrawAt = 0;
      let lastRectAt = 0;
      let cachedRect = initialRect;
      let captureFrame: CanvasCaptureMediaStreamTrack | undefined;
      const renderFrame = (now = performance.now()) => {
        if (!this.sourceVideo || !this.cropCanvas || this.phase === 'stopping') return;
        if (native && (!native.valid() || this.player.current?.id !== current.id)) {
          this.stop();
          return;
        }
        this.drawRaf = requestAnimationFrame(renderFrame);
        if (lastDrawAt && now - lastDrawAt < frameInterval - 1) return;
        lastDrawAt = now;
        const vw = this.sourceVideo.videoWidth;
        const vh = this.sourceVideo.videoHeight;
        const iw = window.innerWidth || 1;
        const ih = window.innerHeight || 1;
        if (vw > 0 && vh > 0) {
          if (now - lastRectAt > 450) {
            lastRectAt = now;
            if (native) {
              if (!native.unchanged()) { this.stop(); return; }
            } else {
              const activeStage = stageEl.isConnected ? stageEl : resolveStageElement();
              cachedRect = activeStage.getBoundingClientRect();
            }
          }
          const sx = Math.max(0, (cachedRect.left / iw) * vw);
          const sy = Math.max(0, (cachedRect.top / ih) * vh);
          const sw = Math.min(vw - sx, (cachedRect.width / iw) * vw);
          const sh = Math.min(vh - sy, (cachedRect.height / ih) * vh);
          if (sw > 4 && sh > 4) {
            ctx.drawImage(this.sourceVideo, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
            captureFrame?.requestFrame();
          }
        }
      };

      this.cropCanvas = canvas;
      renderFrame();

      const canvasStream = canvas.captureStream(native ? 0 : preset.fps);
      if (native) captureFrame = canvasStream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
      this.canvasStream = canvasStream;
      const media = this.player.media as HTMLMediaElement & { captureStream?: () => MediaStream };
      const audioStream = media.captureStream ? media.captureStream() : null;
      this.audioStream = audioStream;
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
      if (audioStream) tracks.push(...audioStream.getAudioTracks());
      if (!audioStream?.getAudioTracks().length) this.notify(uiTextTW('未检测到音轨，视频将没有声音。'), 3500);

      const combined = new MediaStream(tracks);
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m =>
        MediaRecorder.isTypeSupported(m),
      );
      const recorder = new MediaRecorder(combined, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: native ? Math.max(8_000_000, Math.min(24_000_000, Math.ceil(targetWidth * targetHeight * preset.fps * .105))) : meta.bps,
        audioBitsPerSecond: 256_000,
      });

      this.recorder = recorder;
      this.chunks = [];
      this.fullSongMode = fullSong;
      this.startedAt = Date.now();

      let recordedBytes = 0;
      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
          recordedBytes += e.data.size;
          if (recordedBytes >= RECORDING_LIMIT_BYTES && this.phase === 'recording') {
            this.notify(uiTextTW('录制接近大小上限，正在停止并保存。'), 3500);
            this.stop();
          }
        }
      };
      recorder.onstop = () => {
        if (this.recorder === recorder) void this.finishSave(current.name);
      };
      recorder.onerror = () => {
        if (recorder.state === 'inactive') {
          if (this.recorder !== recorder) return;
          if (this.chunks.length) void this.finishSave(current.name);
          else {
            this.resetCapture();
            this.notify(copy('录制已中断，已恢复画面。','録画を終了し、表示を復元しました。','Recording was interrupted. The view has been restored.'), 2900);
          }
        } else this.stop();
      };

      if (fullSong) {
        this.player.media.currentTime = 0;
        if (this.player.media.paused) void this.player.media.play().catch(() => {});
        this.onEndedRef = () => {
          // 留 2.2 秒余韵，便于墨流尾声大字结算完整录进视频
          this.endTimeout = window.setTimeout(() => this.stop(), 2200);
        };
        this.player.media.addEventListener('ended', this.onEndedRef, { once: true });
      } else if (this.player.media.paused) {
        void this.player.media.play().catch(() => {});
      }

      document.body.dataset.recording = 'true';
      recorder.start(500);
      this.phase = 'recording';
      this.mountStatus();
      window.dispatchEvent(new CustomEvent('scene-recorder-state', { detail: { active: true, fullSong } }));
    } catch (error) {
      const cancelled = this.cancelled;
      this.resetCapture();
      if (!cancelled) this.notify(uiTextTW('无法启动录制：') + ((error as Error)?.message || t('权限或媒体源不可用')), 3000);
    }
  }

  /** 停止当前录制并触发自动保存。 */
  stop(): void {
    if (this.phase === 'starting') { this.cancelled = true; return; }
    if (this.phase !== 'recording') return;
    if (!this.recorder || this.recorder.state === 'inactive') return;
    this.phase = 'stopping';
    clearTimeout(this.endTimeout);
    this.endTimeout = 0;
    if (this.onEndedRef) {
      this.player.media.removeEventListener('ended', this.onEndedRef);
      this.onEndedRef = null;
    }
    try {
      this.recorder.stop();
    } catch {
      this.resetCapture();
    }
  }

  private async finishSave(songName: string): Promise<void> {
    const native = !!this.nativeCapture;
    const blob = new Blob(this.chunks, { type: this.recorder?.mimeType || 'video/webm' });
    this.chunks = [];
    this.resetCapture();

    if (!blob.size) {
      if (native) this.notify(copy('没有录到可保存的画面。','保存できるフレームがありません。','No video frames were available to save.'), 3000);
      return;
    }
    if (!window.sceneRecorder) return;
    this.notify(uiTextTW('录制完成，正在导出保存视频…'), 2200);
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const res = await window.sceneRecorder.saveVideo(bytes, `${songName || 'yorushika'}-scene`);
      if (res.saved) {
        const where = res.filePath ? `：${res.filePath}` : '';
        this.notify(
          (res.format === 'mp4' ? uiTextTW('已保存 MP4 视频') : uiTextTW('已保存 WebM 视频')) + where,
          4800,
        );
      }
    } catch (error) {
      this.notify(uiTextTW('保存视频失败：') + ((error as Error)?.message || ''), 3200);
    }
  }

  private resetCapture(): void {
    const hadRecording = this.phase === 'recording' || this.phase === 'stopping';
    this.cleanupStreams();
    this.phase = 'idle';
    this.chunks = [];
    this.removeStatus();
    delete document.body.dataset.recording;
    delete document.body.dataset.recordingNative;
    if (hadRecording) window.dispatchEvent(new CustomEvent('scene-recorder-state', { detail: { active: false, fullSong: false } }));
  }

  private cleanupStreams(): void {
    cancelAnimationFrame(this.drawRaf);
    this.drawRaf = 0;
    clearInterval(this.timer);
    this.timer = 0;
    clearTimeout(this.endTimeout);
    this.endTimeout = 0;
    if (this.onEndedRef) {
      this.player.media.removeEventListener('ended', this.onEndedRef);
      this.onEndedRef = null;
    }
    this.nativeCapture?.dispose();
    this.nativeCapture = null;
    if (this.sourceVideo) {
      this.sourceVideo.pause();
      this.sourceVideo.srcObject = null;
      this.sourceVideo = null;
    }
    this.cropCanvas = null;
    this.canvasStream?.getTracks().forEach(track => track.stop());
    this.rawVideoStream?.getTracks().forEach(track => track.stop());
    this.audioStream?.getTracks().forEach(track => track.stop());
    this.canvasStream = null;
    this.rawVideoStream = null;
    this.audioStream = null;
    this.recorder = null;
  }

  /** 在正中间上方原按钮位置显示无胶囊、系统字体的「录制中」状态，点击即停止。 */
  private mountStatus(starting = false): void {
    this.removeStatus();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = this.nativeCapture ? 'scene-recorder-status--native' : 'scene-recorder-status';
    btn.title = this.nativeCapture
      ? copy(starting ? '取消录制（Esc）' : '停止并保存（Esc）', starting ? '録画をキャンセル（Esc）' : '停止して保存（Esc）', starting ? 'Cancel recording (Esc)' : 'Stop and save (Esc)')
      : uiTextTW('点击停止录制并保存视频');
    const dot = document.createElement('span');
    dot.className = 'scene-recorder-dot';
    const text = document.createElement('span');
    const updateClock = () => {
      const sec = Math.max(0, Math.floor((Date.now() - this.startedAt) / 1000));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      text.textContent = starting ? copy('取消录制（Esc）','録画をキャンセル（Esc）','Cancel recording (Esc)')
        : this.nativeCapture ? `${copy('停止录制','録画を停止','Stop recording')} ${mm}:${ss}` : `${t('录制中')} ${mm}:${ss}`;
    };
    updateClock();
    this.timer = window.setInterval(updateClock, 500);
    btn.append(dot, text);
    btn.onclick = () => this.stop();
    if (this.nativeCapture) this.nativeCapture.placeStop(btn);
    else document.body.append(btn);
    this.statusEl = btn;
  }

  private removeStatus(): void {
    this.statusEl?.remove();
    this.statusEl = null;
  }
}
