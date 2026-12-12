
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
    const heading = element('h2','匯入 YouTube Music 歌單');
    dialog.setAttribute('aria-label',heading.textContent);
    const close = button('關閉',() => dialog.close());
    const header = element('header','','ytm-row');
    header.append(heading,close);

    const form = element('form','','ytm-row');
    const field = element('input');
    field.type = 'url';
    field.required = true;
    field.placeholder = 'https://music.youtube.com/playlist?list=…';
    field.setAttribute('aria-label','YouTube Music 歌單連結');
    const submit = element('button','匯入連結','quiet');
    submit.type = 'submit';
    form.append(field,submit);

    const account = element('div','','ytm-account');
    const status = element('p','','ytm-status');
    status.setAttribute('role','status');
    const saved = element('section','','ytm-saved');
    const tracks = element('section','','ytm-tracks');
    const lists = element('div','','ytm-account-lists');
    const help = element('p','貼上分享連結即可收藏。連結 Google 帳號後可讀取你建立的歌單與曲目。');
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
            status.textContent = '這個歌單連結已在收藏中。';
            return;
        }
        persist([...rows,{id,title}]);
        status.textContent = '已匯入歌單連結。';
    }
    async function showTracks(item) {
        status.textContent = '正在讀取曲目…';
        const items = await api.tracks(item.id);
        tracks.replaceChildren(element('h3',item.title || '歌單曲目'));
        const list = element('ol');
        for (const track of items) {
            const row = element('li');
            row.append(button(track.title,() => run(() => api.openSong(track.id))));
            if (track.artist) row.append(element('span',track.artist,'ytm-artist'));
            list.append(row);
        }
        tracks.append(items.length ? list : element('p','這份歌單沒有可讀取的曲目。'));
        status.textContent = '已讀取 '+items.length+' 首曲目。';
    }
    function renderSaved() {
        const rows = savedPlaylists();
        saved.replaceChildren(element('h3','已匯入的歌單連結'));
        if (!rows.length) {
            saved.append(element('p','尚未匯入 YouTube Music 歌單。'));
            return;
        }
        const list = element('ul');
        for (const item of rows) {
            const row = element('li','','ytm-row');
            row.append(element('span',item.title || '歌單 '+item.id));
            if (connected) row.append(button('查看曲目',() => run(() => showTracks(item))));
            row.append(
                button('在 YouTube Music 開啟',() => run(() => api.openPlaylist(item.id))),
                button('移除',() => run(async () => {
                    persist(savedPlaylists().filter(row => row.id !== item.id));
                    tracks.replaceChildren();
                }))
            );
            list.append(row);
        }
        saved.append(list);
    }
    async function chooseOwnedPlaylist() {
        status.textContent = '正在讀取帳號歌單…';
        const rows = await api.playlists();
        lists.replaceChildren();
        status.textContent = '';
        if (!rows.length) {
            status.textContent = '這個 YouTube 帳號沒有可匯入的自建歌單。';
            return;
        }
        const select = element('select');
        select.setAttribute('aria-label','帳號歌單');
        for (const item of rows) {
            const option = element('option',item.title);
            option.value = item.id;
            select.append(option);
        }
        const actions = element('div','','ytm-row');
        const current = () => rows.find(item => item.id === select.value);
        actions.append(
            select,
            button('匯入所選歌單',() => run(async () => {
                if (current()) saveLink(current().id,current().title);
            })),
            button('預覽曲目',() => run(async () => {
                if (current()) await showTracks(current());
            }))
        );
        lists.append(actions);
    }
    function renderAccount() {
        account.replaceChildren();
        if (connected) {
            account.append(
                element('p','YouTube Music 帳號已連結'),
                button('讀取帳號歌單',() => run(chooseOwnedPlaylist)),
                button('中斷本機連結',() => run(async () => {
                    await api.unlink();
                    connected = false;
                    lists.replaceChildren();
                    tracks.replaceChildren();
                    renderAccount();
                    renderSaved();
                    status.textContent = '已中斷本機帳號連結。';
                }))
            );
        } else {
            account.append(
                element('p','首次連結需選擇已啟用 YouTube Data API v3 的 Google OAuth 桌面用戶端 JSON。'),
                button('連結 YouTube Music 帳號',() => run(async () => {
                    status.textContent = '請選擇 OAuth JSON，再到瀏覽器完成 Google 授權。';
                    if (await api.link()) {
                        connected = true;
                        renderAccount();
                        renderSaved();
                        status.textContent = '已連結 YouTube Music 帳號。';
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
