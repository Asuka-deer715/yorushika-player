import { t } from '../localization/i18n.js';

// 旧版的 onboarding-complete 无法区分完成和跳过。只接受新版首次引导的明确跳过。
const key = 'theme-discovery-hint';
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;

export function recordGuideExit(storage: StoragePort, first: boolean, skipped: boolean): void {
  try {
    const state = storage.getItem(key);
    if (first && skipped && state === null && storage.getItem('onboarding-complete') === null
      && storage.getItem('desktop-theme') === 'paper' && !storage.getItem('desktop-themes')) {
      storage.setItem(key, 'pending');
    } else if (state === 'pending' && !skipped) {
      storage.setItem(key, 'dismissed');
    }
  } catch { /* 提示不可用也不影响退出引导。 */ }
}

export function recordThemeChange(storage: StoragePort): void {
  try { storage.setItem(key, 'changed'); } catch { /* 不影响主题切换。 */ }
}

/** 展示时即消费，不能持久化时宁可不展示，避免每次启动重复打扰。 */
export function claimThemeHint(storage: StoragePort): boolean {
  try {
    if (storage.getItem(key) !== 'pending' || storage.getItem('onboarding-complete') !== 'true') return false;
    if (storage.getItem('desktop-theme') !== 'paper' || storage.getItem('desktop-themes')) {
      recordThemeChange(storage);
      return false;
    }
    storage.setItem(key, 'shown');
    return true;
  } catch { return false; }
}

export function showThemeHint(openAppearance: () => void): void {
  const toolbar = document.querySelector('.page-toolbar');
  if (!toolbar || !document.querySelector('#page.home-page') || document.querySelector('.tour-root')) return;
  if (!claimThemeHint(localStorage)) return;

  const hint = document.createElement('div');
  hint.className = 'home-quote-links theme-discovery-hint';
  const message = document.createElement('span');
  message.className = 'home-quote-source';
  message.setAttribute('role', 'status');
  message.textContent = t('想试试其他主题？');
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'home-text-link';
  open.textContent = t('设置') + ' → ' + t('外观');
  open.onclick = () => {
    hint.remove();
    openAppearance();
    document.querySelector<HTMLElement>('.theme-option[aria-pressed="true"]')?.focus();
  };
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'home-text-link is-muted';
  dismiss.textContent = t('知道了');
  dismiss.setAttribute('aria-label', dismiss.textContent + ' · ' + t('关闭主题提示'));
  dismiss.onclick = () => {
    hint.remove();
    document.getElementById('settings')?.focus();
  };
  hint.append(message, open, dismiss);
  toolbar.append(hint);
}
