// Manual local source compatibility probe. Not an AetherFilm render, native adaptation or aesthetic approval.
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve,relative,sep,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {ROOT,cachePath} from './lemo-dependency.mjs';
import {verifyScenes,sceneInventory} from './lemo-scenes.mjs';
import {GL_ROUTES} from './gl-probe.mjs';
const args=process.argv.slice(2),[id,...ids]=args;
if(!id||!/^[a-z0-9][a-z0-9-]{0,47}$/.test(id))throw Error('Usage: npm run lemo:probe -- <fresh-output-id> [style-id ...]');
const lock=verifyScenes(),selected=ids.length?ids:lock.styles;
if(new Set(selected).size!==selected.length||selected.some(s=>!lock.styles.includes(s)))throw Error('Unknown or repeated style');
const gl=process.env.AETHER_GL||'swangle';if(!GL_ROUTES.includes(gl))throw Error('Invalid GL route');
const out=join(ROOT,'out',id);if(existsSync(out))throw Error('Output already exists');mkdirSync(out,{recursive:true});
const allowed=new Map([...lock.files,...lock.assets].map(f=>[f.path,f]));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
let current=null,browser;const results=[];
const report={version:1,scope:'standalone original source readiness on host dependencies; not native AetherFilm qualification',commit:lock.commit,gl,hostThree:'0.180.0',onlineNarration:false,styles:results};
const save=()=>writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
// Normalize only the known upstream Three dependency to our tested exact host pin. All other URLs stay blocked.
const syncThree=code=>code.replace(/https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/three@0\.170\.0\//g,'/node_modules/three/');
const server=createServer((req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1'),path=decodeURIComponent(url.pathname).slice(1);
  if(!/^[-a-zA-Z0-9_./+]+$/.test(path)||path.split('/').some(s=>!s||s==='.'||s==='..'))throw Error('Unsafe request');
  let file;if(allowed.has(path))file=cachePath(ROOT,path);
  else if(path.startsWith('node_modules/three/')&&path.endsWith('.js')){
   const base=realpathSync(join(ROOT,'node_modules/three'));file=realpathSync(resolve(base,path.slice(19)));const rel=relative(base,file);
   if(!rel||rel==='..'||rel.startsWith('..'+sep)||!lstatSync(file).isFile())throw Error('Outside host Three');
  }else throw Error('Not pinned');
  const ext=extname(path);let data=readFileSync(file);
  if(['.html','.js','.mjs'].includes(ext))data=syncThree(data.toString('utf8'));
  if(ext==='.html'&&!data.includes('type="importmap"')&&!data.includes("type='importmap'"))data=data.replace(/<head[^>]*>/i,'$&<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>');
  res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:;script-src 'self' 'unsafe-inline';style-src 'self' 'unsafe-inline';connect-src 'self';media-src 'none';object-src 'none';frame-src 'none'");
  res.setHeader('Content-Type',mime[ext]||'application/octet-stream');res.end(data);
 }catch{if(current&&!req.url.startsWith('/favicon.ico'))current.missing.push(req.url);res.writeHead(404);res.end();}
});
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const require=createRequire(join(ROOT,'package.json')),{openBrowser}=require('@remotion/renderer');
 browser=await openBrowser('chrome',{chromiumOptions:{gl},logLevel:'error'});
 for(const style of selected){
  current={id:style,status:'running',missing:[],errors:[],frames:[]};results.push(current);save();
  const item=current,page=await browser.newPage({context:()=>null,logLevel:'error',indent:false,pageIndex:0,onBrowserLog:e=>{if(e.type==='error')item.errors.push(e.text);},onLog:()=>{}});
  page.on('error',e=>item.errors.push(e.message));
  try{
   if(!allowed.has('styles/'+style+'/demo/index.html'))throw Error('Python picture source; requires a deterministic native port, no browser picture entry');
   await page.setViewport({width:1920,height:1080,deviceScaleFactor:1});
   await page.evaluateOnNewDocument(()=>{
    window.__lemoProbe={drawing:false,contexts:[],violations:[]};const p=window.__lemoProbe;
    const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(!p.contexts.includes(type))p.contexts.push(type);return get.call(this,type,...args);};
    const deny=(name,fn)=>function(...args){if(p.drawing){p.violations.push(name);throw Error(name+' during frame drawing');}return fn.apply(this,args);};
    window.fetch=deny('fetch',window.fetch);Date.now=deny('Date.now',Date.now);performance.now=deny('performance.now',performance.now);Math.random=deny('Math.random',Math.random);window.requestAnimationFrame=deny('requestAnimationFrame',window.requestAnimationFrame);
    window.addEventListener('unhandledrejection',e=>{p.violations.push(String(e.reason?.message||e.reason));});
   });
   await page.goto({url:'http://127.0.0.1:'+server.address().port+'/styles/'+style+'/demo/index.html?nosub=1',timeout:20000});
   const ready=await page.evaluate(async()=>{
    const start=Date.now();while(!window.READY&&Date.now()-start<5000){if(window.__lemoProbe.violations.length)break;await new Promise(r=>setTimeout(r,50));}
    return {ready:!!window.READY,render:typeof window.render,duration:window.DUR,contexts:window.__lemoProbe.contexts,violations:window.__lemoProbe.violations};
   });Object.assign(item,ready);
   if(!ready.ready||ready.render!=='function')throw Error('Source did not expose a ready frame-addressed render(t)');
   if(item.missing.length||item.errors.length||ready.violations.length)throw Error('Source initialization requires missing or failed inputs');
   const declared=sceneInventory().styles.find(s=>s.id===style).duration,duration=Number(ready.duration)||declared;
   if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid source duration');
   item.duration=duration;
   for(const [index,fraction] of [.25,.5,.75,.25].entries()){
    const time=duration*fraction;
    const data=await page.evaluate(async t=>{window.__lemoProbe.drawing=true;try{await window.render(t);for(const c of document.querySelectorAll('canvas')){const g=c.getContext('2d');if(g)g.getImageData(0,0,1,1);}return window.__lemoProbe.violations;}finally{window.__lemoProbe.drawing=false;}},time);
    if(data.length)throw Error('Frame purity violation: '+data.join('; '));
    const shot=await page._client().send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    const bytes=Buffer.from(shot.data,'base64'),file=style+'-'+index+'.png';writeFileSync(join(out,file),bytes);
    item.frames.push({time,file,sha256:createHash('sha256').update(bytes).digest('hex')});
   }
   item.repeatByteIdentical=item.frames[0].sha256===item.frames[3].sha256;
   item.changed=item.frames.slice(1,3).some(f=>f.sha256!==item.frames[0].sha256);
   if(item.missing.length||item.errors.length)throw Error('Source drawing requested missing or failed inputs');
   item.status=item.repeatByteIdentical?'source-probe-passed':'source-nondeterministic';
  }catch(e){item.status='blocked';item.error=String(e.message).slice(0,2000);}
  finally{item.missing=[...new Set(item.missing)];item.errors=[...new Set(item.errors)].slice(0,40);await page.close({runBeforeUnload:false}).catch(()=>{});save();console.log(results.length+'/'+selected.length+' '+style+': '+item.status+(item.missing.length?' ('+item.missing.length+' missing)':''));}
 }
 report.summary=Object.fromEntries([...new Set(results.map(s=>s.status))].map(k=>[k,results.filter(s=>s.status===k).length]));save();console.log(JSON.stringify(report.summary));
 if(results.some(s=>s.status!=='source-probe-passed'))process.exitCode=1;
}finally{if(browser)await browser.close({silent:true});await new Promise(r=>server.close(r));save();}
