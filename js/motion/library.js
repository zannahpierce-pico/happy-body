// Shared by the deployment command, publisher and offline reader. Only these
// exercise slots belong to the library. Progress photos never enter this list.
import { EXERCISES, key } from '../data/exercises.js';

const slots = (prefix, n) => Array.from({length:n}, (_, i) => prefix + i);
export const photos = EXERCISES.flatMap(e => [
  ...slots(key(e)+':level:', 5), key(e)+':page:0', ...slots(key(e)+':step:', e.steps.length)
]);
export const videos = slots('1:1:video:', 10); // five front, then five side
const keys = [...photos, ...videos];
const table = '/rest/v1/hb_library?id=eq.1&select=manifest';
const ext = k => videos.includes(k) ? '.mp4' : '.jpg';

export function validate(manifest) {
  if (!manifest || Object.keys(manifest).length !== keys.length ||
      !keys.every(k => typeof manifest[k] === 'string' && /^[a-f0-9]{64}$/.test(manifest[k])))
    throw Error('Incomplete or invalid exercise library.');
  return manifest;
}

export async function fingerprint(file, suffix) {
  if (!(file instanceof Blob) || file.size < 8 || file.size > 10*1024*1024)
    throw Error('Expected a library file up to 10 MB.');
  const bytes = await file.arrayBuffer();
  const head = new Uint8Array(bytes, 0, 8);
  if (suffix === '.mp4' ? String.fromCharCode(...head.slice(4)) !== 'ftyp' :
      head[0] !== 255 || head[1] !== 216 || head[2] !== 255)
    throw Error('Unexpected file format for ' + suffix);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
}

export async function prepare(files) {
  const manifest = {}, blobs = {};
  if (Object.keys(files).length !== keys.length) throw Error('Unexpected library entries.');
  for (const k of keys) {
    const hash = await fingerprint(files[k], ext(k));
    manifest[k] = hash;
    blobs[hash + ext(k)] = files[k];
  }
  return { manifest, blobs };
}

export async function current(req) {
  const [row] = await req(table);
  return row?.manifest ? validate(row.manifest) : null;
}

const names = m => new Set(m ? keys.map(k => m[k]+ext(k)) : []);
export const same = (a,b) => a && b && keys.every(k => a[k] === b[k]);

async function parallel(items, action) {
  const queue = [...items];
  const worker = async () => {
    try { while (queue.length) await action(queue.shift()); }
    catch (e) { queue.length = 0; throw e; }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
}

async function read(req, name) {
  const response = await req('/storage/v1/object/authenticated/hb-library/'+name, { raw:true });
  const blob = await response.blob();
  if (await fingerprint(blob, name.slice(-4)) !== name.slice(0,64))
    throw Error('Incomplete library download. Try Sync now.');
  return blob;
}

export async function download(req, manifest, cached = {}) {
  const blobs = {};
  await parallel(names(validate(manifest)), async name => {
    blobs[name] = cached[name] || await read(req, name);
  });
  return blobs;
}

// Immutable objects first. A failed upload leaves the previous release usable.
// A retry can encounter a completed object from an interrupted release.
export async function publish(req, {manifest, blobs}, progress = () => {}) {
  validate(manifest);
  const old = await current(req);
  if (same(old, manifest)) return 0;
  const known = names(old);
  const changed = [...names(manifest)].filter(n => !known.has(n));
  let done = 0;
  await parallel(changed, async name => {
    const body = blobs[name];
    try {
      await req('/storage/v1/object/hb-library/'+name, {
        method:'POST', body, headers:{'content-type': name.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg'}
      });
    } catch (e) {
      if (e.status !== 409 && !/already exists|duplicate/i.test(e.message)) throw e;
      await read(req, name);
    }
    progress(++done, changed.length);
  });
  const [saved] = await req(table, {
    method:'PATCH', headers:{Prefer:'return=representation'}, json:{manifest}
  });
  if (!same(saved?.manifest,manifest)) throw Error('Library publication was refused.');
  return done;
}
