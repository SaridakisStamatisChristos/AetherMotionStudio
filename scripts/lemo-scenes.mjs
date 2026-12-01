// Optional, verified source dependency for every LEMO scene. Never executes upstream installers or tools.
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync,unlinkSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT,cachePath,verifyBytes,checkHost,readLock} from './lemo-dependency.mjs';
export function validateSceneLock(lock,core=readLock()){
 if(lock.version!==1||lock.repository!==core.repository||lock.commit!==core.commit)throw Error('LEMO scene/core pins differ');
 if(!Array.isArray(lock.styles)||lock.styles.length!==99||new Set(lock.styles).size!==99||lock.styles.some(s=>typeof s!=='string'||!/^[-a-z0-9]{1,64}$/.test(s)))throw Error('Expected 99 distinct pinned styles');
 const seen=new Set();let total=0;
 for(const [kind,entries] of [['files',lock.files],['assets',lock.assets]]){
  if(!Array.isArray(entries)||entries.length>3000)throw Error('Invalid scene '+kind);
  for(const f of entries){
   const path=f?.path;
   if(typeof path!=='string'||!/^[-a-zA-Z0-9_./+]+$/.test(path)||path.split('/').some(s=>!s||s==='.'||s==='..')||seen.has(path))throw Error('Unsafe or duplicate scene path');
   const style=/^styles\/([^/]+)\/(.+)$/.exec(path);
   if(!(style&&lock.styles.includes(style[1]))&&!/^core\/(?:fonts|render|post|three)\//.test(path)&&!/^LICENSES\/[A-Za-z0-9.-]+\.txt$/.test(path)&&path!=='core/lib.js')throw Error('Outside pinned scene scope: '+path);
   if(!/^[a-f0-9]{40}$/.test(f.gitBlob)||!Number.isSafeInteger(f.bytes)||f.bytes<1||f.bytes>8*1024*1024)throw Error('Invalid scene file pin');
   seen.add(path);total+=f.bytes;
  }
 }
 if(total>64*1024*1024)throw Error('Scene dependency exceeds bounded size');
 for(const id of lock.styles)if(!seen.has('styles/'+id+'/style.json')||!lock.files.some(f=>f.path.startsWith('styles/'+id+'/demo/')&&/\.(?:html|py)$/.test(f.path)))throw Error('Incomplete scene pin: '+id);
 return lock;
}
export const readSceneLock=(root=ROOT)=>validateSceneLock(JSON.parse(readFileSync(join(root,'lemo-scenes-lock.json'),'utf8')),readLock(root));
export function verifyScenes({root=ROOT}={}){
 const lock=readSceneLock(root);checkHost({root});
 for(const f of [...lock.files,...lock.assets]){const path=cachePath(root,f.path);if(!existsSync(path))throw Error('Missing '+f.path+'; run npm run lemo:scenes -- setup');verifyBytes(readFileSync(path),f);}
 return lock;
}
export async function setupScenes({root=ROOT,fetcher=fetch}={}){
 const lock=readSceneLock(root),entries=[...lock.files,...lock.assets];checkHost({root});let next=0;
 const jobs=await Promise.allSettled(Array.from({length:6},async()=>{
  while(next<entries.length){const f=entries[next++],file=cachePath(root,f.path);if(existsSync(file)){verifyBytes(readFileSync(file),f);continue;}
   const response=await fetcher('https://raw.githubusercontent.com/'+lock.repository+'/'+lock.commit+'/'+f.path,{redirect:'error',signal:AbortSignal.timeout(30000)});
   if(!response.ok)throw Error('Source download HTTP '+response.status+': '+f.path);
   let count=0;const chunks=[];for await(const chunk of response.body){count+=chunk.length;if(count>f.bytes)throw Error('Source exceeds pin: '+f.path);chunks.push(chunk);}
   const data=verifyBytes(Buffer.concat(chunks),f);mkdirSync(dirname(file),{recursive:true});const tmp=cachePath(root,f.path+'.download');let written=false;
   try{writeFileSync(tmp,data,{flag:'wx'});written=true;renameSync(tmp,file);}finally{if(written&&existsSync(tmp))unlinkSync(tmp);}
  }
 }));const failure=jobs.find(x=>x.status==='rejected');if(failure)throw failure.reason;
 verifyScenes({root});return {commit:lock.commit,styles:lock.styles.length,files:entries.length,bytes:entries.reduce((a,f)=>a+f.bytes,0)};
}
export function sceneInventory({root=ROOT}={}){
 const lock=verifyScenes({root});
 return {version:1,commit:lock.commit,scope:'pinned source inventory; source availability is not native AetherFilm qualification',styles:lock.styles.map(id=>{
  const prefix='styles/'+id+'/',files=lock.files.filter(f=>f.path.startsWith(prefix)),assets=lock.assets.filter(f=>f.path.startsWith(prefix));
  const meta=JSON.parse(readFileSync(cachePath(root,prefix+'style.json'),'utf8'));
  return {id,name:meta.en,duration:meta.dur,category:meta.category_en,sourceFiles:files.length,committedAssets:assets.length,bytes:[...files,...assets].reduce((a,f)=>a+f.bytes,0),credits:files.filter(f=>/\/CREDITS(?:_[^/]*)?(?:\.txt)?$/.test(f.path)).map(f=>f.path),native:id==='memphis-diorama'?'cinematic-v1':id==='bauhaus-shapes'?'theme-only':'pending-port'};
 })};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const [cmd,...extra]=process.argv.slice(2);if(extra.length||!['setup','check','inventory'].includes(cmd))throw Error('Usage: npm run lemo:scenes -- setup|check|inventory');
  if(cmd==='setup')console.log(JSON.stringify(await setupScenes(),null,2));
  else if(cmd==='inventory')console.log(JSON.stringify(sceneInventory(),null,2));
  else{const l=verifyScenes();console.log(JSON.stringify({commit:l.commit,styles:l.styles.length,status:'verified',host:checkHost()},null,2));}
 }catch(e){console.error(e.message);process.exitCode=1;}
}
