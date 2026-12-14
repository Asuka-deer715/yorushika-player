import test from 'node:test';
import assert from 'node:assert/strict';
import previewModule from '../src/main/online/youtube-playlist-preview.cjs';

const {previewYouTubePlaylist} = previewModule;
const entry = (videoId, title) => ({snippet:{title, videoOwnerChannelTitle:'ヨルシカ', resourceId:{videoId}}});

test('public preview reads title and every page without a user access token', async () => {
    const requests = [];
    const result = await previewYouTubePlaylist('PLexample', {key:'project-key', request:async (url, options) => {
        requests.push({url, options});
        if (url.pathname.endsWith('/playlists')) return {items:[{snippet:{title:'Public playlist'}}]};
        if (!url.searchParams.has('pageToken')) return {
            items:[entry('abcdefghijk','First'),entry('ABCDEFGHIJK','Private video')],
            nextPageToken:'page-2',
        };
        return {items:[entry('12345678901','Second')]};
    }});
    assert.equal(requests.length,3);
    assert.equal(requests[2].url.searchParams.get('pageToken'),'page-2');
    for (const {url, options} of requests) {
        assert.equal(url.origin,'https://youtube.googleapis.com');
        assert.deepEqual(options.headers,{'X-Goog-Api-Key':'project-key'});
        assert.equal(url.searchParams.has('key'),false);
    }
    assert.deepEqual(result,{
        id:'PLexample',title:'Public playlist',skipped:1,
        tracks:[
            {id:'abcdefghijk',title:'First',artist:'ヨルシカ'},
            {id:'12345678901',title:'Second',artist:'ヨルシカ'},
        ],
    });
});

test('unreadable metadata returns no snapshot and repeated page tokens fail', async () => {
    assert.equal(await previewYouTubePlaylist('PLmissing', {
        key:'project-key',request:async () => ({items:[]}),
    }),null);
    await assert.rejects(previewYouTubePlaylist('PLexample', {
        token:'readonly',request:async (url,{headers}) => {
            assert.deepEqual(headers,{Authorization:'Bearer readonly'});
            return url.pathname.endsWith('/playlists')
                ? {items:[{snippet:{title:'Playlist'}}]}
                : {items:[],nextPageToken:'repeated'};
        },
    }),/pagination/);
});

