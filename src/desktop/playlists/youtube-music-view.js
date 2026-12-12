import { t, formatText } from '../localization/i18n.js';

const savedKey = 'youtube-music-playlist-links';

function savedPlaylists() {
    try {
        const rows = JSON.parse(localStorage.getItem(savedKey) ?? '[]');
        return Array.isArray(rows) ? rows.filter(row => typeof row?.id === 'string' && typeof row?.title === 'string') : [];
    } catch {
        return [];
    }
}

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
    const dialog = element('dialog','','ytm-dialog');
    const heading = element('h2',t('导入 YouTube Music 歌单'));
    dialog.setAttribute('aria-label',heading.textContent);
    const close = button(t('关闭'),() => dialog.close());
    const header = element('header','','ytm-row');
    header.append(heading,close);

    const form = element('form','','ytm-row');
    const field = element('input');
    field.type = 'url';
    field.required = true;
    field.placeholder = 'https://music.youtube.com/playlist?list=…';
    field.setAttribute('aria-label',t('YouTube Music 歌单链接'));
    const submit = element('button',t('导入链接'),'quiet');
    submit.type = 'submit';
    form.append(field,submit);

    const account = element('div','','ytm-account');
    const status = element('p','','ytm-status');
    status.setAttribute('role','status');
    const saved = element('section','','ytm-saved');
    const tracks = element('section','','ytm-tracks');
    const lists = element('div','','ytm-account-lists');
    const help = element('p',t('粘贴分享链接即可收藏。连接 Google 账号后可以读取你创建的歌单与曲目。'));
    dialog.append(header,help,form,account,lists,status,saved,tracks);
    document.body.append(dialog);
    dialog.addEventListener('close',() => dialog.remove(),{once:true});
    dialog.showModal();

    let connected = false;
    let busy = false;

    async function run(action) {
        if (busy) return;
        busy = true;
        dialog.setAttribute('aria-busy','true');
        status.textContent = '';
        try { await action(); }
        catch (error) { status.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error:\s*/, ''); }
        finally {
            busy = false;
            dialog.removeAttribute('aria-busy');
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
        status.textContent = t('已导入歌单链接。');
    }
    async function showTracks(item) {
        status.textContent = t('正在读取曲目…');
        const items = await api.tracks(item.id);
        tracks.replaceChildren(element('h3',item.title || t('歌单曲目')));
        const list = element('ol');
        for (const track of items) {
            const row = element('li');
            row.append(button(track.title,() => run(() => api.openSong(track.id))));
            if (track.artist) row.append(element('span',track.artist,'ytm-artist'));
            list.append(row);
        }
        tracks.append(items.length ? list : element('p',t('这份歌单没有可读取的曲目。')));
        status.textContent = formatText('已读取 {1} 首曲目。', items.length);
    }
    function renderSaved() {
        const rows = savedPlaylists();
        saved.replaceChildren(element('h3',t('已导入的歌单链接')));
        if (!rows.length) {
            saved.append(element('p',t('尚未导入 YouTube Music 歌单。')));
            return;
        }
        const list = element('ul');
        for (const item of rows) {
            const row = element('li','','ytm-row');
            row.append(element('span',item.title || t('歌单 ')+item.id));
            if (connected) row.append(button(t('查看曲目'),() => run(() => showTracks(item))));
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
                if (current()) await showTracks(current());
            }))
        );
        lists.append(actions);
    }
    function renderAccount() {
        account.replaceChildren();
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
    form.onsubmit = event => {
        event.preventDefault();
        void run(async () => {
            saveLink(await api.validate(field.value),'');
            field.value = '';
        });
    };
    renderSaved();
    void run(async () => {
        connected = await api.info();
        renderAccount();
        renderSaved();
    });
}
