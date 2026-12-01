// Read-only migration inventory. Parses pinned code as data; never runs a demo, build script or Python module.
import {readFileSync} from 'node:fs';
import {posix,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import {ROOT,cachePath} from './lemo-dependency.mjs';
import {verifyScenes,sceneInventory} from './lemo-scenes.mjs';
export function auditScenes(probe=null){
 const lock=verifyScenes(),entries=new Map([...lock.files,...lock.assets].map(f=>[f.path,f]));
 if(probe&&(probe.commit!==lock.commit||!Array.isArray(probe.styles)||probe.styles.some(s=>!lock.styles.includes(s.id))))throw Error('Probe does not match pinned scenes');
 const text=p=>readFileSync(cachePath(ROOT,p),'utf8'),inventory=sceneInventory();
 return {...inventory,version:1,scope:'all-scene migration inventory: native support, parsed source graph and actual readiness blockers; never inferred native qualification',styles:inventory.styles.map(row=>{
  const prefix='styles/'+row.id+'/',htmlPath=prefix+'demo/index.html',html=entries.has(htmlPath)?text(htmlPath):'',queue=[],visited=new Set(),bare=new Set(),missing=new Set(),computed=[],signals=[],components=[];
  const resolveModule=(from,spec)=>{
   if(spec.startsWith('.')||spec.startsWith('/')){const p=posix.normalize(spec.startsWith('/')?spec.slice(1):posix.join(posix.dirname(from),spec));if(entries.has(p)){if(/\.(?:js|mjs)$/.test(p))queue.push([p,text(p)]);}else missing.add(p);}
   else bare.add(spec);
  };
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
   if(/type\s*=\s*["']importmap["']/i.test(match[1]))continue;const src=/src\s*=\s*["']([^"']+)["']/i.exec(match[1]);
   if(src)resolveModule(htmlPath,/^(?:\/|\.|https?:)/.test(src[1])?src[1]:'./'+src[1]);else if(match[2].trim())queue.push([htmlPath+'#inline-'+queue.length,match[2]]);
  }
  while(queue.length){const [path,code]=queue.shift();if(visited.has(path))continue;visited.add(path);
   const ast=ts.createSourceFile(path,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS),functions=[];
   for(const node of ast.statements)if(ts.isFunctionDeclaration(node)&&node.name)functions.push(node.name.text);
   components.push({file:path,functions});
   const walk=node=>{
    if((ts.isImportDeclaration(node)||ts.isExportDeclaration(node))&&node.moduleSpecifier&&ts.isStringLiteral(node.moduleSpecifier))resolveModule(path.split('#')[0],node.moduleSpecifier.text);
    if(ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword){const arg=node.arguments[0];if(arg&&ts.isStringLiteral(arg))resolveModule(path.split('#')[0],arg.text);else computed.push(path);}
    ts.forEachChild(node,walk);
   };walk(ast);
   for(const [kind,re] of [['renderer',/new\s+(?:THREE\.)?WebGLRenderer\s*\(/g],['raw-webgl',/getContext\s*\(\s*['"]webgl2?['"]/g],['network',/\bfetch\s*\(|\bXMLHttpRequest\b/g],['clock',/\b(?:Date|performance)\.now\s*\(|\brequestAnimationFrame\s*\(/g],['random',/\bMath\.random\s*\(/g]]){
    const n=[...code.matchAll(re)].length;if(n)signals.push({kind,file:path,count:n});
   }
  }
  const files=lock.files.filter(f=>f.path.startsWith(prefix)),creditFiles=files.filter(f=>/\/CREDITS(?:_[^/]*)?(?:\.txt)?$/.test(f.path)),urls=new Set();
  for(const f of files.filter(f=>/\/CREDITS(?:_[^/]*)?(?:\.txt)?$/.test(f.path)||/fetch|fonts|assets|build\.sh/.test(f.path)))for(const m of text(f.path).matchAll(/https?:\/\/[^\s"'<>`\\)]+/g))urls.add(m[0]);
  const run=probe?.styles.find(s=>s.id===row.id);
  return {...row,sourceEntry:html?htmlPath:null,pictureLanguage:html?'javascript':'python',sourceModules:components,bareImports:[...bare].sort(),unresolvedImports:[...missing].sort(),computedImports:[...new Set(computed)],sourceSignals:signals,
   licensing:{code:'MIT subject to pinned REUSE.toml exceptions',credits:creditFiles.map(f=>f.path),factSheets:files.filter(f=>/\/FACTS\.md$/.test(f.path)).map(f=>f.path),assetPreparationReferences:[...urls].sort(),originalAudio:'excluded from production; local Kokoro and existing AetherMotion mixer only'},
   sourceProbe:run?{status:run.status,ready:run.ready??false,contexts:run.contexts??[],missing:run.missing??[],error:run.error??null}:null,
   nextAction:row.native==='cinematic-v1'?'Native four-season film verified; owner visual review pending':row.native==='theme-only'?'Theme adaptation verified; original demo still needs its own native port':html?'Prepare missing credited assets locally, then extract deterministic components into the existing engine and qualify a native film':'Port the Python picture algorithm into a bounded shared native component; do not invoke its renderer from scene requests'};
 })};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{if(process.argv.length>3)throw Error('Usage: node scripts/lemo-scene-audit.mjs [probe-report.json]');const probe=process.argv[2]?JSON.parse(readFileSync(resolve(process.argv[2]),'utf8')):null;console.log(JSON.stringify(auditScenes(probe),null,2));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
