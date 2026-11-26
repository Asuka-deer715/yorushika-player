const key='story-material-august31-media';
function read():string[]{try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value.filter((id):id is string=>typeof id==='string'):[];}catch{return [];}}
export function hasStoryAssociation(id:string){return read().includes(id);}
export function setStoryAssociation(id:string,enabled:boolean){const ids=read().filter(value=>value!==id);if(enabled)ids.push(id);localStorage.setItem(key,JSON.stringify(ids));window.dispatchEvent(new Event('story-associations-changed'));}
