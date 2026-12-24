import { formatText, t } from '../localization/i18n.js';
import { type TimingAnchor, type TimingPack, timingLabel, validTimingPack } from '../../shared/lyric-timing-pack.js';
import { anchorProblem, interpolateTiming, rowProblem } from './timing-model.js';
import { saveTiming, timingSession, type TimingSession } from './timing-session.js';
export { applyTimingPack, checkTimingPack } from './timing-session.js';

function clock(ms: number) {
  return Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0')
    + '.' + String(ms % 1000).padStart(3, '0');
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  if (el instanceof HTMLButtonElement) el.type = 'button';
  return el;
}

let showGuide = true;

function pointGuide() {
  const help = make('details', '', 'timing-guide');
  help.open = showGuide;
  help.ontoggle = () => { showGuide = help.open; };
  const steps = make('ol');
  steps.append(
    make('li', t('选一句，点「回听本句」，再点想对齐的字。')),
    make('li', t('听到这个字唱出来，按空格或点「打点」。播放会继续，换字再标。')),
    make('li', t('每句最多 3 点，其余字自动估算。回听看下划线，合拍后点「保存并应用」。')),
  );
  help.append(make('summary', t('怎么打点？')), steps);
  return help;
}

function editor(dialog: HTMLDialogElement, session: TimingSession, signal: AbortSignal) {
  const {rows, media, track} = session;
  const draft = new Map<number, TimingAnchor[]>();
  for (const line of session.saved?.lines ?? []) draft.set(line.index, line.anchors.slice());
  const now = () => Math.round(media.currentTime * 1000);
  let index = Math.max(0, rows.filter(row => row.start <= now()).length - 1);
  let selected = -1;
  let preview: number[] | undefined;
  const linePicker = make('select');
  linePicker.setAttribute('aria-label', t('选择原文歌词'));
  for (const row of rows) {
    const option = make('option', (row.index + 1) + ' · ' + clock(row.start) + '　' + row.text);
    option.value = String(row.index);
    linePicker.append(option);
  }
  const controls = make('div', '', 'timing-row');
  const previous = make('button', t('上一句')), next = make('button', t('下一句'));
  const replay = make('button', t('回听本句')), play = make('button', t('播放'));
  const counter = make('output');
  controls.append(previous, next, replay, play, counter);
  const guide = pointGuide();
  const glyphs = make('div', '', 'timing-glyphs');
  const actions = make('div', '', 'timing-row');
  const tap = make('button', t('打点'), 'timing-tap');
  const remove = make('button', t('移除选点')), clear = make('button', t('清空本句'));
  const summary = make('span');
  actions.append(tap, remove, clear, summary);
  const status = make('p'); status.setAttribute('role', 'status');
  const note = make('p', t('保存只在本机生效，不改原 LRC。导出时间包不含歌词原文。'));
  const fields = make('div', '', 'timing-row');
  const name = make('input'), author = make('input');
  name.value = session.saved?.name ?? (timingLabel(track.title) ? track.title : '逐字校准');
  author.value = session.saved?.author ?? '匿名';
  name.maxLength = author.maxLength = 40;
  name.setAttribute('aria-label', t('时间包名称')); author.setAttribute('aria-label', t('公开署名'));
  fields.append(make('span', t('包名')), name, make('span', t('署名')), author);
  const footer = make('div', '', 'actions');
  const close = make('button', t('关闭')), save = make('button', t('保存并应用')), share = make('button', t('导出时间包'));
  close.onclick = () => dialog.close();
  footer.append(close, share, save);
  dialog.append(make('strong', track.title + ' · ' + track.artist), linePicker, controls, guide, glyphs,
    actions, status, fields, note, footer);

  const points = () => draft.get(index) ?? [];
  function displayClock() {
    counter.textContent = clock(now());
    play.textContent = media.paused ? t('播放') : t('暂停');
    const moment = media.currentTime;
    const active = preview && now() < rows[index].end ? preview.filter(sec => sec <= moment).length - 1 : -1;
    [...glyphs.children].forEach((child, at) => child.classList.toggle('timing-current', active === at));
  }
  function select(at: number) {
    selected = at;
    [...glyphs.children].forEach((glyph, i) => glyph.setAttribute('aria-pressed', String(i === at)));
    const existing = points().some(p => p.at === at);
    remove.disabled = !existing;
    tap.disabled = selected < 0 || !!rowProblem(rows[index]);
    const ch = [...rows[index].text][at];
    tap.textContent = at < 0 ? t('选字后打点') : (existing ? t('重标') : t('打点')) + ' · ' + (ch.trim() || t('空格'));
    if (at >= 0) status.textContent = existing
      ? formatText('已选第 {1} 字。可按空格重标，或移除这个点。', at + 1)
      : formatText('已选第 {1} 字。听到它时按空格或点「打点」。', at + 1);
  }
  function paint(at = -1) {
    const row = rows[index], issue = rowProblem(row);
    linePicker.value = String(index);
    previous.disabled = index === 0; next.disabled = index === rows.length - 1;
    clear.disabled = !points().length;
    replay.disabled = row.start >= track.durationMs;
    summary.textContent = formatText('{1} / 3 点 · 共 {2} 句', points().length, draft.size);
    status.textContent = issue ? t(issue) : (points().length ? t('下划线为试听进度；带时间的是手动打点，其余字为估算。') : t('尚未打点，沿用原歌词。'));
    preview = interpolateTiming(row, points());
    glyphs.replaceChildren();
    if (issue) glyphs.textContent = row.text;
    else [...row.text].forEach((ch, i) => {
      const point = points().find(p => p.at === i);
      const button = make('button', ch.trim() || '␣');
      button.setAttribute('aria-label', formatText('第 {1} 字 {2}', i + 1, ch.trim() || t('空格')));
      if (point) button.append(make('small', clock(point.ms)));
      button.onclick = () => select(i);
      glyphs.append(button);
    });
    select(at);
    displayClock();
  }
  function move(to: number) { index = to; paint(); }
  linePicker.onchange = () => move(Number(linePicker.value));
  previous.onclick = () => move(index - 1); next.onclick = () => move(index + 1);
  const playNow = () => void media.play().catch(() => {status.textContent = t('无法播放，请检查当前音源。');});
  play.onclick = () => media.paused ? playNow() : media.pause();
  replay.onclick = () => { media.currentTime = Math.max(0, rows[index].start / 1000 - .6); playNow(); };
  media.addEventListener('seeking', () => {
    select(-1);
    status.textContent = t('进度已跳转，请重新选字。已打的点会保留。');
  }, {signal});
  for (const event of ['timeupdate', 'seeked', 'play', 'pause']) media.addEventListener(event, displayClock, {signal});
  tap.onclick = () => {
    if (selected < 0 || media.seeking || !Number.isFinite(media.currentTime)) {
      status.textContent = t('请等跳转结束后选字。');
      return;
    }
    const point = {at: selected, ms: now()};
    const updated = [...points().filter(p => p.at !== selected), point].sort((a, b) => a.at - b.at);
    const issue = anchorProblem(rows[index], updated);
    if (issue) { status.textContent = t(issue); return; }
    draft.set(index, updated);
    const marked = [...rows[index].text][selected].trim() || t('空格');
    paint();
    status.textContent = formatText('「{1}」已标在 {2}。', marked, clock(point.ms)) + (updated.length < 3
      ? t('可继续选字，或回听后保存。') : t('本句已满 3 点，请回听后保存。'));
  };
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.code !== 'Space' || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target instanceof Element && (event.target.closest('input,select,textarea,summary,[contenteditable]')
        || (event.target.closest('button') && event.target !== tap && !glyphs.contains(event.target)))) return;
    if (selected < 0) return;
    event.preventDefault();
    if (!event.repeat) tap.click();
  });
  remove.onclick = () => {
    const left = points().filter(p => p.at !== selected);
    if (left.length) draft.set(index, left); else draft.delete(index);
    paint(selected);
  };
  clear.onclick = () => { draft.delete(index); paint(); };

  function pack(): TimingPack | undefined {
    const value: TimingPack = {
      format: 'yorushika-lyric-timing', version: 1, name: name.value.normalize('NFC').trim(),
      author: author.value.normalize('NFC').trim(), track,
      lines: [...draft].sort(([a], [b]) => a - b).map(([index, anchors]) => ({index, anchors})),
    };
    if (validTimingPack(value)) return value;
    status.textContent = !draft.size ? t('请先为至少一个字打点。') : t('请检查包名、署名、校准顺序及大小，不要填写网址或账号。');
  }
  save.onclick = () => {
    const value = draft.size ? pack() : undefined;
    if (draft.size && !value) return;
    const issue = saveTiming(session, value);
    status.textContent = issue ? t(issue) : (value ? t('已在本机保存并应用。') : t('已清除本曲校准，恢复原歌词。'));
  };
  share.onclick = async () => {
    const value = pack();
    if (!value) return;
    share.disabled = true;
    try {
      const saved = await window.themeHub.exportTimingPack(value);
      status.textContent = saved ? t('已导出 .yoru-timing.json 时间包。') : t('已取消导出。');
    } catch { status.textContent = t('导出失败，请检查保存位置。'); }
    finally { share.disabled = false; }
  };
  paint();
}

export async function openTimingCalibration(): Promise<void> {
  if (document.querySelector('.timing-editor')) return;
  if (!document.querySelector('link[data-timing-style]')) {
    const link = make('link');
    link.dataset.timingStyle = '';
    link.rel = 'stylesheet'; link.href = 'lyrics/timing-calibration.css';
    document.head.append(link);
  }
  const dialog = make('dialog', '', 'edit-dialog timing-editor');
  dialog.setAttribute('aria-label', t('歌词校准'));
  dialog.append(make('h2', t('歌词校准')));
  const controller = new AbortController();
  const {signal} = controller;
  dialog.onclose = () => { controller.abort(); dialog.remove(); };
  window.addEventListener('lyric-calibration-reset', () => dialog.close(), {signal});
  document.body.append(dialog); dialog.showModal();
  try {
    const session = await timingSession();
    if (dialog.open) editor(dialog, session, signal);
  } catch (error) {
    const close = make('button', t('关闭'));
    close.onclick = () => dialog.close();
    dialog.append(make('p', error instanceof Error ? t(error.message) : t('当前版本无法校准。')), close);
  }
}

