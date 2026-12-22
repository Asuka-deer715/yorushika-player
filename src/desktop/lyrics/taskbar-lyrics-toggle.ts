/** 0.1.9 任务栏歌词胶囊开关：同步偏好状态并控制独立 taskbar 辅助窗口。 */
export function setTaskbarLyrics(enabled: boolean) {
  localStorage.setItem('taskbar-lyrics', String(enabled));
  window.dispatchEvent(new Event('taskbar-lyrics-changed'));
  return enabled ? window.auxWindows.open('taskbar') : window.auxWindows.close('taskbar');
}
