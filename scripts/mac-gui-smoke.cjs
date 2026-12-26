const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { _electron } = require('playwright-core');

async function smoke(bundle, home, fixtureFfmpeg) {
  const resources = path.join(bundle, 'Contents/Resources');
  const metadata = require(path.join(resources, 'app/package.json'));
  const suffix = process.env.YORUSHIKA_RELEASE_SUFFIX;
  if (suffix) assert.match(suffix, /^review\.[a-f0-9]{7,40}$/);
  assert.equal(metadata.reviewBuild, suffix || undefined);
  const folder = path.join(home, '夜鹿 试听');
  fs.mkdirSync(folder);
  const bundledFfmpeg = path.join(resources, 'ffmpeg/ffmpeg');
  assert.equal(fs.existsSync(bundledFfmpeg), !fixtureFfmpeg);
  const ffmpeg = fixtureFfmpeg || bundledFfmpeg;
  for (const title of ['春', '夏']) {
    execFileSync(ffmpeg, ['-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc', '-t', '30',
      path.join(folder, 'ヨルシカ - ' + title + '.wav')]);
  }
  const data = path.join(home, 'userData');
  const app = await _electron.launch({
    executablePath: path.join(bundle, 'Contents/MacOS/Yorushika'),
    args: ['--mute-audio', '--user-data-dir=' + data, '--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'],
    env: { HOME: home, TMPDIR: home, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', YORUSHIKA_DATA_DIR: home },
  });
  try {
    const errors = [];
    app.context().on('weberror', e => errors.push(e.error().message));
    await app.context().setOffline(true);
    const page = await app.firstWindow();
    assert.equal(await app.evaluate(({ app, dialog }, dir) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });
      return app.isPackaged && app.getPath('userData');
    }, folder), data);
    const menu = (id, dock = false) => app.evaluate(({ Menu, app }, [id, dock]) => {
      (dock ? app.dock.getMenu() : Menu.getApplicationMenu()).getMenuItemById(id).click();
    }, [id, dock]);
    await page.locator('body.brand-ready .tour-skip').click();
    // 提前跳过会先弹出软确认条，需点击「仍要跳过」才会关闭首次引导
    await page.locator('.tour-exit-actions .quiet').click();
    await menu('open-folder');
    await page.waitForFunction(async () => (await window.library.list()).length === 2);
    await page.locator('#navigation [data-route=imports]').click();
    await page.locator('.imp-play-all').click();
    const title = await page.waitForFunction(() =>
      navigator.mediaSession.playbackState === 'playing' && navigator.mediaSession.metadata?.title);
    await menu('next', true);
    await page.waitForFunction(old => navigator.mediaSession.metadata?.title !== old &&
      navigator.mediaSession.playbackState === 'playing' && Number(document.querySelector('#seek').value) > 0, await title.jsonValue());
    await menu('play-pause');
    await page.waitForFunction(() => navigator.mediaSession.playbackState === 'paused');
    await page.locator('#navigation [data-route=atlas]').click();
    await page.locator('#page .atlas-story-tab').click();
    await page.locator('#page .story-options summary').waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS installed DMG, import, transport, Dock, atlas, story' +
      (fixtureFfmpeg ? ' (preview without bundled FFmpeg)' : ' (bundled FFmpeg)'));
  } finally {
    await app.close();
  }
}

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mac-smoke-')));
smoke(path.resolve(process.argv[2]), home, process.argv[3])
  .finally(() => fs.rmSync(home, { recursive: true, force: true }))
  .catch(error => { console.error(error); process.exitCode = 1; });
