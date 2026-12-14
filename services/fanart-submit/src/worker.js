/**
 * Yorushika Player 同人作品投稿与审核 Worker（Cloudflare Workers + KV）：
 * - GET  /                 夜鹿文艺风公开投稿页（网页直传 + 备用邮箱投稿）
 * - POST /api/submit       接收图片投稿（魔数校验 JPG/PNG/WebP <= 5MB + IP 限流）
 * - GET  /api/gallery      公开接口：返回已审核通过的社区同人画廊与投稿渠道信息
 * - GET  /images/:id       图片直出（未审核图片仅管理员可预览，防未审图外泄）
 * - GET  /admin            维护者审核后台
 * - GET  /api/admin/list   管理员查看待审与已上架作品
 * - POST /api/admin/review 管理员通过（approve）或拒绝删除（reject）
 */

const MAX_BYTES = 5 * 1024 * 1024;
const INDEX_KEY = 'index:all';

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      ...extraHeaders,
    },
  });
}

/** 校验图片真实文件头魔数，拒绝伪装扩展名的非图片文件。 */
function detectImageMime(bytes) {
  if (bytes.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

function sanitizeHttpsUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.href.slice(0, 300) : '';
  } catch {
    return '';
  }
}

function isAuthorized(request, env) {
  const expected = String(env.ADMIN_TOKEN || '');
  if (!expected) return false;
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : new URL(request.url).searchParams.get('token') || '';
  if (token.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= token.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function readIndex(env) {
  const raw = await env.FANART_KV.get(INDEX_KEY, 'json');
  return Array.isArray(raw) ? raw : [];
}

async function writeIndex(env, list) {
  await env.FANART_KV.put(INDEX_KEY, JSON.stringify(list));
}

function renderSubmitPage(submitEmail) {
  const email = submitEmail || '1245613770@qq.com';
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ヨルシカ · 同人作品投稿</title>
<style>
  :root{--bg:#f6f3ec;--paper:#fcfaf5;--ink:#23282d;--muted:#68717a;--line:#dfd8cb;--accent:#2d4a5e;--danger:#a93f3f}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;background:var(--bg);color:var(--ink);font-family:"Noto Serif SC","Songti SC","PingFang SC",serif;line-height:1.75;padding:36px 16px 64px}
  main{max-width:680px;margin:0 auto;background:var(--paper);border:1px solid var(--line);border-top:3px solid var(--accent);padding:34px 32px;box-shadow:0 18px 48px rgba(24,32,40,.06);position:relative;overflow:hidden;animation:letterIn .65s cubic-bezier(.22,1,.36,1) both}
  main::before{content:"";position:absolute;left:0;top:0;height:3px;width:100%;background:var(--accent);transform-origin:left center;animation:ruleSweep .7s cubic-bezier(.22,1,.36,1) both}
  .kicker,h1,.lead{animation:inkRise .58s cubic-bezier(.22,1,.36,1) both}
  .kicker{font-size:12px;letter-spacing:.22em;color:var(--muted);text-transform:uppercase;animation-delay:.06s}
  h1{margin:6px 0 10px;font-size:26px;font-weight:500;letter-spacing:.06em;animation-delay:.12s}
  .lead{margin:0 0 24px;color:var(--muted);font-size:14.5px;animation-delay:.18s}
  #form{animation:inkRise .62s cubic-bezier(.22,1,.36,1) .22s both}
  .mail-box{background:#f7f4ec;border:1px solid var(--line);padding:18px 20px;border-radius:3px;font-size:14px;animation:inkRise .62s cubic-bezier(.22,1,.36,1) .3s both}
  @keyframes letterIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
  @keyframes ruleSweep{from{transform:scaleX(0)}to{transform:scaleX(1)}}
  @keyframes inkRise{from{opacity:0;filter:blur(4px);transform:translateY(8px)}to{opacity:1;filter:blur(0);transform:translateY(0)}}
  @media(prefers-reduced-motion:reduce){main,main::before,.kicker,h1,.lead,#form,.mail-box{animation:none!important}}
  label{display:block;margin:16px 0 6px;font-size:14px;color:var(--ink)}
  input[type=text],input[type=url]{width:100%;padding:10px 12px;border:1px solid var(--line);background:#fff;color:var(--ink);font-size:14px;border-radius:3px;font-family:inherit}
  input:focus{outline:none;border-color:var(--accent)}
  .drop{margin-top:8px;border:1px dashed #b9b0a1;background:#faf7f0;padding:24px 16px;text-align:center;border-radius:4px;cursor:pointer;transition:.16s}
  .drop:hover,.drop.over{border-color:var(--accent);background:#f2f5f7}
  .drop img{max-width:100%;max-height:260px;margin-top:12px;border-radius:3px;display:none}
  .check{display:flex;gap:10px;align-items:flex-start;margin-top:18px;font-size:13.5px;color:var(--muted)}
  .check input{margin-top:5px}
  .actions{margin-top:24px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
  button{padding:10px 22px;border:1px solid var(--accent);background:var(--accent);color:#fff;font-size:14px;letter-spacing:.08em;border-radius:3px;cursor:pointer;font-family:inherit}
  button.quiet{background:transparent;color:var(--ink);border-color:var(--line)}
  button:disabled{opacity:.55;cursor:not-allowed}
  #status{font-size:13.5px;color:var(--accent)}
  #status.err{color:var(--danger)}
  .divider{margin:34px 0 24px;border:0;border-top:1px solid var(--line)}
  .mail-box h2{margin:0 0 8px;font-size:16px;font-weight:500}
  .mail-addr{font-family:ui-monospace,monospace;font-size:14px;padding:3px 8px;background:#fff;border:1px solid var(--line);border-radius:3px}
  .mail-actions{margin-top:12px;display:flex;gap:10px;flex-wrap:wrap}
  .foot{margin-top:26px;font-size:12.5px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
  a{color:var(--accent)}
</style>
</head>
<body>
<main>
  <div class="kicker">YORUSHIKA PLAYER · COMMUNITY FANART</div>
  <h1>同人作品投稿</h1>
  <p class="lead">欢迎投递与ヨルシカ音乐、故事或专辑意象相关的原创同人画作。审核通过后将在播放器「画廊 · 社区投稿」中署名展示。</p>

  <form id="form">
    <label for="title">作品标题 *</label>
    <input id="title" name="title" type="text" maxlength="80" required placeholder="例如：雨与卡布奇诺的午后">

    <label for="author">作者署名 *</label>
    <input id="author" name="author" type="text" maxlength="60" required placeholder="希望展示在画廊里的昵称或画师名">

    <label for="song">关联曲目或专辑（选填）</label>
    <input id="song" name="song" type="text" maxlength="80" placeholder="例如：春泥棒 / エルマ / だから僕は音楽を辞めた">

    <label for="sourceUrl">原作者主页或原帖链接（选填，仅支持 https://）</label>
    <input id="sourceUrl" name="sourceUrl" type="url" maxlength="260" placeholder="https://www.pixiv.net/... 或 X / B站 / 小红书主页">

    <label>上传画作 *（JPG / PNG / WebP，不超过 5 MB）</label>
    <div class="drop" id="drop">
      <div id="dropText">点击选择或拖拽图片到此处</div>
      <input id="file" name="file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
      <img id="preview" alt="预览">
    </div>

    <label class="check">
      <input id="agree" name="agree" type="checkbox" required>
      <span>我确认本作品为本人原创或已获得原作者明确授权，允许在 Yorushika Player 同人画廊中署名免费展示（不用于任何商业用途）。</span>
    </label>

    <div class="actions">
      <button id="submitBtn" type="submit">提交审核</button>
      <span id="status" role="status"></span>
    </div>
  </form>

  <hr class="divider">

  <section class="mail-box">
    <h2>邮箱备用投稿渠道</h2>
    <p style="margin:0 0 8px;color:var(--muted)">若图片超过 5 MB 或网页上传不便，也可以直接发送邮件附原图投稿至：</p>
    <div><span class="mail-addr" id="mailAddr">${email}</span></div>
    <div class="mail-actions">
      <button type="button" class="quiet" id="copyMail">复制邮箱</button>
      <button type="button" class="quiet" id="copyTpl">复制投稿邮件模板</button>
      <a href="mailto:${email}?subject=%E3%80%90%E5%A4%9C%E9%B9%BF%E5%90%8C%E4%BA%BA%E6%8A%95%E7%A8%BF%E3%80%91"><button type="button" class="quiet">打开邮件客户端</button></a>
    </div>
  </section>

  <div class="foot">
    <span>所有投稿均经人工审核后上架</span>
    <a href="/admin">维护者审核入口</a>
  </div>
</main>
<script>
const form = document.getElementById('form');
const drop = document.getElementById('drop');
const fileInput = document.getElementById('file');
const preview = document.getElementById('preview');
const dropText = document.getElementById('dropText');
const statusEl = document.getElementById('status');
const submitBtn = document.getElementById('submitBtn');
let pickedFile = null;

function setFile(f) {
  if (!f) return;
  if (f.size > 5 * 1024 * 1024) {
    statusEl.className = 'err';
    statusEl.textContent = '图片超过 5 MB，请压缩后上传或使用下方邮箱投稿。';
    return;
  }
  pickedFile = f;
  dropText.textContent = f.name + ' (' + (f.size / 1024 / 1024).toFixed(2) + ' MB)';
  preview.src = URL.createObjectURL(f);
  preview.style.display = 'inline-block';
  statusEl.textContent = '';
}
drop.onclick = () => fileInput.click();
fileInput.onchange = () => setFile(fileInput.files[0]);
drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); setFile(e.dataTransfer.files[0]); };

form.onsubmit = async e => {
  e.preventDefault();
  if (!pickedFile) { statusEl.className = 'err'; statusEl.textContent = '请先选择要上传的画作图片。'; return; }
  submitBtn.disabled = true;
  statusEl.className = '';
  statusEl.textContent = '正在上传投稿…';
  try {
    const fd = new FormData(form);
    fd.set('file', pickedFile, pickedFile.name);
    const res = await fetch('/api/submit', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '提交失败');
    statusEl.className = '';
    statusEl.textContent = '投稿已收到！审核通过后将自动展示在播放器画廊中。';
    form.reset();
    pickedFile = null;
    preview.style.display = 'none';
    dropText.textContent = '点击选择或拖拽图片到此处';
  } catch (err) {
    statusEl.className = 'err';
    statusEl.textContent = err.message || '网络异常，请稍后重试或改用邮箱投稿。';
  } finally {
    submitBtn.disabled = false;
  }
};

document.getElementById('copyMail').onclick = async () => {
  await navigator.clipboard.writeText('${email}');
  statusEl.className = '';
  statusEl.textContent = '已复制投稿邮箱：${email}';
};
document.getElementById('copyTpl').onclick = async () => {
  const tpl = '作品标题：\\n作者署名：\\n关联曲目/专辑：\\n原作者主页链接（选填）：\\n授权声明：本人确认此画作为原创或已获原作者授权，同意在 Yorushika Player 同人画廊免费署名展示。\\n（请以附件形式添加画作原图）';
  await navigator.clipboard.writeText(tpl);
  statusEl.className = '';
  statusEl.textContent = '已复制投稿邮件模板，粘贴到邮件即可。';
};
</script>
</body>
</html>`;
}

function renderAdminPage() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>同人投稿审核后台</title>
<style>
  body{margin:0;background:#161b20;color:#eef1f4;font-family:system-ui,-apple-system,"PingFang SC",sans-serif;padding:28px 18px 60px}
  main{max-width:960px;margin:0 auto}
  .bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:22px}
  input{padding:9px 12px;border:1px solid #35404b;background:#1f272f;color:#fff;border-radius:4px;min-width:260px}
  button{padding:8px 16px;border:1px solid #4d7591;background:#2d4a5e;color:#fff;border-radius:4px;cursor:pointer}
  button.danger{background:#6b2b2b;border-color:#8a3a3a}
  button.quiet{background:transparent;border-color:#3a4652}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:18px}
  .card{background:#1f262e;border:1px solid #2f3a45;border-radius:6px;overflow:hidden;display:flex;flex-direction:column}
  .card img{width:100%;height:220px;object-fit:cover;background:#111}
  .meta{padding:12px 14px;font-size:13.5px;flex:1}
  .meta strong{display:block;font-size:15px;margin-bottom:4px}
  .meta small{display:block;color:#9aa7b4;margin-bottom:3px}
  .ops{padding:10px 14px;border-top:1px solid #2b3540;display:flex;gap:8px}
  .badge{display:inline-block;font-size:11px;padding:2px 7px;border-radius:99px;margin-bottom:6px;background:#3a4856}
  .badge.pending{background:#7c5a1f}
  .badge.approved{background:#24593d}
</style>
</head>
<body>
<main>
  <h1>同人作品审核后台</h1>
  <div class="bar">
    <input id="token" type="password" placeholder="输入管理员口令（ADMIN_TOKEN）">
    <button id="loadBtn">加载投稿列表</button>
    <a href="/" style="color:#8cb4d0;margin-left:auto">返回投稿页</a>
  </div>
  <p id="msg" style="color:#9cb4c8"></p>
  <div id="grid" class="grid"></div>
</main>
<script>
const tokenInput = document.getElementById('token');
const msg = document.getElementById('msg');
const grid = document.getElementById('grid');
tokenInput.value = sessionStorage.getItem('fanart_admin_token') || '';

async function load() {
  const token = tokenInput.value.trim();
  if (!token) { msg.textContent = '请先输入管理员口令。'; return; }
  sessionStorage.setItem('fanart_admin_token', token);
  msg.textContent = '正在加载…';
  grid.innerHTML = '';
  const res = await fetch('/api/admin/list', { headers: { Authorization: 'Bearer ' + token } });
  const data = await res.json();
  if (!res.ok) { msg.textContent = data.error || '验证失败'; return; }
  const items = data.items || [];
  msg.textContent = '共 ' + items.length + ' 条记录（待审核 ' + items.filter(i => i.status === 'pending').length + ' 条）';
  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML =
      '<img src="/images/' + encodeURIComponent(item.id) + '?token=' + encodeURIComponent(token) + '" alt="">' +
      '<div class="meta">' +
      '<span class="badge ' + item.status + '">' + (item.status === 'approved' ? '已上架' : '待审核') + '</span>' +
      '<strong></strong><small class="au"></small><small class="sg"></small><small class="dt"></small>' +
      '</div><div class="ops"></div>';
    card.querySelector('strong').textContent = item.title;
    card.querySelector('.au').textContent = '作者：' + item.author;
    card.querySelector('.sg').textContent = item.song ? '关联：' + item.song : '';
    card.querySelector('.dt').textContent = (item.createdAt || '').slice(0, 16).replace('T', ' ');
    const ops = card.querySelector('.ops');
    if (item.status !== 'approved') {
      const ok = document.createElement('button');
      ok.textContent = '通过并上架';
      ok.onclick = () => review(item.id, 'approve');
      ops.append(ok);
    }
    const del = document.createElement('button');
    del.className = 'danger';
    del.textContent = item.status === 'approved' ? '下架删除' : '拒绝删除';
    del.onclick = () => review(item.id, 'reject');
    ops.append(del);
    grid.append(card);
  }
}

async function review(id, action) {
  const token = tokenInput.value.trim();
  const res = await fetch('/api/admin/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ id, action }),
  });
  if (!res.ok) { msg.textContent = '操作失败'; return; }
  await load();
}

document.getElementById('loadBtn').onclick = load;
if (tokenInput.value) load();
</script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      });
    }

    if (request.method === 'GET' && pathname === '/') {
      return new Response(renderSubmitPage(env.SUBMIT_EMAIL), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (request.method === 'GET' && pathname === '/admin') {
      return new Response(renderAdminPage(), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (request.method === 'GET' && pathname === '/api/gallery') {
      const list = await readIndex(env);
      const approved = list
        .filter(item => item.status === 'approved')
        .map(item => ({
          id: item.id,
          title: item.title,
          author: item.author,
          song: item.song || '',
          sourceUrl: item.sourceUrl || '',
          imageUrl: `${url.origin}/images/${encodeURIComponent(item.id)}`,
          createdAt: item.createdAt,
        }));
      return json(
        {
          submitUrl: url.origin,
          submitEmail: env.SUBMIT_EMAIL || '1245613770@qq.com',
          items: approved,
        },
        200,
        { 'Cache-Control': 'public, max-age=60' },
      );
    }

    if (request.method === 'GET' && pathname.startsWith('/images/')) {
      const id = decodeURIComponent(pathname.slice('/images/'.length));
      if (!/^[a-zA-Z0-9_-]{8,64}$/.test(id)) return new Response('Not Found', { status: 404 });
      const list = await readIndex(env);
      const item = list.find(entry => entry.id === id);
      if (!item) return new Response('Not Found', { status: 404 });
      // 未审核图片仅允许管理员预览
      if (item.status !== 'approved' && !isAuthorized(request, env)) {
        return new Response('Forbidden', { status: 403 });
      }
      const { value, metadata } = await env.FANART_KV.getWithMetadata(`img:${id}`, 'arrayBuffer');
      if (!value) return new Response('Not Found', { status: 404 });
      return new Response(value, {
        headers: {
          'Content-Type': metadata?.mime || 'image/jpeg',
          'Cache-Control': item.status === 'approved' ? 'public, max-age=86400' : 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    if (request.method === 'POST' && pathname === '/api/submit') {
      // 简易 IP 限流：同一 IP 10 分钟最多投稿 3 次
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const rateKey = `rate:${ip}`;
      const count = Number((await env.FANART_KV.get(rateKey)) || 0);
      if (count >= 3) return json({ error: '提交过于频繁，请 10 分钟后再试或改用邮箱投稿。' }, 429);

      let form;
      try {
        form = await request.formData();
      } catch {
        return json({ error: '无效的表单数据' }, 400);
      }

      const title = String(form.get('title') || '').trim().slice(0, 80);
      const author = String(form.get('author') || '').trim().slice(0, 60);
      const song = String(form.get('song') || '').trim().slice(0, 80);
      const sourceUrl = sanitizeHttpsUrl(form.get('sourceUrl'));
      const agree = form.get('agree');
      const file = form.get('file');

      if (!title || !author || !agree || !(file instanceof File)) {
        return json({ error: '请填写作品标题、作者署名、勾选授权并上传图片。' }, 400);
      }
      if (file.size <= 0 || file.size > MAX_BYTES) {
        return json({ error: '图片大小需在 5 MB 以内。' }, 400);
      }

      const buffer = await file.arrayBuffer();
      const mime = detectImageMime(new Uint8Array(buffer));
      if (!mime) return json({ error: '仅支持 JPG、PNG 或 WebP 格式的真实图片文件。' }, 400);

      const id = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      await env.FANART_KV.put(`img:${id}`, buffer, { metadata: { mime } });
      const list = await readIndex(env);
      list.unshift({
        id,
        title,
        author,
        song,
        sourceUrl,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      await writeIndex(env, list.slice(0, 500));
      await env.FANART_KV.put(rateKey, String(count + 1), { expirationTtl: 600 });

      return json({ ok: true, id });
    }

    if (pathname === '/api/admin/list' && request.method === 'GET') {
      if (!isAuthorized(request, env)) return json({ error: '管理员口令错误' }, 401);
      return json({ items: await readIndex(env) });
    }

    if (pathname === '/api/admin/review' && request.method === 'POST') {
      if (!isAuthorized(request, env)) return json({ error: '管理员口令错误' }, 401);
      const body = await request.json().catch(() => ({}));
      const id = String(body?.id || '');
      const action = String(body?.action || '');
      const list = await readIndex(env);
      const idx = list.findIndex(item => item.id === id);
      if (idx < 0) return json({ error: '记录不存在' }, 404);

      if (action === 'approve') {
        list[idx].status = 'approved';
        await writeIndex(env, list);
        return json({ ok: true, status: 'approved' });
      }
      if (action === 'reject') {
        list.splice(idx, 1);
        await writeIndex(env, list);
        await env.FANART_KV.delete(`img:${id}`);
        return json({ ok: true, status: 'deleted' });
      }
      return json({ error: '无效的操作' }, 400);
    }

    return new Response('Not Found', { status: 404 });
  },
};
