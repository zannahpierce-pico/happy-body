import { current, download, same, validate, videos } from './library.js';

const cacheKey = 'hb-library-v1';
const embedded = () => document.getElementById('studio-motion')?.content.children;
export const bundled = () => embedded()?.length === 10;
let owner, pack, generation = 0;
const urls = new Map();

export const hasClips = () => bundled() || !!pack;
export const installedSize = () => Object.values(pack?.blobs || {}).reduce((n,b) => n+b.size, 0);
export const bookPhoto = key => pack?.blobs[pack.manifest[key]+'.jpg'];

export function clipSource(level, side=false) {
  const i = level-1+(side?5:0);
  if (bundled()) return embedded()[i].getAttribute('src');
  if (!pack) return null;
  const name = pack.manifest[videos[i]]+'.mp4';
  if (!urls.has(name)) urls.set(name, URL.createObjectURL(pack.blobs[name]));
  return urls.get(name);
}

function activate(store, next) {
  generation++;
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
  pack = next;
  store.emit('videos');
}

function write(store, next) {
  return new Promise((resolve,reject) => {
    const tx = store.db.transaction('kv','readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    const kv = tx.objectStore('kv');
    if (next) kv.put(next, cacheKey);
    else kv.delete(cacheKey);
  });
}

export async function restoreClips(store, uid=null) {
  if (!store.db || bundled()) return;
  owner = uid;
  activate(store, null);
  if (!uid) return write(store, null);
  const version = generation;
  const saved = await store.idbKv(cacheKey);
  if (version !== generation || !saved) return;
  if (saved.uid !== uid) return write(store, null);
  try {
    validate(saved.manifest);
    activate(store, saved);
  } catch { await write(store, null); }
}

export async function syncClips(store, uid, req) {
  if (!store.db || bundled() || !uid || uid !== owner) return;
  const version = generation;
  const request = (...args) => {
    if (version !== generation) throw Error('Account changed during download.');
    return req(...args);
  };
  const manifest = await current(request);
  if (version !== generation) return;
  if (!manifest) {
    if (pack) { activate(store, null); await write(store, null); }
    return;
  }
  if (same(manifest,pack?.manifest)) return;
  const blobs = await download(request, manifest, pack?.blobs);
  if (version !== generation) return;
  const next = {uid, manifest, blobs};
  await write(store, next);
  if (version === generation) activate(store, next);
}
