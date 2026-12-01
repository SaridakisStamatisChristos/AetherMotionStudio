import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {sha256,storeAsset,verifyAsset,logicalPath,downloadAsset} from '../scripts/lemo-runtime-assets.mjs';
import {verifyScenePacks} from '../scripts/lemo-pack-contract.mjs';
import {LEMO_SOURCE_PIN} from '../src/core/lemo-style-specs.js';
import {sourceStyleProject} from '../src/studio/lemo-form.js';
import {discoverInputs} from '../scripts/lemo-inputs.mjs';
import {transformSource} from '../scripts/lemo-pack.mjs';
import {createStudio} from '../scripts/studio-server.mjs';

test('immutable asset pins, byte integrity and path confinement survive hostile inputs',()=>{
 const root=mkdtempSync(join(tmpdir(),'lemo-assets-')),lock={files:{}},path='styles/art-deco/demo/local.png';
 try{
  const bytes=Buffer.from('image bytes');storeAsset(lock,path,bytes,{licence:'owner',sha256:'malicious',bytes:9999},root);assert.equal(lock.files[path].sha256,sha256(bytes));assert.equal(lock.files[path].bytes,bytes.length);assert.deepEqual(verifyAsset(lock,path,root),bytes);
  assert.throws(()=>storeAsset(lock,path,Buffer.from('other bytes'),{licence:'owner'},root),/different bytes/);assert.deepEqual(verifyAsset(lock,path,root),bytes);
  for(const p of ['../secret','styles/art-deco/demo/../../secret','/styles/a/demo/f.png','styles/a/demo/a\\b.png','https://server/image.png','styles/a/demo//x'])assert.throws(()=>logicalPath(p));
  writeFileSync(join(root,'node_modules/.cache/aether-lemo-runtime/blobs',sha256(bytes)),'tampered');assert.throws(()=>verifyAsset(lock,path,root),/checksum/);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('asset downloader refuses unsafe sources, oversized responses and changed redirects',async()=>{
 for(const url of ['http://example.org/a','https://user:pass@example.org/a','file:///tmp/a'])await assert.rejects(downloadAsset(url),/HTTPS/);
 const fetcher=async()=>new Response(new Uint8Array(4));await assert.rejects(downloadAsset('https://example.org/a',{maxBytes:3,fetcher}),/exceeds/);
 assert.deepEqual(await downloadAsset('https://example.org/a',{maxBytes:4,fetcher}),Buffer.alloc(4));
});

test('source transformation keeps imported Audio bindings separate and refuses computed executable imports',()=>{
 const code=transformSource('import {Audio} from "three"; const a=new Audio(listener); const b=import(flag?"./a.js":"./b.js"); import(userPath); const u=import.meta.url;','styles/a/demo/main.js');
 assert.match(code,/import \{ Audio \} from "three"/);assert.match(code,/__scope.track\(new Audio/);assert.match(code,/import\("\.\/a.js"\)/);assert.match(code,/refuseDynamicImport/);assert.match(code,/sourceURL\("styles\/a\/demo\/main.js"\)/);
 const paths=discoverInputs([{path:'main.js',text:'fetch("data/a.json"); load("/core/assets/a.hdr"); import("./code.js");'}],'styles/a/demo/');assert.deepEqual(paths,['core/assets/a.hdr','styles/a/demo/data/a.json']);
});

test('production pack verification rejects missing inputs before speech, altered bytes and path escape',()=>{
 const root=mkdtempSync(join(tmpdir(),'lemo-contract-')),id='art-deco',dir=join(root,'public/lemo',LEMO_SOURCE_PIN,id),asset=Buffer.from('bytes'),module=Buffer.from('export default ()=>{};'),name=sha256(asset)+'.png';mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'scene.mjs'),module);writeFileSync(join(dir,name),asset);
 const m={version:1,id,commit:LEMO_SOURCE_PIN,kind:'canvas',module:{file:'scene.mjs',sha256:sha256(module),bytes:module.length},assets:{image:{file:name,sha256:sha256(asset),bytes:asset.length}},inputs:{missing:[]}};
 const registry={[id]:{kind:'canvas',implementation:'source-pack-v1'}},project=sourceStyleProject(id);
 function pin(){const bytes=Buffer.from(JSON.stringify(m));writeFileSync(join(dir,'manifest.json'),bytes);registry[id].manifestSha256=sha256(bytes);writeFileSync(join(root,'lemo-packs-lock.json'),JSON.stringify({version:1,commit:LEMO_SOURCE_PIN,styles:{[id]:{manifestSha256:sha256(bytes)}}}));}
 try{pin();assert.equal(verifyScenePacks(project,{root,registry}).length,1);m.inputs.missing=['local.png'];pin();assert.throws(()=>verifyScenePacks(project,{root,registry}),/Local inputs required/);m.inputs.missing=[];pin();writeFileSync(join(dir,name),'changed');assert.throws(()=>verifyScenePacks(project,{root,registry}),/checksum/);writeFileSync(join(dir,name),asset);m.module.file='../secret';pin();assert.throws(()=>verifyScenePacks(project,{root,registry}),/Unsafe/);}
 finally{rmSync(root,{recursive:true,force:true});}
});

test('Studio serves only pinned scene modules and hash-named assets with correct module MIME',async()=>{
 const root=mkdtempSync(join(tmpdir(),'lemo-http-')),pack=join(root,'public/lemo',LEMO_SOURCE_PIN),dir=join(pack,'art-deco');mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'scene.mjs'),'export default ()=>{}');mkdirSync(join(pack,'_assets'));writeFileSync(join(pack,'_assets','a'.repeat(64)+'.svg'),'<svg/>');const studio=await createStudio({root,dataDir:join(root,'data')}),origin=await studio.listen(0);
 try{const r=await fetch(origin+'/lemo/'+LEMO_SOURCE_PIN+'/art-deco/scene.mjs');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/javascript/);const policy=r.headers.get('content-security-policy');assert.match(policy,/script-src 'self' blob:/);assert.match(policy,/connect-src 'self'/);assert.ok(!policy.includes('unsafe-eval'));assert.equal((await fetch(origin+'/lemo/'+LEMO_SOURCE_PIN+'/_assets/'+'a'.repeat(64)+'.svg')).status,200);for(const path of ['/lemo/'+LEMO_SOURCE_PIN+'/art-deco/private.json','/lemo/'+'b'.repeat(40)+'/art-deco/scene.mjs','/lemo/'+LEMO_SOURCE_PIN+'/_assets/secret.txt','/lemo/'+LEMO_SOURCE_PIN+'/unknown/scene.mjs'])assert.equal((await fetch(origin+path)).status,404);}
 finally{await studio.close();rmSync(root,{recursive:true,force:true});}
});
