const apiRoot = 'https://youtube.googleapis.com/youtube/v3/';
const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
const pageSize = 50;
const maxPages = 100;

function playlistTracks(rows) {
    return rows.flatMap(({snippet: row}) => {
        const id = row?.resourceId?.videoId;
        const title = row?.title;
        if (!videoIdPattern.test(id ?? '') || !title || ['Private video', 'Deleted video'].includes(title)) return [];
        return [{id, title: title.slice(0, 300), artist: (row.videoOwnerChannelTitle || '').slice(0, 300)}];
    });
}

async function previewYouTubePlaylist(id, {key, token, request}) {
    const headers = token ? {Authorization: 'Bearer ' + token} : {'X-Goog-Api-Key': key};
    const signal = AbortSignal.timeout(25000);
    const get = (resource, parameters) => {
        const url = new URL(resource, apiRoot);
        url.search = new URLSearchParams(parameters);
        return request(url, {headers, signal});
    };
    const metadata = await get('playlists', {id, part: 'snippet', fields: 'items(snippet(title))'});
    const title = metadata.items?.[0]?.snippet?.title;
    if (typeof title !== 'string' || !title) return null;

    const rows = [];
    const seen = new Set();
    let next;
    do {
        if (next) seen.add(next);
        const page = await get('playlistItems', {
            playlistId: id,
            part: 'snippet',
            maxResults: String(pageSize),
            fields: 'nextPageToken,items(snippet(title,videoOwnerChannelTitle,resourceId(videoId)))',
            ...(next ? {pageToken: next} : {}),
        });
        if (!Array.isArray(page.items)) throw new Error('Invalid YouTube playlist response');
        rows.push(...page.items);
        next = page.nextPageToken;
        if (next && (seen.has(next) || seen.size >= maxPages - 1)) throw new Error('YouTube playlist pagination exceeded its limit');
    } while (next);
    const tracks = playlistTracks(rows);
    return {id, title: title.slice(0, 300), tracks, skipped: rows.length - tracks.length};
}

module.exports = {previewYouTubePlaylist};

