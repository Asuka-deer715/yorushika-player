import type { Release } from '../desktop/catalog/catalog-data';

export interface CatalogUpdatesPayload {
  version: number;
  updatedAt: string;
  releases: Release[];
  descriptions: Record<string, string>;
  appleMusicUrls: Record<string, string>;
}

export interface CatalogUpdatesApi {
  sync(): Promise<CatalogUpdatesPayload>;
}

declare global {
  interface Window {
    catalogUpdates?: CatalogUpdatesApi;
  }
}
