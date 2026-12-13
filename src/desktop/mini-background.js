import { traditionalInterfaceText as uiTextTW } from '../../dist/browser/desktop/localization/i18n.js';
// 精简播放器自定义背景管理：支持图片与静音循环视频，持久化于 IndexedDB，并同步 has-custom-bg 状态类
export function mountMiniBackground(root, controlsHost) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm';
  input.hidden = true;

  const choose = document.createElement('button');
  choose.type = 'button';
  choose.className = 'mini-util-text';
  choose.textContent = uiTextTW('换背景');
  choose.title = uiTextTW('选择精简播放器自定义背景（图片或视频）');

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'mini-util-text';
  reset.textContent = uiTextTW('恢复');
  reset.title = uiTextTW('恢复默认主题背景');
  reset.hidden = true;

  if (controlsHost) {
    controlsHost.prepend(choose, reset);
    root.append(input);
  } else {
    const controls = document.createElement('div');
    controls.className = 'mini-background-controls';
    controls.append(choose, reset);
    root.append(input, controls);
  }

  let currentUrl = '';
  const database = () =>
    new Promise((resolve, reject) => {
      const r = indexedDB.open('yorushika-mini-background', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('background');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });

  const transaction = async (mode, fn) => {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('background', mode);
      const req = fn(tx.objectStore('background'));
      tx.oncomplete = () => {
        db.close();
        resolve(req.result);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  };

  const display = file => {
    root.querySelector('.mini-background-media')?.remove();
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = '';
    const hasCustom = Boolean(file);
    root.classList.toggle('has-custom-bg', hasCustom);
    reset.hidden = !hasCustom;
    if (!file) return;
    currentUrl = URL.createObjectURL(file);
    const media = document.createElement(file.type.startsWith('video/') ? 'video' : 'img');
    media.className = 'mini-background-media';
    media.src = currentUrl;
    media.setAttribute('aria-hidden', 'true');
    if (media instanceof HTMLVideoElement) {
      media.muted = true;
      media.loop = true;
      media.autoplay = true;
      media.playsInline = true;
      void media.play().catch(() => {});
    }
    root.prepend(media);
  };

  choose.onclick = () => input.click();
  reset.onclick = () =>
    void transaction('readwrite', store => store.delete('selected')).then(() => display(null));

  input.onchange = () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (
      !['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'video/mp4', 'video/webm'].includes(file.type) ||
      file.size > 50 * 1024 * 1024
    ) {
      window.alert(uiTextTW('请选择 50 MB 以内的图片或 MP4、WebM 视频。'));
      return;
    }
    void transaction('readwrite', store => store.put(file, 'selected'))
      .then(() => display(file))
      .catch(() => window.alert(uiTextTW('背景保存失败，请重试。')));
  };

  void transaction('readonly', store => store.get('selected'))
    .then(display)
    .catch(() => {});

  window.addEventListener('unload', () => {
    if (currentUrl) URL.revokeObjectURL(currentUrl);
  });
}
