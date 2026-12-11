import type { MemberStatus, PlatformId } from '../../shared/platform-accounts.js';

/** 格式化保守的会员状态文案，不把未知状态当作会员或非会员。 */
function memberSuffix(member?: MemberStatus) {
  if (member === 'yes') return '（会员）';
  if (member === 'no') return '（非会员）';
  return '';
}

/** 挂载 QQ 音乐 / 酷狗音乐扫码登录与状态面板，并在账号状态变化时通知外层联动刷新。 */
export function mountPlatformAccount(host: HTMLElement, platform: PlatformId, onChange?: () => void, deferred = false) {
  const name = platform === 'qq' ? 'QQ 音乐' : '酷狗音乐';
  const title = document.createElement('h3');
  title.textContent = name;
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const area = document.createElement('div');
  host.append(title, status, area);

  let generation = 0;

  const refresh = async (notifyParent = false, force = false) => {
    const token = ++generation;
    area.replaceChildren();
    status.textContent = '正在检查登录状态…';
    try {
      const state = await window.platformAccounts.status(platform, force);
      if (!host.isConnected || token !== generation) return;
      status.textContent = state.loggedIn ? `已连接${memberSuffix(state.member)}` : '尚未登录';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quiet';
      button.textContent = state.loggedIn ? '退出登录' : '扫码登录';
      button.onclick = () => {
        if (state.loggedIn) {
          void window.platformAccounts
            .logout(platform)
            .then(() => refresh(true, true))
            .catch(() => {
              if (host.isConnected && token === generation) status.textContent = '退出失败';
            });
        } else {
          void start();
        }
      };
      area.append(button);
      if (notifyParent) onChange?.();
    } catch {
      if (host.isConnected && token === generation) status.textContent = '无法读取登录状态，请检查网络。';
    }
  };

  const start = async () => {
    const token = ++generation;
    area.replaceChildren();
    status.textContent = '正在获取二维码…';
    try {
      const src = await window.platformAccounts.qr(platform);
      if (!host.isConnected || token !== generation) return;
      const image = document.createElement('img');
      image.className = 'netease-qr';
      image.alt = `${name}登录二维码`;
      image.src = src;
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'quiet';
      cancel.textContent = '取消';
      cancel.onclick = () => void refresh(false, false);
      area.append(image, cancel);
      status.textContent = `请使用${name}或对应应用扫码`;

      const poll = async () => {
        if (!host.isConnected || token !== generation) return;
        try {
          const code = await window.platformAccounts.poll(platform);
          if (!host.isConnected || token !== generation) return;
          if (code === 803) {
            void refresh(true, true);
            return;
          }
          if (code === 800) {
            status.textContent = '二维码已过期，请重新获取。';
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.textContent = '重新获取';
            retry.onclick = () => void start();
            area.replaceChildren(retry);
            return;
          }
          status.textContent = code === 802 ? '已扫码，请在手机上确认' : '请扫码登录';
          setTimeout(() => void poll(), 2000);
        } catch {
          if (host.isConnected && token === generation) status.textContent = '检查登录状态失败，请重试。';
        }
      };
      void poll();
    } catch {
      if (host.isConnected && token === generation) {
        status.textContent = '获取二维码失败，请检查网络。';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = '重试';
        retry.onclick = () => void start();
        area.append(retry);
      }
    }
  };

  if (deferred) {
    const manage = document.createElement('button');
    manage.type = 'button';
    manage.className = 'quiet';
    manage.textContent = '管理账号';
    manage.onclick = () => void refresh();
    area.append(manage);
  } else void refresh();
  return () => refresh(false, true);
}
