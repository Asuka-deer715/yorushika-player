import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import { macLoginStorageHint } from '../online/login-storage.js';
import type { MemberStatus, PlatformId, PlatformLoginMode } from '../../shared/platform-accounts.js';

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
    status.textContent = uiTextTW('正在检查登录状态…');
    try {
      const state = await window.platformAccounts.status(platform, force);
      if (!host.isConnected || token !== generation) return;
      status.textContent = state.loggedIn ? `${uiTextTW("已连接")}${memberSuffix(state.member)}` : uiTextTW('尚未登录');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quiet';
      button.textContent = state.loggedIn ? uiTextTW('退出登录') : platform === 'qq' ? uiTextTW('QQ 扫码登录') : uiTextTW('酷狗扫码登录');
      button.onclick = () => {
        if (state.loggedIn) {
          void window.platformAccounts
            .logout(platform)
            .then(() => refresh(true, true))
            .catch(() => {
              if (host.isConnected && token === generation) status.textContent = uiTextTW('退出失败');
            });
        } else {
          void start('default');
        }
      };
      area.append(button);
      if (!state.loggedIn) {
        const wechat = document.createElement('button');
        wechat.type = 'button'; wechat.className = 'quiet'; wechat.textContent = uiTextTW('微信扫码登录');
        wechat.onclick = () => void start('wechat');
        area.append(wechat);
      }
      if (notifyParent) onChange?.();
    } catch (error) {
      if (host.isConnected && token === generation) status.textContent = macLoginStorageHint(error) ?? uiTextTW('无法读取登录状态，请检查网络。');
    }
  };

  const start = async (mode: PlatformLoginMode) => {
    const token = ++generation;
    area.replaceChildren();
    status.textContent = uiTextTW('正在获取二维码…');
    try {
      const src = await window.platformAccounts.qr(platform, mode);
      if (!host.isConnected || token !== generation) return;
      const image = document.createElement('img');
      image.className = 'netease-qr';
      image.alt = `${name}${uiTextTW("登录二维码")}`;
      image.src = src;
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'quiet';
      cancel.textContent = '取消';
      cancel.onclick = () => { ++generation; void window.platformAccounts.cancelQr(platform).catch(()=>{}); void refresh(false, false); };
      // 切换前先取消旧二维码，防止旧扫码的迟到结果覆盖新登录。
      const alternate = document.createElement('button');
      alternate.type = 'button';
      alternate.className = 'quiet';
      alternate.textContent = mode === 'wechat' ? (platform === 'qq' ? uiTextTW('切换 QQ 扫码') : uiTextTW('切换酷狗扫码')) : uiTextTW('切换微信扫码');
      alternate.onclick = () => {
        const switching = ++generation;
        area.replaceChildren();
        status.textContent = uiTextTW('正在切换登录方式…');
        void window.platformAccounts.cancelQr(platform).catch(()=>{}).then(() => {
          if (host.isConnected && switching === generation) void start(mode === 'wechat' ? 'default' : 'wechat');
        });
      };
      area.append(image, cancel, alternate);
      status.textContent = mode === 'wechat' ? uiTextTW('请使用微信扫码并确认登录') : platform === 'qq' ? uiTextTW('请使用手机 QQ 扫码') : uiTextTW('请使用酷狗音乐 App 扫码');

      const poll = async () => {
        if (!host.isConnected || token !== generation) return;
        try {
          const code = await window.platformAccounts.poll(platform);
          if (!host.isConnected || token !== generation) return;
          if (code === 803) {
            void refresh(true, true);
            return;
          }
          if (code === 800 || code === 804) {
            status.textContent = code === 804 ? uiTextTW('微信授权已取消，请重新获取二维码。') : uiTextTW('二维码已过期，请重新获取。');
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.textContent = uiTextTW('重新获取');
            retry.onclick = () => void start(mode);
            area.replaceChildren(retry);
            return;
          }
          status.textContent = code === 802 ? uiTextTW('已扫码，请在手机上确认') : uiTextTW('请扫码登录');
          setTimeout(() => void poll(), 2000);
        } catch (error) {
          if (!host.isConnected || token !== generation) return;
          const hint = macLoginStorageHint(error);
          if (hint) {
            area.replaceChildren();
            void window.platformAccounts.cancelQr(platform).catch(() => {});
          }
          status.textContent = hint ?? uiTextTW('检查登录状态失败，请重试。');
        }
      };
      void poll();
    } catch (error) {
      if (host.isConnected && token === generation) {
        const hint = macLoginStorageHint(error);
        if (hint) {
          status.textContent = hint;
          return;
        }
        // Linux 缺少密钥环时不能把加密不可用误报为网络故障。
        const detail = error instanceof Error ? error.message : '';
        status.textContent = detail.includes('系统加密不可用')
          ? uiTextTW('系统加密不可用，请启用系统密钥环后重试。')
          : uiTextTW('获取二维码失败，请检查网络或稍后重试。');
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = uiTextTW('重试');
        retry.onclick = () => void start(mode);
        area.append(retry);
      }
    }
  };

  if (deferred) {
    const manage = document.createElement('button');
    manage.type = 'button';
    manage.className = 'quiet';
    manage.textContent = uiTextTW('管理账号');
    manage.onclick = () => void refresh();
    area.append(manage);
  } else void refresh();
  return () => refresh(false, true);
}
