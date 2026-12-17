export type RoomAfterglowFontId = 'shippori'|'yuji'|'wenkai';
export interface RoomAfterglowFontApi {
  get(id:RoomAfterglowFontId):Promise<Uint8Array|null>;
  install(id:RoomAfterglowFontId):Promise<Uint8Array>;
  cancel(id:RoomAfterglowFontId):Promise<void>;
}
declare global {interface Window {roomAfterglowFont?:RoomAfterglowFontApi}}
