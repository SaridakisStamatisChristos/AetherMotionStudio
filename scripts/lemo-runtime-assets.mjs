// Optional local asset store. Scene JSON never supplies paths, URLs or commands to this tool.
import {readFileSync,writeFileSync,mkdirSync,existsSync,lstatSync,renameSync} from 'node:fs';
import {join,resolve,relative,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {ROOT,readLock} from './lemo-dependency.mjs';
export const ASSET_CACHE='node_modules/.cache/aether-lemo-runtime';
export const sha256=b=>createHash('sha256').update(b).digest('hex');
export function logicalPath(p){
 if(typeof p!=='string'||p.length>240||!/^[-A-Za-z0-9_./+\[\], ]+$/.test(p)||p.startsWith('/')||p.split('/').some(s=>!s||s==='.'||s==='..')||!/^styles\/[a-z0-9-]+\/demo\//.test(p)&&!/^core\/(?:fonts|assets)\//.test(p))throw Error('Unsafe LEMO runtime asset path');return p;
}
export function assetPath(hash,root=ROOT){
 if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid asset hash');const target=resolve(root,ASSET_CACHE,'blobs',hash);let now=resolve(root);
 for(const part of relative(now,target).split(sep)){now=join(now,part);if(existsSync(now)&&lstatSync(now).isSymbolicLink())throw Error('Asset cache contains a symlink');}return target;
}
export function readRuntimeLock(root=ROOT){
 const file=join(root,'lemo-runtime-lock.json');if(!existsSync(file))return {version:1,commit:readLock(root).commit,files:{},fonts:{}};
 const x=JSON.parse(readFileSync(file,'utf8'));if(x.version!==1||x.commit!==readLock(root).commit||!x.files||!x.fonts)throw Error('Runtime/source pin mismatch');
 if(Object.keys(x.files).length>12000)throw Error('Runtime asset file count exceeds bound');let total=0;
 for(const [p,f] of Object.entries(x.files)){logicalPath(p);if(!/^[a-f0-9]{64}$/.test(f.sha256)||!Number.isSafeInteger(f.bytes)||f.bytes<1||f.bytes>1024**3||typeof f.licence!=='string'||!f.licence)throw Error('Invalid asset pin: '+p);total+=f.bytes;}
 if(total>16*1024**3)throw Error('Runtime assets exceed explicit 16 GiB bound');return x;
}
export function saveRuntimeLock(lock,root=ROOT){
 const x={...lock,files:Object.fromEntries(Object.entries(lock.files).sort(([a],[b])=>a.localeCompare(b))),fonts:Object.fromEntries(Object.entries(lock.fonts).sort(([a],[b])=>a.localeCompare(b)))};
 writeFileSync(join(root,'lemo-runtime-lock.json'),JSON.stringify(x,null,2)+'\n');return x;
}
export function storeAsset(lock,p,data,meta,root=ROOT){
 logicalPath(p);if(!Buffer.isBuffer(data))data=Buffer.from(data);if(data.length<1||data.length>1024**3)throw Error('Asset size outside bound');if(!meta.licence)throw Error('An asset licence is required');
 const hash=sha256(data),file=assetPath(hash,root);mkdirSync(join(root,ASSET_CACHE,'blobs'),{recursive:true});
 if(existsSync(file)){if(sha256(readFileSync(file))!==hash)throw Error('Corrupt asset cache');}else writeFileSync(file,data,{flag:'wx'});
 const old=lock.files[p];if(old&&old.sha256!==hash)throw Error('Asset already pinned to different bytes: '+p);
 lock.files[p]={...meta,sha256:hash,bytes:data.length};return lock.files[p];
}
export function verifyAsset(lock,p,root=ROOT){const f=lock.files[logicalPath(p)];if(!f)throw Error('Unprepared local asset: '+p);const b=readFileSync(assetPath(f.sha256,root));if(b.length!==f.bytes||sha256(b)!==f.sha256)throw Error('Asset checksum mismatch: '+p);return b;}
export async function downloadAsset(url,{maxBytes=32*1024**2,fetcher=fetch}={}){
 const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Only credential-free HTTPS asset sources are allowed');
 const response=await fetcher(u,{signal:AbortSignal.timeout(90000),redirect:'follow',headers:{'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'}});
 if(!response.ok)throw Error('Asset HTTP '+response.status+': '+url);const final=new URL(response.url||url);if(final.protocol!=='https:'||final.username||final.password)throw Error('Unsafe asset redirect');
 const chunks=[];let n=0;for await(const chunk of response.body){n+=chunk.length;if(n>maxBytes)throw Error('Asset response exceeds bound');chunks.push(chunk);}return Buffer.concat(chunks);
}
