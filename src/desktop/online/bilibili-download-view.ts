import { formatText, t } from '../localization/i18n.js';
import type { BilibiliDownloadProgress, OnlineSource, OnlineSourcesApi } from '../../shared/online-sources.js';

type Notice = () => void;
const observers = new Set<Notice>();
let bound = false, current: BilibiliDownloadProgress | null = null, pickingKey: string | null = null;
const terminal = (state: BilibiliDownloadProgress | null) => !state || ['complete', 'cancelled', 'error'].includes(state.status);
const emit = () => { for (const cb of observers) cb(); };

/** 应用内主题化确认弹窗，替代与播放器风格割裂的系统原生 window.confirm。 */
export function confirmThemedDialog(
  titleText: string,
  message: string,
  confirmLabel = '确认继续',
  cancelLabel = '取消',
): Promise<boolean> {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'bili-confirm-dialog';
    const heading = document.createElement('h3');
    heading.textContent = t(titleText);
    const body = document.createElement('p');
    body.textContent = t(message);
    const actions = document.createElement('div');
    actions.className = 'bili-dialog-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'quiet';
    cancel.textContent = t(cancelLabel);
    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'bili-primary-btn';
    confirm.textContent = t(confirmLabel);
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(ok);
    };
    cancel.onclick = () => finish(false);
    confirm.onclick = () => finish(true);
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
    dialog.addEventListener('click', event => { if (event.target === dialog) finish(false); });
    actions.append(cancel, confirm);
    dialog.append(heading, body, actions);
    document.body.append(dialog);
    dialog.showModal();
    confirm.focus({ preventScroll: true });
  });
}

function bind(api: OnlineSourcesApi) {
  if (bound) return;
  bound = true;
  api.onBilibiliDownloadProgress(state => {
    // A late event from a completed prior operation must not replace the current job.
    if (current && !terminal(current) && current.jobId !== state.jobId && pickingKey !== state.key) return;
    if (pickingKey && state.key !== pickingKey) return;
    current = state;
    emit();
  });
}

export function mountBilibiliDownload(source: OnlineSource, api: OnlineSourcesApi) {
  bind(api);
  const root = document.createElement('div');
  root.className = 'bili-download-controls';
  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'quiet bili-download-btn';
  start.textContent = t('下载视频');
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'quiet';
  cancel.textContent = t('取消下载');
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  status.className = 'bili-download-status';
  root.append(status, cancel, start);

  const draw = () => {
    const busy = Boolean(pickingKey) || !terminal(current);
    start.disabled = busy;
    cancel.hidden = !current || terminal(current);
    const s = current?.key === source.key ? current : null;
    if (pickingKey === source.key) status.textContent = t('正在准备下载任务…');
    else if (s?.status === 'installing') status.textContent = s.message ?? formatText('正在自动安装 yt-dlp（{1}%）…', s.percent ?? 0);
    else if (s?.status === 'checking') status.textContent = t('正在检查视频可下载权限…');
    else if (s?.status === 'downloading') status.textContent = formatText('下载中 {1}%', s.percent ?? 0);
    else if (s?.status === 'complete') status.textContent = s.imported
      ? formatText('已保存并加入 MV 库：{1}', s.fileName ?? '')
      : formatText('已保存：{1}', s.fileName ?? '');
    else if (s?.status === 'cancelled') status.textContent = t('下载已取消。');
    else if (s?.status === 'error') status.textContent = s.message ?? t('下载失败，请稍后重试。');
    else status.textContent = busy ? t('另一个视频正在下载。') : '';
  };

  start.onclick = async () => {
    const ok = await confirmThemedDialog(
      '下载视频确认',
      '仅下载自己拥有或已获得授权、且平台允许下载的视频。不会读取浏览器登录凭据。确认继续？',
      '确认下载',
      '取消',
    );
    if (!ok) return;
    pickingKey = source.key;
    current = null;
    emit();
    try {
      const result = await api.bilibiliDownloadStart(source.key, true);
      if (result && !current) current = { key: source.key, jobId: result.jobId, status: 'checking' };
    } catch (error) {
      current = { key: source.key, jobId: '', status: 'error', message: (error as Error).message };
    } finally {
      pickingKey = null;
      emit();
    }
  };

  cancel.onclick = () => {
    if (current && !terminal(current)) void api.bilibiliDownloadCancel(current.jobId).catch(() => {});
  };

  observers.add(draw);
  draw();
  return { element: root, destroy() { observers.delete(draw); } };
}
