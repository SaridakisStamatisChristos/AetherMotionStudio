// Manual component verification. Native AetherFilm qualification is a separate subsequent gate.
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve,relative,sep,extname} from 'node:path';
import {createRequire} from 'node:module';
import {ROOT,readLock} from './lemo-dependency.mjs';
import {sha256} from './lemo-runtime-assets.mjs';
const [id,...styles]=process.argv.slice(2);if(!id||!/^[a-z0-9][a-z0-9-]{0,47}$/.test(id)||!styles.length||styles.some(s=>!/^[-a-z0-9]+$/.test(s)))throw Error('Usage: node scripts/lemo-pack-probe.mjs <fresh-id> <style ...>');
const out=join(ROOT,'out',id);if(existsSync(out))throw Error('Output exists');mkdirSync(out,{recursive:true});const pin=readLock().commit,records=[],errors=[];let browser;
const html='<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module" src="/entry.js"></script>';
const entry=`import {createSourceScene} from '/src/visual/lemo-source-runtime.js';import {createThreeBackend} from '/src/visual/three-backend.js';window.run=async(id,pin)=>{const base='/lemo/'+pin+'/'+id+'/',m=await(await fetch(base+'manifest.json')).json(),f=(await import(base+'scene.mjs')).default;const backend=m.kind==='canvas'?null:createThreeBackend({renderProfile:'cinematic-v1'});window.backend=backend;window.scene=await createSourceScene({manifest:m,baseURL:location.origin+base,renderer:backend?.sourceRenderer()??null,factory:f});return {duration:m.duration,contexts:[...window.scene.contexts]};};window.capture=async t=>{await window.scene.prepare(t);const c=window.scene.frame(t),pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let nonBlack=0;for(let i=0;i<pixels.length;i+=4)if(Math.max(pixels[i],pixels[i+1],pixels[i+2])>16)nonBlack++;return {png:c.toDataURL('image/png').split(',')[1],nonBlackFraction:nonBlack/(c.width*c.height)};};window.dispose=()=>{window.scene?.dispose();window.backend?.dispose();};window.READY=true;`;
const mime={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.css':'text/css'};
const server=createServer((req,res)=>{try{
 const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(path==='/'){res.setHeader('Content-Type','text/html');res.end(html);return;}if(path==='/entry.js'){res.setHeader('Content-Type','text/javascript');res.end(entry);return;}
 let base,file;if(path.startsWith('/src/')){if(!/^\/src\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.js$/.test(path))throw Error('Unsafe module');base=join(ROOT,'src');file=join(ROOT,path.slice(1));}
 else if(path.startsWith('/three/')){base=join(ROOT,'node_modules/three');file=join(base,path.slice(7));}else if(path.startsWith('/lemo/')){base=join(ROOT,'public/lemo');file=join(base,path.slice(6));}else throw Error('Not allowlisted');
 const b=realpathSync(base),f=realpathSync(file),rel=relative(b,f);if(!rel||rel==='..'||rel.startsWith('..'+sep)||!lstatSync(f).isFile())throw Error('Outside dependency');res.setHeader('Content-Type',mime[extname(f)]||'application/octet-stream');res.end(readFileSync(f));
 }catch{res.writeHead(404);res.end();}});
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const require=createRequire(join(ROOT,'package.json')),{openBrowser}=require('@remotion/renderer');browser=await openBrowser('chrome',{chromiumOptions:{gl:process.env.AETHER_GL||'vulkan'},logLevel:'error'});
 for(const style of styles){const row={id:style,status:'running',frames:[],errors:[]};records.push(row);writeFileSync(join(out,'report.json'),JSON.stringify(records,null,2));
  const page=await browser.newPage({context:()=>null,logLevel:'error',indent:false,pageIndex:0,onBrowserLog:e=>{if(e.type==='error')row.errors.push(e.text);},onLog:()=>{}});page.on('error',e=>row.errors.push(e.message));
  try{
   await page.setViewport({width:1920,height:1080,deviceScaleFactor:1});await page.goto({url:'http://127.0.0.1:'+server.address().port,timeout:30000});await page.evaluate(async()=>{for(let i=0;i<100&&!window.READY;i++)await new Promise(r=>setTimeout(r,25));if(!window.READY)throw Error('Harness not ready');});Object.assign(row,await page.evaluate((id,pin)=>window.run(id,pin),style,pin));
   for(const [i,p] of [.2,.5,.8,.2].entries()){const t=row.duration*p,capture=await page.evaluate(t=>window.capture(t),t),data=Buffer.from(capture.png,'base64'),file=style+'-'+i+'.png';writeFileSync(join(out,file),data);row.frames.push({time:t,file,sha256:sha256(data),nonBlackFraction:capture.nonBlackFraction});}
   row.repeatByteIdentical=row.frames[0].sha256===row.frames[3].sha256;row.changed=row.frames[0].sha256!==row.frames[1].sha256;row.status=row.errors.length||row.frames.every(f=>f.nonBlackFraction<.00001)?'failed':'passed';if(row.status==='failed'&&!row.errors.length)row.error='All sampled frames are black; no picture qualification';
  }catch(e){row.status='failed';row.error=e.message.slice(0,2000);}
  finally{await page.evaluate(()=>window.dispose?.()).catch(()=>{});await page.close({runBeforeUnload:false}).catch(()=>{});writeFileSync(join(out,'report.json'),JSON.stringify(records,null,2)+'\n');console.log(style+': '+row.status+(row.error?' — '+row.error.split('\n')[0]:''));}
 }
 if(records.some(r=>r.status!=='passed'))process.exitCode=1;
}finally{if(browser)await browser.close({silent:true});await new Promise(r=>server.close(r));}
