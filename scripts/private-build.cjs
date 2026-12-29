// Produce an optional, self-contained, disconnected copy of the app. Its
// read-only book references are never imported into the user's synced store.
// Run from the project root with esbuild available on the Node module path.
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const read = name => fs.readFileSync(name, 'utf8');
const inline = (file, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(file).toString('base64');
const book = JSON.parse(read('reference/happy-body-book-photos.json')).photos;
const refs = Object.fromEntries(Object.entries(book).filter(([key])=>/^[1-3]:[1-6]:(step|page|level):\d+$/.test(key))
  .map(([key,value])=>[key,value.data]));
const audio = Object.fromEntries(fs.readdirSync('audio/say').filter(f=>f.endsWith('.mp3'))
  .map(f=>[f.slice(0,-4),inline('audio/say/'+f,'audio/mpeg')]));
const textures = Object.fromEntries(['face','kit'].map(n=>[n,inline('js/motion/'+n+'.jpg','image/jpeg')]));
const studio = require('./studio/materials.cjs')();
// Two original studio contact sheets. Keep these and the book out of the
// installable app's assets. Read-only templates never enter the photo store.
const poses = [
  'exec-356656f7-848f-4e52-9485-ab7413f89cea.png',
  'exec-87f198af-5405-42a8-8149-31119b831689.png',
].map(name=>`<img alt="" src="${inline('generated_images/'+name,'image/png')}">`).join('');
// The standalone app and the optional on-device import use the same renders.
const levels = ['','-side'].flatMap(angle=>[1,2,3,4,5].map(n=>'reference/Standing-Tall-L'+n+angle+'.mp4'));
const count = levels.filter(file=>fs.existsSync(file)).length;
if (count && count!==levels.length) throw Error('Incomplete set of movement clips. Run node scripts/studio/render.mjs.');
const videos = count ? levels.map(file=>inline(file,'video/mp4')) : [];
const clips = count ? '<template id="studio-motion">'+videos.map(src=>`<source type="video/mp4" src="${src}">`).join('')+'</template>' : '';
const local = {
  name:'private',
  setup(build) {
    build.onLoad({filter:/[/]js[/].*\.js$/}, args=>{
      let contents=read(args.path);
      switch(path.basename(args.path)) {
        case 'config.js': contents='export const SYNC_CONFIG = {};';break;
        case 'sync.js': contents=contents.replace('function config() {','function config() { return null;');break;
        case 'app.js': contents=contents.replace('  registerSW();','');break;
        case 'audio.js': contents=contents.replace('fetch(`./audio/say/${file}.mp3`)','fetch(privateAudio[file])');break;
        case 'render.js':
        case 'studio.js': contents=contents.replace("new URL('./'+name+'.jpg',import.meta.url).href","privateTextures[name]");break;
        case 'photos.js': contents=contents.replace('if (!p?.blob) return null;', 'if (!p?.blob) return privateBook[key] || null;');break;
        case 'settings.js': contents=contents.replace(/<p[^>]*>A personal runner.*?<\/p>/,'<p>Private offline copy. Your workout log and saved levels are separate from the installed app. The built-in book references stay in this file.</p>');break;
      }
      contents=contents.replaceAll('hb.','hb.private.').replaceAll('hb:', 'hb:private:').replace("const DB_NAME = 'happybody';","const DB_NAME = 'happybody-private';");
      return {contents,loader:'js'};
    });
  }
};
(async()=>{
 const bundle=await esbuild.build({entryPoints:['js/app.js'],bundle:true,format:'iife',write:false,plugins:[local]});
 const js=bundle.outputFiles[0].text;
 for (const name of ['privateTextures','privateAudio','privateBook']) if(!js.includes(name))throw Error('Missing '+name);
 const css=['css/app.css','css/movement.css'].map(read).join('\n').replace(/\.\.\/fonts\/([\w-]+.woff2)/g,(_,n)=>inline('fonts/'+n,'font/woff2'));
 const html=read('index.html')
   .replace(/  <link .*\n/g,'')
   .replace("getItem('hb.settings')","getItem('hb.private.settings')")
   .replace('</head>',()=>'<style>'+css+'</style></head>')
   .replace('<title>', '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; font-src data:; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; media-src data: blob:; connect-src blob: data:"><title>Private · ')
   .replace('<script type="module" src="js/app.js"></script>',()=>`<template id="studio-poses">${poses}</template>${studio}${clips}<script>
   const privateBook = ${JSON.stringify(refs)};
   const privateAudio = ${JSON.stringify(audio)};
   const privateTextures = ${JSON.stringify(textures)};
   ${js.replace(/<\/script/gi,'<\\/script')}
   </script>`);
 if(count) fs.writeFileSync('reference/Standing-Tall-Motion.json',JSON.stringify({format:'local-standing-tall-v1',clips:videos}));
 fs.writeFileSync('reference/Happy-Body.html',html,{mode:0o600});
 console.log(Object.keys(refs).length,'book entries.',clips?levels.length:0,'clips.',Math.ceil(html.length/1024/1024),'MB private file.');
})();
