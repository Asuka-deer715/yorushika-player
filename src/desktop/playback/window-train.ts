import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type { Player } from './player.js';
import type { MediaRecord } from '../../shared/library.js';
import type { SharedAudioAnalysis } from './shared-audio-analysis.js';
import { applyLyricFonts } from '../lyrics/lyric-font-settings.js';
import { applyLyricColor } from '../lyrics/lyric-color-settings.js';
import { resolveWindowMvCandidates, resolveOnlineWindowMv, followWindowMv, type WindowMvCandidate } from './window-train-mv.js';
import { mountTrainScenery, type TrainGripSlice, type TrainSceneryController } from './window-train-scenery.js';
import { mountTrainStopPhotos, type TrainStopPhotoController } from './window-train-stops.js';
import { mountHarudorobouPetal } from './harudorobou-petal.js';

let opened = false;
let preferScenery = false;

/**
 * 7 根独立吊环在 1440x900 渲染图中的精确切片与顶部挂点坐标（均位于横杆 y=11.89% 处），
 * 让每根吊环都能围绕自身挂点独立做真实的左右钟摆晃动，而不再整张图一起斜翘。
 */
const GRIP_SLICES: ReadonlyArray<TrainGripSlice> = [
  { left: 0, right: 91.0, cx: 1.0, phase: 0.0, scale: 0.92 },
  { left: 9.0, right: 75.4, cx: 16.74, phase: 0.34, scale: 1.04 },
  { left: 24.6, right: 59.6, cx: 32.5, phase: 0.71, scale: 0.96 },
  { left: 40.4, right: 43.9, cx: 48.23, phase: 1.08, scale: 1.08 },
  { left: 56.1, right: 28.2, cx: 63.96, phase: 1.44, scale: 0.94 },
  { left: 71.8, right: 12.4, cx: 79.69, phase: 1.82, scale: 1.05 },
  { left: 87.6, right: 0, cx: 95.45, phase: 2.18, scale: 0.95 },
];

/** 挂载「窗边聆听」夜行电车夏夜海面花火沉浸场景（蓝调时刻主题生效）：含音乐联动烟花物理、车厢映光、7 吊环独立摆动及窗外 MV 切换。 */
export function mountWindowTrain(
  host: HTMLElement,
  player: Player,
  records: () => MediaRecord[],
  analysis?: SharedAudioAnalysis
): () => void {
  if (document.documentElement.dataset.theme !== 'blue-hour') return () => {};
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'train-scene-toggle quiet';
  button.textContent = uiTextTW('窗边聆听');
  button.setAttribute('aria-pressed', 'false');
  host.append(button);

  let scene: HTMLElement | null = null;
  let observer: MutationObserver | null = null;
  let stopVideo: (() => void) | null = null;
  let stopPetal: (() => void) | null = null;
  let stopPhotosCtrl: TrainStopPhotoController | null = null;
  let sceneryCtrl: TrainSceneryController | null = null;
  let generation = 0;

  const close = () => {
    generation++;
    observer?.disconnect();
    observer = null;
    stopVideo?.();
    stopVideo = null;
    stopPetal?.();
    stopPetal = null;
    stopPhotosCtrl?.dispose();
    stopPhotosCtrl = null;
    sceneryCtrl?.stop();
    sceneryCtrl = null;
    scene?.remove();
    scene = null;
    button.setAttribute('aria-pressed', 'false');
    button.textContent = uiTextTW('窗边聆听');
  };

  const show = () => {
    const item = player.current;
    if (!item) return;
    const ticket = ++generation;
    scene = document.createElement('div');
    scene.className = 'train-scene';

    const stage = document.createElement('div');
    stage.className = 'train-stage';

    // 1. 窗洞透空区：裁剪至实际窗带的轻量天空 Canvas + 独立零回读 WebGL 3D 海面 Canvas + 窗外 MV 视频
    const windows = document.createElement('div');
    windows.className = 'train-windows';
    windows.setAttribute('aria-hidden', 'true');

    const canvas = document.createElement('canvas');
    canvas.className = 'train-scenery';

    const waterCanvas = document.createElement('canvas');
    waterCanvas.className = 'train-water';

    const video = document.createElement('video');
    video.className = 'train-window-mv';
    // 加载阶段不使用 hidden/display:none，避免 Chromium 因元素不可见而推迟解码首帧、loadeddata 迟迟不触发
    // 使用 auto 预加载，确保暂停状态下也能立刻解出本地 MV 首帧并触发 loadeddata
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    // 层级顺序：底层零回读 3D 海面 → 中层天空/烟花/前景电线杆与防波堤（海面区域透明）→ 顶层窗外 MV
    windows.append(waterCanvas, canvas, video);

    // 2. 正视车厢主体 + 车厢内掠过的路灯光影层 + 顶部单画布 7 根独立摆动吊环（替代 7 个全屏合成层，大幅降 GPU 负载）
    const image = document.createElement('img');
    image.src = 'assets/window-train-refined.png';
    image.alt = '';
    image.className = 'train-carriage';

    const lightSweep = document.createElement('div');
    lightSweep.className = 'train-light-sweep';
    lightSweep.setAttribute('aria-hidden', 'true');

    // 随窗外烟花爆裂同步泛起对应色温的车厢内部漫反射映光层
    const ambientGlow = document.createElement('div');
    ambientGlow.className = 'train-hanabi-glow';
    ambientGlow.setAttribute('aria-hidden', 'true');

    const gripsCanvas = document.createElement('canvas');
    gripsCanvas.className = 'train-grips-canvas';
    gripsCanvas.setAttribute('aria-hidden', 'true');

    const lyric = document.createElement('div');
    lyric.className = 'train-scene-lyric';
    lyric.setAttribute('aria-live', 'off');

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'quiet train-scene-close';
    dismiss.textContent = uiTextTW('返回播放页');
    dismiss.onclick = () => {
      opened = false;
      close();
    };

    // 左下角窗边控制组：窗外状态切换 + 手动「停靠观景 / 恢复行驶」控制 +（存在多张停靠摄影图时）切换摄影图按钮
    const controls = document.createElement('div');
    controls.className = 'train-scene-controls';

    const status = document.createElement('button');
    status.type = 'button';
    status.className = 'train-scene-status';
    status.disabled = true;
    status.textContent = uiTextTW('夜行电车 · 夏夜海面花火');

    const stopToggle = document.createElement('button');
    stopToggle.type = 'button';
    stopToggle.className = 'train-scene-status train-stop-toggle';
    stopToggle.textContent = uiTextTW('停靠观景');
    stopToggle.title = uiTextTW('让电车缓缓刹停在海滨夜站，静静赏景');

    // 电车就地歌词设置入口：点击在左下方浮出轻量面板，边看车窗歌词边实时调整字号、颜色与译/音开关
    const lyricSettingsBtn = document.createElement('button');
    lyricSettingsBtn.type = 'button';
    lyricSettingsBtn.className = 'train-scene-status train-lyric-settings-toggle';
    lyricSettingsBtn.textContent = uiTextTW('歌词设置');
    lyricSettingsBtn.setAttribute('aria-expanded', 'false');

    const lyricPopover = document.createElement('div');
    lyricPopover.className = 'train-lyric-popover';
    lyricPopover.hidden = true;
    lyricPopover.setAttribute('role', 'dialog');
    lyricPopover.setAttribute('aria-label', uiTextTW('电车歌词设置'));
    lyricPopover.onclick = e => e.stopPropagation();

    const popHead = document.createElement('div');
    popHead.className = 'train-lyric-popover-head';
    popHead.innerHTML = ("<strong>" + uiTextTW("车窗歌词设置") + "</strong>");
    const popClose = document.createElement('button');
    popClose.type = 'button';
    popClose.className = 'train-lyric-popover-close';
    popClose.textContent = '×';
    popClose.setAttribute('aria-label', uiTextTW('关闭歌词设置'));
    popHead.append(popClose);

    // 1. 译文 / 罗马音快捷开关（联动播放页歌词面板即时生效）
    const langRow = document.createElement('div');
    langRow.className = 'train-lyric-lang-row';
    const makeLangToggle = (key: 'translation' | 'romaji', label: string, shortcutTitle: string) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'train-lyric-chip';
      const sync = () => {
        const on = localStorage.getItem('lyrics-' + key) === 'true';
        btn.textContent = `${label}：${on ? uiTextTW('开') : uiTextTW('关')}`;
        btn.setAttribute('aria-pressed', String(on));
      };
      sync();
      btn.onclick = () => {
        const shortcut = host.querySelector<HTMLButtonElement>(`.lyric-shortcuts button[aria-label="${shortcutTitle}"]`);
        if (shortcut && !shortcut.disabled) {
          shortcut.click();
        } else {
          localStorage.setItem('lyrics-' + key, String(localStorage.getItem('lyrics-' + key) !== 'true'));
        }
        sync();
      };
      return { btn, sync };
    };
    const zhToggle = makeLangToggle('translation', '译文', '显示中文翻译');
    const roToggle = makeLangToggle('romaji', '罗马音', '显示罗马音');
    langRow.append(zhToggle.btn, roToggle.btn);

    // 2. 原文 / 译文 / 罗马音字号实时滑块（与全局歌词设置双向同步）
    const slidersBox = document.createElement('div');
    slidersBox.className = 'train-lyric-sliders';
    const sliderSpecs: ReadonlyArray<[string, string, number]> = [
      ['original', '原文字号', 22],
      ['translation', '译文字号', 18],
      ['romaji', '罗马音字号', 18],
    ];
    const syncSliders: Array<() => void> = [];
    for (const [key, label, base] of sliderSpecs) {
      const row = document.createElement('label');
      row.className = 'train-lyric-slider-row';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = label;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '12';
      input.max = '48';
      input.step = '1';
      const out = document.createElement('output');
      const sync = () => {
        const saved = Number(localStorage.getItem('lyric-font-' + key));
        const val = saved >= 12 && saved <= 48 ? saved : base;
        input.value = String(val);
        out.textContent = `${val}px`;
      };
      sync();
      syncSliders.push(sync);
      input.oninput = () => {
        localStorage.setItem('lyric-font-' + key, input.value);
        out.textContent = `${input.value}px`;
        applyLyricFonts();
      };
      row.append(nameSpan, input, out);
      slidersBox.append(row);
    }

    // 3. 歌词颜色取色器 + 一键恢复默认
    const colorRow = document.createElement('div');
    colorRow.className = 'train-lyric-color-row';
    const colorLabel = document.createElement('span');
    colorLabel.textContent = uiTextTW('歌词颜色');
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.setAttribute('aria-label', uiTextTW('车窗歌词颜色'));
    const colorReset = document.createElement('button');
    colorReset.type = 'button';
    colorReset.className = 'train-lyric-chip';
    colorReset.textContent = uiTextTW('默认');
    const syncColor = () => {
      const saved = localStorage.getItem('lyric-active-color');
      colorInput.value = saved && /^#[0-9a-f]{6}$/i.test(saved) ? saved : '#ffffff';
    };
    syncColor();
    colorInput.oninput = () => {
      localStorage.setItem('lyric-active-color', colorInput.value);
      applyLyricColor();
    };
    colorReset.onclick = () => {
      localStorage.removeItem('lyric-active-color');
      applyLyricColor();
      syncColor();
    };
    colorRow.append(colorLabel, colorInput, colorReset);

    lyricPopover.append(popHead, langRow, slidersBox, colorRow);

    const setPopoverOpen = (open: boolean) => {
      lyricPopover.hidden = !open;
      lyricSettingsBtn.setAttribute('aria-expanded', String(open));
      if (open) {
        zhToggle.sync();
        roToggle.sync();
        syncSliders.forEach(fn => fn());
        syncColor();
      }
    };
    lyricSettingsBtn.onclick = e => {
      e.stopPropagation();
      setPopoverOpen(Boolean(lyricPopover.hidden));
    };
    popClose.onclick = () => setPopoverOpen(false);

    const recordBtn = document.createElement('button');
    recordBtn.type = 'button';
    recordBtn.className = 'train-scene-status';
    recordBtn.textContent = uiTextTW('录制视频');
    recordBtn.title = uiTextTW('设置清晰度并将当前主题画面导出为视频');
    recordBtn.onclick = () => {
      window.dispatchEvent(new CustomEvent('scene-recorder:start', { detail: { fullSong: false } }));
    };

    controls.append(status, stopToggle, lyricSettingsBtn, recordBtn);

    stage.append(windows, image, lightSweep, ambientGlow, gripsCanvas, lyric);
    scene.append(stage, dismiss, controls, lyricPopover);
    host.append(scene);
    button.setAttribute('aria-pressed', 'true');
    button.textContent = uiTextTW('关闭窗边');

    let mvReady = false;
    let mvLoading = false;
    let mvSource: 'local' | 'online' | null = null;
    let mvLabelText = '';
    let isMoving = !player.media.paused;
    let manualStop = false;
    let currentStopBlend = 0;

    const updateStatus = () => {
      const showingMv = mvReady && !preferScenery;
      const hasPhotos = Boolean(stopPhotosCtrl?.hasPhotos());
      const photoMeta = stopPhotosCtrl?.currentMeta();
      const motionLabel = isMoving ? '行驶中' : manualStop ? '已停靠观景' : '停靠中';

      if (!mvReady) {
        status.disabled = true;
        status.title = '';
        // 加载中保持视频元素参与渲染（无首帧时为透明），仅在彻底没有可播 MV 时才隐藏
        video.hidden = !mvLoading;
        status.textContent =
          !isMoving && hasPhotos && photoMeta
            ? `已停靠 · ${photoMeta.title}`
            : `夏夜海面花火 · ${motionLabel}${uiTextTW("（点击车窗放烟花）")}`;
      } else {
        status.disabled = false;
        video.hidden = preferScenery;
        const mvLabel = mvSource === 'local' ? '本地 MV' : '在线 MV';
        status.title =
          mvSource === 'local'
            ? mvLabelText
              ? `${uiTextTW("当前优先使用本地视频：")}${mvLabelText}`
              : uiTextTW('当前优先使用本地 MV')
            : uiTextTW('当前未命中本地 MV，已自动回退网易云在线 MV');
        status.textContent = preferScenery ? `${uiTextTW("窗外：海面花火 · 点击切换")}${mvLabel}` : `窗外：${mvLabel}${uiTextTW(" · 点击切换花火")}`;
      }

      // 互斥控制渲染资源：播 MV 时彻底暂停并隐藏烟花 Canvas，切回烟花时暂停隐藏的 MV 解码，杜绝双重渲染卡顿！
      sceneryCtrl?.setSceneryPaused(showingMv);
      stopPhotosCtrl?.setBlend(showingMv ? 0 : currentStopBlend);
      video.dispatchEvent(new Event('window-mv-visibility'));

      // 窗外为风景模式时开放「停靠观景 / 恢复行驶」控制，让听歌途中也能随时缓缓刹停赏景
      stopToggle.hidden = showingMv;
      stopToggle.textContent = manualStop ? uiTextTW('恢复行驶') : uiTextTW('停靠观景');
      stopToggle.setAttribute('aria-pressed', String(manualStop));
    };

    status.onclick = () => {
      if (!mvReady) return;
      preferScenery = !preferScenery;
      updateStatus();
    };

    stopToggle.onclick = () => {
      manualStop = !manualStop;
      sceneryCtrl?.setManualStop(manualStop);
      updateStatus();
    };

    // 蓝调夜色保持纯粹海滨夜站与夏夜花火（相片胶片放映功能已独立归属「败犬不配得到安可」主题）

    // 挂载《春泥棒》专属结尾彩蛋：歌曲尾声单朵樱花瓣飘落至车厢座椅月光处（其他歌曲零开销）
    stopPetal = mountHarudorobouPetal(stage, () => player.media, item.name);

    // 挂载低开销 60fps 预制花火 + 体积云 + 零回读 3D 海面 + 单画布吊环引擎
    sceneryCtrl = mountTrainScenery(
      canvas,
      () => player.media,
      { carriage: image, gripsCanvas, gripsSlices: GRIP_SLICES, waterCanvas, lightSweep, ambientGlow },
      (moving, isManual) => {
        isMoving = moving;
        manualStop = isManual;
        updateStatus();
      },
      analysis,
      blend => {
        currentStopBlend = blend;
        stopPhotosCtrl?.setBlend(mvReady && !preferScenery ? 0 : blend);
      },
      () => Boolean(stopPhotosCtrl?.hasPhotos())
    );

    // 点击车窗夜空区域时手动放飞一朵烟花（不影响底部播放栏与右上角按钮）
    stage.onclick = event => {
      if (mvReady && !preferScenery) return;
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (event.clientX - rect.left) / rect.width;
      const ny = (event.clientY - rect.top) / rect.height;
      // 仅响应三扇车窗视区附近的点击，避免误触座椅区
      if (ny >= 0.18 && ny <= 0.60 && nx >= 0.06 && nx <= 0.94) {
        sceneryCtrl?.launchAt(nx, Math.min(0.42, ny));
      }
    };

    // 同步当前播放歌词，居中落于正视三扇车窗内；若播放页已取消/隐藏歌词，窗内歌词同步隐藏
    let previous = '';
    const syncLyrics = () => {
      const viewport = host.querySelector<HTMLElement>('.reading-lyrics');
      if (viewport?.hidden) {
        if (previous !== '__hidden__') {
          previous = '__hidden__';
          lyric.replaceChildren();
          lyric.hidden = true;
        }
        return;
      }
      lyric.hidden = false;
      const active = host.querySelector<HTMLElement>('.lyric-group.active');
      const lines = active
        ? [...active.querySelectorAll('p')].map(p => ({
            text: p.textContent ?? '',
            cls: p.className,
          }))
        : [];
      const key = (active?.dataset.time ?? '') + lines.map(l => `${l.cls}:${l.text}`).join('|');
      if (key === previous) return;
      previous = key;
      lyric.replaceChildren(
        ...lines.map((line, i) => {
          const p = document.createElement('p');
          p.textContent = line.text;
          // 保留原文/翻译/罗马音类名，让设置页的字号与颜色 CSS 变量实时同步到窗边歌词
          p.className = line.cls || (i ? 'lyric-translation' : 'lyric-original');
          return p;
        })
      );
      const n = Math.abs(Math.floor(Number(active?.dataset.time || 0) * 13));
      lyric.style.setProperty('--lyric-x', `${21 + (n % 3) * 29}%`);
      lyric.style.setProperty('--lyric-y', '40%');
      lyric.classList.remove('arrive');
      void lyric.offsetWidth;
      lyric.classList.add('arrive');
    };
    observer = new MutationObserver(syncLyrics);
    observer.observe(host, { subtree: true, attributes: true, childList: true, attributeFilter: ['class', 'hidden'] });
    syncLyrics();

    let candidates: WindowMvCandidate[] = [];
    let candidateIdx = 0;
    let triedLazyOnline = false;
    let activeLoad = 0;
    let loadTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelCandidateLoad: (() => void) | null = null;

    const fallback = () => {
      activeLoad++;
      if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
      cancelCandidateLoad?.();
      cancelCandidateLoad = null;
      mvLoading = false;
      mvReady = false;
      mvSource = null;
      mvLabelText = '';
      video.hidden = true;
      stopVideo?.();
      stopVideo = null;
      updateStatus();
    };

    const tryNextCandidate = () => {
      if (ticket !== generation) return;
      const next = candidates[candidateIdx++];
      if (!next) {
        // 若本地 MV 解码失败且尚未尝试在线 MV 兜底，此时再懒加载在线 MV
        if (!triedLazyOnline) {
          triedLazyOnline = true;
          mvLoading = true;
          const request = ++activeLoad;
          void resolveOnlineWindowMv(item, 'background')
            .then(onlineUrl => {
              if (ticket !== generation || request !== activeLoad) return;
              if (onlineUrl && !candidates.some(c => c.url === onlineUrl)) {
                candidates.push({ url: onlineUrl, source: 'online' });
                tryNextCandidate();
              } else {
                fallback();
              }
            })
            .catch(() => {
              if (ticket === generation && request === activeLoad) fallback();
            });
          return;
        }
        fallback();
        return;
      }
      const load = ++activeLoad;
      if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
      cancelCandidateLoad?.();
      cancelCandidateLoad = null;
      stopVideo?.();
      stopVideo = followWindowMv(video, player.media);
      mvSource = next.source;
      mvLabelText = next.label ?? '';
      mvLoading = true;
      let settled = false;
      let detach = () => {};
      const finishAttempt = () => {
        if (settled) return;
        settled = true;
        if (loadTimer) {
          clearTimeout(loadTimer);
          loadTimer = null;
        }
        detach();
        cancelCandidateLoad = null;
      };
      const onLoaded = () => {
        if (settled) return;
        finishAttempt();
        if (ticket !== generation || load !== activeLoad) return;
        // 避免无视频轨或编码不受支持的本地文件导致黑屏，发现 videoWidth === 0 时自动尝试下一候选
        if (video.videoWidth === 0) {
          tryNextCandidate();
          return;
        }
        mvLoading = false;
        mvReady = true;
        updateStatus();
      };
      const onError = () => {
        if (settled) return;
        finishAttempt();
        if (ticket !== generation || load !== activeLoad) return;
        // 若当前候选无法解码/读取，自动尝试后续候选（其他本地版本或在线兜底）
        tryNextCandidate();
      };
      detach = () => {
        video.removeEventListener('loadeddata', onLoaded);
        video.removeEventListener('error', onError);
      };
      cancelCandidateLoad = finishAttempt;
      video.addEventListener('loadeddata', onLoaded);
      video.addEventListener('error', onError);
      // 旧逻辑只依赖 loadeddata/error：本地视频编码探测卡住或读取挂起时会永远停留在加载中，不会切换下一候选。
      loadTimer = setTimeout(() => {
        if (settled || ticket !== generation || load !== activeLoad) return;
        finishAttempt();
        tryNextCandidate();
      }, next.source === 'local' ? 12000 : 15000);
      video.src = next.url;
      video.load();
    };

    // 本地候选通常在毫秒级返回；不再用 12 秒硬超时丢弃解析结果（超时曾导致本地 MV 永不显示，也不再回退在线 MV）
    void resolveWindowMvCandidates(item, records())
      .then(list => {
        if (ticket !== generation) return;
        candidates = list;
        candidateIdx = 0;
        if (!candidates.length) {
          updateStatus();
          return;
        }
        tryNextCandidate();
      })
      .catch(() => {
        if (ticket === generation) fallback();
      });
  };

  button.onclick = () => {
    opened = !opened;
    if (opened) show();
    else close();
  };
  if (opened) show();

  return () => {
    close();
    button.remove();
  };
}
