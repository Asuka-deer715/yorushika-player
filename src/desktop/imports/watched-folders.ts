import {formatText,t} from '../localization/i18n.js';
import type {WatchedFolder} from '../../shared/library.js';
import type {ImportsViewDeps} from './imports-view.js';

let expanded = false;
const labels = {
  checking:'正在检查文件夹…', active:'自动更新中',
  offline:'暂时不可用，将自动重试', limit:'文件夹过大，请改选子文件夹',
};

function chip(label:string, action:()=>Promise<unknown>, notify:ImportsViewDeps['notify']) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'imp-chip-btn';
  button.textContent = label;
  button.onclick = async () => {
    button.disabled = true;
    try { await action(); }
    catch (error) {
      const message = (error as Error).message.split('Error: ').pop();
      notify(t(message || '无法读取文件夹'));
    } finally { button.disabled = false; }
  };
  return button;
}

export function mountWatchedFolders(host:HTMLElement, actions:HTMLElement, deps:ImportsViewDeps) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'imp-chip-btn';
  toggle.textContent = t('自动更新文件夹');
  const panel = document.createElement('section');
  panel.id = 'watched-folders';
  panel.className = 'imp-progress-card';
  const header = document.createElement('div');
  header.className = 'imp-progress-top';
  const tip = document.createElement('span');
  tip.className = 'imp-progress-summary';
  tip.textContent = t('自动导入所选文件夹及子目录中的新歌。停止更新会保留歌曲和收藏，不修改原文件。');
  const add = chip(t('添加音乐文件夹'), () => window.library.watchAudioFolder(deps.getPrefix()), deps.notify);
  add.id = 'watch-audio-folder';
  header.append(tip,add);
  const rows = document.createElement('div');
  rows.setAttribute('aria-live','polite');
  panel.append(header,rows);
  actions.append(toggle);
  host.append(panel);
  toggle.setAttribute('aria-controls',panel.id);
  const show = () => {
    toggle.classList.toggle('is-active',expanded);
    toggle.setAttribute('aria-expanded',String(expanded));
    panel.hidden = !expanded;
    panel.style.display = expanded ? '' : 'none';
  };
  toggle.onclick = () => { expanded = !expanded; show(); };
  show();

  function paint(folders:WatchedFolder[]) {
    const unavailable = folders.filter(x => x.status === 'offline' || x.status === 'limit').length;
    toggle.textContent = unavailable
      ? formatText('自动更新文件夹 · {1} 个不可用',unavailable)
      : t('自动更新文件夹') + (folders.length ? ' · ' + folders.length : '');
    rows.replaceChildren();
    for (const folder of folders) {
      const row = document.createElement('div');
      row.className = 'imp-progress-top';
      row.dataset.folderStatus = folder.status;
      const path = document.createElement('span');
      path.style.overflowWrap = 'anywhere';
      path.textContent = folder.path;
      const controls = document.createElement('div');
      controls.className = 'imp-deck-group';
      const status = document.createElement('span');
      status.className = 'imp-progress-summary';
      status.textContent = t(labels[folder.status]);
      const check = chip(t('立即检查'), () => window.library.checkAudioFolder(folder.id), deps.notify);
      check.disabled = folder.status === 'checking';
      const stop = chip(t('停止更新'), () => window.library.stopWatchingFolder(folder.id), deps.notify);
      controls.append(status,check,stop);
      row.append(path,controls);
      rows.append(row);
    }
  }
  let received = false;
  panel.addEventListener('folder-update', event => {
    received = true;
    paint((event as CustomEvent<WatchedFolder[]>).detail);
  });
  void window.library.watchedFolders().then(rows => {
    if (!received && panel.isConnected) paint(rows);
  }).catch(() => deps.notify(t('无法读取文件夹')));
}
