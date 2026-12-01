// Compile only verified developer-owned upstream modules into an isolated native scene factory.
// No eval/new Function, iframe, upstream build hook or second encoder is involved.
import {readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync} from 'node:fs';
import {posix,join,resolve,dirname,relative,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as THREE from 'three';
import ts from 'typescript';
import {build,version as esbuildVersion} from 'esbuild';
import {ROOT,cachePath} from './lemo-dependency.mjs';
import {verifyScenes} from './lemo-scenes.mjs';
import {readRuntimeLock,verifyAsset,sha256} from './lemo-runtime-assets.mjs';
import {inputRequirements} from './lemo-inputs.mjs';
import {NATIVE_PORTS,buildNativePort} from './lemo-ports.mjs';
import {validateCityBank} from '../src/visual/lemo-ports/city-symphony.js';
const printer=ts.createPrinter({newLine:ts.NewLineKind.LineFeed});
const CONTEXT_NAMES=['window','self','document','location','Image','FontFace','OffscreenCanvas','Math','Date','performance','fetch','requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout','setInterval','clearInterval','innerWidth','innerHeight','devicePixelRatio','getComputedStyle','XMLHttpRequest','Audio','AudioContext','Worker','globalThis'];
export function transformSource(code,path){
 const ast=ts.createSourceFile(path,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS),F=ts.factory;
 const scope=(name,args)=>F.createCallExpression(F.createPropertyAccessExpression(F.createIdentifier('__scope'),name),undefined,args);
 const t=ts.transform(ast,[context=>{
  const importArg=arg=>ts.isConditionalExpression(arg)?F.createConditionalExpression(arg.condition,arg.questionToken,importArg(arg.whenTrue),arg.colonToken,importArg(arg.whenFalse)):ts.isStringLiteral(arg)?F.createCallExpression(F.createToken(ts.SyntaxKind.ImportKeyword),undefined,[arg]):scope('refuseDynamicImport',[arg,F.createStringLiteral(path)]);
  const visit=node=>{
   if(ts.isPropertyAccessExpression(node)&&ts.isMetaProperty(node.expression)&&node.expression.keywordToken===ts.SyntaxKind.ImportKeyword&&node.name.text==='url')return scope('sourceURL',[F.createStringLiteral(path)]);
   if(ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword)return ts.visitEachChild(importArg(node.arguments[0]),visit,context);
   if(ts.isNewExpression(node)){const inner=ts.visitEachChild(node,visit,context);return scope('track',[inner]);}
   return ts.visitEachChild(node,visit,context);
  };return root=>ts.visitNode(root,visit);
 }]);
 // Import calls created above are already resolved; revisiting their literal call recursively would loop.
 const output=printer.printFile(t.transformed[0]);t.dispose();return output;
}
function stripExports(code){const ast=ts.createSourceFile('bundle.js',code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);return ast.statements.filter(s=>!ts.isExportDeclaration(s)&&!ts.isExportAssignment(s)).map(s=>code.slice(s.getFullStart(),s.getEnd())).join('\n');}
export async function buildScenePack(id,{lock=verifyScenes(),runtime=readRuntimeLock()}={}){
 if(esbuildVersion!=='0.28.1')throw Error('LEMO compiler requires the existing locked esbuild 0.28.1');
 if(!lock.styles.includes(id))throw Error('Unknown source style');
 const files=new Set([...lock.files,...lock.assets].map(f=>f.path)),base='styles/'+id+'/demo/',htmlPath=base+'index.html';if(!files.has(htmlPath))throw Error('Python picture needs a native algorithm adapter: '+id);
 const html=readFileSync(cachePath(ROOT,htmlPath),'utf8'),pieces=[],styles=[];
 for(const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi))styles.push(m[1]);
 for(const m of html.matchAll(/<link\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi)){const p=posix.normalize(posix.join(base,m[1]));if(files.has(p)&&p.endsWith('.css'))styles.push(readFileSync(cachePath(ROOT,p),'utf8'));}
 let inline=0;
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
  if(/type\s*=\s*["']importmap["']/i.test(m[1]))continue;const src=/src\s*=\s*["']([^"']+)["']/.exec(m[1]),module=/type\s*=\s*["']module["']/i.test(m[1]);
  if(src){const p=posix.normalize(posix.join(base,src[1]));if(!files.has(p))throw Error('Entry script is not pinned: '+p);if(module)pieces.push('await import('+JSON.stringify('/'+p)+');');else pieces.push(readFileSync(cachePath(ROOT,p),'utf8'));}
  else if(m[2].trim())pieces.push(m[2]);inline++;
 }
 if(!pieces.length)throw Error('No picture source scripts');
 const entry=transformSource(pieces.join('\n;\n'),htmlPath),threeCode=Object.keys(THREE).filter(k=>/^[A-Za-z_$][\w$]*$/.test(k)).map(k=>'export const '+k+'=__scope.three.'+k+';').join('\n');
 const sourceInputs=new Set(),addonInputs=new Set();
 const result=await build({absWorkingDir:ROOT,stdin:{contents:entry,resolveDir:ROOT,sourcefile:htmlPath},bundle:true,format:'esm',platform:'browser',target:'es2022',inject:['<aether-lemo-context>'],define:{module:'undefined',exports:'undefined',require:'__scope.refuseRequire'},write:false,metafile:true,legalComments:'inline',logLevel:'silent',plugins:[{
  name:'pinned-lemo-source',setup(b){
   b.onResolve({filter:/.*/},args=>{
    let p=args.path;
    if(p==='<aether-lemo-context>')return {path:'context',namespace:'lemo-context'};
    if(p==='three'||/node_modules\/three\/build\/three\.(?:module|core)\.js$/.test(p)||/^https:\/\/[^/]+\/(?:npm\/)?three@[^/]+\/build\/three\.module\.js$/.test(p))return {path:'three',namespace:'lemo-host'};
    const addon=/^(?:three\/(?:addons|examples\/jsm)\/|.*node_modules\/three\/examples\/jsm\/)(.+)$/.exec(p);
    if(addon){const file=resolve(ROOT,'node_modules/three/examples/jsm',addon[1]);if(relative(join(ROOT,'node_modules/three/examples/jsm'),file).startsWith('..'))throw Error('Unsafe addon');addonInputs.add(file);return {path:relative(ROOT,file).replaceAll('\\','/'),namespace:'lemo-addon'};}
    if(args.namespace==='lemo-addon'&&p.startsWith('.')){const file=resolve(ROOT,dirname(args.importer),p);if(!file.startsWith(resolve(ROOT,'node_modules/three')+sep))throw Error('Addon escaped host Three');addonInputs.add(file);return {path:relative(ROOT,file).replaceAll('\\','/'),namespace:'lemo-addon'};}
    if(p.startsWith('/'))p=p.slice(1);else if(p.startsWith('.'))p=posix.normalize(posix.join(posix.dirname(args.namespace==='lemo-source'?args.importer:htmlPath),p));else throw Error('Unsupported runtime import: '+p);
    if(!files.has(p))throw Error('Runtime module is not pinned: '+p);if(!/\.(?:js|mjs)$/.test(p))throw Error('Unexpected executable module type');sourceInputs.add(p);return {path:p,namespace:'lemo-source'};
   });
   b.onLoad({filter:/.*/,namespace:'lemo-host'},()=>({contents:threeCode,loader:'js'}));
   b.onLoad({filter:/.*/,namespace:'lemo-context'},()=>({contents:CONTEXT_NAMES.map(k=>'export const '+k+'=__scope.'+k+';').join('\n'),loader:'js'}));
   b.onLoad({filter:/.*/,namespace:'lemo-source'},args=>({contents:transformSource(readFileSync(cachePath(ROOT,args.path),'utf8'),args.path),loader:'js'}));
   b.onLoad({filter:/.*/,namespace:'lemo-addon'},args=>({contents:transformSource(readFileSync(resolve(ROOT,args.path),'utf8'),args.path),loader:'js'}));
  }
 }]});
 const body=stripExports(result.outputFiles[0].text);
 const module='// Generated from hash-verified MIT source at '+lock.commit+'; host dependencies are injected.\nexport default async function create(__scope){\n'+body+'\nreturn __scope.window;\n}\n';
 const kind=body.includes('__scope.three.WebGLRenderer')?'three':/["'](?:webgl2?|experimental-webgl)["']/.test(body)?'webgl':'canvas';
 const css=styles.join('\n').replace(/@font-face\s*\{[^}]*\}/g,''),dom=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<link\b[^>]*>/gi,'');
 return emitScenePack(id,module,{lock,runtime,kind,css,dom,sourceInputs:[...sourceInputs].sort(),addons:[...addonInputs].map(p=>relative(ROOT,p).replaceAll('\\','/')).sort()});
}
export function emitScenePack(id,module,{lock=verifyScenes(),runtime=readRuntimeLock(),kind='canvas',css='',dom='',sourceInputs=[],addons=[],nativeAdapter=null}={}){
 if(!lock.styles.includes(id))throw Error('Unknown source style');const base='styles/'+id+'/demo/';
 const out=join(ROOT,'public/lemo',lock.commit,id);mkdirSync(out,{recursive:true});writeFileSync(join(out,'scene.mjs'),module);
 const shared=join(ROOT,'public/lemo',lock.commit,'_assets');mkdirSync(shared,{recursive:true});
 const required=inputRequirements(id);if(id==='city-symphony'&&runtime.files[base+'city/frames.json'])required.push(...validateCityBank(JSON.parse(verifyAsset(runtime,base+'city/frames.json')),JSON.parse(verifyAsset(runtime,base+'city/timeline.json'))));
 const assets={};for(const [p,f] of Object.entries(runtime.files))if(p.startsWith(base)||p.startsWith('core/')||required.includes(p)){const bytes=verifyAsset(runtime,p),ext=posix.extname(p).replace(/[^.a-zA-Z0-9]/g,'')||'.bin',name=f.sha256+ext,file=join(shared,name);if(!existsSync(file))writeFileSync(file,bytes);assets[p]={file:'../_assets/'+name,sha256:f.sha256,bytes:f.bytes,licence:f.licence};}
 for(const f of [...lock.files,...lock.assets])if((f.path.startsWith(base)||f.path.startsWith('core/'))&&!/\.(?:js|mjs|html|py|sh|md)$/.test(f.path)&&!assets[f.path]){const data=readFileSync(cachePath(ROOT,f.path)),hash=sha256(data),name=hash+posix.extname(f.path),file=join(shared,name);if(!existsSync(file))writeFileSync(file,data);assets[f.path]={file:'../_assets/'+name,sha256:hash,bytes:data.length,licence:'see pinned REUSE.toml and CREDITS'};}
 const meta=JSON.parse(readFileSync(cachePath(ROOT,'styles/'+id+'/style.json'),'utf8'));
 const missing=required.filter(p=>!Object.hasOwn(assets,p));
 const manifest={version:1,id,commit:lock.commit,name:meta.en,duration:meta.dur,kind,sourceInputs,hostThree:THREE.REVISION,esbuild:esbuildVersion,addons,...(nativeAdapter?{nativeAdapter}:{}),inputs:{required,missing,scope:'static inputs only; runtime checks remain authoritative'},module:{file:'scene.mjs',sha256:sha256(Buffer.from(module)),bytes:Buffer.byteLength(module)},dom,css,base,fonts:runtime.fonts[id]??[],assets};
 writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');return {id,modules:sourceInputs.length,addons:addons.length,bytes:Buffer.byteLength(module),assets:Object.keys(assets).length};
}
export function updatePackRegistry(lock=verifyScenes()){
 const records={},specs={};for(const id of lock.styles){const metadata=JSON.parse(readFileSync(cachePath(ROOT,'styles/'+id+'/style.json'),'utf8')),p=join(ROOT,'public/lemo',lock.commit,id,'manifest.json');
  if(existsSync(p)&&(!['city-symphony'].includes(id)||JSON.parse(readFileSync(p)).nativeAdapter)){const data=readFileSync(p),m=JSON.parse(data);records[id]={manifestSha256:sha256(data),moduleSha256:m.module.sha256,kind:m.kind,duration:m.duration};specs[id]={name:metadata.en,duration:m.duration,kind:m.kind,implementation:'source-pack-v1',missingInputs:m.inputs?.missing.length??null,manifestSha256:sha256(data)};}
  else specs[id]={name:metadata.en,duration:metadata.dur,kind:'canvas',implementation:'pending'};
 }
 writeFileSync(join(ROOT,'lemo-packs-lock.json'),JSON.stringify({version:1,commit:lock.commit,styles:records},null,2)+'\n');
 writeFileSync(join(ROOT,'src/core/lemo-style-specs.js'),'// Generated finite style registry; implementation availability is separate from visual acceptance.\nexport const LEMO_SOURCE_PIN='+JSON.stringify(lock.commit)+';\nexport const LEMO_STYLE_SPECS=Object.freeze(Object.fromEntries(Object.entries('+JSON.stringify(specs,null,2)+').map(([id,s])=>[id,Object.freeze(s)])));\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 let ids=process.argv.slice(2);if(!ids.length)throw Error('Usage: node scripts/lemo-pack.mjs <style ...>|all');
 const context={lock:verifyScenes(),runtime:readRuntimeLock()};if(ids.length===1&&ids[0]==='all')ids=context.lock.styles;
 const results=[];
 for(const id of ids)try{const r=await (NATIVE_PORTS.includes(id)?buildNativePort(id,context):buildScenePack(id,context));results.push({...r,status:'built'});console.log(JSON.stringify(r));}
 catch(e){results.push({id,status:'failed',error:e.message});console.error(id+': '+e.message.slice(0,400));process.exitCode=1;}
 updatePackRegistry(context.lock);mkdirSync(join(ROOT,'out/lemo-build'),{recursive:true});writeFileSync(join(ROOT,'out/lemo-build/report.json'),JSON.stringify(results,null,2)+'\n');
}
