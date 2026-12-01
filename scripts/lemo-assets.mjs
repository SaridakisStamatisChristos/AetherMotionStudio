// Explicit local asset binding / pinned download restoration. Developer CLI only.
import {readFileSync,existsSync,statSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT} from './lemo-dependency.mjs';
import {readSceneLock} from './lemo-scenes.mjs';
import {readRuntimeLock,saveRuntimeLock,storeAsset,verifyAsset,downloadAsset,sha256,logicalPath} from './lemo-runtime-assets.mjs';
import {inputRequirements} from './lemo-inputs.mjs';
export function bindLocalAssets(lock,id,bindings,{root=ROOT}={}){
 if(!/^[a-z0-9-]+$/.test(id)||!readSceneLock(root).styles.includes(id))throw Error('Unknown source style');
 if(bindings.version!==1||!Array.isArray(bindings.files)||bindings.files.length>3000)throw Error('Invalid bounded local asset binding');
 const prepared=[];let total=0;for(const row of bindings.files){
  if(!row||Object.keys(row).some(k=>!['logical','file','licence','credits'].includes(k))||typeof row.file!=='string'||!row.logical?.startsWith('styles/'+id+'/demo/')||typeof row.licence!=='string'||!row.licence.trim())throw Error('Bindings need a style-local logical path, local file and licence');
  logicalPath(row.logical);if(/^[a-z]+:\/\//i.test(row.file)||!existsSync(row.file)||lstatSync(row.file).isSymbolicLink()||!statSync(row.file).isFile()||statSync(row.file).size>64*1024**2)throw Error('A bounded regular local file is required (64 MiB per binding)');total+=statSync(row.file).size;if(total>128*1024**2)throw Error('Binding batch exceeds 128 MiB; bind several batches');
  const data=readFileSync(row.file);prepared.push([row.logical,data,{licence:row.licence,credits:row.credits??'owner-supplied local input',recipe:'explicit local binding; content-addressed'}]);
 }
 // Validate all entries before changing the lock; a conflicting pin never overwrites bytes.
 for(const [p,data] of prepared)if(lock.files[p]&&lock.files[p].sha256!==sha256(data))throw Error('Binding conflicts with an immutable pin: '+p);
 for(const [p,data,meta] of prepared)storeAsset(lock,p,data,meta,root);return prepared.length;
}
export function assetStatus(id,{root=ROOT}={}){
 const source=readSceneLock(root),runtime=readRuntimeLock(root),ids=id?[id]:source.styles;if(ids.some(x=>!source.styles.includes(x)))throw Error('Unknown style');const sourceFiles=new Set([...source.files,...source.assets].map(f=>f.path));
 return ids.map(id=>{const required=inputRequirements(id,root),missing=required.filter(p=>!sourceFiles.has(p)&&!Object.hasOwn(runtime.files,p));return {id,required:required.length,missing,scope:'known static/observed inputs only; no visual acceptance inferred'};});
}
export async function restoreAssets({root=ROOT,fetcher=fetch}={}){
 const lock=readRuntimeLock(root),unrestorable=[];let restored=0;
 for(const [p,f] of Object.entries(lock.files)){
  try{verifyAsset(lock,p,root);continue;}catch(e){if(!f.url){unrestorable.push(p);continue;}}
  const data=await downloadAsset(f.url,{fetcher,maxBytes:f.bytes});if(data.length!==f.bytes||sha256(data)!==f.sha256)throw Error('Downloaded asset no longer matches immutable pin: '+p);storeAsset(lock,p,data,f,root);restored++;
 }return {restored,requiresPreparationOrBinding:unrestorable};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [cmd,id,file]=process.argv.slice(2);if(cmd==='status')console.log(JSON.stringify(assetStatus(id),null,2));
 else if(cmd==='restore')console.log(JSON.stringify(await restoreAssets(),null,2));
 else if(cmd==='bind'&&id&&file){const lock=readRuntimeLock();const n=bindLocalAssets(lock,id,JSON.parse(readFileSync(file,'utf8')));saveRuntimeLock(lock);console.log(JSON.stringify({bound:n,rebuild:'node scripts/lemo-pack.mjs '+id}));}
 else throw Error('Usage: lemo-assets.mjs status [style] | restore | bind <style> <bindings.json>');
}
