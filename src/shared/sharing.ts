export type ProjectLinkKey = 'repo' | 'issues' | 'releases' | 'lyricCardPartner';
export interface ProjectLinksApi {
  list(): Promise<Record<ProjectLinkKey, string>>;
  open(key: ProjectLinkKey): Promise<void>;
  openDiagnosticIssue(): Promise<void>;
}
export interface LyricCardAssetsApi {
  /** Returns an untainted raster DataURL. Only approved CDN/bundled assets/data URLs. */
  readCover(source: string): Promise<string>;
  /** Pass new Uint8Array(await pngBlob.arrayBuffer()). Cancellation is a normal result. */
  savePng(bytes: Uint8Array, suggestedName?: string): Promise<{ canceled: boolean; filePath?: string }>;
}
declare global {
  interface Window { projectLinks: ProjectLinksApi; lyricCardAssets: LyricCardAssetsApi }
}
