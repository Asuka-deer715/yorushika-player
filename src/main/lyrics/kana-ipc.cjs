'use strict';
const path = require('node:path');
const {Worker} = require('node:worker_threads');
const {cached, install} = require('./kana-dictionary.cjs');
const {validLines} = require('./kana-worker.cjs');

// One lazy worker for the desktop. Release the index after inactivity and never block playback on analysis.
function createKanaService(root, fetchData) {
  const file = path.join(root, 'lyric-kana', 'kuromoji-0.1.2-tid_pos.dat.gz');
  let worker, preparing, installing, idle, serial = 0;
  const requests = new Map();
  function close() {
    clearTimeout(idle);
    const old = worker;
    worker = undefined;
    for (const done of requests.values()) done(null);
    requests.clear();
    if (old) void old.terminate();
  }
  async function start() {
    const data = await cached(file);
    if (!data) return;
    const active = new Worker(path.join(__dirname, 'kana-worker.cjs'), {
      workerData:{kind:'local-kana', data}, resourceLimits:{maxOldGenerationSizeMb:128},
    });
    worker = active;
    active.on('message', ({id, ranges}) => {
      if (active !== worker) return;
      requests.get(id)?.(ranges);
      requests.delete(id);
      if (!requests.size) idle = setTimeout(close, 180000).unref();
    });
    const fail = () => { if (active === worker) close(); };
    active.on('error', fail);
    active.on('exit', fail);
    active.unref();
  }
  return {
    close,
    async ready() { return !!worker || !!await cached(file); },
    download() {
      installing ??= install(file, fetchData).catch(() => false).finally(() => { installing = undefined; });
      return installing;
    },
    async annotate(lines) {
      if (!validLines(lines) || !lines.length || requests.size >= 4) return null;
      if (!worker) {
        preparing ??= start().catch(() => {}).finally(() => { preparing = undefined; });
        await preparing;
      }
      if (!worker || requests.size >= 4) return null;
      clearTimeout(idle);
      return new Promise(resolve => {
        const id = ++serial;
        const timer = setTimeout(close, 15000);
        requests.set(id, ranges => { clearTimeout(timer); resolve(ranges); });
        worker.postMessage({id, lines});
      });
    },
  };
}

function registerLocalKana(root, entryUrl) {
  const {app, ipcMain, net} = require('electron');
  const service = createKanaService(root, (url, init) => net.fetch(url, init));
  const handle = (channel, fn) => ipcMain.handle('local-kana:' + channel, (event, ...args) => {
    if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw Error('source');
    }
    return fn(...args);
  });
  handle('ready', () => service.ready());
  handle('install', () => service.download());
  handle('annotate', lines => service.annotate(lines));
  app.once('before-quit', () => service.close());
}

module.exports = {registerLocalKana, createKanaService};
