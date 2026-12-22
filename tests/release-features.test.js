import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {communityHubRelease, availableReleaseRoute, isReleaseRouteAvailable} from '../dist/browser/desktop/shell/release-features.js';

test('社区广场推迟至0.1.9；保留其他入口，旧链接不能挂载社区页',()=>{
 assert.deepEqual(communityHubRelease,{enabled:false,plannedVersion:'0.1.9'});
 assert.equal(availableReleaseRoute('theme-hub'),'home');
 assert.equal(isReleaseRouteAvailable('theme-hub'),false);
 for(const route of ['home','catalog','atlas','videos','playlists','imports','online','bookshelf','gallery','settings','profile','bookmarks','now']){
  assert.equal(availableReleaseRoute(route),route);
  assert.equal(isReleaseRouteAvailable(route),true);
 }
 const app=readFileSync('src/desktop/app.ts','utf8');
 assert.ok(app.includes('.filter(([id])=>isReleaseRouteAvailable(id))'));
 assert.ok(app.includes('next=availableReleaseRoute(next);'));
 assert.ok(app.includes('route=availableReleaseRoute(route);'));
});
test('页面主标题共享画廊的明朝字体，在线歌词分区标题同步；不全局覆盖播放歌词',()=>{
 const css=readFileSync('src/desktop/feature-headings.css','utf8');
 assert.match(css,/--feature-heading-font:\s*GenRyu, GenWan, SourceJP, serif/);
 for(const selector of ['.museum-title-row h1','#online-sources > h1','.lyrics-settings > h2','#catalog-page > h1','.bs-header h1','.cinema-title','.pl-title-row h1','.imp-title-wrap h1','.profile-identity h1','#settings-page > h1'])assert.ok(css.includes(selector),selector);
 assert.match(css,/font-weight:\s*var\(--feature-heading-weight\)/);
 assert.ok(!css.includes('.lyric-line'));
 const html=readFileSync('src/desktop/index.html','utf8');
 assert.ok(html.indexOf('href="feature-headings.css"')>html.indexOf('href="mac.css"'));
});
