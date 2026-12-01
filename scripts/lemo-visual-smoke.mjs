// Manual local compatibility evidence, never automatic CI or a replacement for a native AetherFilm gate.
import {createServer} from 'node:http';
import {readFileSync,mkdirSync,existsSync,writeFileSync,realpathSync,lstatSync} from 'node:fs';
import {resolve,join,relative,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {ROOT,verifyLemo,checkHost,cachePath} from './lemo-dependency.mjs';
import {GL_ROUTES} from './gl-probe.mjs';

const args=process.argv.slice(2);
if(args.length!==1||!/^[a-z0-9][a-z0-9-]{0,47}$/.test(args[0]))throw Error('Usage: npm run lemo:visual-smoke -- <fresh-output-id>');
const lock=verifyLemo(),host=checkHost(),gl=process.env.AETHER_GL||'swangle';
if(!GL_ROUTES.includes(gl))throw Error('Unknown AETHER_GL');
const out=join(ROOT,'out',args[0]);if(existsSync(out))throw Error('Output already exists: '+out);mkdirSync(out,{recursive:true});
const html=`<!doctype html><meta charset="utf-8"><title>LEMO compatibility probe</title><style>body{margin:0;padding:16px;background:#0a141c;color:#fff;font:18px sans-serif;display:grid;grid-template-columns:640px 640px;gap:14px}canvas{display:block}section div{padding:6px}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module" src="/probe.js"></script>`;
const server=createServer((req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1'),path=url.pathname;
  if(path==='/'){res.setHeader('Content-Type','text/html');res.end(html);return;}
  let file;
  if(path==='/probe.js')file=join(ROOT,'scripts/lemo-visual-probe.js');
  else if(path.startsWith('/lemo/')){
   const name=path.slice(6);if(!lock.files.some(f=>f.path===name&&name.endsWith('.js')))throw Error('Not allowlisted');file=cachePath(ROOT,name);
  }else if(path.startsWith('/three/')){
   const base=realpathSync(join(ROOT,'node_modules/three'));file=realpathSync(resolve(base,path.slice(7)));
   const rel=relative(base,file);if(!rel||rel.startsWith('..'+sep)||rel==='..'||!file.endsWith('.js')||!lstatSync(file).isFile())throw Error('Outside Three.js');
  }else{res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type','text/javascript');res.end(readFileSync(file));
 }catch{res.writeHead(404);res.end();}
});
let browser;
const result={version:1,scope:'standalone compatibility probe; not a native AetherFilm or style qualification',commit:lock.commit,host,gl,status:'running',frames:[]};
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const require=createRequire(join(ROOT,'package.json')),{openBrowser}=require('@remotion/renderer');
 browser=await openBrowser('chrome',{chromiumOptions:{gl},logLevel:'error'});
 const errors=[];
 const page=await browser.newPage({context:()=>null,logLevel:'error',indent:false,pageIndex:0,onBrowserLog:e=>{if(e.type==='error')errors.push(e.text);},onLog:()=>{}});
 await page.setViewport({width:1340,height:1240,deviceScaleFactor:1});
 await page.goto({url:'http://127.0.0.1:'+server.address().port,timeout:60000});
 await page.evaluate(async()=>{
  for(let i=0;i<200&&!window.ready;i++)await new Promise(r=>setTimeout(r,25));
  if(!window.ready)throw Error('Compatibility probe failed to initialize');
 });
 for(const [index,frame] of [0,30,0].entries()){
  const report=await page.evaluate(frame=>window.probe(frame),frame);
  const file=join(out,'frame-'+index+'.png');
  const shot=await page.evaluate(()=>window.capture());writeFileSync(file,Buffer.from(shot,'base64'));
  result.frames.push({...report,file:'frame-'+index+'.png',sha256:hash(file)});
 }
 if(errors.length)throw Error('Browser errors: '+errors.join('; '));
 result.repeatedFrameByteIdentical=result.frames[0].sha256===result.frames[2].sha256;
 result.distinctFrameChanged=result.frames[0].sha256!==result.frames[1].sha256;
 result.panelsAdvanced=result.frames[0].reports.every((r,i)=>r.pixelFingerprint!==result.frames[1].reports[i].pixelFingerprint);
 result.panelsRepeat=result.frames[0].reports.every((r,i)=>r.pixelFingerprint===result.frames[2].reports[i].pixelFingerprint);
 if(!result.distinctFrameChanged)throw Error('Probe did not advance');
 if(!result.panelsAdvanced)throw Error('A compatibility panel stayed stale');
 result.status='passed';
}catch(error){result.status='failed';result.error=String(error.message);process.exitCode=1;}
finally{
 if(browser)await browser.close({silent:true});await new Promise(r=>server.close(r));
 writeFileSync(join(out,'report.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));
}
