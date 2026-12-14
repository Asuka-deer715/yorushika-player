export const featuredReleases = [
 {id:'6', galleryId:'music', roman:'I', dot:'#7da8c9'},
 {id:'2', galleryId:'elma', roman:'II', dot:'#6eb58c'},
 {id:'15', galleryId:'plagiarism', roman:'III', dot:'#d4a259'},
 {id:'18', galleryId:'creation', roman:'IV', dot:'#5b8fd9'},
 {id:'30', galleryId:'magic-lantern', roman:'V', dot:'#86c2a2'},
 {id:'70', galleryId:'second-person', roman:'VI', dot:'#cf5c54'},
] as const;

export function localHomeCover(galleryId: typeof featuredReleases[number]['galleryId']):string {
 return './assets/home-covers/'+galleryId+'.webp';
}
