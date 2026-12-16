'use strict';
const {isMainThread, parentPort, workerData} = require('node:worker_threads');
const {gunzipSync} = require('node:zlib');
const {verified} = require('./kana-dictionary.cjs');

const han = /\p{Script=Han}/u;
const kana = /[ぁ-ゖァ-ヺ]/u;
const hiragana = s => s.replace(/[ァ-ヶ]/g, ch => String.fromCodePoint(ch.codePointAt(0) - 96));

function validLines(lines) {
  let size = 0;
  return Array.isArray(lines) && lines.length <= 1000 && lines.every(line =>
    typeof line === 'string' && line.length <= 512 && (size += line.length) <= 65536);
}

/** A NUL-delimited IPADIC feature buffer, then zero padding. Column 8 is reading, not pronunciation. */
function makeLexicon(data) {
  if (!verified(data)) throw Error('dictionary mismatch');
  const raw = gunzipSync(data, {maxOutputLength:41943040});
  const result = new Map();
  for (let i = 0; i < raw.length && raw[i] !== 0;) {
    const end = raw.indexOf(0, i);
    if (end < 0) throw Error('invalid entry');
    const fields = raw.toString('utf8', i, end).split(',');
    i = end + 1;
    const [surface, pos, detail] = fields;
    if (!han.test(surface) || surface.length > 32 || fields.length !== 10 ||
        pos === '接頭詞' || detail === '接尾' || detail === '固有名詞' ||
        !/^[ァ-ヶー]{1,40}$/.test(fields[8])) continue;
    const reading = hiragana(fields[8]);
    const old = result.get(surface);
    // Ambiguity is sticky: a later homograph never makes a word unambiguous again.
    result.set(surface, old === undefined || old === reading ? reading : '');
  }
  return result;
}

/** Offsets are UTF-16 boundaries for slicing the exact displayed text; do not touch timing indices. */
function alignedReading(word, reading, offset) {
  const match = /^([ぁ-ゖァ-ヶー]*)([\p{Script=Han}々]+)([ぁ-ゖァ-ヶー]*)$/u.exec(word);
  if (!match || !reading) return null;
  const [, prefix, base, suffix] = match;
  if (!reading.startsWith(hiragana(prefix)) || !reading.endsWith(hiragana(suffix))) return null;
  const text = reading.slice(prefix.length, reading.length - suffix.length);
  if (!/^[ぁ-ゖ][ぁ-ゖー]{0,29}$/.test(text)) return null;
  const start = offset + prefix.length;
  return {start, end:start + base.length, text};
}

function annotate(lines, lexicon, segmenter) {
  if (!validLines(lines)) throw Error('input too large');
  // A lone short kanji title is not proof of Japanese. Require kana somewhere in this original track.
  const japanese = lines.some(line => kana.test(line));
  return lines.map(line => {
    const ranges = [];
    if (!japanese || !han.test(line)) return ranges;
    if (!kana.test(line) && !/^[\p{Script=Han}々]{1,12}$/u.test(line)) return ranges;
    for (const {segment, index} of segmenter.segment(line)) {
      const reading = lexicon.get(segment);
      if (!reading) continue;
      const range = alignedReading(segment, reading, index);
      if (range) ranges.push(range);
    }
    return ranges;
  });
}

if (!isMainThread && workerData?.kind === 'local-kana') {
  const lexicon = makeLexicon(workerData.data);
  if (!Intl.Segmenter.supportedLocalesOf(['ja']).length) throw Error('missing Japanese ICU');
  const segmenter = new Intl.Segmenter('ja', {granularity:'word'});
  parentPort.on('message', ({id, lines}) => {
    try { parentPort.postMessage({id, ranges:annotate(lines, lexicon, segmenter)}); }
    catch { parentPort.postMessage({id, ranges:null}); }
  });
}
module.exports = {validLines, alignedReading, makeLexicon, annotate};
