// Standing Tall has five levels, followed by the same five in profile.
// The private HTML embeds the videos. The installable app keeps imported
// videos on this device, outside the workout log and synced photo library.
const packKey = 'local-standing-tall-v1';
const embedded = () => document.getElementById('studio-motion')?.content.children;
export const bundled = () => embedded()?.length === 10;
const development = () => ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
let installed = [], urls = [];

export function hasClips() {
  return bundled() || installed.length === 10 || development();
}

export function clipSource(level, side=false) {
  const index=level-1+(side?5:0);
  if (bundled()) return embedded()[index].getAttribute('src');
  if (installed[index]) return urls[index] ||= URL.createObjectURL(installed[index]);
  // Local development can use the original renders without a build.
  if (development()) return './reference/Standing-Tall-L'+level+(side?'-side':'')+'.mp4';
  return null;
}

export function installedSize() {
  return installed.reduce((bytes,clip)=>bytes+clip.size,0);
}

function useClips(files) {
  for (const url of urls) if (url) URL.revokeObjectURL(url);
  urls=[];
  installed=files;
}

export async function restoreClips(store) {
  if (!store.db || bundled()) return;
  const files=await store.idbKv(packKey);
  if (files?.length===10 && files.every(file=>file instanceof Blob)) useClips(files);
}

export async function saveClips(store,file) {
  if (!store.db) throw Error('Device storage unavailable.');
  const clips=[];
  if (file) {
    if (file.size>48*1024*1024) throw Error('Choose Standing-Tall-Motion.json.');
    const pack=JSON.parse(await file.text());
    if (pack.format!==packKey || !Array.isArray(pack.clips) || pack.clips.length!==10)
      throw Error('Choose Standing-Tall-Motion.json.');
    for (const data of pack.clips) {
      const prefix='data:video/mp4;base64,';
      if (typeof data!=='string' || !data.startsWith(prefix)) throw Error('Missing movement video.');
      const bytes=atob(data.slice(prefix.length));
      if (bytes.slice(4,8)!=='ftyp') throw Error('Invalid movement video.');
      const buffer=new Uint8Array(bytes.length);
      for (let i=0;i<bytes.length;i++) buffer[i]=bytes.charCodeAt(i);
      clips.push(new Blob([buffer],{type:'video/mp4'}));
    }
  }
  // Commit the complete set atomically before replacing any object URL.
  await new Promise((resolve,reject)=>{
    const tx=store.db.transaction('kv','readwrite');
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error);
    if (file) tx.objectStore('kv').put(clips,packKey);
    else tx.objectStore('kv').delete(packKey);
  });
  useClips(clips);
}
