// Node 22+. The terminal never handles credentials. A temporary, loopback-only
// page passes the approved exercise assets to the signed-in Pages publisher.
import { readFile, lstat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { photos, videos, prepare } from '../js/motion/library.js';

const site = 'https://zannahpierce-pico.github.io/happy-body/publish.html';
const root = new URL('../reference/', import.meta.url);
export async function readFiles(dir = root) {
  const read = async name => {
    const url = new URL(name, dir);
    if (!(await lstat(url)).isFile()) throw Error('Expected a regular file: '+name);
    return readFile(url);
  };
  const book = JSON.parse(await read('happy-body-book-photos.json'));
  if (book.log?.length || book.history?.length || book.settings || book.progress ||
      Object.keys(book.photos || {}).length !== photos.length)
    throw Error('Use only the book reference export. Personal backups are not allowed.');
  const files = {};
  for (const k of photos) {
    const src = book.photos[k]?.data;
    const prefix = 'data:image/jpeg;base64,';
    if (!src?.startsWith(prefix)) throw Error('Missing book JPEG '+k);
    files[k] = new Blob([Buffer.from(src.slice(prefix.length),'base64')], {type:'image/jpeg'});
  }
  for (const [i,k] of videos.entries()) {
    const name = 'Standing-Tall-L'+(i%5+1)+(i>=5?'-side':'')+'.mp4';
    files[k] = new Blob([await read(name)],{type:'video/mp4'});
  }
  return files;
}

const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
function pushCode() {
  if (git('branch','--show-current') !== 'main' || git('status','--porcelain','-uno'))
    throw Error('Review and commit code changes on main first.');
  if (git('remote','get-url','--push','origin') !== 'https://github.com/zannahpierce-pico/happy-body.git')
    throw Error('Unexpected Pages repository.');
  const head = git('rev-parse','HEAD');
  const range = 'origin/main..'+head;
  const paths = git('log','--format=','--name-only','--no-renames','--full-history','-m',range);
  for (const path of paths.split('\n').filter(Boolean)) {
    if (path === 'package.json') continue;
    if (/^(reference|generated_images|\.playwright-mcp)\/|\.(mp4|mov|webm|jpe?g|heic|png|zip|json|env)$|happy-body-backup/i.test(path))
      throw Error('Review possible private file in outgoing history: '+path);
  }
  if (git('ls-files','reference','generated_images','*.mp4','*book-photos.json'))
    throw Error('Private assets must stay untracked.');
  execFileSync('git',['push','origin',head+':refs/heads/main'],{stdio:'inherit'});
}

// No arbitrary paths, CORS, or credentials. Only a browser with the random
// launch fragment can read the bundle. The fragment stays on this machine.
export function serve(bundle, target = site) {
  const secret = randomBytes(32).toString('hex');
  const server = createServer(async (req,res) => {
    const host = '127.0.0.1:'+server.address().port;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");
    const deny = () => { res.writeHead(403); res.end(); };
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://'+host)) return deny();
    if (req.url === '/') {
      res.setHeader('Content-Type','text/html');
      return res.end('<!doctype html><meta charset="utf-8"><title>Happy Body deployment</title><h1>Happy Body</h1><p>Private exercise library · '+photos.length+' book images and '+videos.length+' videos</p><button id="start">Continue to Happy Body</button><p id="status"></p><script src="/start.js"></script>');
    }
    if (req.url === '/start.js') {
      res.setHeader('Content-Type','application/javascript');
      return res.end('('+sender.toString()+')('+JSON.stringify(target)+')');
    }
    if (req.headers['x-launch'] !== secret) return deny();
    if (req.url === '/done' && req.method === 'POST') {
      res.end('OK');
      console.log('Private library published.');
      server.close();
      return;
    }
    if (req.url !== '/bundle' || req.method !== 'GET') return deny();
    // Transfer the unique files in one response without serializing a backup.
    res.setHeader('Content-Type','multipart/form-data; boundary='+secret);
    for (const [name,blob] of Object.entries(bundle.blobs)) {
      res.write('--'+secret+'\r\nContent-Disposition: form-data; name="'+name+'"; filename="'+name+'"\r\nContent-Type: '+blob.type+'\r\n\r\n');
      res.write(Buffer.from(await blob.arrayBuffer()));
      res.write('\r\n');
    }
    res.end('--'+secret+'\r\nContent-Disposition: form-data; name="manifest"\r\n\r\n'+JSON.stringify(bundle.manifest)+'\r\n--'+secret+'--\r\n');
  });
  return new Promise(resolve => server.listen(0,'127.0.0.1',()=>{
    const timer = setTimeout(()=>{ console.error('Deployment link expired. Run again to retry.'); process.exitCode=1; server.close(); }, 15*60*1000);
    server.on('close',()=>clearTimeout(timer));
    resolve({server, url:'http://127.0.0.1:'+server.address().port+'/#'+secret});
  }));
}

// Runs only in the local page. No session information crosses this channel.
function sender(target) {
  const headers = {'x-launch':location.hash.slice(1)};
  const status = document.querySelector('#status');
  const origin = new URL(target).origin;
  let child;
  document.querySelector('#start').onclick = () => {
    child = window.open(target+'#'+location.port,'_blank');
    status.textContent = child ? 'Confirm the release in Happy Body.' : 'Allow the Happy Body tab to open and retry.';
  };
  window.onmessage = async event => {
    if (!child || event.source !== child || event.origin !== origin) return;
    if (event.data === 'ready') {
      const response = await fetch('/bundle',{headers});
      if (!response.ok) { status.textContent='Run the deployment command again.'; return; }
      const form = await response.formData();
      const files = {};
      for (const [k,h] of Object.entries(JSON.parse(form.get('manifest'))))
        files[k] = form.get(h+(k.includes(':video:')?'.mp4':'.jpg'));
      child.postMessage({files},origin);
    } else if (event.data === 'published') {
      await fetch('/done',{method:'POST',headers});
      status.textContent = 'Library published. You can close this tab.';
    }
  };
}

async function main() {
  const flags = process.argv.slice(2);
  if (flags.length && (flags.length !== 1 || flags[0] !== '--check')) throw Error('Usage: npm run deploy [-- --check]');
  const bundle = await prepare(await readFiles());
  const blobs = Object.values(bundle.blobs);
  console.log(photos.length+' book images, '+videos.length+' videos, '+blobs.length+' unique files, '+(blobs.reduce((n,b)=>n+b.size,0)/1e6).toFixed(1)+' MB');
  if (flags.length) return console.log('Local validation passed. Nothing sent.');
  pushCode();
  const {url} = await serve(bundle);
  console.log('Open this one-time local address in your signed-in browser within 15 minutes:\n'+url);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(e=>{console.error(e.message);process.exitCode=1;});
