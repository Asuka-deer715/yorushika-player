export function displayMediaName(name:string):string {
 return name.replace(/\s*[\[（(【]\s*(?:\d{5,}|BV[0-9A-Za-z]{10})\s*[\]）)】]\s*$/iu,'').replace(/[_\s-]+(?:EG|MV|Official\s*MV|Official\s*Video)\s*$/iu,'').trim()||name;
}

export function recordingName(name: string) {
 const base = removeTrackNumber(displayMediaName(name.replace(/\.(?:flac|m4a|mp3|ogg|wav|opus|aac|alac|ape)$/i, '')));
 // Compact separators are safe only after a known artist (n-buna itself contains a hyphen).
 const pair = base.match(/^(.+?)(?:\s+[-–—:：]\s*|\s*[-–—:：]\s+)(.+)$/u)
   ?? base.match(/^(ヨルシカ|夜鹿|yorushika|n-buna|nabuna|suis)[-–—:：](.+)$/iu);
 return { artist: pair?.[1], title: removeTrackNumber(pair?.[2] ?? base), album: '' };
}

/** 导入和重命名可自动补前缀。只把原文件中的歌手当作署名，显示名不能替它作证。 */
export function localRecording(item: { name: string; sourcePath?: string }) {
 const shown = recordingName(item.name);
 if (!item.sourcePath) return shown;
 const filename = item.sourcePath.split(/[\\/]/u).pop()!;
 const source = recordingName(filename);
 if (!source.artist) return { ...shown, artist: undefined };
 // A prefix can also wrap an already credited compact name, e.g. n-buna-...
 const stem = removeTrackNumber(displayMediaName(filename.replace(/\.[^.]+$/, '')));
 if (shown.title === stem) return source;
 if (source.artist !== shown.artist || source.title !== shown.title) return { artist: undefined, title: '', album: '' };
 return shown;
}
export function applyAudioPrefix(name:string,prefix:string):string {
 const clean=removeTrackNumber(name);const artist=prefix.trim().replace(/\s*[-–—]\s*$/u,'').trim();
 const explicit=/^.{1,80}\s+[-–—]\s*\S/u.test(clean)||/^.{1,80}[-–—]\s+\S/u.test(clean);
 const current=artist&&clean.toLocaleLowerCase().startsWith(artist.toLocaleLowerCase())&&/^\s*[-–—]\s*\S/u.test(clean.slice(artist.length));
 return artist&&!explicit&&!current?`${artist} - ${clean}`:clean;
}
export function removeTrackNumber(name:string):string {
 const clean=name.trim();
 const strip=(title:string)=>title.replace(/^\d{1,2}(?:\s*[.、_-]\s*|\s+)(?=[^\d\s])/u,'');
 const pair=clean.match(/^(.{1,80}?\s*[-–—]\s*)(.+)$/u);
 if(pair&&!/^\d+\s*[-–—]/u.test(clean))return pair[1]+strip(pair[2]);
 return strip(clean);
}
