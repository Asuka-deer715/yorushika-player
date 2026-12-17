import {open,stat} from 'node:fs/promises';
import type {CatalogTags} from '../../shared/library';

/** Read artist, album and title from the FLAC metadata headers only. */
export async function readFlacCatalogTags(file:string):Promise<CatalogTags|null> {
 if (typeof file !== 'string' || !/\.flac$/i.test(file)) return null;
 let fd:Awaited<ReturnType<typeof open>>|undefined;
 try {
  if (!(await stat(file)).isFile()) return null;
  const handle=fd=await open(file,'r');
  const size = (await handle.stat()).size;
  return await parseFlacCatalogTags(async (position, length) => {
   const bytes = Buffer.alloc(length);
   return (await handle.read(bytes,0,length,position)).bytesRead === length ? bytes : null;
  }, size);
 } catch { return null; } finally { await fd?.close().catch(()=>{}); }
}

export async function parseFlacCatalogTags(read:(position:number,length:number)=>Promise<Buffer|null>, size:number):Promise<CatalogTags|null> {
 const limit = Math.min(size, 64 * 1024 * 1024);
 const metadata = (position:number, length:number) => position + length <= limit ? read(position, length) : null;
 if ((await metadata(0, 4))?.toString('ascii') !== 'fLaC') return null;
 let position = 4;
 for (let index = 0; index < 64; index++) {
  const header = await metadata(position, 4);
  if (!header || header.length !== 4) return null;
  const type = header[0] & 127, length = header.readUIntBE(1, 3);
  position += 4;
  if (type === 127 || position + length > limit) return null;
  if (type === 4) {
   if (length > 256 * 1024) return null;
   const data = await metadata(position, length);
   if (!data || data.length !== length) return null;
   return parseComments(data);
  }
  if (header[0] & 128) return null;
  position += length;
 }
 return null;
}

function parseComments(data:Buffer):CatalogTags|null {
 let offset = 0;
 const number = () => {
  if (offset + 4 > data.length) throw new Error('Truncated field');
  const value = data.readUInt32LE(offset);
  offset += 4;
  return value;
 };
 const take = (length:number) => {
  if (offset + length > data.length) throw new Error('Truncated field');
  const value = data.subarray(offset, offset + length);
  offset += length;
  return value;
 };
 const decoder = new TextDecoder('utf-8', {fatal:true});
 const tags:Partial<CatalogTags> = Object.create(null);
 try {
  take(number());
  const count = number();
  if (count > 1024) return null;
  for (let i = 0; i < count; i++) {
   const bytes = take(number()), sep = bytes.indexOf(61);
   if (sep <= 0 || sep > 16) continue;
   const name = bytes.subarray(0, sep).toString('ascii').toLowerCase();
   if (name !== 'artist' && name !== 'album' && name !== 'title') continue;
   const value = decoder.decode(bytes.subarray(sep + 1)).trim();
   if (!value || value.length > 512 || /[\u0000-\u001f\u007f]/.test(value)) return null;
   if (Object.hasOwn(tags, name) && tags[name] !== value) return null;
   tags[name] = value;
  }
 } catch { return null; }
 return tags.artist && tags.album && tags.title ? {artist:tags.artist, album:tags.album, title:tags.title} : null;
}
