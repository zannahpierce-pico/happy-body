import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare, publish, download, photos, videos } from '../js/motion/library.js';
import { restoreClips, syncClips, installedSize, clipSource } from '../js/motion/clips.js';

const image = new Blob([new Uint8Array([255,216,255]),'photo']);
const clip = new Blob(['0000ftypmovie']);
const files = Object.fromEntries([...photos.map(k=>[k,image]),...videos.map(k=>[k,clip])]);
const bundle = await prepare(files);

test('only exact book and movement slots can be deployed or retrieved',async()=>{
  assert.equal(photos.length,202);
  assert.equal(videos.length,10);
  assert.equal(Object.keys(bundle.blobs).length,2);
  await assert.rejects(prepare({...files,'progress:1':image}));
  await assert.rejects(prepare({...files,[photos[0]]:clip}));
  await assert.rejects(prepare({...files,[videos[0]]:image}));
  await assert.rejects(download(assert.fail,{...bundle.manifest,[photos[0]]:'../private'}),/invalid/);
  await assert.rejects(download(async()=>new Response('corrupt file'),bundle.manifest),/format/);
});

test('a partial upload preserves the old release, retries verify duplicates and unchanged files are skipped', async()=>{
  let manifest=null,fail=true,writes=0;
  const stored = new Map();
  async function req(path,opts={}) {
    if (path.startsWith('/rest')) {
      if (opts.method === 'PATCH') { manifest=opts.json.manifest; writes++; }
      return [{manifest}];
    }
    const name=path.split('/').at(-1);
    if (opts.raw) return new Response(stored.get(name));
    if (fail && name.endsWith('.mp4')) throw Error('upload failed');
    if (stored.has(name)) throw Error('Duplicate');
    stored.set(name,opts.body);
  }
  await assert.rejects(publish(req,bundle),/upload failed/);
  assert.equal(manifest,null);
  fail=false;
  await publish(req,bundle);
  assert.equal(await publish(req,bundle),0);
  assert.equal(writes,1);
  const changed=await prepare({...files,[videos[2]]:new Blob(['0000ftypchanged'])});
  assert.equal(await publish(req,changed),1);
  let gets=0;
  await download(async(...args)=>{ gets++;return req(...args); },manifest,bundle.blobs);
  assert.equal(gets,1);
});

test('offline cache is atomic, bound to one account, and sign-out cancels late downloads',async t=>{
  globalThis.document={getElementById:()=>null};
  t.after(()=>{delete globalThis.document;});
  let abort=false, saved, manifest=bundle.manifest;
  const store={emit(){},idbKv:async()=>saved,db:{transaction(){
    const tx={objectStore:()=>({put(v){if(!abort)saved=v;},delete(){saved=null;}}),error:Error('no space')};
    queueMicrotask(()=>abort?tx.onabort():tx.oncomplete());
    return tx;
  }}};
  const req=async path=>path.startsWith('/rest')?[{manifest}]:new Response(bundle.blobs[path.split('/').at(-1)]);
  await restoreClips(store,'owner');
  await syncClips(store,'owner',req);
  const url=clipSource(1);
  assert.ok(url);
  const changed=await prepare({...files,[videos[2]]:new Blob(['0000ftypchanged'])});
  manifest=changed.manifest;
  Object.assign(bundle.blobs,changed.blobs);
  abort=true;
  await assert.rejects(syncClips(store,'owner',req),/no space/);
  assert.equal(clipSource(1),url);
  abort=false;
  await restoreClips(store,'another');
  assert.equal(installedSize(),0);
  assert.equal(saved,null);
  await assert.rejects(syncClips(store,'another',async path=>{
    if (path.includes('/storage/')) await restoreClips(store);
    return req(path);
  }), /Account changed/);
  assert.equal(installedSize(),0);
  assert.equal(saved,null);
});
