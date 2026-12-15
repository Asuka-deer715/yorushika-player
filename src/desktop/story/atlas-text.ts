import { releases } from '../catalog/catalog-data.js';
import { interfaceLanguage, t, traditionalInterfaceText } from '../localization/i18n.js';

// Preserve original Japanese titles such as 声 and 二人称 in Chinese prose.
// Work names on the tie-in line are already in their original spelling.
const titles = new Set(['夏の肖像', '踊る動物', ...releases.flatMap(r => [r.name, ...r.tracks])]);
export function atlasText(text: string, originalTitles = false) {
  if (interfaceLanguage() !== 'zh-TW' || titles.has(text)) return text;
  return text.split(/(《[^《》]+》|「[^「」]+」)/u).map((part, index) => {
    if (index % 2 && (originalTitles || titles.has(part.slice(1, -1)) || /[ぁ-ヿ]/u.test(part))) return part;
    return traditionalInterfaceText(part);
  }).join('');
}

export function atlasTranslate(text: string) {
  return interfaceLanguage() === 'zh-TW' ? atlasText(text) : t(text);
}
