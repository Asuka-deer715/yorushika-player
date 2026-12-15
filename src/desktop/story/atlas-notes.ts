import { atlasText } from './atlas-text.js';
import { interfaceLanguage } from '../localization/i18n.js';
import { entry } from './atlas-evidence.js';
export { trackReferences } from './atlas-evidence.js';

export function atlasNote(id: string, index: number): string {
  const note = entry(id, index);
  if (!note) return '';
  switch (interfaceLanguage()) {
    case 'ja': return note[1];
    case 'en': return note[2];
    default: return atlasText(note[0]);
  }
}
