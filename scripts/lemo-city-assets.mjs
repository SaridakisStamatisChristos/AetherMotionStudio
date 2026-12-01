// Import author-prepared footage clips, decode bounded local frame banks, pin them.
// No original voice/music, source hooks, movie composition or encoder is invoked.
import {readFileSync,existsSync,mkdirSync,readdirSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {ROOT,cachePath} from './lemo-dependency.mjs';
import {verifyScenes} from './lemo-scenes.mjs';
import {readRuntimeLock,verifyAsset,storeAsset,saveRuntimeLock} from './lemo-runtime-assets.mjs';
import {validateCityBank} from '../src/visual/lemo-ports/city-symphony.js';
export async function importCityAssets(input){
 const source=verifyScenes(),lock=readRuntimeLock(),base='styles/city-symphony/demo/',data=JSON.parse(verifyAsset(lock,base+'city/timeline.json')),root=resolve(input),bank={version:1,clips:{},photos:{}};
 const sources=readFileSync(cachePath(ROOT,base+'SOURCES.jsonl'),'utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));
 const regular=file=>{if(!existsSync(file)||lstatSync(file).isSymbolicLink()||!lstatSync(file).isFile())throw Error('Missing regular local input: '+file);};
 const output=join(ROOT,'node_modules/.cache/aether-lemo-prepared/city-frames');mkdirSync(output,{recursive:true});
 for(const [id,clip] of Object.entries(data.clips)){
  if(!/^[a-z0-9_]+$/.test(id)||clip.n<1||clip.n>9000)throw Error('Invalid pinned clip');const media=join(root,'work/clips',id+'.mp4');regular(media);const dir=join(output,id);mkdirSync(dir,{recursive:true});
  const ffmpeg=process.env.AETHER_FFMPEG||'ffmpeg';await new Promise((ok,no)=>{const p=spawn(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',media,'-an','-vsync','0','-frames:v',String(clip.n),'-q:v','3','-start_number','0',join(dir,'%06d.jpg')],{windowsHide:true,stdio:'inherit'});p.on('error',no);p.on('exit',c=>c===0?ok():no(Error('Local clip decode failed: '+id)));});
  const credit=sources.find(x=>x.file===data.videoSources[clip.src]);if(!credit?.license)throw Error('No pinned footage credit for '+id);bank.clips[id]=[];
  for(let i=0;i<clip.n;i++){const name=String(i).padStart(6,'0')+'.jpg',file=join(dir,name);regular(file);const logical=base+'city/frames/'+id+'/'+name;storeAsset(lock,logical,readFileSync(file),{licence:credit.license,credits:credit.credit,sourcePage:credit.page,recipe:'decoded frame from owner-supplied prepared clip '+id+'; source '+source.commit});bank.clips[id].push(logical);}
  saveRuntimeLock(lock);console.log(id+': '+clip.n+' local frames pinned');
 }
 const names=new Set(['lg380',...data.shots.filter(x=>x.kind==='photo').flatMap(x=>x.names)]);
 for(const id of names){const file=join(root,'raw',id+'.jpg');regular(file);const credit=sources.find(x=>x.file==='raw/'+id+'.jpg');if(!credit?.license)throw Error('No pinned photograph credit for '+id);const logical=base+'city/photos/'+id+'.jpg';storeAsset(lock,logical,readFileSync(file),{licence:credit.license,credits:credit.credit,sourcePage:credit.page,recipe:'owner-supplied original photograph; pinned City SOURCES.jsonl'});bank.photos[id]=logical;}
 validateCityBank(bank,data);storeAsset(lock,base+'city/frames.json',Buffer.from(JSON.stringify(bank,null,2)+'\n'),{licence:'MIT (binding data); individual images retain their credits',recipe:'scripts/lemo-city-assets.mjs; local assets only'});saveRuntimeLock(lock);return {clips:Object.keys(bank.clips).length,photos:names.size,rebuild:'npm run lemo:build -- city-symphony'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){if(process.argv.length!==3)throw Error('Usage: lemo-city-assets.mjs <prepared-local-demo-directory>');console.log(JSON.stringify(await importCityAssets(process.argv[2])));}
