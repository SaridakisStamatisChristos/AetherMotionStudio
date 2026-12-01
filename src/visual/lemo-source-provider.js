import {LEMO_SOURCE_PIN,LEMO_STYLE_SPECS} from '../core/lemo-style-specs.js';
import {shotAt} from '../core/timeline.js';
import {lemoAt} from '../core/lemo-scenes.js';
import {createSourceScene} from './lemo-source-runtime.js';
const hash=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
export const hasSourceScene=s=>s?.shots?.some(x=>x.lemo?.version===2)??false;
export function createSourceProvider({resolveURL,renderer=null,loadScene=null}){
 let active=null,disposed=false,queue=Promise.resolve();const manifests=new Map(),controller=new AbortController();
 async function load(id){
  const spec=LEMO_STYLE_SPECS[id];if(!spec||spec.implementation!=='source-pack-v1')throw Error('Source adapter is not compiled: '+id);
  const baseURL=new URL(resolveURL('lemo/'+LEMO_SOURCE_PIN+'/'+id+'/'),location.href).href;
  if(!manifests.has(id)){const r=await fetch(baseURL+'manifest.json',{signal:controller.signal});if(!r.ok)throw Error('Local scene pack missing: '+id+'; run node scripts/lemo-pack.mjs '+id);const bytes=new Uint8Array(await r.arrayBuffer());if(await hash(bytes)!==spec.manifestSha256)throw Error('Local scene manifest differs from the native registry: '+id);manifests.set(id,JSON.parse(new TextDecoder().decode(bytes)));}
  const manifest=manifests.get(id);if(manifest.id!==id||manifest.commit!==LEMO_SOURCE_PIN||manifest.kind!==spec.kind)throw Error('Source adapter identity differs');
  if(manifest.inputs?.missing.length)throw Error('Local media/data inputs required for '+id+': '+manifest.inputs.missing.length+' missing. Run npm run lemo:assets -- status '+id);
  const r=await fetch(baseURL+manifest.module.file,{signal:controller.signal});if(!r.ok)throw Error('Compiled scene module missing: '+id);const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length!==manifest.module.bytes||await hash(bytes)!==manifest.module.sha256)throw Error('Compiled scene module checksum differs: '+id);
  const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));try{
   const module=await import(/* webpackIgnore: true */url);if(disposed)throw Error('Source provider was disposed');return await createSourceScene({manifest,baseURL,renderer:spec.kind==='canvas'?null:renderer,factory:module.default,signal:controller.signal});
  }finally{URL.revokeObjectURL(url);}
 }
 return {
  prepare(scene,timeline,frame){queue=queue.catch(()=>{}).then(async()=>{if(disposed)throw Error('Source provider was disposed');const at=shotAt(timeline,frame),shot=scene.shots[at.index];if(shot.lemo?.version!==2)return;const x=lemoAt(shot.lemo,at.progress);
   if(active?.id!==x.scene){active?.dispose();active=null;const next=await (loadScene?loadScene(x.scene):load(x.scene));if(disposed){next.dispose();throw Error('Source provider was disposed');}active=next;}
   await active.prepare(x.time);
  });return queue;},
  frame(x){if(disposed||active?.id!==x.scene)throw Error('Source scene has not been prepared');return active.frame(x.time);},
  dispose(){if(disposed)return;disposed=true;controller.abort();active?.dispose();active=null;manifests.clear();}
 };
}
