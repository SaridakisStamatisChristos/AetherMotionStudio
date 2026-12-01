// Conservative static input inventory. This is NOT a visual-readiness certificate.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {posix,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import {ROOT,cachePath} from './lemo-dependency.mjs';
import {verifyScenes} from './lemo-scenes.mjs';
const extensions=/\.(?:png|jpe?g|webp|gif|svg|bin|hdr|exr|glb|gltf|json|woff2?|ttf|otf)(?:[?#].*)?$/i;
export function discoverInputs(sources,base){
 const paths=new Set();
 for(const {path,text} of sources){const pieces=path.endsWith('.html')?[...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]):[text];
  for(const code of pieces){const ast=ts.createSourceFile(path,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);const visit=n=>{
   if(ts.isStringLiteralLike(n)&&extensions.test(n.text)&&n.text.length<220&&!/[\n\r{}<>]/.test(n.text)&&!n.text.startsWith('data:')){
    let p=n.text.split(/[?#]/)[0];if(/^https?:/.test(p))paths.add(p);else if(!p.startsWith('.')||p.startsWith('./')||p.startsWith('../')){p=p.startsWith('/')?p.slice(1):posix.normalize(posix.join(base,p));if(p.startsWith('styles/')||p.startsWith('core/'))paths.add(p);}
   }ts.forEachChild(n,visit);
  };visit(ast);}
 }return [...paths].sort();
}
export function buildInputLock({observed=null}={}){const lock=verifyScenes(),styles={},previous=existsSync(join(ROOT,'lemo-inputs-lock.json'))?JSON.parse(readFileSync(join(ROOT,'lemo-inputs-lock.json'))):null;
 for(const id of lock.styles){const base='styles/'+id+'/demo/',manifestPath=join(ROOT,'public/lemo',lock.commit,id,'manifest.json'),manifest=existsSync(manifestPath)?JSON.parse(readFileSync(manifestPath)):null;
  const inputs=manifest?.sourceInputs??lock.files.filter(f=>f.path.startsWith(base)&&/\.(?:html|js|mjs)$/.test(f.path)).map(f=>f.path);const paths=new Set([base+'index.html',...inputs]);
  const sources=[...paths].filter(p=>existsSync(cachePath(ROOT,p))&&/\.(?:html|js|mjs)$/.test(p)&&!/(?:test|sheet|debug)\.js$/.test(p)).map(path=>({path,text:readFileSync(cachePath(ROOT,path),'utf8')}));
  const seen=observed?.styles?.find(s=>s.id===id)?.missing?.filter(p=>!/(?:fonts?\/|\.(?:js|html|css)$)/.test(p)).map(p=>p.replace(/^\//,''))??previous?.styles[id]?.observed??[];
  let required=[...new Set([...discoverInputs(sources,base),...seen])].filter(p=>!/(?:^|\/)cues\.json$/.test(p)).sort();
  // Reviewed source path composition / screen text, not silent missing-image fallbacks.
  if(id==='archive-lighttable')required=required.map(p=>p.startsWith(base)&&/\.(?:jpg|png)$/.test(p)?base+'assets/plates/'+p.slice(base.length):p);
  if(id==='brick-toy')required=required.map(p=>p.startsWith(base)&&/\.(?:hdr|jpg)$/.test(p)?'core/assets/polyhaven/'+p.slice(base.length):p);
  if(id==='dark-keynote')required=required.filter(p=>!/^styles\/dark-keynote\/demo\/(?:IMG_|Screenshot )/.test(p));
  if(id==='living-screencast')required=required.filter(p=>p!==base+'package.json');
  // These are analytic native ports, not the source's Python rasterizers/voice tracks.
  if(id==='firefly-pointillism')required=[base+'particles/particles.json',...Array.from({length:51},(_,i)=>base+'particles/particles-'+String(i).padStart(3,'0')+'.f32.gz')];
  if(id==='oscilloscope-math')required=[base+'timeline.json'];
  if(id==='city-symphony')required=[base+'city/timeline.json',base+'city/frames.json'];
  styles[id]={required,observed:seen,scope:'static literal inputs + retained source-probe observations; computed paths still require runtime checks'};
 }
 const x={version:1,commit:lock.commit,styles};writeFileSync(join(ROOT,'lemo-inputs-lock.json'),JSON.stringify(x,null,2)+'\n');return x;
}
export function inputRequirements(id,root=ROOT){const file=join(root,'lemo-inputs-lock.json');if(!existsSync(file))return [];const x=JSON.parse(readFileSync(file,'utf8'));return x.styles[id]?.required??[];}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const file=process.argv[2],x=buildInputLock({observed:file?JSON.parse(readFileSync(file,'utf8')):null});console.log(JSON.stringify({styles:Object.keys(x.styles).length,paths:Object.values(x.styles).reduce((a,s)=>a+s.required.length,0)}));}
