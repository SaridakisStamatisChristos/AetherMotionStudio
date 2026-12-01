// Manual native Canvas/Three still regression against the last feature checkpoint; no film or speech generation.
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdirSync,existsSync,realpathSync} from 'node:fs';
import {resolve,join,relative,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {ROOT} from './lemo-dependency.mjs';
import {plannedTimeline} from '../src/studio/model.js';
const BASE='0a041a44192a486df73453a72241cbbef01027b6',id=process.argv[2];
if(process.argv.length!==3||!id||!/^[a-z0-9][a-z0-9-]{0,47}$/.test(id))throw Error('Usage: node scripts/lemo-regression-probe.mjs <fresh-output-id>');
const out=join(ROOT,'out',id);if(existsSync(out))throw Error('Output exists');mkdirSync(out,{recursive:true});
const fixture=JSON.parse(readFileSync(join(ROOT,'examples/studio-cpu-polished.json'),'utf8')),timeline=plannedTimeline(fixture);
const html='<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><canvas id="c" width="720" height="1280"></canvas><script type="module" src="/entry.js"></script>';
const entry=`const scene=${JSON.stringify(fixture)},timeline=${JSON.stringify(timeline)};window.probe=async(version,backend,frame,profile)=>{const s=structuredClone(scene);for(const shot of s.shots){shot.backend=backend;if(profile==='original')delete shot.fidelity;}const {drawFilm}=await import('/'+version+'/src/core/draw-film.js');let three=null;if(backend==='three'){const {createThreeBackend}=await import('/'+version+'/src/visual/three-backend.js');three=createThreeBackend();}try{const c=document.getElementById('c');c.width=720;c.height=1280;const g=c.getContext('2d');drawFilm(g,s,timeline,frame,c.width,c.height,three);g.getImageData(0,0,1,1);return c.toDataURL('image/png').split(',')[1];}finally{three?.dispose();}};window.READY=true;`;
const before=new Map(),errors=[];let browser;
const server=createServer((req,res)=>{try{
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 if(path==='/'){res.setHeader('Content-Type','text/html');res.end(html);return;}if(path==='/entry.js'){res.setHeader('Content-Type','text/javascript');res.end(entry);return;}
 let data;const m=/^\/(before|after)\/(src\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.js)$/.exec(path);
 if(m){if(m[1]==='before'){if(!before.has(m[2])){const r=spawnSync('git',['show',BASE+':'+m[2]],{cwd:ROOT,encoding:null,windowsHide:true,maxBuffer:8*1024*1024});if(r.status!==0)throw Error('Baseline module missing');before.set(m[2],r.stdout);}data=before.get(m[2]);}else data=readFileSync(join(ROOT,m[2]));}
 else if(path.startsWith('/three/')&&/^\/[A-Za-z0-9_./-]+\.js$/.test(path)&&!path.split('/').includes('..')){const base=realpathSync(join(ROOT,'node_modules/three')),file=realpathSync(resolve(base,path.slice(7))),r=relative(base,file);if(!r||r.startsWith('..'+sep))throw Error('Outside Three');data=readFileSync(file);}else throw Error('Not allowlisted');
 res.setHeader('Content-Type','text/javascript');res.end(data);
 }catch{errors.push(req.url);res.writeHead(404);res.end();}});
const report={version:1,scope:'fresh native Canvas and Three Standard stills, original/polished, existing Studio fixture; not a full native matrix',base:BASE,gl:'swangle',frames:[],status:'running'};
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const require=createRequire(join(ROOT,'package.json')),{openBrowser}=require('@remotion/renderer');browser=await openBrowser('chrome',{chromiumOptions:{gl:'swangle'},logLevel:'error'});
 const page=await browser.newPage({context:()=>null,logLevel:'error',indent:false,pageIndex:0,onBrowserLog:e=>{if(e.type==='error')errors.push(e.text);},onLog:()=>{}});await page.goto({url:'http://127.0.0.1:'+server.address().port,timeout:30000});
 await page.evaluate(async()=>{for(let i=0;i<100&&!window.READY;i++)await new Promise(r=>setTimeout(r,25));if(!window.READY)throw Error('Probe not initialized');});
 // Warm both module graphs; every captured comparison starts with a reset canvas state.
 for(const version of ['before','after'])await page.evaluate(v=>window.probe(v,'cpu',0,'original'),version);
 for(const profile of ['original','polished'])for(const backend of ['cpu','three'])for(const frame of [0,750,1499]){
  const hashes=[];for(const version of ['before','after']){const raw=await page.evaluate((v,b,f,p)=>window.probe(v,b,f,p),version,backend,frame,profile),bytes=Buffer.from(raw,'base64'),file=[profile,backend,frame,version].join('-')+'.png';writeFileSync(join(out,file),bytes);hashes.push(createHash('sha256').update(bytes).digest('hex'));}
  report.frames.push({profile,backend,frame,beforeSha256:hashes[0],afterSha256:hashes[1],byteIdentical:hashes[0]===hashes[1]});console.log(profile+' '+backend+' frame '+frame+': '+(hashes[0]===hashes[1]?'identical':'CHANGED'));
 }
 if(errors.length||report.frames.some(f=>!f.byteIdentical))throw Error('Native still regression failed: '+errors.join('; '));report.status='passed';
}catch(e){report.status='failed';report.error=e.message;process.exitCode=1;}
finally{if(browser)await browser.close({silent:true});await new Promise(r=>server.close(r));writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');}
