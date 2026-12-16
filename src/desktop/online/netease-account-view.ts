import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import { macLoginStorageHint } from './login-storage.js';

/** 网易云登录由官方页面完成，播放器只接收验证后的账号状态。 */
export function mountNeteaseAccount(host: HTMLElement, onChange?: () => void, deferred = false) {
  let generation = 0;
  const title = document.createElement('h3'); title.textContent = uiTextTW('网易云音乐');
  const detail = document.createElement('p'); detail.textContent = uiTextTW('在网易云官网登录，可选择手机号或其他官方登录方式。');
  const status = document.createElement('p'); status.setAttribute('role', 'status');
  const actions = document.createElement('div'); actions.className = 'netease-actions';
  const content = document.createElement('div'); content.className = 'netease-content';
  host.append(title, detail, status, actions, content);
  const button = (text: string) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'quiet'; b.textContent = uiTextTW(text); return b; };

  const refresh = async (notifyParent = false, retry = false) => {
    const token = ++generation;
    actions.replaceChildren(); content.replaceChildren(); status.textContent = uiTextTW('正在检查登录状态…');
    try {
      const account = await window.netease.status(retry);
      if (token !== generation || !host.isConnected) return;
      if (account.loggedIn) {
        status.textContent = uiTextTW('已连接') + (account.member === 'yes' ? uiTextTW('（会员）') : account.member === 'no' ? uiTextTW('（非会员）') : '');
        const logout = button('退出登录');
        logout.onclick = () => { void window.netease.logout().then(() => refresh(true)).catch(() => { if (host.isConnected) status.textContent = uiTextTW('退出失败，请重试。'); }); };
        actions.append(logout);
      } else {
        status.textContent = uiTextTW('尚未登录');
        const login = button('打开网易云官网登录');
        login.onclick = () => {
          const loginToken = ++generation;
          login.disabled = true; status.textContent = uiTextTW('请在打开的网易云窗口中登录。');
          void window.netease.loginWeb().then(result => {
            if (loginToken !== generation || !host.isConnected) return;
            if (result?.loggedIn) void refresh(true);
            else status.textContent = uiTextTW('登录窗口已关闭，尚未完成登录。');
          }).catch(error => {
            if (loginToken !== generation || !host.isConnected) return;
            const hint = macLoginStorageHint(error);
            if (hint) actions.replaceChildren();
            status.textContent = hint ?? uiTextTW('无法打开或完成官网登录，请检查网络后重试。');
          }).finally(() => { if (loginToken === generation && host.isConnected) login.disabled = false; });
        };
        actions.append(login);
      }
      if (notifyParent) onChange?.();
    } catch (error) {
      if (token === generation && host.isConnected) status.textContent = macLoginStorageHint(error) ?? uiTextTW('无法检查网易云登录状态，请稍后重试。');
    }
  };

  if (deferred) { const manage = button('管理账号'); manage.onclick = () => void refresh(); actions.append(manage); }
  else void refresh();
  return () => refresh(false, true);
}
