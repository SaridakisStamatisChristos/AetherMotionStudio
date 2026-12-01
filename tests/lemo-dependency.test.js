import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,rmdirSync,existsSync,symlinkSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {ROOT,CACHE,blobHash,verifyBytes,readLock,validateLock,cachePath,installLemo,verifyLemo,checkHost} from '../scripts/lemo-dependency.mjs';

const actual=readLock();
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'aether-lemo-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const lock=structuredClone(actual),data=new Map();
 for(const f of [...lock.files,...lock.references,...lock.inspection??[]]){const bytes=Buffer.from('fixture '+f.path+'\n');f.bytes=bytes.length;f.gitBlob=blobHash(bytes);data.set(f.path,bytes);}
 const save=()=>writeFileSync(join(root,'lemo-lock.json'),JSON.stringify(lock));save();
 const fetcher=async url=>{assert.ok(url.startsWith('https://raw.githubusercontent.com/'+lock.repository+'/'+lock.commit+'/'));const path=url.split('/'+lock.commit+'/')[1];assert.ok(data.has(path));return new Response(data.get(path));};
 return {root,lock,data,save,fetcher};
}
test('LEMO is pinned to one commit, 13 selected files, 99 local style references and existing host pins',()=>{
 assert.match(actual.commit,/^[a-f0-9]{40}$/);assert.equal(actual.upstreamVersion,'2.0.0');
 assert.equal(actual.files.length,13);assert.equal(actual.references.filter(f=>f.path.endsWith('/style.json')).length,99);
 assert.deepEqual(actual.hostDependencies,{three:'0.180.0',numpy:'2.2.6',scipy:'1.15.3',soundfile:'0.14.0'});
 const pkg=JSON.parse(readFileSync(join(ROOT,'package.json'),'utf8'));
 assert.equal(pkg.dependencies.three,actual.hostDependencies.three);
 assert.ok(!pkg.dependencies['playwright-core']);assert.ok(!pkg.dependencies['edge-tts']);
});
test('LEMO refuses mutable refs, executable/demo paths, traversal, duplicates and oversized files',()=>{
 for(const mutate of [l=>l.commit='main',l=>l.repository='someone/else',l=>l.files[0].path='../package.json',
  l=>l.references[0].path='styles/blueprint/demo/main.js',l=>l.references[0].path='styles/../STYLE.md',
  l=>l.files.push(l.files[0]),l=>l.files[0].bytes=300000,l=>l.files[0].gitBlob='nope',l=>l.files.pop()]){
  const lock=structuredClone(actual);mutate(lock);assert.throws(()=>validateLock(lock),/LEMO/);
 }
});
test('LEMO verifies exact binary Git blob identity, including byte count and newline changes',()=>{
 const data=Buffer.from('hello\n'),entry={path:'core/lib.js',bytes:data.length,gitBlob:blobHash(data)};
 assert.equal(verifyBytes(data,entry),data);
 for(const bad of [Buffer.from('hello!'),Buffer.from('hello\r\n'),Buffer.from('hello')])assert.throws(()=>verifyBytes(bad,entry),/checksum/);
});
test('LEMO setup uses pinned URLs only, can run offline after setup, and detects tampered caches',async t=>{
 const f=fixture(t),installed=await installLemo(f);assert.equal(installed.files,13);
 assert.equal(verifyLemo(f).commit,actual.commit);
 await installLemo({...f,fetcher:()=>{throw Error('offline: should not fetch cached files');}});
 assert.throws(()=>verifyLemo({...f,references:true}),/dependency missing/);
 writeFileSync(cachePath(f.root,'core/lib.js'),'tampered');
 assert.throws(()=>verifyLemo(f),/checksum/);await assert.rejects(installLemo(f),/checksum/);
});
test('LEMO references are separately opt-in and verified; no demo assets are downloaded',async t=>{
 const f=fixture(t);const result=await installLemo({...f,references:true});
 assert.equal(result.files,213);verifyLemo({...f,references:true});
 assert.ok(!existsSync(join(f.root,CACHE,'styles/blueprint/demo')));
});
test('LEMO demo inspection is explicit, sparse and pinned; cached scripts are data and never executed',async t=>{
 const f=fixture(t);assert.equal(f.lock.inspection.length,109);
 await installLemo({...f,inspection:true});verifyLemo({...f,inspection:true});
 assert.ok(existsSync(cachePath(f.root,'styles/memphis-diorama/demo/main.js')));
 assert.ok(!existsSync(join(f.root,CACHE,'styles/paper-popup/demo/assets')));
 await installLemo({...f,inspection:true,fetcher:()=>{throw Error('No network needed after inspection setup');}});
 writeFileSync(cachePath(f.root,'styles/memphis-diorama/demo/main.js'),'bad');
 assert.throws(()=>verifyLemo({...f,inspection:true}),/checksum/);
});
test('LEMO inspection refuses unrelated styles, traversal, extra executables and oversized poster pins',()=>{
 for(const path of ['styles/other/demo/main.js','styles/memphis-diorama/demo/../main.js','styles/memphis-diorama/demo/run.exe','styles/paper-popup/demo/assets/model.glb']){
  const lock=structuredClone(actual);lock.inspection[0].path=path;assert.throws(()=>validateLock(lock),/Invalid LEMO file pin/);
 }
 const lock=structuredClone(actual);lock.inspection[0].bytes=2097153;assert.throws(()=>validateLock(lock),/Invalid LEMO file pin/);
});
test('LEMO refuses failed, oversized and corrupted downloads before importing code',async t=>{
 for(const fetcher of [async()=>new Response('no',{status:404}),async()=>new Response('x'.repeat(1000)),async()=>new Response('bad')]){
  const f=fixture(t);await assert.rejects(installLemo({...f,fetcher}),/LEMO/);
  assert.ok(!existsSync(cachePath(f.root,'package.json')));
 }
});
test('LEMO cache paths reject directory escape and symlink targets',t=>{
 const f=fixture(t);
 for(const path of ['../else.js','/tmp/evil.js','core/../../evil.js','core\\lib.js','core/./lib.js'])assert.throws(()=>cachePath(f.root,path),/Unsafe/);
 const outside=join(f.root,'outside');mkdirSync(outside);mkdirSync(join(f.root,'node_modules/.cache'),{recursive:true});
 symlinkSync(outside,join(f.root,CACHE),process.platform==='win32'?'junction':'dir');
 assert.throws(()=>cachePath(f.root,'core/lib.js'),/symlink/);
});
test('LEMO host synchronization rejects installed and declared version drift',t=>{
 const f=fixture(t),pkg=JSON.parse(readFileSync(join(ROOT,'package.json'),'utf8'));
 writeFileSync(join(f.root,'package.json'),JSON.stringify(pkg));
 writeFileSync(join(f.root,'requirements-release.txt'),Object.entries(actual.hostDependencies).filter(([n])=>n!=='three').map(([n,v])=>n+'=='+v).join('\n'));
 const three=join(f.root,'node_modules/three/package.json');mkdirSync(dirname(three),{recursive:true});
 writeFileSync(three,JSON.stringify({version:'0.180.0'}));assert.equal(checkHost(f).three,'0.180.0');
 const nested=join(f.root,CACHE,'node_modules');mkdirSync(nested,{recursive:true});assert.throws(()=>checkHost(f),/share host dependencies/);rmdirSync(nested);
 writeFileSync(three,JSON.stringify({version:'0.170.0'}));assert.throws(()=>checkHost(f),/Three.js/);
 writeFileSync(three,JSON.stringify({version:'0.180.0'}));writeFileSync(join(f.root,'requirements-release.txt'),'numpy\n');
 assert.throws(()=>checkHost(f),/pin drift/);
});
