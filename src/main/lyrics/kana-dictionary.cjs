'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash, randomUUID} = require('node:crypto');

// kuromoji@0.1.2 (takuyaa/kuromoji.js d0357c1427acb912815fc8ab59f284dd08bad0fa).
// Only the IPADIC data file is consumed; no package code or installation scripts.
// Source tar SHA-512 (base64): V0dUf+C2LpcPEXhoHLMAop/bOht16Dyr+mDiIE39yX3vqau7p80De/koFqpiTcL1zzdZlc3xuHZ8u5gjYRfFaQ==
// Copyright and redistribution conditions: IPADIC-NOTICE.txt (bundled verbatim).
const SOURCE = 'https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/tid_pos.dat.gz';
const HASH = '60dbfc99a6ab993f30c5dab648bec6ad7f9aaefa5c14e1843837d95e509f8895';
const SIZE = 5916009;

function verified(data) {
  return data.length === SIZE && createHash('sha256').update(data).digest('hex') === HASH;
}

async function cached(file) {
  try {
    const stat = await fs.lstat(file);
    if (!stat.isFile() || stat.size !== SIZE) return null;
    const data = await fs.readFile(file);
    return verified(data) ? data : null;
  } catch { return null; }
}

// Only an explicit install request may reach this function. No lyric, song, or account input.
async function install(file, fetchData) {
  if (await cached(file)) return true;
  const response = await fetchData(SOURCE, {
    credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(45000),
  });
  // Electron net.fetch can return an empty Response.url. The request is constant, redirects are
  // forbidden and the downloaded bytes must independently match the pinned digest.
  if (!response.ok || response.status !== 200 || response.redirected ||
      (response.url !== SOURCE && response.url !== '') || !response.body) {
    throw Error('dictionary source');
  }
  const size = response.headers.get('content-length');
  if (size !== null && Number(size) !== SIZE) throw Error('dictionary size');
  const data = Buffer.alloc(SIZE);
  let offset = 0;
  for await (const chunk of response.body) {
    if (offset + chunk.byteLength > SIZE) throw Error('dictionary overflow');
    data.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (offset !== SIZE || !verified(data)) throw Error('dictionary checksum');
  const temporary = file + '.' + randomUUID() + '.tmp';
  await fs.mkdir(path.dirname(file), {recursive:true});
  try {
    await fs.writeFile(temporary, data, {flag:'wx', mode:0o600});
    await fs.rename(temporary, file);
  } finally { await fs.unlink(temporary).catch(() => {}); }
  return true;
}

module.exports = {cached, install, verified};
