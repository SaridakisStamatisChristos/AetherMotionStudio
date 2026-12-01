import {readFileSync,existsSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve,relative,sep} from 'node:path';
import {ROOT} from './lemo-dependency.mjs';
import {sha256} from './lemo-runtime-assets.mjs';
import {LEMO_SOURCE_PIN,LEMO_STYLE_SPECS} from '../src/core/lemo-style-specs.js';
export function verifyScenePacks(scene,{root=ROOT,registry=LEMO_STYLE_SPECS}={}){
 const ids=[...new Set((scene.shots??[]).filter(s=>s.lemo?.version===2).map(s=>s.lemo.scene))];if(!ids.length)return [];
 const lock=JSON.parse(readFileSync(join(root,'lemo-packs-lock.json'),'utf8'));if(lock.version!==1||lock.commit!==LEMO_SOURCE_PIN)throw Error('Source pack pin mismatch');const shared=resolve(root,'public/lemo',LEMO_SOURCE_PIN),result=[];
 for(const id of ids){const spec=registry[id],pin=lock.styles[id];if(!spec||!pin||spec.implementation!=='source-pack-v1')throw Error('No compiled native source provider: '+id);
  const dir=join(shared,id),file=join(dir,'manifest.json');if(!existsSync(file))throw Error('Scene pack not installed: '+id+'; run node scripts/lemo-pack.mjs '+id);for(const candidate of [shared,dir,file]){const rel=relative(realpathSync(root),realpathSync(candidate));if(!rel||rel==='..'||rel.startsWith('..'+sep)||lstatSync(candidate).isSymbolicLink())throw Error('Scene pack escaped dependency root');}const data=readFileSync(file);
  if(sha256(data)!==pin.manifestSha256||pin.manifestSha256!==spec.manifestSha256)throw Error('Scene pack manifest drift: '+id);const m=JSON.parse(data);if(m.id!==id||m.commit!==LEMO_SOURCE_PIN||m.kind!==spec.kind)throw Error('Scene pack identity drift');
  if(m.inputs?.missing.length)throw Error('Local inputs required for '+id+': '+m.inputs.missing.slice(0,4).join(', ')+(m.inputs.missing.length>4?' … '+m.inputs.missing.length+' total':'')+'. See lemo-inputs-lock.json and npm run lemo:assets -- status');
  const read=(name,expected)=>{if(typeof name!=='string'||!/^(?:scene\.mjs|(?:\.\.\/_assets\/)?[a-f0-9]{64}(?:\.[A-Za-z0-9]+)?)$/.test(name))throw Error('Unsafe compiled asset name');const f=realpathSync(resolve(dir,name)),rel=relative(realpathSync(shared),f);if(!rel||rel==='..'||rel.startsWith('..'+sep)||!lstatSync(f).isFile())throw Error('Scene pack escaped dependency root');const b=readFileSync(f);if(b.length!==expected.bytes||sha256(b)!==expected.sha256)throw Error('Scene pack checksum mismatch: '+name);};
  read(m.module.file,m.module);for(const f of Object.values(m.assets))read(f.file,f);result.push({id,kind:m.kind,assets:Object.keys(m.assets).length,manifestSha256:pin.manifestSha256});
 }return result;
}
