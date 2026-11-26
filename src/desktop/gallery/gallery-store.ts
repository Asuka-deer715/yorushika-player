export interface GalleryImage {id:string; name:string; image:Blob; category?:'fanart'}

function database():Promise<IDBDatabase> {
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('yorushika-gallery',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('images',{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}
async function transaction<T>(mode:IDBTransactionMode, action:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('images',mode);
  const request=action(tx.objectStore('images'));
  tx.oncomplete=()=>{db.close();resolve(request.result);};
  tx.onerror=()=>{db.close();reject(tx.error);};
  tx.onabort=()=>{db.close();reject(tx.error);};
 });
}
export const galleryStore={
 list:()=>transaction<GalleryImage[]>('readonly',store=>store.getAll()),
 add:(item:GalleryImage)=>transaction<IDBValidKey>('readwrite',store=>store.add(item)),
 addMany:async(items:GalleryImage[])=>{const db=await database();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite');const store=tx.objectStore('images');for(const item of items)store.add(item);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(tx.error);};});},
 remove:(id:string)=>transaction<undefined>('readwrite',store=>store.delete(id)),
 rename:async(id:string,name:string)=>{
  const db=await database();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite');const store=tx.objectStore('images');const request=store.get(id);request.onsuccess=()=>{if(!request.result){tx.abort();return;}store.put({...request.result,name});};tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(tx.error??new Error('图片不存在'));};});
 },
};
