// Developer checkpoint from installed, immutable packs; does not execute/render them.
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT} from './lemo-dependency.mjs';
import {LEMO_SOURCE_PIN,LEMO_STYLE_SPECS} from '../src/core/lemo-style-specs.js';
import {sha256,readRuntimeLock} from './lemo-runtime-assets.mjs';
export function connectionStatus(){
 const runtime=readRuntimeLock(),styles=Object.entries(LEMO_STYLE_SPECS).map(([id,s])=>{
  const bytes=readFileSync(join(ROOT,'public/lemo',LEMO_SOURCE_PIN,id,'manifest.json'));if(sha256(bytes)!==s.manifestSha256)throw Error('Manifest drift: '+id);const m=JSON.parse(bytes);
  return {id,name:s.name,duration:s.duration,kind:s.kind,adapter:m.nativeAdapter??'compiled-browser-source-v1',manifestSha256:s.manifestSha256,moduleSha256:m.module.sha256,sourceModules:m.sourceInputs.length,knownRequiredInputs:m.inputs.required.length,knownMissingInputs:m.inputs.missing,status:m.inputs.missing.length?'adapter-connected-inputs-missing':'adapter-connected-known-inputs-present',runtimeQualification:'representative evidence only; not an all-style runtime or pixel-parity pass',credits:'styles/'+id+'/demo/CREDITS',preparation:'pinned style demo/build.sh and tools/; inspected as data, never automatically executed'};
 });
 return {version:1,sourceCommit:LEMO_SOURCE_PIN,scope:'Studio/AetherFilm adapter connection checkpoint; known static + observed asset inputs are not exhaustive runtime/visual qualification',summary:{adapters:styles.length,canvas:styles.filter(s=>s.kind==='canvas').length,three:styles.filter(s=>s.kind==='three').length,rawWebGL:styles.filter(s=>s.kind==='webgl').length,knownInputsPresent:styles.filter(s=>!s.knownMissingInputs.length).length,knownInputsMissing:styles.filter(s=>s.knownMissingInputs.length).length,runtimeAssetPins:Object.keys(runtime.files).length},evidenceGuide:'docs/integrations/LEMO_CONNECTED.md',styles};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const x=connectionStatus();writeFileSync(join(ROOT,'docs/integrations/LEMO_ADAPTERS.json'),JSON.stringify(x,null,2)+'\n');console.log(JSON.stringify(x.summary));}
