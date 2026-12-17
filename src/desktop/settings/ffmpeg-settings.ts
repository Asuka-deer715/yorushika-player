import type { FfmpegSource, FfmpegStatus } from '../../shared/ffmpeg.js';
import type { FfmpegDownloadState } from '../../shared/ffmpeg-download.js';
import { interfaceLanguage, t } from '../localization/i18n.js';

const copy = (zh: string, ja: string, en: string) => {
  const language = interfaceLanguage();
  return language === 'ja' ? ja : language === 'en' ? en : t(zh);
};

const sources: Record<FfmpegSource, readonly [string, string, string]> = {
  selected: ['已选择的本机程序', '選択したプログラム', 'Selected program'],
  environment: ['环境变量', '環境変数', 'Environment setting'],
  bundled: ['旧版随包附带', '同梱版', 'Bundled'],
  path: ['系统 PATH', 'システムの PATH', 'System PATH'],
};

export function mountFfmpegSettings(host: HTMLElement) {
  const api = window.ffmpeg;
  if (!api) return;
  const row = document.createElement('div');
  row.className = 'setting';
  row.dataset.ffmpegSettings = '';
  const about = document.createElement('span');
  about.textContent = copy('FFmpeg（可选）', 'FFmpeg（任意）', 'FFmpeg (optional)');
  const detail = document.createElement('small');
  detail.textContent = copy('用于合并 B 站缓存、读取内嵌字幕和将主题录制转为 MP4。普通播放不需要安装。',
    'Bilibili キャッシュの結合、内蔵字幕、テーマ録画の MP4 変換に使います。通常の再生には不要です。',
    'Used for Bilibili cache merging, embedded subtitles, and MP4 theme recordings. Not needed for ordinary playback.');
  const status = document.createElement('small');
  status.setAttribute('role', 'status');
  status.dataset.ffmpegState = '';
  about.append(detail, status);
  const controls = document.createElement('div');
  controls.className = 'row-actions';
  const button = (label: string, action: () => void) => {
    const result = document.createElement('button');
    result.type = 'button';
    result.className = 'quiet';
    result.textContent = label;
    result.onclick = action;
    return result;
  };

  let busy = false, componentBusy = false, available = false;
  let canDownload = false, canCancel = false, starting = false, polling: number | undefined;
  const online = window.ffmpegDownload;
  const transfer = document.createElement('small');
  transfer.hidden = true;
  transfer.setAttribute('role','status');
  about.append(transfer);
  const syncButtons = () => {
    for (const control of [choose,open,reset]) control.disabled = busy || componentBusy || starting;
    install.disabled = busy || componentBusy || starting;
    install.hidden = !canDownload || (available && !componentBusy);
    cancel.hidden = !canCancel;
  };
  function render(result: FfmpegStatus) {
    status.textContent = result.source ? copy(...sources[result.source]) + ' · ' + result.version :
      copy('未检测到可用的 FFmpeg。', '使用可能な FFmpeg が見つかりません。', 'No usable FFmpeg detected.');
    if (result.selected && result.source !== 'selected') {
      status.textContent += ' ' + copy('此前选择的程序不可用。', '以前選択したプログラムは使えません。', 'The previously selected program is unavailable.');
    }
    reset.hidden = !result.selected;
    available = !!result.source;
    syncButtons();
  }
  async function action(run: () => Promise<FfmpegStatus | null | void>, failure: string) {
    if (busy || componentBusy || starting) return;
    busy = true;
    syncButtons();
    row.setAttribute('aria-busy', 'true');
    try { const result = await run(); if (result && row.isConnected) render(result); }
    catch { if (row.isConnected) status.textContent = failure; }
    finally {
      busy = false;
      syncButtons();
      row.removeAttribute('aria-busy');
    }
  }
  const choose = button(copy('选择本机程序', '既存のプログラムを選ぶ', 'Select local program'), () => void action(api.choose,
    copy('无法使用该程序。请检查文件、来源和运行权限。', 'このプログラムを使用できません。提供元、ファイル、実行権限を確認してください。', 'Could not use that program. Check the file, its source, and permission to run it.')));
  const open = button(copy('获取 FFmpeg', 'FFmpeg を入手', 'Get FFmpeg'), () => void action(api.openDownload,
    copy('未能打开 FFmpeg 官方下载页。', 'FFmpeg のダウンロードページを開けませんでした。', 'Could not open the FFmpeg download page.')));
  const reset = button(copy('恢复自动查找', '自動検出に戻す', 'Use automatic detection'), () => void action(api.reset,
    copy('未能恢复自动查找。', '自動検出に戻せませんでした。', 'Could not restore automatic detection.')));
  choose.dataset.ffmpegChoose = '';
  open.dataset.ffmpegDownload = '';
  reset.dataset.ffmpegReset = '';
  open.title = copy('打开 FFmpeg 官方下载页；播放器不会下载或安装。', 'FFmpeg の公式ページを開くだけです。', 'Opens the official site; the player will not download or install anything.');
  reset.hidden = true;
  const paintDownload = (state: FfmpegDownloadState) => {
    canDownload = state.phase !== 'unsupported';
    canCancel = state.phase === 'download' || state.phase === 'verify';
    componentBusy = canCancel || state.phase === 'activate';
    const percent = state.total ? Math.min(100,Math.floor(state.bytes/state.total*100)) : 0;
    const failure = state.failure === 'verification'
      ? copy('下载或校验失败，未启用组件。','検証に失敗しました。','Download or verification failed; no component was enabled.')
      : state.failure === 'network'
      ? copy('下载站点不可用。仍可选择本机程序。','ダウンロード先に接続できません。','Download site unavailable. You can still select a local program.')
      : copy('未能安装组件。仍可选择本机程序。','コンポーネントをセットアップできませんでした。','Could not set up the component. You can still select a local program.');
    const labels: Record<FfmpegDownloadState['phase'],string> = {
      idle:'', unsupported:'',
      download:copy('正在下载 ','ダウンロード中 ','Downloading ') + percent+'%',
      verify:copy('正在校验并准备组件…','確認中…','Verifying and preparing…'),
      activate:copy('正在启用组件…','コンポーネントを有効にしています…','Enabling the component…'),
      done:copy('可选组件已启用。','利用可能になりました。','Optional component is ready.'),
      cancelled:copy('已取消下载。','ダウンロードをキャンセルしました。','Download cancelled.'),
      error:failure,
    };
    transfer.textContent = labels[state.phase]; transfer.hidden = !transfer.textContent;
    syncButtons();
    if (componentBusy) keepPolling();
  };
  function keepPolling() {
    if (!online || polling !== undefined || !row.isConnected) return;
    polling = window.setTimeout(async () => {
      polling = undefined;
      if (!row.isConnected) return;
      try {
        const state = await online.state();
        if (state.phase === 'done' && componentBusy) {
          try { const status = await api?.status(); if (status) render(status); } catch { /* keep the download outcome available */ }
        }
        paintDownload(state);
      } catch { /* the explicit operation reports failures */ }
      if (starting) keepPolling();
    },600);
  }
  const install = button(copy('下载组件（约 114 MiB）','コンポーネントをダウンロード（約 114 MiB）','Download component (~114 MiB)'), async () => {
    if (!online || starting || componentBusy) return;
    starting = true; syncButtons(); keepPolling();
    try {
      const state = await online.start();
      if (state.phase==='done') { try { render(await api.status()); } catch { /* show the verified result below */ } }
      paintDownload(state);
    } catch {
      transfer.textContent = copy('未能下载组件。','ダウンロードできませんでした。','Could not download the component.');
      transfer.hidden = false;
    } finally { starting = false; syncButtons(); }
  });
  install.dataset.ffmpegInstall = '';
  const cancel = button(copy('取消下载','キャンセル','Cancel download'), () => {
    cancel.disabled = true;
    void online?.cancel().catch(()=>{}).finally(()=>{cancel.disabled=false;});
  });
  cancel.dataset.ffmpegCancel = '';
  const advanced = document.createElement('details');
  advanced.className = 'ffmpeg-advanced';
  const advancedLabel = document.createElement('summary');
  advancedLabel.textContent = copy('高级选项', '詳細設定', 'Advanced');
  const advancedControls = document.createElement('div');
  advancedControls.className = 'row-actions';
  advancedControls.append(choose, open, reset);
  advanced.append(advancedLabel,advancedControls);
  controls.append(install,cancel,advanced);
  syncButtons();
  row.append(about, controls);
  host.append(row);
  void online?.state().then(value=>{if(row.isConnected)paintDownload(value);}).catch(()=>{});
  status.textContent = copy('正在检查本机 FFmpeg…', 'FFmpeg を確認中…', 'Checking for local FFmpeg…');
  void action(api.status, copy('未能检查 FFmpeg。', 'FFmpeg を確認できませんでした。', 'Could not check FFmpeg.'));
}
