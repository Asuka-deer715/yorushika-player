import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
test('handwritten mark starts hidden, reveals after intro and supports reduced motion',()=>{
 const css=readFileSync('src/desktop/theme.css','utf8'), app=readFileSync('src/desktop/app.ts','utf8'), html=readFileSync('src/desktop/index.html','utf8');
 assert.match(css,/\.brand-wordmark-name\{[^}]*clip-path:inset\(0 100% 0 0\)/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.brand-wordmark-name\{clip-path:none\}/);
 assert.match(app,/await intro;\s*document\.body\.classList\.add\('brand-ready'\)/);
 assert.match(html,/class="brand-wordmark" role="img" aria-label="Yorushika"/);
 assert.ok(existsSync('src/desktop/assets/handwritten-wordmark-ink.png'));
});
