import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { classify, testGroup } from '../scripts/ci-scope.mjs';

test('documentation and translation-only changes do not trigger playback or packaging', () => {
 assert.deepEqual(classify(['README.md','docs/developer/readme.md']), {runtime:false, playback:false, package:false});
 assert.deepEqual(classify(['src/desktop/localization/translations.ts']), {runtime:true, playback:false, package:false});
});
test('matching and shared desktop changes run playback but do not rebuild installers', () => {
 for (const file of ['src/desktop/catalog/catalog-matching.ts','src/shared/media-name.ts','src/main/main.cjs','src/desktop/app.ts','tests/playback-mode.test.js'])
  assert.deepEqual(classify([file]), {runtime:true, playback:true, package:false}, file);
});
test('installer-only changes run packaging, and lockfiles, CI, release and unknown paths fail open', () => {
 for(const file of ['scripts/installer.iss','scripts/create-win-update.cjs','scripts/apply-win-update.cjs','scripts/win-update-common.cjs','tests/windows-update.test.js'])assert.deepEqual(classify([file]), {runtime:true, playback:false, package:true},file);
 const all={runtime:true, playback:true, package:true};
 for (const file of ['package-lock.json','.github/workflows/ci.yml','toolchain.toml'])
  assert.deepEqual(classify([file]), all);
 assert.deepEqual(classify(['README.md'], {release:true}), all);
 assert.deepEqual(classify([]), all);
});
test('Mac package, installer art, shell and smoke tests select the Apple Silicon job', () => {
 for (const file of ['scripts/package-mac.cjs', 'scripts/mac-installer/summer.jpg', 'src/main/window/mac-menu.cjs', 'scripts/verify-mac.sh', 'scripts/mac-gui-smoke.cjs', 'tests/package-mac.test.js']) {
  const plan = classify([file]);
  assert.ok(plan.package || plan.playback, file);
 }
});
test('playback and general suites cover every test without duplicating files', () => {
 const files=readdirSync('tests').filter(name=>name.endsWith('.test.js'));
 const play=testGroup(files,'playback'), general=testGroup(files,'general');
 assert.ok(play.includes('catalog-matching.test.js'));
 assert.ok(play.includes('playback-mode.test.js'));
 assert.ok(general.includes('ci-scope.test.js'));
 assert.deepEqual([...play,...general].sort(),files.sort());
});

test('mobile paths are excluded from desktop jobs including mixed documentation changes', () => {
 const mobile = ['android/app/build.gradle.kts', 'ios/Sources/App.swift', '.github/workflows/mobile-ci.yml', '.github/workflows/build-ios.yml'];
 assert.deepEqual(classify(mobile), {runtime:false, playback:false, package:false});
 assert.deepEqual(classify([...mobile, 'README.md']), {runtime:false, playback:false, package:false});
 assert.deepEqual(classify([...mobile, 'src/shared/media-name.ts']), {runtime:true, playback:true, package:false});
});
