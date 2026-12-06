/** Decode cached images locally: fetch(data:) is blocked by the app CSP. */
export function cachedGalleryBlob(source: string): Blob {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(source);
  if (!match || match[2].length > Math.ceil(8 * 1024 * 1024 / 3) * 4) throw Error('收藏图片格式无效或超过 8MB');
  const binary = atob(match[2]);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  return new Blob([bytes], { type: match[1] });
}
