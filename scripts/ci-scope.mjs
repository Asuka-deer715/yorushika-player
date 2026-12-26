import { execFileSync } from 'node:child_process';
import { appendFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const mobileOnly = /^(?:android\/|ios\/|\.github\/workflows\/(?:mobile-ci|build-ios)\.yml$)/;
const docsOnly = /^(?:docs\/|(?:[^/]+\/)*(?:readme(?:\.[^/]+)?|changelog|contributing|security|code_of_conduct|license|notice)(?:\.(?:md|txt|rst))?$|.*\.(?:md|rst)$)/i;
const packaging = /^(?:\.github\/workflows\/|scripts\/(?:package|installer|check-installer|build-installer|apply-windows-icon|apply-win-update|create-win-update|win-update-common|source-launcher|start|linux-gui|build)|start\.(?:cmd|sh)$|package(?:-lock)?\.json$|tests\/(?:package|installer|platform-linux|windows-update))/i;
const desktopCode = /^(?:src\/|scripts\/|tests\/|\.github\/|package(?:-lock)?\.json$|start\.(?:cmd|sh)$)/;
const knownDecorative = /^src\/(?:desktop\/(?:assets\/|localization\/)|renderer\/.+\.(?:png|jpe?g|webp|svg)$)/i;
const chosenTests = /^(?:album-|atlas-|catalog-|default-hooks|instrumental-|listen-together|media-name|netease-|online-|playback-|player-|queue-|recovery-|source-|track-|tousaku-home)/i;
const checkInfra = /^(?:\.github\/|scripts\/ci-|tests\/ci-|package(?:-lock)?\.json$)/;

export function classify(paths, { force = false, release = false } = {}) {
 if (force || release || !paths.length) return { runtime: true, playback: true, package: true };
 const work = paths.filter(file => !docsOnly.test(file) && !mobileOnly.test(file));
 const uncertain = work.some(file => !desktopCode.test(file));
 return {
  runtime: work.length > 0,
  playback: uncertain || work.some(file => checkInfra.test(file) || (!knownDecorative.test(file) && desktopCode.test(file) && !packaging.test(file))),
  package: uncertain || work.some(file => packaging.test(file)),
 };
}

function changedPaths(base, head) {
 const sha = /^[a-f0-9]{40}$/i;
 if (!sha.test(base ?? '') || !sha.test(head ?? '') || /^0+$/.test(base)) return null;
 try {
  // PR provides its base/head SHAs; pushes compare the before/after trees.
  const start = process.env.GITHUB_EVENT_NAME === 'pull_request'
   ? execFileSync('git', ['merge-base', base, head], { encoding: 'utf8' }).trim()
   : base;
  const result = execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', start, head, '--'], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  return result.split('\0').filter(Boolean);
 } catch { return null; } // Missing history must never silently skip checks.
}

export function testGroup(filenames, lane) {
 if (!['playback', 'general'].includes(lane)) throw new Error('Invalid test lane');
 return filenames.filter(name => name.endsWith('.test.js') && chosenTests.test(name) === (lane === 'playback'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 if (process.argv[2] === 'test') {
  const files = testGroup(readdirSync('tests'), process.argv[3]).map(file => 'tests/' + file);
  if (!files.length) throw new Error('No tests selected for this lane');
  execFileSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
 } else {
  const files = changedPaths(process.env.CI_BASE, process.env.CI_HEAD);
  const plan = classify(files ?? [], { force: files === null || process.env.GITHUB_EVENT_NAME === 'workflow_dispatch', release: /^refs\/tags\/v/.test(process.env.GITHUB_REF ?? '') });
  const output = Object.entries(plan).map(([key, value]) => key + '=' + value).join('\n') + '\n';
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, output, 'utf8');
  process.stdout.write(output);
 }
}
