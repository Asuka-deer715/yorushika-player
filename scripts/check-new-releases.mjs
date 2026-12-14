/**
 * 自动巡检夜鹿（ヨルシカ）新发行作品脚本：
 * 1. 读取本地 catalog-data.ts 与 catalog-updates.json 中已收录的专辑/单曲；
 * 2. 通过公开 iTunes Search / Lookup API 检查是否有新的官方发行；
 * 3. 发现新作品时写入 catalog-updates.json（由 GitHub Actions 自动创建 PR 供维护者确认合并）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG_DATA_PATH = path.join(ROOT, 'src', 'desktop', 'catalog', 'catalog-data.ts');
const RELEASE_DESC_PATH = path.join(ROOT, 'src', 'desktop', 'catalog', 'release-description.ts');
const UPDATES_PATH = path.join(ROOT, 'catalog-updates.json');

/** 规范化标题用于去重（去除常见 - Single / - EP 后缀、空白与标点）。 */
function normalizeTitle(raw) {
  return String(raw || '')
    .replace(/\s*-\s*(?:Single|EP)$/i, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '');
}

/** 从现有源码和 catalog-updates.json 收集已收录的标题、日期与 Apple Music 专辑 ID。 */
function loadExistingIndex() {
  const catalogSrc = fs.readFileSync(CATALOG_DATA_PATH, 'utf8');
  const descSrc = fs.readFileSync(RELEASE_DESC_PATH, 'utf8');
  const updates = JSON.parse(fs.readFileSync(UPDATES_PATH, 'utf8'));

  const knownTitles = new Set();
  const knownAppleIds = new Set();

  // 提取 catalog-data.ts 中所有已收录作品名与单曲名
  for (const m of catalogSrc.matchAll(/release\('[^']+','([^']+)'/g)) knownTitles.add(normalizeTitle(m[1]));
  for (const m of catalogSrc.matchAll(/\['([^']+)','\d{4}-\d{2}-\d{2}'/g)) knownTitles.add(normalizeTitle(m[1]));
  for (const m of catalogSrc.matchAll(/name:'([^']+)'/g)) knownTitles.add(normalizeTitle(m[1]));

  // 提取 release-description.ts 中已登记的 Apple Music 专辑 ID
  for (const m of descSrc.matchAll(/music\.apple\.com\/album\/(\d+)/g)) knownAppleIds.add(m[1]);

  // 提取 catalog-updates.json 中已登记的条目
  for (const item of updates.releases || []) {
    knownTitles.add(normalizeTitle(item.name));
  }
  for (const url of Object.values(updates.appleMusicUrls || {})) {
    const id = String(url).match(/\/album\/(\d+)/)?.[1];
    if (id) knownAppleIds.add(id);
  }

  return { updates, knownTitles, knownAppleIds };
}

/** 仅接受明确属于 ヨルシカ / Yorushika 本体的近期发行，排除无关艺人或纯伴奏版本。 */
function isOfficialBandAlbum(item) {
  const artist = String(item.artistName || '').trim().toLowerCase();
  if (artist !== 'ヨルシカ' && artist !== 'yorushika') return false;
  const name = String(item.collectionName || '');
  if (/\b(?:instrumental|karaoke|off vocal)\b/i.test(name)) return false;
  const date = String(item.releaseDate || '').slice(0, 10);
  // 仅关注 2026-03-04（《二人称》）之后的新发行，避免误拉历史上已归入专辑的旧先行单曲
  return date > '2026-10-14';
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'yorushika-player-catalog-checker/1.0' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function main() {
  const { updates, knownTitles, knownAppleIds } = loadExistingIndex();
  const search = await fetchJson(
    'https://itunes.apple.com/search?term=' + encodeURIComponent('ヨルシカ') + '&entity=album&country=jp&limit=30',
  );
  const candidates = (search.results || []).filter(isOfficialBandAlbum);

  let added = 0;
  for (const item of candidates) {
    const appleId = String(item.collectionId || '');
    const cleanName = String(item.collectionName || '').replace(/\s*-\s*(?:Single|EP)$/i, '').trim();
    const norm = normalizeTitle(cleanName);
    if (!appleId || !cleanName || knownAppleIds.has(appleId) || knownTitles.has(norm)) continue;

    // 查询完整曲目列表
    const lookup = await fetchJson(`https://itunes.apple.com/lookup?id=${appleId}&entity=song&country=jp`);
    const tracks = (lookup.results || [])
      .filter(r => r.wrapperType === 'track' && r.trackName)
      .map(r => String(r.trackName).trim());
    if (!tracks.length) continue;

    const releaseDate = String(item.releaseDate || '').slice(0, 10);
    const id = `remote-apple-${appleId}`;
    const appleUrl = `https://music.apple.com/album/${appleId}`;

    updates.releases.push({
      id,
      name: cleanName,
      date: releaseDate,
      category: 'band',
      tracks,
      source: appleUrl,
    });
    updates.descriptions[id] = `ヨルシカ于 ${releaseDate} 发行的作品，共收录 ${tracks.length} 首曲目。`;
    updates.appleMusicUrls[id] = appleUrl;

    knownAppleIds.add(appleId);
    knownTitles.add(norm);
    added++;
    console.log(`[NEW] ${releaseDate} ${cleanName} (${tracks.length} tracks) -> ${appleUrl}`);
  }

  if (added > 0) {
    updates.updatedAt = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(UPDATES_PATH, JSON.stringify(updates, null, 2) + '\n', 'utf8');
    console.log(`已写入 ${added} 条新发行记录到 catalog-updates.json`);
  } else {
    console.log('未发现新的未收录发行作品。');
  }
}

main().catch(err => {
  console.error('巡检新发行失败:', err);
  process.exit(1);
});
