import {formatText, t} from '../localization/i18n.js';
import type {UpdateChannel, UpdateState} from '../../shared/updates.js';
import {enhanceSelect} from '../components/soft-select.js';

function statusText(state: UpdateState): string {
  const current = t('当前') + ' ' + state.currentVersion;
  const mib = (n = 0) => (n / 1048576).toFixed(1);
  if (!state.supported) return current + ' · ' + t('暂无适用的安装包');
  switch (state.status) {
    case 'checking': return current + t(' · 正在检查…');
    case 'available': return formatText('{1} · 可更新至 {2}（{3} MiB）', current, state.version, mib(state.size));
    case 'downloading': return current + t(' · 已下载 ') + mib(state.received) + ' / ' + mib(state.size) + ' MiB';
    case 'ready': {
      const label = state.kind === 'exe' ? ' 已校验。安装将退出播放器并保留个人数据。'
        : state.kind === 'archive' ? ' 已校验。请退出播放器后解压新版本。'
        : ' 已校验。请打开安装包并按系统提示更新。';
      return current + ' · ' + state.version + t(label);
    }
    case 'error': return current + ' · ' + t(state.error ?? '');
    default: return current + t(state.checked ? ' · 未发现所选通道的新版本' : ' · 点击检查更新');
  }
}

/** Only the main process can resolve URLs, access files and launch installers. */
export function mountUpdateSettings(host: HTMLElement): () => void {
  const section = document.createElement('section');
  section.className = 'setting';
  const copy = document.createElement('span');
  copy.textContent = t('版本与更新');
  const status = document.createElement('small');
  status.setAttribute('role', 'status');
  status.textContent = t('正在读取版本…');
  copy.append(status);
  const actions = document.createElement('div');
  actions.className = 'row-actions';
  const channel = document.createElement('select');
  channel.setAttribute('aria-label', t('更新通道'));
  for (const [value, label] of [['stable', '稳定版'], ['preview', '包含测试版']]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = t(label);
    channel.append(option);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'quiet';
  button.disabled = true;
  button.textContent = t('检查更新');
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'quiet';
  cancel.textContent = t('取消下载');
  cancel.hidden = true;
  actions.append(channel, button, cancel);
  section.append(copy, actions);
  host.append(section);
  enhanceSelect(channel);
  const notes = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = t('更新说明');
  const text = document.createElement('p');
  text.style.whiteSpace = 'pre-wrap';
  text.style.overflowWrap = 'anywhere';
  notes.append(summary, text);
  notes.hidden = true;
  host.append(notes);

  let state: UpdateState = {status: 'idle', currentVersion: '', supported: true};
  let closed = false;
  let unsubscribe = () => {};
  const render = (next: UpdateState) => {
    if (closed) return;
    if (!host.isConnected) { unsubscribe(); closed = true; return; }
    state = next;
    if (state.channel && channel.value !== state.channel) {
      channel.value = state.channel;
      channel.dispatchEvent(new Event('input'));
    }
    actions.style.display = state.supported ? '' : 'none';
    const busy = ['checking', 'downloading'].includes(state.status);
    button.disabled = busy;
    channel.disabled = busy;
    const trigger = channel.parentElement?.querySelector<HTMLButtonElement>('.soft-select-trigger');
    if (trigger) trigger.disabled = busy;
    cancel.hidden = state.status !== 'downloading';
    notes.hidden = !state.version;
    text.textContent = [state.name, state.publishedAt, state.sha256 && 'SHA-256  ' + state.sha256, state.notes].filter(Boolean).join('\n\n');
    status.textContent = statusText(state);
    const open = state.kind === 'exe' ? '退出并安装' : state.kind === 'archive' ? '显示压缩包' : '打开安装包';
    button.textContent = t(state.status === 'ready' ? open : state.status === 'available' ? '下载更新' : '检查更新');
  };
  button.onclick = async () => {
    button.disabled = true;
    try {
      if (state.status === 'ready') await window.updates.install();
      else if (state.status === 'available') render(await window.updates.download());
      else render(await window.updates.check(channel.value as UpdateChannel));
    } catch (error) {
      status.textContent = (error as Error).message;
    } finally {
      button.disabled = ['checking', 'downloading'].includes(state.status);
    }
  };
  // Selecting a channel is not consent to contact the API or download a package.
  channel.onchange = () => render({status: 'idle', currentVersion: state.currentVersion, supported: state.supported});
  cancel.onclick = () => { void window.updates.cancel().then(render); };
  if (!window.updates) {
    status.textContent = t('请重启播放器以加载更新模块');
    return () => {};
  }
  unsubscribe = window.updates.onState(render);
  void window.updates.state().then(render).catch(() => { status.textContent = t('无法读取版本信息，请重启后重试'); });
  return () => { closed = true; unsubscribe(); };
}
