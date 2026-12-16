const paths: Record<string,string> = {
volume:'<path d="M4 9v6h4l5 4V5L8 9H4ZM17 9c1.5 1.5 1.5 4.5 0 6M19.5 6.5c3 3 3 8 0 11"/>',mute:'<path d="M4 9v6h4l5 4V5L8 9H4ZM17 9l5 6m0-6-5 6"/>',play:'<path d="m9 5 11 7-11 7Z"/>',pause:'<path d="M8 5v14M16 5v14"/>',next:'<path d="m5 5 11 7-11 7ZM19 5v14"/>',previous:'<path d="m19 5-11 7 11 7ZM5 5v14"/>',home:'<path d="m3 10 9-7 9 7v11H3Z M9 21v-8h6v8"/>',music:'<path d="M9 18V5l11-2v13M9 7l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',video:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3Z"/>',folder:'<path d="M3 6h7l2 3h9v12H3Z"/>',import:'<path d="M12 3v12m-5-5 5 5 5-5M3 17v4h18v-4"/>',down:'<path d="m5 9 7 7 7-7"/>',settings:'<path d="M9.5 3h5l.6 2.5 1.5.9 2.5-.7 2.4 4.2-1.9 1.8v1.8l1.9 1.8-2.4 4.2-2.5-.7-1.5.9-.6 2.3h-5l-.6-2.3-1.5-.9-2.5.7-2.4-4.2 1.9-1.8v-1.8L2.5 9.9l2.4-4.2 2.5.7 1.5-.9Z"/><circle cx="12" cy="12.5" r="3"/>'};
paths.queue='<path d="M4 6h12M4 11h12M4 16h9M18 14v6l4-3Z"/>';
paths.community='<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1a6.5 5 0 0 1 13 0v1M16 5a3.5 3.5 0 0 1 0 6.5M18 15q3.5 1 3.5 5"/>';
paths.disc='<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M6.5 9a6 6 0 0 1 3-3m5 12a6 6 0 0 0 3-3"/>';
paths.atlas='<path d="M5 3h13a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5zM8 3v18m3-14h5m-5 3h3M3 7h3m-3 5h3m-3 5h3"/>';
paths.book='<path d="M12 6c-2-2-5-2-9-1v13c4-1 7-1 9 1m0-13c2-2 5-2 9-1v13c-4-1-7-1-9 1m0-13v13"/>';
paths.bookshelf='<rect x="4" y="4" width="4" height="15" rx=".8"/><rect x="9.5" y="6" width="4" height="13" rx=".8"/><path d="M15.2 6.5 18.8 5.6 21 18.4 17.4 19.2Z"/><path d="M3 19.5h18"/>';
paths.gallery='<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 3-4 5 6"/>';
paths.together='<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="3.5" height="6" rx="1.5"/><rect x="17.5" y="13" width="3.5" height="6" rx="1.5"/><circle cx="12" cy="15" r="2.2"/>';
export function icon(name:string){return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`}
