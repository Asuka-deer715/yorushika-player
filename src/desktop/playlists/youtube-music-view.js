import { t, formatText } from '../localization/i18n.js';

const savedKey = 'youtube-music-playlist-links';
const snapshotLifetime = 29 * 24 * 60 * 60 * 1000;

function liveSnapshot(row) {
    return Array.isArray(row.tracks) && Number.isFinite(row.fetchedAt)
        && row.fetchedAt <= Date.now() && Date.now() - row.fetchedAt < snapshotLifetime;
}

function savedPlaylists() {
    try {
        const rows = JSON.parse(localStorage.getItem(savedKey) ?? '[]');
        if (!Array.isArray(rows)) return [];
        let expired = false;
        const items = rows.filter(row => typeof row?.id === 'string' && typeof row?.title === 'string').map(row => {
            if (!('fetchedAt' in row) || liveSnapshot(row)) return row;
            expired = true;
            return {id: row.id, title: ''};
        });
        if (expired) localStorage.setItem(savedKey,JSON.stringify(items));
        return items;
    } catch {
        return [];
    }
}

savedPlaylists();

function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
}

function button(text, action) {
    const node = element('button',text,'quiet');
    node.type = 'button';
    node.onclick = action;
    return node;
}

export function openYouTubeMusicImport() {
    const api = window.youtubeMusic;
    const dialog = element('dialog','','edit-dialog ytm-dialog');
    const heading = element('h2',t('导入 YouTube Music 歌单'));
    dialog.setAttribute('aria-label',heading.textContent);
    const close = button(t('关闭'),() => dialog.close());
    const header = element('header','','ytm-row');
    header.append(heading,close);

    const form = element('form','','ytm-form');
    const fieldLabel = element('label',t('YouTube Music 歌单链接'),'ytm-field');
    const formControls = element('div','','ytm-row');
    const field = element('input');
    field.type = 'url';
    field.required = true;
    field.placeholder = 'https://music.youtube.com/playlist?list=…';
    field.setAttribute('aria-label',t('YouTube Music 歌单链接'));
    const submit = element('button',t('预览曲目'),'primary');
    submit.type = 'submit';
    field.id = 'ytm-import-link';
    fieldLabel.htmlFor = field.id;
    const favorite = button(t('收藏链接'),() => {
        if (!form.reportValidity()) return;
        void run(async () => saveLink(await api.validate(field.value),''));
    });
    formControls.append(field,submit,favorite);
    form.append(fieldLabel,formControls);

    const accountOptions = element('details','','ytm-account');
    const account = element('div','','ytm-row ytm-account-body');
    const status = element('p','','ytm-status');
    status.setAttribute('role','status');
    const saved = element('section','','ytm-saved');
    const tracks = element('section','','ytm-tracks');
    const preview = element('section','','ytm-preview');
    const lists = element('div','','ytm-account-lists');
    const help = element('p',t('粘贴分享链接，先预览曲目，再汇入 YouTube Music 收藏。'));
    accountOptions.append(element('summary',t('YouTube Music 账号')),account,lists);
    dialog.append(header,help,form,status,preview,accountOptions,saved,tracks);
    document.body.append(dialog);
    dialog.addEventListener('close',() => dialog.remove(),{once:true});
    dialog.showModal();

    let connected = false;
    let busy = false;

    async function run(action) {
        if (busy) return;
        busy = true;
        dialog.setAttribute('aria-busy','true');
        submit.disabled = favorite.disabled = field.disabled = true;
        status.textContent = '';
        try { await action(); }
        catch (error) { status.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error:\s*/, ''); }
        finally {
            busy = false;
            dialog.removeAttribute('aria-busy');
            submit.disabled = favorite.disabled = field.disabled = false;
        }
    }
    function persist(rows) {
        localStorage.setItem(savedKey,JSON.stringify(rows));
        renderSaved();
    }
    function saveLink(id, title) {
        const rows = savedPlaylists();
        if (rows.some(row => row.id === id)) {
            status.textContent = t('这个歌单链接已在收藏中。');
            return;
        }
        persist([...rows,{id,title}]);
        status.textContent = t('已收藏歌单链接。');
    }
    function renderTracks(host, item, items) {
        host.replaceChildren(element('h3',item.title || t('歌单曲目')));
        const list = element('ol');
        for (const track of items) {
            const row = element('li');
            row.append(button(track.title,() => run(() => api.openSong(track.id))));
            if (track.artist) row.append(element('span',track.artist,'ytm-artist'));
            list.append(row);
        }
        host.append(items.length ? list : element('p',t('这份歌单没有可读取的曲目。')));
    }
    function canonicalLink(id) {
        return 'https://music.youtube.com/playlist?list=' + encodeURIComponent(id);
    }
    function unavailableMessage(result) {
        return t(result.unavailable === 'unconfigured'
            ? '当前版本尚未配置免登录预览。你仍可以收藏链接，在 YouTube Music 打开。'
            : '无法读取这份歌单。若为私密歌单，请连接有权限的 Google 账号。');
    }
    async function readPreview(input) {
        status.textContent = t('正在读取曲目…');
        const result = await api.preview(input);
        if (result.unavailable) {
            status.textContent = unavailableMessage(result);
            return null;
        }
        status.textContent = result.skipped
            ? formatText('已读取 {1} 首曲目，另有 {2} 首不可用。', result.tracks.length, result.skipped)
            : formatText('已读取 {1} 首曲目。', result.tracks.length);
        return result;
    }
    async function showTracks(item) {
        tracks.replaceChildren();
        if (liveSnapshot(item)) {
            renderTracks(tracks,item,item.tracks);
            return;
        }
        const result = await readPreview(canonicalLink(item.id));
        if (result) renderTracks(tracks,result,result.tracks);
    }
    function confirmImport(result) {
        const snapshot = {id:result.id,title:result.title,tracks:result.tracks,fetchedAt:Date.now()};
        const existing = savedPlaylists();
        persist(existing.some(item => item.id === snapshot.id)
            ? existing.map(item => item.id === snapshot.id ? snapshot : item)
            : [...existing,snapshot]);
        preview.replaceChildren();
        field.value = '';
        status.textContent = formatText('已汇入 YouTube Music 收藏，共 {1} 首曲目。', snapshot.tracks.length);
    }
    function renderPreview(result) {
        renderTracks(preview,result,result.tracks);
        if (!result.tracks.length) return;
        const actions = element('div','','ytm-row ytm-preview-actions');
        const confirm = button(t('汇入收藏'),() => run(async () => confirmImport(result)));
        confirm.className = 'primary';
        actions.append(confirm,button(t('取消'),() => {
            preview.replaceChildren();
            status.textContent = '';
        }));
        preview.querySelector('h3').after(actions);
    }
    function renderSaved() {
        const rows = savedPlaylists();
        saved.replaceChildren(element('h3',t('YouTube Music 收藏')));
        if (!rows.length) {
            saved.append(element('p',t('尚未导入 YouTube Music 歌单。')));
            return;
        }
        const list = element('ul');
        for (const item of rows) {
            const row = element('li','','ytm-row');
            row.append(element('span',item.title || t('歌单 ')+item.id));
            row.append(button(t('查看曲目'),() => run(() => showTracks(item))));
            row.append(
                button(t('在 YouTube Music 打开'),() => run(() => api.openPlaylist(item.id))),
                button(t('移除'),() => run(async () => {
                    persist(savedPlaylists().filter(row => row.id !== item.id));
                    tracks.replaceChildren();
                }))
            );
            list.append(row);
        }
        saved.append(list);
    }
    async function chooseOwnedPlaylist() {
        status.textContent = t('正在读取账号歌单…');
        const rows = await api.playlists();
        lists.replaceChildren();
        status.textContent = '';
        if (!rows.length) {
            status.textContent = t('这个 YouTube 账号没有可导入的自建歌单。');
            return;
        }
        const select = element('select');
        select.setAttribute('aria-label',t('账号歌单'));
        for (const item of rows) {
            const option = element('option',item.title);
            option.value = item.id;
            select.append(option);
        }
        const actions = element('div','','ytm-row');
        const current = () => rows.find(item => item.id === select.value);
        actions.append(
            select,
            button(t('导入所选歌单'),() => run(async () => {
                if (current()) saveLink(current().id,current().title);
            })),
            button(t('预览曲目'),() => run(async () => {
                if (current()) {
                    const tracks = await api.tracks(current().id);
                    renderPreview({...current(),tracks});
                }
            }))
        );
        lists.append(actions);
    }
    function renderAccount() {
        account.replaceChildren();
        if (connected) accountOptions.open = true;
        if (connected) {
            account.append(
                element('p',t('YouTube Music 账号已连接')),
                button(t('读取账号歌单'),() => run(chooseOwnedPlaylist)),
                button(t('断开本机连接'),() => run(async () => {
                    await api.unlink();
                    connected = false;
                    lists.replaceChildren();
                    tracks.replaceChildren();
                    renderAccount();
                    renderSaved();
                    status.textContent = t('已断开本机账号连接。');
                }))
            );
        } else {
            account.append(
                element('p',t('首次连接需要选择已启用 YouTube Data API v3 的 Google OAuth 桌面客户端 JSON。')),
                button(t('连接 YouTube Music 账号'),() => run(async () => {
                    status.textContent = t('请选择 OAuth JSON，再到浏览器完成 Google 授权。');
                    if (await api.link()) {
                        connected = true;
                        renderAccount();
                        renderSaved();
                        status.textContent = t('已连接 YouTube Music 账号。');
                    } else status.textContent = '';
                }))
            );
        }
    }
    field.addEventListener('input',() => {
        preview.replaceChildren();
        status.textContent = '';
    });
    form.onsubmit = event => {
        event.preventDefault();
        void run(async () => {
            preview.replaceChildren();
            const result = await readPreview(field.value);
            if (result) renderPreview(result);
        });
    };
    renderSaved();
    void run(async () => {
        connected = await api.info();
        renderAccount();
        renderSaved();
    });
}
