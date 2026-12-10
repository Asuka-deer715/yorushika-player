const {OperationGate}=require('./operation-gate.cjs');
const { EventEmitter } = require('node:events');
const P = require('./protocol.cjs');
const N = require('./netease-state.cjs');

class TogetherRoom extends EventEmitter {
  constructor(account, { fetcher = globalThis.fetch, interval = 3000 } = {}) {
    super();
    this.account = account;
    this.fetcher = fetcher;
    this.interval = interval;
    this.state = this.empty();
    this.lastLocalInput=null;this.localPlayback=null;this.operations=new OperationGate();this.localBarrierUntil=0;this.operationSerial=0;
    this.tail = Promise.resolve();
    this.queued = 0;
    this.epoch = 0;
    this.tracks = new Map();
    this.clientSeq = 0;
    this.version = 0;
    this.unsubscribe = account.onChange(() => { void this.leave().catch(() => {}); });
  }
  empty() { return { provider: 'netease', status: 'idle', role: null, members: [], songIds: [], canControl: false, rttMs: 0, clockOffsetMs: 0 }; }
  snapshot() { return structuredClone(this.state); }
  publish() { this.emit('event', { type: 'state', state: this.snapshot() }); }
  enqueue(work, force = false) {
    if (!force && this.queued >= 16) return Promise.reject(Error('一起听操作过于频繁，请稍后再试'));
    this.queued++;
    const result = this.tail.then(work).finally(() => { this.queued--; });
    this.tail = result.catch(() => {});
    return result;
  }
  assertEpoch(epoch) { if (epoch !== this.epoch) throw Error('一起听操作已取消'); }
  async request(name, params = {}, session = this.session) {
    if (!session) throw Error('请先登录网易云音乐账号');
    try { return N.check(await session.call(name, params)); }
    catch (error) {
      if (error.ended && session === this.session) { ++this.epoch; this.reset(error.message); }
      throw error;
    }
  }
  reset(error) {
    clearTimeout(this.timer);
    this.session = null;
    this.tracks.clear();
    this.version = 0;
    this.lastLocalInput=null;this.localPlayback=null;this.operations=new OperationGate();this.localBarrierUntil=0;
    this.state = { ...this.empty(), ...(error ? { error } : {}) };
    this.publish();
  }
  async end(session, roomId) {
    if (!session || !roomId) return;
    try { const body = await session.call('listentogether_end', { roomId }); if (!N.ended(body)) N.check(body); }
    catch { return '已在本机退出，网易云远端退房未确认，请在官方 App 检查房间状态'; }
  }
  leave() {
    ++this.epoch;
    const session = this.session, roomId = this.state.roomId;
    this.reset();
    return this.enqueue(async () => {
      const error = await this.end(session, roomId);
      if (error && !this.state.roomId) { this.state.error = error; this.publish(); }
    }, true);
  }
  async open() { return this.account.openSession(); }
  create(input) {
    const options = P.options(input), epoch = this.epoch;
    return this.enqueue(async () => {
      this.assertEpoch(epoch);
      const session = await this.open();
      this.assertEpoch(epoch);
      if (this.state.roomId) throw Error('请先退出当前一起听房间');
      const status = await this.request('listentogether_status', {}, session).catch(error => {
        if (error.ended && !error.auth) return { code: 200, data: { inRoom: false } };
        throw error;
      });
      this.assertEpoch(epoch);
      if (N.data(status)?.inRoom && N.roomId(status)) {
        return this.start(session, N.roomId(status), N.roomInfo(status).inviterId || session.userId, epoch, status);
      }
      const result = await this.request('listentogether_room_create', {}, session);
      const roomId = N.roomId(result);
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(roomId)) throw Error('网易云未返回有效房间编号');
      if (epoch !== this.epoch) { await this.end(session, roomId); this.assertEpoch(epoch); }
      await this.start(session, roomId, session.userId, epoch, result);
      try {
        const ids = options.songIds || (options.songId ? [options.songId] : []);
        if (options.songId && !ids.includes(options.songId)) ids.unshift(options.songId);
        if (ids.length) await this.replaceList(ids, epoch);
        if (options.songId) await this.command({ commandType: 'GOTO', songId: options.songId, positionMs: 0, playing: true }, epoch);
        return this.snapshot();
      } catch (error) { await this.end(session, roomId); this.reset(); throw error; }
    });
  }
  join(input) {
    const epoch = this.epoch;
    return this.enqueue(async () => {
      this.assertEpoch(epoch);
      const session = await this.open();
      const invite = await P.parseInvite(input, this.fetcher);
      this.assertEpoch(epoch);
      if (this.state.roomId) throw Error('请先退出当前一起听房间');
      await this.request('listentogether_room_check', { roomId: invite.roomId }, session);
      this.assertEpoch(epoch);
      await this.request('listentogether_accept', invite, session);
      if (epoch !== this.epoch) { await this.end(session, invite.roomId); this.assertEpoch(epoch); }
      return this.start(session, invite.roomId, invite.inviterId, epoch);
    });
  }
  checkStatus() {
    const epoch = this.epoch;
    return this.enqueue(async () => {
      this.assertEpoch(epoch);
      const session = await this.open();
      let body;
      try { body = await this.request('listentogether_status', {}, session); }
      catch (error) { if (!error.ended || error.auth) throw error; return { inRoom: false, members: [] }; }
      this.assertEpoch(epoch);
      return { inRoom: Boolean(N.data(body)?.inRoom && N.roomId(body)), roomId: N.roomId(body) || undefined, members: N.members(body) || [] };
    });
  }
  attachCurrentRoom() {
    const epoch = this.epoch;
    return this.enqueue(async () => {
      this.assertEpoch(epoch);
      const session = await this.open();
      let body;
      try { body = await this.request('listentogether_status', {}, session); }
      catch (error) { if (!error.ended || error.auth) throw error; this.reset(); return this.snapshot(); }
      this.assertEpoch(epoch);
      if (!N.data(body)?.inRoom || !N.roomId(body)) { this.reset(); return this.snapshot(); }
      return this.start(session, N.roomId(body), N.roomInfo(body).inviterId || session.userId, epoch, body);
    });
  }
  async start(session, roomId, inviterId, epoch, body) {
    this.assertEpoch(epoch);
    clearTimeout(this.timer);
    this.session = session;
    this.inviterId = String(inviterId);
    this.state = { ...this.empty(), roomId, role: this.inviterId === session.userId ? 'host' : 'guest', status: 'connecting', canControl: true };
    try {
      if (body) await this.apply(body, epoch);
      await this.refresh(epoch, true);
      this.assertEpoch(epoch);
      this.state.status = 'connected';
      this.updateInvite();
      this.publish();
      this.schedule(epoch);
      return this.snapshot();
    } catch (error) {
      await this.end(session, roomId);
      this.reset();
      throw error;
    }
  }
  updateInvite() { if (this.state.roomId) this.state.invite = P.share(this.state.roomId, this.inviterId, this.state.playback?.track.ids?.netease); }
  async details(ids, epoch) {
    const missing = [...new Set(ids)].filter(id => !this.tracks.has(id));
    if (!missing.length) return;
    let body;
    try { body = await this.request('song_detail', { ids: missing.join(',') }); }
    catch (error) {
      this.assertEpoch(epoch);
      if (error.ended) throw error;
      // Metadata outages must not end an otherwise valid official room.
      return;
    }
    this.assertEpoch(epoch);
    for (const item of (body.songs || N.data(body)?.songs || []).slice(0, 200)) {
      const track = N.track(item);
      if (track) this.tracks.set(track.songId, track);
    }
    while (this.tracks.size > 400) this.tracks.delete(this.tracks.keys().next().value);
  }
  track(songId) { return this.tracks.get(songId) || { songId, ids: { netease: songId }, title: '网易云曲目', artist: '', album: '', durationMs: 0 }; }
  async apply(body, epoch, sampledAt = Date.now()) {
    this.assertEpoch(epoch);
    const members = N.members(body);
    if (members) this.state.members = members;
    const ids = N.playlist(body);
    if (ids) { this.state.songIds = ids; this.version = Math.max(this.version, N.version(body, this.session.userId)); }
    const playback = N.playback(body);
    const detailIds = [...(ids || []), ...(playback ? [playback.songId] : [])];
    if (detailIds.length) await this.details(detailIds, epoch);
    this.assertEpoch(epoch);
    if (playback) {
      const previous=this.state.playback;
      const raw=N.operation(body),operation=this.operations.accept(raw);
      const identified=raw&&(raw.commandId!==undefined||raw.eventId!==undefined||Number.isSafeInteger(raw.serverSeq??raw.clientSeq)||Number.isSafeInteger(raw.commandTime??raw.timestamp));
      const local=this.lastLocalInput;
      if(operation&&local&&Date.now()<local.until&&String(raw.userId??raw.operatorId??'')===this.session.userId&&
        operation.type===local.commandType&&playback.songId===local.songId&&playback.playing===local.playing&&Math.abs(playback.positionMs-local.positionMs)<=250)return;
      const newSong=previous?.track.ids.netease!==playback.songId;
      // 本机操作发出后拒绝无操作凭据的迟到覆盖；同曲心跳只保活，不更新进度基准。
      if(!previous||(operation)||(Date.now()>=this.localBarrierUntil&&(newSong||previous.playing!==playback.playing))){
       if(identified&&!operation&&previous)return;
       if(operation)this.localBarrierUntil=Date.now()+10000;
       const event=operation??{id:`state:${++this.operationSerial}`,type:newSong?'GOTO':playback.playing?'PLAY':'PAUSE',origin:'remote'};
       this.setPlayback(playback,sampledAt,event);
      }else if(previous){previous.queue=this.state.songIds.map(id=>this.track(id));}
    }
    else if (this.state.playback) {
      this.state.playback.track = this.track(this.state.playback.track.ids.netease);
      this.state.playback.queue = this.state.songIds.map(id => this.track(id));
    }
  }
  setPlayback(value, atMs = Date.now(),operation) {
    this.state.playback = { track: this.track(value.songId), playing: value.playing, positionMs: value.positionMs,
      atMs, ...(operation?{operation}:{}), playbackRate: 1, revision: (this.state.playback?.revision || 0) + 1, queue: this.state.songIds.map(id => this.track(id)) };
  }
  async refresh(epoch, initial = false) {
    const roomId = this.state.roomId;
    const status = await this.request(initial ? 'listentogether_room_check' : 'listentogether_status', initial ? { roomId } : {});
    this.assertEpoch(epoch);
    if (!initial && N.roomId(status) && N.roomId(status) !== roomId) { const error = Error('网易云房间已变更，请重新同步'); error.ended = true; throw error; }
    await this.apply(status, epoch);
    // Playlist versions are only available from this endpoint; refresh at most every 12s.
    if (initial || Date.now() - (this.lastList || 0) >= 12000) {
      const list = await this.request('listentogether_sync_playlist_get', { roomId });
      await this.apply(list, epoch);
      this.lastList = Date.now();
    }
  }
  schedule(epoch) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { void this.poll().catch(() => {}).finally(() => { if (epoch === this.epoch && this.state.roomId) this.schedule(epoch); }); }, this.interval);
    this.timer.unref?.();
  }
  poll() {
    if (this.pendingPoll) return this.pendingPoll;
    const epoch = this.epoch;
    const pending = this.enqueue(async () => {
      if (!this.state.roomId || epoch !== this.epoch) return;
      try {
        const playback = this.state.playback;
        const sample=this.localPlayback?.songId===playback?.track.ids.netease?this.localPlayback:null;
        const position=sample?Math.min(86400000,sample.positionMs+(sample.playing?Date.now()-sample.atMs:0)):playback?P.advice(playback,playback.positionMs,true).positionMs:0;
        const started = Date.now();
        const body = await this.request('listentogether_heatbeat', { roomId: this.state.roomId,
          songId: playback?.track.ids.netease || '0', playStatus: (sample?sample.playing:playback?.playing) ? 'PLAY' : 'PAUSE', progress: Math.round(position) });
        this.assertEpoch(epoch);
        this.state.rttMs = Date.now() - started;
        await this.apply(body, epoch, started + this.state.rttMs / 2);
        await this.refresh(epoch);
        this.assertEpoch(epoch);
        this.state.status = 'connected';
        delete this.state.error;
        this.updateInvite();
        this.publish();
      } catch (error) {
        if (epoch !== this.epoch) return;
        if (error.ended) { ++this.epoch; this.reset(error.message); }
        else { this.state.status = 'reconnecting'; this.state.error = error.message; this.publish(); }
      }
    });
    const wrapped = pending.finally(() => { if (this.pendingPoll === wrapped) this.pendingPoll = null; });
    this.pendingPoll = wrapped;
    return wrapped;
  }
  active(epoch) { this.assertEpoch(epoch); if (!this.session || !this.state.roomId) throw Error('尚未加入网易云一起听房间'); }
  async replaceList(ids, epoch) {
    this.active(epoch);
    const body = await this.request('listentogether_sync_list_command', { roomId: this.state.roomId, commandType: 'REPLACE',
      userId: this.session.userId, version: ++this.version, randomList: ids.join(','), displayList: ids.join(',') });
    this.assertEpoch(epoch);
    this.state.songIds = ids;
    await this.apply(body, epoch);
    await this.details(ids, epoch);
    this.publish();
  }
  syncPlaylist(input) { const ids = P.songIds(input), epoch = this.epoch; return this.enqueue(() => this.replaceList(ids, epoch)); }
  async command(input, epoch) {
    this.active(epoch);
    const previous = this.state.playback?.track.ids.netease;
    const body = await this.request('listentogether_play_command', { roomId: this.state.roomId,
      commandType: input.commandType === 'SEEK' ? 'seek' : input.commandType, progress: Math.round(input.positionMs),
      playStatus: input.playing ? 'PLAY' : 'PAUSE', formerSongId: previous || '-1', targetSongId: input.songId, clientSeq: ++this.clientSeq });
    this.assertEpoch(epoch);
    const atMs = Date.now();
    await this.details([input.songId], epoch);
    this.localBarrierUntil=Date.now()+10000;
    this.lastLocalInput={...input,until:this.localBarrierUntil};
    // 先记住响应中的自身命令指纹，后续服务端回显不会再次消费。
    this.operations.accept(N.operation(body));
    this.setPlayback(input, atMs,{id:`local:${this.clientSeq}`,type:input.commandType,origin:'local'});
    this.updateInvite();
    this.publish();
  }
  reportCommand(input) { P.command(input); const epoch = this.epoch; return this.enqueue(() => this.command(input, epoch)); }
  sync(input) {
    if (!P.exact(input, ['track', 'playing', 'positionMs', 'playbackRate', 'queue']) ||
        !P.exact(input.track, ['songId', 'title', 'artist', 'album', 'durationMs', 'ids']) ||
        !P.number(input.playbackRate, 1, 1) || !Array.isArray(input.queue) || input.queue.length > 200) throw Error('网易云一起听仅支持正常倍速及网易云曲目');
    const songId = input.track.songId || input.track.ids?.netease;
    const previous = this.state.playback;
    if (previous?.track.ids.netease === songId && previous.playing === input.playing &&
        P.number(input.positionMs, 0, 86400000) && Math.abs(P.advice(previous, 0, true).positionMs - input.positionMs) <= 250) return Promise.resolve();
    const commandType = previous?.track.ids.netease !== songId ? 'GOTO' : previous.playing !== input.playing ? (input.playing ? 'PLAY' : 'PAUSE') : 'SEEK';
    return this.reportCommand({ commandType, songId, positionMs: input.positionMs, playing: input.playing });
  }
  sample(input){
    if(!P.exact(input,['songId','positionMs','playing'])||!P.id(input.songId)||!P.number(input.positionMs,0,86400000)||typeof input.playing!=='boolean')throw Error('进度采样无效');
    if(this.state.roomId&&input.songId===this.state.playback?.track.ids.netease)this.localPlayback={...input,atMs:Date.now()};
  }
  ready(revision, value) {
    if (!Number.isSafeInteger(revision) || revision < 0 || typeof value !== 'boolean') throw Error('就绪状态无效');
    // Official API has no shared buffering/readiness endpoint. Local hint only.
    this.localReady = value;
  }
  reaction() { throw Error('网易云官方一起听不支持烟花或停靠信令'); }
  advice(position, ready) {
    if (!P.number(position, 0, 86400000) || typeof ready !== 'boolean') throw Error('进度无效');
    return P.advice(this.state.playback, position, ready && this.state.status === 'connected');
  }
}
module.exports = { TogetherRoom };
