import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {PACK_DIR,validateManifest,verifyPack,installPack,gitBlobSha,checkAsset} from '../scripts/visual-pack.mjs';
import {checkBytes,readLock,verifyEntry} from '../src/director/media-loader.js';
import {renderArtwork,encodePNG} from '../assets/visual-packs/cinema-v1/artwork.mjs';
import {direct} from '../src/director/index.js';
import {sceneImages} from '../src/core/media.js';
const manifest=()=>JSON.parse(readFileSync(join(PACK_DIR,'manifest.json'),'utf8'));
const temp=()=>mkdtempSync(join(tmpdir(),'aether-cinema-'));
const stubs={decode:()=> 'ffmpeg (test stub)',browser:async(bytes,format)=>{const a=checkBytes(bytes,format);return {width:a.displayWidth,height:a.displayHeight,agent:'test stub'};}};

test('Cinema v1: all eight committed rasters and contact sheet have matching Git digests, PNG CRCs and complete inflated data',()=>{
 const rows=verifyPack();assert.equal(rows.length,8);assert.equal(new Set(rows.map(a=>a.sha256)).size,8);
 assert.ok(rows.every(a=>a.width===1280&&a.height===720&&a.info.orientation===1));
 assert.ok(rows.reduce((n,a)=>n+a.width*a.height*4,0)<256*1024*1024);
});

test('Cinema v1: independent zlib oracle reconstructs deterministic source pixels for each artwork',()=>{
 for(const a of manifest().assets){
  const slug=a.id.slice(7,-3),w=40,h=24,expected=renderArtwork(slug,w,h),png=Buffer.from(encodePNG(expected,w,h));
  const parsed=checkBytes(png,'png'),raw=inflateSync(Buffer.concat(parsed.png.data.map(([s,e])=>png.subarray(s,e))));
  const actual=Buffer.alloc(expected.length);
  for(let y=0;y<h;y++){const off=y*(w*3+1),dest=y*w*3;assert.equal(raw[off],1);for(let x=0;x<w*3;x++)actual[dest+x]=(raw[off+1+x]+(x>=3?actual[dest+x-3]:0))&255;}
  assert.deepEqual(actual,Buffer.from(expected));
  assert.deepEqual(renderArtwork(slug,w,h),expected);
  assert.ok(new Set(actual).size>30,slug+' is not a blank/flat raster');
 }
});

test('Cinema v1: malformed metadata, duplicate IDs, path escape, tampered or missing files fail closed',()=>{
 for(const change of [m=>m.assets.pop(),m=>m.assets[0].file='../orbital-dawn.png',m=>m.assets[1]=m.assets[0],m=>m.assets[0].focus=[NaN,0],m=>m.assets[0].width=99999,m=>m.assets[0].licence='unknown']){
  const m=manifest();change(m);assert.throws(()=>validateManifest(m),/visual pack:/);
 }
 const dir=temp();
 try{const a=manifest().assets[0],b=readFileSync(join(PACK_DIR,a.file));assert.throws(()=>checkAsset(dir,a));b[b.length-5]^=1;writeFileSync(join(dir,a.file),b);
  assert.throws(()=>checkAsset(dir,a),/digest mismatch/);assert.notEqual(gitBlobSha(b),a.gitBlobSha);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('Cinema v1: verified importer is idempotent and both Directors resolve the same eight real image hashes (decoder stubs only)',async()=>{
 const root=temp();
 try{
  mkdirSync(join(root,'public'),{recursive:true});
  const first=await installPack({root,...stubs});assert.equal(first.length,8);assert.ok(first.every(x=>x.status==='added'));
  const second=await installPack({root,...stubs});assert.ok(second.every(x=>x.status==='unchanged'));
  const q=JSON.parse(readFileSync(new URL('../examples/cinema-v1-showcase.request.json',import.meta.url),'utf8'));
  const cpu=await direct(q,{mediaRoot:root}),three=await direct({...q,backend:'three'},{mediaRoot:root});
  const images=p=>sceneImages(p.project).map(a=>[a.media,a.sha256]).sort((a,b)=>a[0].localeCompare(b[0]));
  assert.equal(images(cpu).length,8);assert.deepEqual(images(cpu),images(three));
  const lock=readLock(root);for(const a of first)assert.equal(verifyEntry(root,a.id,lock.media[a.id]).sha256,a.entry.sha256);
  const x=first[0],path=join(root,'public','media',x.entry.file),bytes=readFileSync(path);bytes[bytes.length-5]^=1;writeFileSync(path,bytes);
  await assert.rejects(installPack({root,...stubs}),/changed since it was imported/);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('Cinema v1: unknown and duplicate selection cannot mutate local user data',async()=>{
 const root=temp();try{
  await assert.rejects(installPack({root,ids:['bad-id'],...stubs}),/unknown asset/);
  const id=manifest().assets[0].id;await assert.rejects(installPack({root,ids:[id,id],...stubs}),/duplicate requested ID/);
  assert.deepEqual(Object.keys(readLock(root).media),[]);
 }finally{rmSync(root,{recursive:true,force:true});}
});
