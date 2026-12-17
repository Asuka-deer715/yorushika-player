import { t } from '../localization/i18n.js';

export function macLoginStorageHint(error: unknown): string | null {
  if (!globalThis.window?.macDesktop || !(error instanceof Error)) return null;
  if (!/系统加密不可用|无法读取已保存的音乐账号/.test(error.message)) return null;
  return t('无法存取登录状态。按 ⌘Q 完全退出后重开。若钥匙串提示 Yorushika 访问自己的 Safe Storage，请自行决定是否允许。无需向他人发送密码。');
}
