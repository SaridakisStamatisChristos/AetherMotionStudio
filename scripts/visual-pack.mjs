// Original visual collections: immutable checked-in source artwork; install only through the existing media importer.
import {readFileSync,lstatSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {addMedia} from './media-import.mjs';
import {REPO_ROOT,checkBytes,readLock,sha256,verifyEntry,validateProvenance} from '../src/director/media-loader.js';
import {MEDIA_ID,MEDIA_LIMITS} from '../src/core/media.js';

const PACK_ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'../assets/visual-packs');
const SPECS=Object.freeze({
 'cinema-v1':Object.freeze({count:8,prefix:'cinema-',width:1280,height:720,alpha:false,sheet:[960,270]}),
 'hero-v1':Object.freeze({count:6,prefix:'hero-',width:768,height:768,alpha:true,sheet:[720,480]}),
 'editorial-v1':Object.freeze({count:8,prefix:'editorial-',width:1280,height:720,alpha:false,sheet:[960,270]})
});
export const PACK_DIR=join(PACK_ROOT,'cinema-v1');
export const HERO_DIR=join(PACK_ROOT,'hero-v1');
export const EDITORIAL_DIR=join(PACK_ROOT,'editorial-v1');
const fail=m=>{throw Error('visual pack: '+m);};
const own=(o,k)=>Object.hasOwn(o,k);
const readJson=file=>JSON.parse(readFileSync(file,'utf8'));
export const gitBlobSha=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
export function validateManifest(m){
 if(!m||typeof m.version!=='string'||!own(SPECS,m.version)||!Array.isArray(m.assets)||m.assets.length!==SPECS[m.version].count)fail('unexpected collection or asset count');
 const spec=SPECS[m.version],ids=new Set(),names=new Set();
 const dims=a=>{if(!a||!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>MEDIA_LIMITS.fileBytes||
 !Number.isSafeInteger(a.width)||!Number.isSafeInteger(a.height)||a.width<1||a.height<1||
 a.width>MEDIA_LIMITS.side||a.height>MEDIA_LIMITS.side||a.width*a.height*4>MEDIA_LIMITS.decodedBytes||
 !/^[0-9a-f]{40}$/.test(a.gitBlobSha??''))fail('invalid asset metadata');};
 for(const a of m.assets){
  dims(a);
  if(typeof a.id!=='string'||!MEDIA_ID.test(a.id)||!a.id.startsWith(spec.prefix)||!a.id.endsWith('-v1')||
    a.id.length<=spec.prefix.length+3||a.file!==a.id.slice(spec.prefix.length,-3)+'.png'||ids.has(a.id)||names.has(a.file))fail('unsafe or duplicate ID/file');
  if(a.width!==spec.width||a.height!==spec.height)fail('unexpected artwork dimensions');
  if(typeof a.title!=='string'||!a.title.trim()||typeof a.category!=='string'||!a.category.trim()||
    typeof a.alt!=='string'||!a.alt.trim()||a.alt.length>160||!Array.isArray(a.focus)||a.focus.length!==2||
    a.focus.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1))fail('invalid authoring metadata');
  if(a.licence!=='own-work')fail('unexpected provenance');
  validateProvenance({...a,attribution:null},a.id);
  ids.add(a.id);names.add(a.file);
 }
 dims(m.contactSheet);
 if(m.contactSheet.file!=='contact-sheet.png'||m.contactSheet.width!==spec.sheet[0]||m.contactSheet.height!==spec.sheet[1])fail('invalid contact sheet');
 return m;
}
export function checkAsset(dir,a,{alpha=false}={}){
 // The public helper also refuses non-manifest arbitrary paths.
 if(typeof a.file!=='string'||!/^[a-z0-9][a-z0-9-]*\.png$/.test(a.file))fail('unsafe source filename');
 const file=join(dir,a.file),st=lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size!==a.bytes)fail('not a matching regular source file: '+a.file);
 const bytes=readFileSync(file);
 if(gitBlobSha(bytes)!==a.gitBlobSha)fail('Git blob digest mismatch: '+a.file);
 const info=checkBytes(bytes,'png');
 if(info.width!==a.width||info.height!==a.height||info.orientation!==1||info.alpha!==alpha)fail('raster dimensions/orientation/alpha mismatch: '+a.file);
 return {file,sha256:sha256(bytes),info};
}
export function verifyPack(dir=PACK_DIR){
 const m=validateManifest(readJson(join(dir,'manifest.json')));
 const assets=m.assets.map(a=>({...a,...checkAsset(dir,a,{alpha:SPECS[m.version].alpha})}));
 checkAsset(dir,m.contactSheet);
 return assets;
}
async function installVerified(all,{root=REPO_ROOT,ids=[],decode,browser}={}){
 const selected=ids.length?ids.map(id=>{
  const a=all.find(x=>x.id===id);if(!a)fail('unknown asset '+id);return a;
 }):all;
 if(new Set(selected.map(x=>x.id)).size!==selected.length)fail('duplicate requested ID');
 // Preflight every selected ID before the first write; refuse altered local copies or conflicts.
 const lock=readLock(root);
 for(const a of selected)if(own(lock.media,a.id)){
  const e=lock.media[a.id];if(e.sha256!==a.sha256)fail('immutable local ID conflict: '+a.id);
  verifyEntry(root,a.id,e);
 }
 const results=[];
 for(const a of selected){
  const r=await addMedia({file:a.file,id:a.id,licence:a.licence,source:a.source,root,
   ...(decode?{decode}:{}),...(browser?{browser}:{})});
  verifyEntry(root,a.id,r.entry);results.push(r);
 }
 return results;
}
export async function installPack({dir=PACK_DIR,...options}={}){
 return installVerified(verifyPack(dir),options);
}
function dirsFor(pack){
 if(pack==='all')return [PACK_DIR,HERO_DIR,EDITORIAL_DIR];
 if(!own(SPECS,pack))fail('unknown collection '+pack);
 return [join(PACK_ROOT,pack)];
}
export async function installCollections({pack='all',...options}={}){
 // Check every selected complete manifest and source before any local writes.
 return installVerified(dirsFor(pack).flatMap(dir=>verifyPack(dir)),options);
}
async function main(){
 const [cmd='list',...args]=process.argv.slice(2);
 let pack='cinema-v1',seen=false;const ids=[];
 for(let i=0;i<args.length;i++){
  if(args[i]==='--pack'){if(seen||i+1>=args.length)fail('expected one --pack name');pack=args[++i];seen=true;}
  else if(args[i].startsWith('-'))fail('unknown option '+args[i]);
  else ids.push(args[i]);
 }
 const dirs=dirsFor(pack);
 if(cmd==='list'&&ids.length===0){for(const dir of dirs){const m=validateManifest(readJson(join(dir,'manifest.json')));for(const a of m.assets)console.log(a.id+' | '+a.category+' | '+a.title);}return;}
 if(cmd==='verify'&&ids.length===0){for(const dir of dirs)for(const a of verifyPack(dir))console.log('OK '+a.id+' '+a.width+'x'+a.height+' sha256 '+a.sha256);return;}
 if(cmd==='install'){for(const r of await installCollections({pack,ids}))console.log(r.status.toUpperCase()+' '+r.id);return;}
 fail('usage: node scripts/visual-pack.mjs list|verify|install [--pack cinema-v1|hero-v1|editorial-v1|all] [asset-id ...]');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
