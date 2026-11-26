import {t} from '../localization/i18n.js';

export function greetingAt(date = new Date()): string {
 const hour = date.getHours();
 if (hour < 5) return t('夜深了');
 if (hour < 11) return t('早上好');
 if (hour < 14) return t('中午好');
 if (hour < 18) return t('下午好');
 return t('晚上好');
}

export function updateHomeGreeting(): void {
 const greeting = document.querySelector<HTMLElement>('[data-home-greeting]');
 const text = greeting?.querySelector('span');
 if (text) text.textContent = greetingAt();
}

let greetingUntil = 0;
export function mountHomeGreeting(): void {
 const greeting = document.querySelector<HTMLElement>('[data-home-greeting]');
 if (!greeting) return;
 if (!greetingUntil) greetingUntil = Date.now() + 4000;
 const remaining = greetingUntil - Date.now();
 if (remaining <= 0) { greeting.remove(); return; }
 window.setTimeout(() => {
  if (!greeting.isConnected) return;
  greeting.classList.add('is-leaving');
  window.setTimeout(() => greeting.remove(), 750);
 }, remaining);
}
