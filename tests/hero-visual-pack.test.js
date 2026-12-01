import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {HERO_DIR,PACK_DIR,verifyPack,installCollections,validateManifest} from '../scripts/visual-pack.mjs';
import {checkBytes,readLock} from '../src/director/media-loader.js';
import {renderHero,encodePNG} from '../assets/visual-packs/hero-v1/artwork.mjs';
import {direct} from '../src/director/index.js';
import {sceneImages} from '../src/core/media.js';
const manifest=()=>JSON.parse(readFileSync(join(HERO_DIR,'manifest.json'),'utf8'));
const temp=()=>mkdtempSync(join(tmpdir(),'aether-hero-'));
const stubs={decode:()=> 'ffmpeg (test stub)',browser:async(bytes,format)=>{const a=checkBytes(bytes,format);return {width:a.displayWidth,height:a.displayHeight,agent:'test stub'};}};

// Independent Node zlib + scanline reconstruction, not the artwork encoder.
function decodeRGBA(bytes){
 const {png,width:w,height:h,alpha}=checkBytes(bytes,'png');
 assert.equal(alpha,true);assert.equal(png.depth,8);assert.equal(png.channels,4);
 const raw=inflateSync(Buffer.concat(png.data.map(([s,e])=>bytes.subarray(s,e)))),out=Buffer.alloc(w*h*4);
 for(let y=0;y<h;y++){const off=y*(w*4+1),dst=y*w*4;assert.equal(raw[off],1);for(let x=0;x<w*4;x++)out[dst+x]=(raw[off+1+x]+(x>=4?out[dst+x-4]:0))&255;}
 return out;
}
test('Hero v1: six checked-in RGBA assets have real transparency, opaque pixels, antialiased edges and six-pixel clear margins',()=>{
 const rows=verifyPack(HERO_DIR);assert.equal(rows.length,6);assert.equal(new Set(rows.map(a=>a.sha256)).size,6);
 for(const a of rows){
  const pixels=decodeRGBA(readFileSync(a.file)),w=a.width,h=a.height;
  let clear=0,partial=0,opaque=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const p=(y*w+x)*4,v=pixels[p+3];
   if(v===0){clear++;assert.equal(pixels[p]|pixels[p+1]|pixels[p+2],0);}
   else if(v===255)opaque++;else partial++;
   if(x<6||y<6||x>=w-6||y>=h-6)assert.equal(v,0,a.id+' edge margin');
  }
  assert.ok(clear>w*h*.1);assert.ok(opaque>w*h*.1);assert.ok(partial>0);
 }
});
test('Hero v1: deterministic source and independent RGBA reconstruction',()=>{
 for(const a of manifest().assets){
  const slug=a.id.slice(5,-3),w=32,h=32,rgba=renderHero(slug,w,h);
  assert.deepEqual(decodeRGBA(Buffer.from(encodePNG(rgba,w,h,4))),Buffer.from(rgba));
  assert.deepEqual(renderHero(slug,w,h),rgba);
 }
});
test('Hero v1: malformed pack metadata and cross-pack IDs fail closed',()=>{
 for(const change of [m=>m.assets.pop(),m=>m.version='other',m=>m.assets[0].id='cinema-aurum-torus-v1',m=>m.assets[0].file='../aurum-torus.png',m=>m.assets[0].height=0]){
  const m=manifest();change(m);assert.throws(()=>validateManifest(m),/visual pack:/);
 }
 assert.equal(verifyPack(PACK_DIR).length,8);
});
test('Both collections: 14 verified imports and a layered CPU/Three.js Director plan resolve identical actual image hashes (decoder stubs only)',async()=>{
 const root=temp();
 try{
  mkdirSync(join(root,'public'),{recursive:true});
  const first=await installCollections({root,...stubs});assert.equal(first.length,14);assert.ok(first.every(x=>x.status==='added'));
  const second=await installCollections({root,...stubs});assert.ok(second.every(x=>x.status==='unchanged'));
  assert.equal(Object.keys(readLock(root).media).length,14);
  const q=JSON.parse(readFileSync(new URL('../examples/hero-v1-showcase.request.json',import.meta.url),'utf8'));
  const cpu=await direct(q,{mediaRoot:root}),three=await direct({...q,backend:'three'},{mediaRoot:root});
  const images=p=>sceneImages(p.project).map(a=>[a.media,a.sha256]).sort((a,b)=>a[0].localeCompare(b[0]));
  assert.equal(images(cpu).length,9);assert.deepEqual(images(cpu),images(three));
  assert.equal(cpu.project.shots.length,6);assert.ok(cpu.project.shots.every(s=>s.composition.items.filter(i=>i.type==='image').length===2));
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('Both collections: invalid pack or cross-collection selection rejected before local mutation',async()=>{
 const root=temp();
 try{await assert.rejects(installCollections({pack:'invalid',root,...stubs}),/unknown collection/);
 await assert.rejects(installCollections({pack:'hero-v1',ids:['cinema-orbital-dawn-v1'],root,...stubs}),/unknown asset/);
 assert.equal(Object.keys(readLock(root).media).length,0);}
 finally{rmSync(root,{recursive:true,force:true});}
});
