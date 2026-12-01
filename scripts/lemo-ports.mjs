// Optional developer-only geometry/data preparation. Never called by HTTP requests.
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
import {ROOT,cachePath} from './lemo-dependency.mjs';
import {verifyScenes} from './lemo-scenes.mjs';
import {readRuntimeLock,verifyAsset,assetPath,storeAsset,saveRuntimeLock} from './lemo-runtime-assets.mjs';
import {emitScenePack,updatePackRegistry} from './lemo-pack.mjs';
export const NATIVE_PORTS=['firefly-pointillism','oscilloscope-math','city-symphony'];
const python=()=>process.env.PYTHON||join(ROOT,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
async function runPython(script,args){await new Promise((ok,no)=>{const p=spawn(python(),[join(ROOT,'scripts',script),...args],{cwd:ROOT,stdio:'inherit',windowsHide:true,env:{...process.env,OPENBLAS_NUM_THREADS:'1',OMP_NUM_THREADS:'1'}});p.on('error',no);p.on('exit',code=>code===0?ok():no(Error('Geometry/data preparation exited '+code)));});}
export async function buildNativePort(id,{lock=verifyScenes(),runtime=readRuntimeLock()}={}){
 if(!NATIVE_PORTS.includes(id))throw Error('Not a native algorithm port');
 const result=await build({absWorkingDir:ROOT,entryPoints:[join(ROOT,'src/visual/lemo-ports',id+'.js')],bundle:true,format:'esm',target:'es2022',write:false,legalComments:'inline'});
 return emitScenePack(id,result.outputFiles[0].text,{lock,runtime,nativeAdapter:id+'-canvas-v1',sourceInputs:lock.files.filter(f=>f.path.startsWith('styles/'+id+'/demo/')&&/\.(?:py|json)$/.test(f.path)).map(f=>f.path)});
}
export async function prepareNativeData(id){
 const source=verifyScenes(),runtime=readRuntimeLock();if(!NATIVE_PORTS.includes(id))throw Error('Unknown native port');const output=join(ROOT,'node_modules/.cache/aether-lemo-prepared',id);mkdirSync(output,{recursive:true});
 if(id==='firefly-pointillism'){
  const font=Object.entries(runtime.files).find(([p,f])=>p.startsWith('styles/colored-pencil/')&&f.url?.includes('v1.245.1/')&&p.endsWith('.ttf'));if(!font)throw Error('Prepare the pinned LXGW font first');verifyAsset(runtime,font[0]);
  await runPython('lemo-particles.py',[cachePath(ROOT,'styles/'+id+'/demo'),assetPath(font[1].sha256),output]);
  for(const name of readdirSync(output).filter(n=>/^particles(?:-\d{3}\.f32\.gz|\.json)$/.test(n)))storeAsset(runtime,'styles/'+id+'/demo/particles/'+name,readFileSync(join(output,name)),{licence:'MIT (source geometry); OFL-1.1 (glyph outlines)',recipe:'scripts/lemo-particles.py; pinned model; float32 60Hz',sourceCommit:source.commit});
 }else if(id==='city-symphony'){
  const file=join(output,'timeline.json');await runPython('lemo-city-data.py',[cachePath(ROOT,'styles/'+id+'/demo/tools'),file]);storeAsset(runtime,'styles/'+id+'/demo/city/timeline.json',readFileSync(file),{licence:'MIT',recipe:'pinned tools/shots.py + timeline.py; no movie/audio renderer',sourceCommit:source.commit});
 }
 saveRuntimeLock(runtime);return buildNativePort(id,{lock:source,runtime});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const [cmd,id]=process.argv.slice(2);if(cmd==='prepare')console.log(JSON.stringify(await prepareNativeData(id)));else if(cmd==='build'){const context={lock:verifyScenes(),runtime:readRuntimeLock()};for(const name of id?[id]:NATIVE_PORTS)console.log(JSON.stringify(await buildNativePort(name,context)));}else throw Error('Usage: lemo-ports.mjs prepare <style> | build [style]');updatePackRegistry();}
