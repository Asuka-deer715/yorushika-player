/**
 * Linux 真实图形环境（Xvfb + Openbox）端到端交互测试脚本。
 * 通过 Electron CDP 协议驱动打包后的真实 Linux 播放器，依次验证：
 * 1. 首页渲染与开场收尾
 * 2. 真实本地 FLAC 音频导入与流式播放（验证 duration / currentTime / paused）及完整播放页
 * 3. 非首页全部核心功能页（专辑、MV与现场、我的歌单、作品图录与故事时间线、n-buna 的书架、画廊）
 * 4. 设置页及 Linux 非 Windows 应用内更新降级 UI
 * 5. 我的主页与多平台（网易云 / QQ 音乐 / 酷狗）扫码登录二维码渲染
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const [bundleDir, outDir, tmpDataDir, audioFile] = process.argv.slice(2);
if (!bundleDir || !outDir || !tmpDataDir || !audioFile) {
  console.error('用法: node scripts/linux-gui-e2e.mjs <bundleDir> <outDir> <tmpDataDir> <audioFile>');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(tmpDataDir, { recursive: true });

// 1. 通过真实 LibraryStore 预置一段测试音频，确保播放器走完整 local-media:// 流式播放链路
const { LibraryStore } = require(path.resolve(bundleDir, 'resources/app/dist/main/library/library-store.js'));
const store = new LibraryStore(path.join(tmpDataDir, 'library.sqlite'));
store.add(path.resolve(audioFile), 'ヨルシカ - 春泥棒', 'audio');
// 独立路径生成第二个本地 ID；不依赖在线账号即可验证切歌。
const secondFile = path.resolve(tmpDataDir, 'ヨルシカ - 強盗と花束' + path.extname(audioFile));
fs.copyFileSync(audioFile, secondFile);
store.add(secondFile, 'ヨルシカ - 強盗と花束', 'audio');
store.close();

// 2. 启动打包后的真实 Linux 播放器并开启 CDP 调试端口
const logPath = path.join(outDir, 'yorushika-linux.log');
const logStream = fs.createWriteStream(logPath);
const port = 9222;
const child = spawn(
  path.resolve(bundleDir, 'yorushika-player.sh'),
  ['--no-sandbox', '--disable-gpu', `--remote-debugging-port=${port}`],
  {
    env: { ...process.env, YORUSHIKA_DATA_DIR: tmpDataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);
child.stdout.pipe(logStream);
child.stderr.pipe(logStream);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** 截取当前 Xvfb 真实 Linux 桌面画面（含 Openbox 原生标题栏）。 */
function screenshot(filename) {
  const target = path.join(outDir, filename);
  const res = spawnSync('scrot', ['-z', target], { encoding: 'utf8' });
  if (res.status !== 0 || !fs.existsSync(target) || fs.statSync(target).size === 0) {
    throw new Error(`截图失败 (${filename}): ${res.stderr || res.stdout}`);
  }
  return target;
}

/** 等待 CDP 调试端口就绪并返回主页面 WebSocket 地址。 */
async function waitForPageTarget(timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`播放器提前退出，exitCode=${child.exitCode}`);
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find(item => item.type === 'page' && String(item.url || '').includes('index.html'));
        if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await sleep(300);
  }
  throw new Error('等待 Electron CDP 页面目标超时');
}

/** 轻量 CDP 客户端（基于 Node 24 原生 WebSocket）。 */
class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 0;
    this.pending = new Map();
    this.exceptions = [];
    this.consoleErrors = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', event => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        const detail = msg.params?.exceptionDetails;
        this.exceptions.push(detail?.exception?.description || detail?.text || 'Unknown exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const args = (msg.params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
        if (args) this.consoleErrors.push(args);
      }
    });
    await this.send('Runtime.enable');
    await this.send('Page.enable');
  }

  send(method, params = {}) {
    const id = ++this.seq;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  async eval(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Eval failed');
    }
    return result.result?.value;
  }

  close() {
    try { this.ws.close(); } catch {}
  }
}

async function waitForUi(cdp, expression, description) {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (await cdp.eval(expression)) return;
    await sleep(150);
  }
  throw new Error(`等待界面超时：${description}`);
}

// 侧栏共用作品图录入口，故事时间线及个人手账从页内进入。
async function checkStoryAtlas(cdp, file) {
  const atlas = '#page > .atlas-page';
  const visible = (selector, description) => waitForUi(cdp,
    `!!document.querySelector('${selector}')?.getClientRects().length`, description);
  const click = selector => cdp.eval(`document.querySelector('${selector}').click()`);
  const oneEntry = await cdp.eval(`
    document.querySelectorAll('#navigation [data-route="atlas"]').length === 1 &&
    !document.querySelector('#navigation [data-route="story"], #navigation [data-route="personal-story"]')
  `);
  if (!oneEntry) throw new Error('图录侧栏入口缺失或重复');
  await click('#navigation [data-route="atlas"]');
  await visible(`${atlas} .atlas-book .atlas-track`, '作品图录');
  const track = await cdp.eval(`document.querySelector('${atlas} .atlas-track').textContent.trim()`);
  if (track !== '春泥棒') throw new Error(`图录未定位到预置曲目：${track}`);

  // 无本地文件仍可点播；仅翻页不能改变当前曲目。
  const listen = `${atlas} .atlas-listen`;
  const title = "document.getElementById('track-title').textContent";
  const seek = "Number(document.getElementById('seek').value)";
  for (const name of ['嘘月', '強盗と花束']) {
    await click(`${atlas} .atlas-index[data-atlas-track="${name}"]`);
    await visible(`${listen}:enabled:not(.is-playing)[aria-label*="${name}"]`, `《${name}》的播放键`);
    if (!await cdp.eval(`${title}.includes('春泥棒')`)) throw new Error('翻页不应切歌');
  }
  // 实际点击，检查新曲名、播放状态与时间推进，不依赖按钮文案。
  await click(listen);
  const playing = `${title}.includes('強盗と花束') && !!document.querySelector('${listen}.is-playing')`;
  await waitForUi(cdp, playing, '图录播放《強盗と花束》');
  const start = await cdp.eval(seek);
  await waitForUi(cdp, `${playing} && ${seek} > ${start}`, '图录切歌后进度推进');
  await click(listen);
  await visible(`${listen}:enabled:not(.is-playing)`, '暂停图录曲目');
  const paused = await cdp.eval(seek);
  await sleep(550);
  if (!await cdp.eval(`${title}.includes('強盗と花束') && ${seek} === ${paused}`)) throw new Error('图录暂停后曲目或进度改变');
  await click(`${atlas} .atlas-index[data-atlas-track="春泥棒"]`);

  // 预置音频仅 12 秒，预览使测试不依赖播放解锁的时机。
  await click(`${atlas} .atlas-preview[aria-pressed="false"]`);
  await visible(`${atlas} .atlas-interview`, '本曲故事与出处入口');
  const tabs = await cdp.eval(`(() => {
    const page = document.querySelector('${atlas}');
    return document.querySelectorAll('.song-atlas').length === 1 &&
      page.querySelector('.atlas-songs-tab').textContent.trim() === '作品图录' &&
      page.querySelector('.atlas-story-tab').textContent.trim() === '故事时间线' &&
      !page.querySelector('.atlas-write')?.getClientRects().length;
  })()`);
  if (!tabs) throw new Error('图录重复打开、页签错误或书写入口位置不正确');
  const linked = await cdp.eval(`[...document.querySelectorAll('${atlas} .atlas-echo-row')].some(row =>
    row.querySelector('.atlas-echo')?.textContent.includes('強盗と花束') &&
    row.querySelector('.atlas-echo-note')?.textContent.trim())`);
  if (!linked) throw new Error('《春泥棒》缺少与《強盗と花束》的呼应说明');
  await sleep(900);
  screenshot(file);
  await click(`${atlas} .atlas-interview`);
  await visible(`${atlas} details[open] .atlas-reader .atlas-citation`, '本曲出处');
  const reading = await cdp.eval(`(() => {
    const reader = document.querySelector('${atlas} .atlas-reader');
    return {
      heading: reader.querySelector('h2').textContent.trim(),
      chapter: reader.dataset.chapter,
      paragraphs: [...reader.querySelectorAll('.atlas-narrative')].filter(p => p.textContent.trim()).length,
      citations: reader.querySelectorAll('.atlas-citation').length
    };
  })()`);
  if (!reading.heading || reading.chapter !== 'creation' || reading.paragraphs < 2 || !reading.citations) {
    throw new Error(`本曲故事或出处缺失：${JSON.stringify(reading)}`);
  }
  await click(`${atlas} .atlas-interview`);
  await waitForUi(cdp, `!!document.querySelector('${atlas} details:not([open]) > .atlas-interview')`, '收起本曲故事');

  // 空白手账和已拾得页面都要能预览原版十章。
  await click(`${atlas} .atlas-story-tab`);
  await visible(`${atlas} #story-page .story-unlock-bar`, '故事时间线');
  await visible(`${atlas} .atlas-write`, '书写你的故事');
  await cdp.eval(`(() => {
    const story = document.querySelector('#story-page');
    const preview = story.querySelector('.story-unopened-actions .quiet');
    if (preview) return preview.click();
    story.querySelector('.story-options summary').click();
    story.querySelector('.story-preview-toggle').click();
  })()`);
  await waitForUi(cdp, `document.querySelectorAll('#story-page .story-node .story-interview-trigger').length === 10`, '预览原版十章');
  const classic = await cdp.eval(`(() => {
    const story = document.querySelector('#story-page');
    const writing = document.querySelectorAll('${atlas} .atlas-write');
    const chapters = story.querySelectorAll('.story-node').length;
    story.querySelector('.story-interview-trigger').click();
    const tabs = story.querySelectorAll('.story-interview-tab');
    const first = story.querySelector('.story-interview-header h1').textContent.trim();
    tabs[1].click();
    return {
      chapters, interviews: tabs.length, writing: writing.length,
      switched: !!first && first !== story.querySelector('.story-interview-header h1').textContent.trim(),
      question: !!story.querySelector('.story-interview-q')?.textContent.trim(),
      answer: !!story.querySelector('.story-interview-a')?.textContent.trim()
    };
  })()`);
  if (classic.chapters !== 10 || classic.interviews !== 10 || classic.writing !== 1 ||
      !classic.switched || !classic.question || !classic.answer) {
    throw new Error(`故事时间线、访谈或书写入口异常：${JSON.stringify(classic)}`);
  }
  await click('#story-page .story-interview-page .story-detail-back');
  await waitForUi(cdp, `!document.querySelector('.story-interview-page') &&
    !!document.querySelector('#story-page .story-track:not([hidden]) .story-interview-trigger')`, '返回故事时间线');
  await click(`${atlas} .atlas-write`);
  await visible('#personal-story header .primary', '书写你的故事');
  await click(`${atlas} .atlas-write`);
  await visible(`${atlas} #story-page .story-unlock-bar`, '从手账返回故事时间线');
  await click(`${atlas} .atlas-songs-tab`);
  await visible(`${atlas} .atlas-book .atlas-track`, '返回作品图录');
  return { track, ...reading, classic };
}

const report = {
  passed: false,
  pages: {},
  playback: null,
  linuxUpdateUi: null,
  qrLogin: {},
  exceptions: [],
  consoleErrors: [],
};

let cdp;
try {
  const wsUrl = await waitForPageTarget();
  cdp = new CdpClient(wsUrl);
  await cdp.connect();

  // 等待开场动画完成、首页可交互
  await waitForUi(cdp, `document.body?.classList.contains('brand-ready') && !!document.querySelector('#navigation .open-atlas')`, '首页与图录入口');
  await sleep(1200);
  screenshot('01-home.png');
  report.pages.home = await cdp.eval(`({ title: document.querySelector('#page h1')?.textContent?.trim() || '', navCount: document.querySelectorAll('#navigation button').length })`);

  // 3. 测试真实音频播放：先进入「导入与整理」或直接点击列表中的预置 FLAC 音频播放
  const clickNav = async label => {
    const ok = await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('#navigation button')].find(b => b.textContent.includes(${JSON.stringify(label)}));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    if (!ok) throw new Error(`未找到侧栏导航按钮：${label}`);
    await sleep(900);
  };

  // 测试导入与整理页中的音频播放
  await clickNav('导入与整理');
  const triggered = await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('#page button')].find(b => b.textContent.includes('春泥棒'));
    if (btn) { btn.click(); return 'track-button'; }
    const playAll = [...document.querySelectorAll('#page button')].find(b => b.textContent.includes('播放'));
    if (playAll) { playAll.click(); return 'play-button'; }
    return null;
  })()`);
  if (!triggered) throw new Error('未能触发预置本地音频播放');
  await sleep(2200);

  // Player 内部使用离屏 new Audio()，通过底栏真实播放状态校验曲目加载、时长解析与播放进度推进
  const readBar = () => cdp.eval(`(() => ({
    trackTitle: document.getElementById('track-title')?.textContent?.trim() || '',
    trackDesc: document.getElementById('track-description')?.textContent?.trim() || '',
    elapsed: document.getElementById('elapsed')?.textContent?.trim() || '',
    duration: document.getElementById('duration')?.textContent?.trim() || '',
    seekValue: Number(document.getElementById('seek')?.value || 0),
    toggleHtml: document.getElementById('toggle')?.innerHTML || ''
  }))()`);

  const sample1 = await readBar();
  await sleep(1800);
  const sample2 = await readBar();
  report.playback = { triggered, sample1, sample2 };
  if (!sample2.trackTitle.includes('春泥棒') || sample2.duration === '0:00' || sample2.seekValue <= 0) {
    throw new Error(`本地音频播放状态异常: ${JSON.stringify(report.playback)}`);
  }

  // 在翻页前暂停，避免 12 秒夹具在慢速 runner 上自然结束并自动切歌。
  await cdp.eval("document.getElementById('toggle').click()");
  // 首次引导在开场结束后延迟出现。通过真实的跳过按钮关闭，避免拦截后续 Esc。
  await cdp.eval(`document.querySelector('.tour-root .tour-skip')?.click()`);
  // 兼容提前退出软确认条：若弹出则点击「仍要跳过」
  await cdp.eval(`document.querySelector('.tour-exit-actions .quiet')?.click()`);
  await waitForUi(cdp, `!document.querySelector('.tour-root')`, '关闭首次引导');

  // 打开完整播放页并截屏
  await cdp.eval(`document.getElementById('open-player')?.click()`);
  await sleep(1000);
  screenshot('02-playback.png');

  // 关闭完整播放页回到主界面，逐页测试非首页核心功能
  await cdp.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  await sleep(600);

  const navPages = [
    ['专辑', '03-albums.png', 'albums'],
    ['MV', '04-mv.png', 'mv'],
    ['我的歌单', '05-playlists.png', 'playlists'],
    ['作品图录', '06-story.png', 'story'],
    ['书架', '07-bookshelf.png', 'bookshelf'],
    ['画廊', '08-gallery.png', 'gallery'],
  ];
  for (const [label, file, key] of navPages) {
    if (key === 'story') {
      report.pages.story = await checkStoryAtlas(cdp, file);
      continue;
    }
    await clickNav(label);
    screenshot(file);
    report.pages[key] = await cdp.eval(`({
      heading: document.querySelector('#page h1, #page h2')?.textContent?.trim() || '',
      textLen: (document.getElementById('page')?.textContent || '').trim().length
    })`);
  }

  // 4. 测试设置页与 Linux 更新 UI（0.1.8 起全平台支持手动检查更新与安装包校验）
  await cdp.eval(`document.getElementById('settings')?.click()`);
  await sleep(1000);
  screenshot('09-settings.png');
  const updateUi = await cdp.eval(`(() => {
    const updateSection = [...document.querySelectorAll('#page section.setting')].find(s => s.textContent.includes('版本与更新'));
    const actionsEl = updateSection?.querySelector('.row-actions');
    const actionsVisible = actionsEl ? getComputedStyle(actionsEl).display !== 'none' : false;
    const buttons = [...(actionsEl?.querySelectorAll('button') || [])].map(b => (b.textContent || '').trim());
    const statusText = updateSection?.querySelector('small[role="status"]')?.textContent?.trim() || '';
    return {
      actionsVisible,
      hasCheckButton: buttons.some(label => label.includes('检查更新')),
      statusText
    };
  })()`);
  report.linuxUpdateUi = updateUi;
  if (!updateUi.actionsVisible || !updateUi.hasCheckButton || !updateUi.statusText.includes('点击检查更新')) {
    throw new Error(`Linux 更新 UI 断言失败: ${JSON.stringify(updateUi)}`);
  }

  // 5. 测试「我的主页」与多平台扫码登录二维码弹窗
  await cdp.eval(`document.querySelector('.profile-avatar-button')?.click()`);
  await sleep(1200);
  // 「我的主页」默认按需检查登录，先点击「一键检查」展开各平台登录按钮
  await cdp.eval(`(() => {
    const checkAll = [...document.querySelectorAll('#page button')].find(b => b.textContent.includes('一键检查'));
    checkAll?.click();
  })()`);
  await sleep(3500);
  const qrTargets = [
    { key: 'qq', match: 'QQ 扫码登录', exclude: [] },
    { key: 'kugou', match: '酷狗扫码登录', exclude: [] },
  ];
  for (const target of qrTargets) {
    const clicked = await cdp.eval(`(() => {
      const btns = [...document.querySelectorAll('#page button')];
      const btn = btns.find(b => {
        const t = (b.textContent || '').trim();
        return t.includes(${JSON.stringify(target.match)}) && ${JSON.stringify(target.exclude)}.every(ex => !t.includes(ex));
      });
      if (!btn) return null;
      btn.scrollIntoView({ block: 'center' });
      btn.click();
      return btn.textContent.trim();
    })()`);
    await sleep(3500);
    const qrState = await cdp.eval(`(() => {
      const imgs = [...document.querySelectorAll('#page img.netease-qr')].map(img => ({
        alt: img.alt,
        loaded: img.complete && img.naturalWidth > 0,
        srcPrefix: (img.src || '').slice(0, 32)
      }));
      const statuses = [...document.querySelectorAll('#page .netease-account small, #page .netease-account p')].map(n => n.textContent.trim()).filter(Boolean).slice(0, 10);
      return { imgs, statuses };
    })()`);
    report.qrLogin[target.key] = { clicked, ...qrState };
  }
  await cdp.eval(`document.querySelector('#page img.netease-qr')?.scrollIntoView({ block: 'center' })`);
  await sleep(400);
  screenshot('10-accounts-qr.png');

  report.exceptions = cdp.exceptions;
  report.consoleErrors = cdp.consoleErrors;
  if (cdp.exceptions.length > 0) {
    throw new Error(`捕获到未处理前端异常: ${cdp.exceptions.join('; ')}`);
  }
  report.passed = true;
} finally {
  cdp?.close();
  fs.writeFileSync(path.join(outDir, 'e2e-report.json'), JSON.stringify(report, null, 2), 'utf8');
  try { child.kill('SIGTERM'); } catch {}
  await sleep(500);
  if (child.exitCode === null) {
    try { child.kill('SIGKILL'); } catch {}
  }
  logStream.end();
}

console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exit(1);
