import { parseRuby } from './card-generator/ruby.js';

/** Text for on-screen display/search only; keep the source line for timing, storage and export. */
export function plainPlaybackLyric(source) {
  return parseRuby(source).map(segment => segment.t ?? segment.b).join('');
}

export function hasPlaybackFurigana(source) {
  return parseRuby(source).some(segment => segment.r !== undefined);
}

/** Search both the displayed base and a line with explicit readings in place of bases. */
export function playbackLyricSearchText(source) {
  const segments = parseRuby(source);
  return {
    base: segments.map(segment => segment.t ?? segment.b).join(''),
    readings: segments.some(segment => segment.r !== undefined)
      ? segments.map(segment => segment.t ?? segment.r).join('')
      : '',
  };
}


/**
 * Reuses the lyric-card syntax, never inserts supplied markup, and never mutates the source.
 * Return whether this line contained an explicitly annotated segment, independently of visibility.
 */
export function renderPlaybackFurigana(host, source, show) {
  const segments = parseRuby(source);
  const annotated = segments.some(segment => segment.r !== undefined);
  if (!show || !annotated) {
    host.textContent = segments.map(segment => segment.t ?? segment.b).join('');
    return annotated;
  }
  const doc = host.ownerDocument;
  const children = segments.map(segment => {
    if (segment.r === undefined) return doc.createTextNode(segment.t);
    const ruby = doc.createElement('ruby');
    ruby.className = 'playback-furigana';
    ruby.style.rubyPosition = 'over';
    const reading = doc.createElement('rt');
    reading.textContent = segment.r;
    reading.setAttribute('aria-hidden', 'true');
    reading.style.fontSize = '.55em';
    reading.style.userSelect = 'none';
    ruby.append(doc.createTextNode(segment.b), reading);
    return ruby;
  });
  host.replaceChildren(...children);
  return annotated;
}
