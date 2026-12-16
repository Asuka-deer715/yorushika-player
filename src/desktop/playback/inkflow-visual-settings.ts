import { interfaceLanguage, t } from '../localization/i18n.js';

export const visualCopy = (zh: string, ja: string, en: string) =>
  interfaceLanguage() === 'ja' ? ja : interfaceLanguage() === 'en' ? en : t(zh);

export type VideoFitMode = 'ambient' | 'cover';

interface VisualStatus {
  ready: boolean;
  waiting: boolean;
  name: string;
  failure: string;
  fitMode?: VideoFitMode;
}

/**
 * 《逃亡》「画面」右上角轻量下拉浮层：
 * - 锚定在「画面」按钮正下方，不再遮挡中央视频预览，调参数时可实时观察左侧画面与题字变化；
 * - 支持再次点击按钮、点击外部空白或按 Esc 自动收起。
 */
export function inkflowVisualSettings(
  scene: HTMLElement,
  subtitleControls: HTMLElement,
  change: (action: 'pick' | 'clear') => void,
  onFitChange?: (mode: VideoFitMode) => void,
) {
  const c = visualCopy;
  const button = (text: string, run: () => void, type = 'quiet') => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = type;
    el.textContent = text;
    el.onclick = run;
    return el;
  };

  const panel = document.createElement('div');
  panel.className = 'inkflow-visual-popover inkflow-visual-settings';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'inkflow-visual-heading');
  panel.hidden = true;

  const head = document.createElement('div');
  head.className = 'inkflow-visual-head';
  const heading = document.createElement('h2');
  heading.id = 'inkflow-visual-heading';
  heading.textContent = c('画面与题字', '画面と題字', 'Visuals & lettering');
  const closeBtn = button('×', () => setOpen(false), 'inkflow-visual-close');
  closeBtn.setAttribute('aria-label', c('关闭', '閉じる', 'Close'));
  head.append(heading, closeBtn);

  const hint = document.createElement('p');
  hint.className = 'inkflow-visual-hint';
  hint.textContent = c('仅作用于当前歌曲，保留原素材比例。',
    'この曲のみに適用し、素材の縦横比を保ちます。',
    'Applies to this song only, preserving original aspect ratio.');

  const importRow = document.createElement('div');
  importRow.className = 'inkflow-visual-file';
  const report = document.createElement('div');
  report.className = 'inkflow-visual-file-status';
  report.setAttribute('role', 'status');
  const badge = document.createElement('span');
  const filename = document.createElement('strong');
  report.append(badge, filename);
  const pickNew = c('选择素材', '素材を選ぶ', 'Choose media');
  const choose = button(pickNew, () => change('pick'), 'primary');
  choose.dataset.inkflowVideoChoose = '';
  importRow.append(report, choose);

  const section = document.createElement('div');
  section.className = 'inkflow-visual-section';
  const sectionTitle = document.createElement('div');
  sectionTitle.className = 'inkflow-visual-section-title';
  sectionTitle.textContent = c('画面与字幕', '画面と字幕', 'Framing & subtitles');

  // 画面填充模式：氛围适应（原比例不裁切 + 同源柔焦氛围边） / 铺满画幅（居中裁切撑满 16:9）
  const fitRow = document.createElement('div');
  fitRow.className = 'inkflow-visual-seg-row';
  fitRow.style.marginBottom = '9px';
  const fitCaption = document.createElement('span');
  fitCaption.textContent = c('画面填充', '表示方法', 'Framing');
  const fitSeg = document.createElement('div');
  fitSeg.className = 'inkflow-visual-segmented inkflow-visual-segmented-2';
  fitSeg.setAttribute('role', 'group');
  const fitButtons = new Map<VideoFitMode, HTMLButtonElement>();
  const fitModes: readonly (readonly [VideoFitMode, string])[] = [
    ['ambient', c('氛围适应', 'ぼかし余白', 'Ambient fit')],
    ['cover', c('铺满画幅', '画面いっぱい', 'Fill frame')],
  ];
  for (const [mode, labelText] of fitModes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = labelText;
    btn.setAttribute('aria-pressed', String(mode === 'ambient'));
    btn.onclick = () => onFitChange?.(mode);
    fitButtons.set(mode, btn);
    fitSeg.append(btn);
  }
  fitRow.append(fitCaption, fitSeg);
  section.append(sectionTitle, fitRow, subtitleControls);

  const footer = document.createElement('div');
  footer.className = 'actions';
  const clear = button(c('移除自选素材', '選んだ素材を外す', 'Remove media'), () => change('clear'));
  clear.dataset.inkflowVideoClear = '';
  const done = button(c('完成', '完了', 'Done'), () => setOpen(false));
  done.dataset.inkflowVideoDone = '';
  footer.append(clear, done);
  panel.append(head, hint, importRow, section, footer);

  let isOpen = false;
  const setOpen = (next: boolean) => {
    if (isOpen === next) return;
    isOpen = next;
    panel.hidden = !next;
    action.setAttribute('aria-expanded', String(next));
    if (!next && action.isConnected && !action.hidden) {
      action.focus({ preventScroll: true });
    }
  };

  const action = button(c('画面', '画面', 'Visuals'), () => {
    if (!action.isConnected) return;
    setOpen(!isOpen);
  }, 'inkflow-ctrl inkflow-visual-trigger');
  action.setAttribute('aria-haspopup', 'dialog');
  action.setAttribute('aria-expanded', 'false');
  action.dataset.inkflowBackground = '';
  action.hidden = true;

  // 点击浮层和「画面」按钮以外区域自动收起
  const onPointerDown = (event: PointerEvent) => {
    if (!isOpen) return;
    const target = event.target as Node | null;
    if (target && (panel.contains(target) || action.contains(target))) return;
    setOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (isOpen && event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }
  };
  document.addEventListener('pointerdown', onPointerDown, true);
  panel.addEventListener('keydown', onKeyDown);
  scene.append(panel);

  return {
    action, panel,
    update({ ready, waiting, name, failure, fitMode }: VisualStatus) {
      if (fitMode) {
        for (const [mode, btn] of fitButtons) {
          btn.setAttribute('aria-pressed', String(mode === fitMode));
        }
      }
      hint.textContent = ready
        ? c('仅作用于当前歌曲，调整下方选项可实时预览。',
          'この曲のみに適用。下の設定はリアルタイムで反映されます。',
          'For this song only. Changes preview live.')
        : c('未选素材时使用《盗作》默认画面，仍可调整题字。',
          '素材がない場合は「盗作」の既定画面です。題字は調整できます。',
          'Lettering can still be adjusted on the default Tousaku backdrop.');
      badge.textContent = waiting
        ? c('正在准备素材…', '素材を準備中…', 'Preparing media…')
        : failure
          ? c('无法显示素材', '素材を表示できません', 'Media unavailable')
          : ready
            ? c('当前自选素材', '使用中の素材', 'Active media')
            : c('默认画面', '既定の画面', 'Default backdrop');
      filename.textContent = failure || name;
      filename.title = failure || name;
      filename.hidden = !filename.textContent;
      choose.textContent = name ? c('更换素材', '素材を変更', 'Change') : pickNew;
      choose.disabled = waiting || action.hidden === true;
      clear.hidden = !name;
      clear.disabled = waiting || action.hidden === true;
      fitRow.hidden = !ready;
    },
    close() { setOpen(false); },
    dispose() {
      document.removeEventListener('pointerdown', onPointerDown, true);
      panel.remove();
    },
  };
}
