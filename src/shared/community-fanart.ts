export interface CommunityFanartItem {
  id: string;
  title: string;
  author: string;
  song: string;
  sourceUrl: string;
  imageUrl: string;
  createdAt: string;
}

export interface CommunityFanartPayload {
  submitUrl: string;
  submitEmail: string;
  items: CommunityFanartItem[];
}

export interface CommunityFanartApi {
  list(): Promise<CommunityFanartPayload>;
  openSubmit(): Promise<void>;
  openSource(url: string): Promise<void>;
}

declare global {
  interface Window {
    communityFanart?: CommunityFanartApi;
  }
}
