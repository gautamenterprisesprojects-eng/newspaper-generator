import type { SandboxDocument } from "./types";
export type SandboxRecovery = { document: SandboxDocument; version?: {layoutId:string;version:number;id:string} };
let database: Promise<IDBDatabase> | undefined;
function openRecovery() {
  if (!database) database = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("pagemint-sandbox-recovery-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Local recovery storage is busy."));
    request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); database=undefined; }; resolve(request.result); };
  }).catch(error => { database=undefined; throw error; });
  return database;
}
async function action<T>(key:string, mode:IDBTransactionMode, change:(store:IDBObjectStore)=>IDBRequest<T>) {
  const db=await openRecovery();
  return new Promise<T>((resolve,reject)=>{
    const transaction=db.transaction("drafts",mode),request=change(transaction.objectStore("drafts"));
    transaction.oncomplete=()=>resolve(request.result);
    transaction.onerror=transaction.onabort=()=>reject(transaction.error??request.error??new Error("Local recovery failed."));
  });
}
export async function loadSandboxRecovery(key:string):Promise<SandboxRecovery|undefined> {
  try { const saved=await action<SandboxRecovery|undefined>(key,"readonly",store=>store.get(key));if(saved)return saved; } catch { /* Legacy recovery remains available. */ }
  const raw=localStorage.getItem(key);return raw?JSON.parse(raw):undefined;
}
export async function saveSandboxRecovery(key:string,value:SandboxRecovery) {
  await action(key,"readwrite",store=>store.put(value,key));
}
export async function clearSandboxRecovery(key:string) {
  localStorage.removeItem(key);await action(key,"readwrite",store=>store.delete(key));
}
