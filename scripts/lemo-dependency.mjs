// Optional source dependency. No upstream installer, npm lifecycle script, model or demo is executed.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync,lstatSync,renameSync,unlinkSync} from 'node:fs';
import {resolve,dirname,join,relative,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

export const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export const CACHE='node_modules/.cache/aether-lemo-opuscar';
const CODE=new Set(['package.json','package-lock.json','requirements.txt','requirements-voice.txt','requirements-music.txt','requirements-dev.txt','LICENSE','LICENSES/MIT.txt','REUSE.toml','core/lib.js','core/three/post.js','core/post/crt.js','core/audio/sfx.py']);
const INSPECT_STYLES=new Set(['lowpoly-island','memphis-diorama','crayon-world','paper-popup','tilt-shift','cel-anime-80s','hd-2d','watercolor']);
const inspectionPath=path=>{
 if(typeof path!=='string'||path.split('/').some(s=>!s||s==='.'||s==='..'))return false;
 const match=/^styles\/([a-z0-9-]+)\/(?:poster\.jpg|DEMO\.md|demo\/(?:CREDITS|build\.sh|package\.json|[a-zA-Z0-9_./-]+\.(?:js|html)))$/.exec(path);
 return !!match&&INSPECT_STYLES.has(match[1]);
};
export function validateLock(lock){
 if(lock.version!==1||lock.repository!=='SaridakisStamatisChristos/lemo-opuscar'||!/^[a-f0-9]{40}$/.test(lock.commit))throw Error('Invalid LEMO source pin');
 const seen=new Set();
 for(const [entries,reference] of [[lock.files,0],[lock.references,1],[lock.inspection??[],2]]){
  if(!Array.isArray(entries)||entries.length>250)throw Error('Invalid LEMO file list');
  for(const f of entries){
   const allowed=reference===2?inspectionPath(f.path):reference===1?/^(?:DIRECTOR\.md|TECHNIQUE\.md|styles\/[a-z0-9][a-z0-9-]{0,63}\/(?:style\.json|STYLE\.md))$/.test(f.path):CODE.has(f.path);
   if(!allowed||seen.has(f.path)||!/^[a-f0-9]{40}$/.test(f.gitBlob)||!Number.isSafeInteger(f.bytes)||f.bytes<1||f.bytes>(reference===2?2097152:262144))throw Error('Invalid LEMO file pin: '+f.path);
   seen.add(f.path);
  }
 }
 if(lock.files.length!==CODE.size||[...CODE].some(p=>!seen.has(p)))throw Error('Incomplete LEMO core pin');
 return lock;
}
export const readLock=(root=ROOT)=>validateLock(JSON.parse(readFileSync(join(root,'lemo-lock.json'),'utf8')));
export function blobHash(data){return createHash('sha1').update(Buffer.from('blob '+data.length+'\0')).update(data).digest('hex');}
export function verifyBytes(data,entry){
 if(data.length!==entry.bytes||blobHash(data)!==entry.gitBlob)throw Error('LEMO checksum mismatch: '+entry.path);
 return data;
}
// Refuse symlinks/junctions under the source cache before either a read or a write.
export function cachePath(root,path){
 const base=resolve(root),target=resolve(base,CACHE,path),rel=relative(resolve(base,CACHE),target);
 if(!rel||rel.startsWith('..')||resolve(base,CACHE,path)!==target||path.includes('\\')||path.startsWith('/')||path.split('/').some(s=>s==='..'||s==='.'||!s))throw Error('Unsafe LEMO cache path');
 let current=base;
 for(const part of relative(base,target).split(sep)){
  current=join(current,part);
  if(existsSync(current)&&lstatSync(current).isSymbolicLink())throw Error('LEMO cache contains a symlink: '+current);
 }
 return target;
}
const selectedFiles=(lock,{references=false,inspection=false})=>[...lock.files,...(references?lock.references:[]),...(inspection?lock.inspection??[]:[])];
export function verifyLemo({root=ROOT,references=false,inspection=false}={}){
 const lock=readLock(root);
 for(const f of selectedFiles(lock,{references,inspection})){
  const file=cachePath(root,f.path);
  if(!existsSync(file))throw Error('LEMO dependency missing: '+f.path+'; run node scripts/lemo-dependency.mjs setup'+(references?' --references':'')+(inspection?' --inspect-demos':''));
  verifyBytes(readFileSync(file),f);
 }
 return lock;
}
export function checkHost({root=ROOT,python=false}={}){
 const lock=readLock(root),pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
 if(existsSync(join(root,CACHE,'node_modules')))throw Error('LEMO must share host dependencies; remove its nested node_modules');
 const three=JSON.parse(readFileSync(join(root,'node_modules/three/package.json'),'utf8')).version;
 if(pkg.dependencies.three!==lock.hostDependencies.three||three!==lock.hostDependencies.three)throw Error('LEMO host Three.js differs from its tested pin');
 const requirements=readFileSync(join(root,'requirements-release.txt'),'utf8').split(/\r?\n/);
 for(const name of ['numpy','scipy','soundfile'])if(!requirements.includes(name+'=='+lock.hostDependencies[name]))throw Error('LEMO host Python pin drift: '+name);
 let versions=null;
 if(python){
  const executable=process.env.PYTHON||join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
  const result=spawnSync(executable,['-c','import json,importlib.metadata as m; print(json.dumps({x:m.version(x) for x in ["numpy","scipy","soundfile"]}))'],{encoding:'utf8',timeout:30000,windowsHide:true});
  if(result.error||result.status!==0)throw Error('LEMO needs the release Python venv: '+(result.error?.message||result.stderr));
  versions=JSON.parse(result.stdout);
  for(const [name,v] of Object.entries(versions))if(v!==lock.hostDependencies[name])throw Error('LEMO installed Python dependency drift: '+name);
 }
 return {three,python:versions,upstreamThree:lock.upstreamDependencies.three,browser:'existing Remotion Chromium; Playwright not installed'};
}
export async function installLemo({root=ROOT,references=false,inspection=false,fetcher=fetch}={}){
 const lock=readLock(root),entries=selectedFiles(lock,{references,inspection});
 let next=0;
 const results=await Promise.allSettled(Array.from({length:6},async()=>{
  while(next<entries.length){
   const f=entries[next++],file=cachePath(root,f.path);
   if(existsSync(file)){verifyBytes(readFileSync(file),f);continue;}
   const response=await fetcher('https://raw.githubusercontent.com/'+lock.repository+'/'+lock.commit+'/'+f.path,{signal:AbortSignal.timeout(30000),redirect:'error'});
   if(!response.ok)throw Error('LEMO download failed ('+response.status+'): '+f.path);
   const chunks=[];let size=0;
   for await(const chunk of response.body){size+=chunk.length;if(size>f.bytes)throw Error('LEMO download exceeds pin: '+f.path);chunks.push(chunk);}
   const data=verifyBytes(Buffer.concat(chunks),f);mkdirSync(dirname(file),{recursive:true});
   const tmp=cachePath(root,f.path+'.download');
   let written=false;
   try{writeFileSync(tmp,data,{flag:'wx'});written=true;renameSync(tmp,file);}finally{if(written&&existsSync(tmp))unlinkSync(tmp);}
  }
 }));
 const failure=results.find(r=>r.status==='rejected');if(failure)throw failure.reason;
 verifyLemo({root,references,inspection});return {commit:lock.commit,files:entries.length,bytes:entries.reduce((a,f)=>a+f.bytes,0)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const args=process.argv.slice(2),[command,...flags]=args;
  if(!['setup','check','styles'].includes(command)||flags.some(x=>!['--references','--inspect-demos'].includes(x))||new Set(flags).size!==flags.length)throw Error('Usage: node scripts/lemo-dependency.mjs setup|check|styles [--references] [--inspect-demos]');
  const selection={references:flags.includes('--references'),inspection:flags.includes('--inspect-demos')};
  if(command==='styles')console.log(readLock().references.filter(f=>f.path.endsWith('/style.json')).map(f=>f.path.split('/')[1]).join('\n'));
  else if(command==='setup')console.log(JSON.stringify({installed:await installLemo(selection),host:checkHost({python:true})},null,2));
  else console.log(JSON.stringify({commit:verifyLemo(selection).commit,host:checkHost({python:true})},null,2));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
