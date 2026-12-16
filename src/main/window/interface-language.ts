type DefaultInterfaceLanguage = 'zh-CN' | 'zh-TW';

export function defaultInterfaceLanguage(systemLanguage = ''): DefaultInterfaceLanguage {
  return /^zh-(?:hant|tw|hk|mo)(?:-|$)/i.test(systemLanguage) ? 'zh-TW' : 'zh-CN';
}

let currentLanguage: string = 'zh-CN';

export function setNativeInterfaceLanguage(language: string): void {
  currentLanguage = language;
}

export function nativeInterfaceText(simplified: string, traditional: string, japanese = simplified, english = simplified): string {
  if (currentLanguage === 'ja') return japanese;
  if (currentLanguage === 'en') return english;
  return currentLanguage === 'zh-TW' ? traditional : simplified;
}
