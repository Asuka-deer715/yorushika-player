/** Cache-produced DataURLs are already local. Do not fetch(data:) under strict CSP. */
export async function loadCardCover(source: string, readRemote: (source: string) => Promise<string>): Promise<HTMLImageElement> {
  const local = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(source);
  if (local && source.length > 12 * 1024 * 1024) throw Error('封面超过支持大小');
  const safe = local ? source : await readRemote(source);
  if (!/^data:image\/(?:png|jpeg|webp);base64,/.test(safe)) throw Error('封面读取结果无效');
  const image = new Image();
  image.src = safe;
  await image.decode();
  return image;
}
/** Prefer an already-visible untainted cover, but never pass the default SVG as album art. */
export function displayedCardCover(id: string, currentId: string | undefined): string {
  if (id !== currentId) return '';
  for (const selector of ['.listening-art img.cover-image', '.mini-art img.cover-image']) {
    const image = document.querySelector<HTMLImageElement>(selector);
    const source = image?.currentSrc || image?.src || '';
    if (source.startsWith('data:image/') && image?.complete && image.naturalWidth > 0) return source;
  }
  return '';
}
