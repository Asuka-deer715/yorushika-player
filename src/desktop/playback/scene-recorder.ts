import type { Player } from './player.js';
import { t, traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type {} from '../../shared/scene-recorder.js';

/**
 * 沉浸主题视频录制控制器（窗口精准捕获 + 纯净歌曲原声合流）：
 * - 不挑主题渲染方式，墨流、电车、雨夜、春泥棒、月步、胶片、451 均可直接录制；
 * - 支持「录制片段」与「从头录制整首（曲终留余韵自动停止保存）」两种模式。
 */
export class SceneRecorder {
  private recorder: MediaRecorder | null = null;
  private videoStream: MediaStream | null = null;
  private audioStream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private timer = 0;
  private fullSongMode = false;
  private endTimeout = 0;
  private badge: HTMLElement | null = null;
  private onEndedRef: (() => void) | null = null;

  constructor(
    private player: Player,
    private notify: (message: string, duration?: number) => void,
  ) {}

  get active(): boolean {
    return this.recorder !== null && this.recorder.state !== 'inactive';
  }

  /** 开始录制当前播放器窗口画面与纯净歌曲原声。 */
  async start(fullSong = false): Promise<void> {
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

    try {
      const sourceId = await window.sceneRecorder.windowSourceId();
      const videoStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: sourceId,
            maxFrameRate: 60,
            maxWidth: 1920,
            maxHeight: 1080,
          },
        } as MediaTrackConstraints,
      });

      const media = this.player.media as HTMLMediaElement & { captureStream?: () => MediaStream };
      const audioStream = media.captureStream ? media.captureStream() : null;
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      if (audioStream) tracks.push(...audioStream.getAudioTracks());

      const combined = new MediaStream(tracks);
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m =>
        MediaRecorder.isTypeSupported(m),
      );
      const recorder = new MediaRecorder(combined, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 6_000_000,
        audioBitsPerSecond: 192_000,
      });

      this.videoStream = videoStream;
      this.audioStream = audioStream;
      this.recorder = recorder;
      this.chunks = [];
      this.fullSongMode = fullSong;
      this.startedAt = Date.now();

      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) this.chunks.push(e.data);
      };
      recorder.onstop = () => {
        void this.finishSave(current.name);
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

      recorder.start(500);
      this.mountBadge();
      window.dispatchEvent(new CustomEvent('scene-recorder-state', { detail: { active: true, fullSong } }));
      this.notify(
        fullSong
          ? uiTextTW('已开始从头录制整首，歌曲结束后将自动保存。')
          : uiTextTW('已开始录制当前画面与纯净原声，点击右上角红点即可停止并保存。'),
        2800,
      );
    } catch (error) {
      this.cleanupStreams();
      this.notify(uiTextTW('无法启动录制：') + ((error as Error)?.message || '权限或媒体源不可用'), 3000);
    }
  }

  /** 停止当前录制并触发保存对话框。 */
  stop(): void {
    if (!this.recorder || this.recorder.state === 'inactive') return;
    clearTimeout(this.endTimeout);
    this.endTimeout = 0;
    if (this.onEndedRef) {
      this.player.media.removeEventListener('ended', this.onEndedRef);
      this.onEndedRef = null;
    }
    try {
      this.recorder.stop();
    } catch {
      this.cleanupStreams();
    }
  }

  private async finishSave(songName: string): Promise<void> {
    const blob = new Blob(this.chunks, { type: this.recorder?.mimeType || 'video/webm' });
    this.chunks = [];
    this.cleanupStreams();
    this.removeBadge();
    window.dispatchEvent(new CustomEvent('scene-recorder-state', { detail: { active: false, fullSong: false } }));

    if (!blob.size || !window.sceneRecorder) return;
    this.notify(uiTextTW('录制完成，正在准备保存视频…'), 2200);
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const res = await window.sceneRecorder.saveVideo(bytes, `${songName || 'yorushika'}-scene`);
      if (res.saved) {
        const where = res.filePath ? `：${res.filePath}` : '';
        this.notify(
          (res.format === 'mp4' ? uiTextTW('已保存 MP4 视频') : uiTextTW('已保存 WebM 视频')) + where,
          4500,
        );
      }
    } catch (error) {
      this.notify(uiTextTW('保存视频失败：') + ((error as Error)?.message || ''), 3200);
    }
  }

  private cleanupStreams(): void {
    clearInterval(this.timer);
    this.timer = 0;
    clearTimeout(this.endTimeout);
    this.endTimeout = 0;
    this.videoStream?.getTracks().forEach(track => track.stop());
    this.audioStream?.getTracks().forEach(track => track.stop());
    this.videoStream = null;
    this.audioStream = null;
    this.recorder = null;
  }

  /** 录制期间在窗口角落显示极简半透明停录红点，尽量不遮挡沉浸画面。 */
  private mountBadge(): void {
    this.removeBadge();
    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'scene-recorder-pill';
    badge.title = uiTextTW('点击停止录制并保存视频');
    const dot = document.createElement('span');
    dot.className = 'scene-recorder-dot';
    const text = document.createElement('span');
    const updateClock = () => {
      const sec = Math.max(0, Math.floor((Date.now() - this.startedAt) / 1000));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      text.textContent = `${this.fullSongMode ? t('录整首') : t('录制中')} ${mm}:${ss} · ${t('停止')}`;
    };
    updateClock();
    this.timer = window.setInterval(updateClock, 500);
    badge.append(dot, text);
    badge.onclick = () => this.stop();
    document.body.append(badge);
    this.badge = badge;
  }

  private removeBadge(): void {
    this.badge?.remove();
    this.badge = null;
  }
}

/** 构造播放页顶部轻巧的「录制视频」下拉按钮（支持录制片段 / 从头录制整首）。 */
export function createRecorderMenu(recorder: SceneRecorder): HTMLElement {
  const details = document.createElement('details');
  details.className = 'scene-recorder-menu';
  const summary = document.createElement('summary');
  summary.className = 'quiet';
  summary.textContent = uiTextTW('录制视频');
  summary.title = uiTextTW('将当前主题与歌曲原声导出为视频');

  const panel = document.createElement('div');
  panel.className = 'scene-recorder-panel';

  const clipBtn = document.createElement('button');
  clipBtn.type = 'button';
  clipBtn.textContent = uiTextTW('录制当前片段');
  clipBtn.onclick = () => {
    details.open = false;
    void recorder.start(false);
  };

  const fullBtn = document.createElement('button');
  fullBtn.type = 'button';
  fullBtn.textContent = uiTextTW('从头录制整首');
  fullBtn.onclick = () => {
    details.open = false;
    void recorder.start(true);
  };

  panel.append(clipBtn, fullBtn);
  details.append(summary, panel);
  return details;
}
