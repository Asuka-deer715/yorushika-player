// Keep the unlock control clickable while the lyrics stay fixed in place.
export function mountLyricsLock(root, bridge, t) {
  const unlock = document.createElement('button');
  unlock.className = 'lyric-unlock';
  unlock.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7-2.6M12 14v3"/></svg>';
  unlock.title = t('解锁桌面歌词');
  unlock.setAttribute('aria-label', t('解锁桌面歌词'));
  unlock.hidden = true;
  unlock.onclick = () => bridge.action('unlock');
  root.append(unlock);
  bridge.onLock(locked => {
    root.classList.toggle('locked', locked);
    unlock.hidden = !locked;
    if (locked) unlock.focus();
    else root.querySelector('[data-action="lock"]').focus();
  });
}
