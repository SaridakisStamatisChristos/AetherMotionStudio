import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {EDITORIAL_DIR,verifyPack,validateManifest,installCollections,checkAsset} from '../scripts/visual-pack.mjs';
import {checkBytes,readLock} from '../src/director/media-loader.js';
import {renderArtwork,encodePNG} from '../assets/visual-packs/editorial-v1/artwork.mjs';
import {direct} from '../src/director/index.js';
import {sceneImages} from '../src/core/media.js';
const manifest=()=>JSON.parse(readFileSync(join(EDITORIAL_DIR,'manifest.json'),'utf8'));
const temp=()=>mkdtempSync(join(tmpdir(),'aether-editorial-'));
const stubs={decode:()=> 'ffmpeg (test stub)',browser:async(bytes,format)=>{const a=checkBytes(bytes,format);return {width:a.displayWidth,height:a.displayHeight,agent:'test stub'};}};
function decodeRGB(bytes){
 const {png,width:w,height:h,alpha}=checkBytes(bytes,'png');
 assert.equal(alpha,false);assert.equal(png.depth,8);assert.equal(png.channels,3);
 const raw=inflateSync(Buffer.concat(png.data.map(([s,e])=>bytes.subarray(s,e)))),out=Buffer.alloc(w*h*3);
 assert.equal(raw.length,h*(w*3+1));
 for(let y=0;y<h;y++){const off=y*(w*3+1),dst=y*w*3;assert.equal(raw[off],1);for(let x=0;x<w*3;x++)out[dst+x]=(raw[off+1+x]+(x>=3?out[dst+x-3]:0))&255;}
 return {pixels:out,w,h};
}
test('Editorial v1: all eight committed PNGs are verified, distinct, non-flat and sampled faithfully by contact sheet',()=>{
 const rows=verifyPack(EDITORIAL_DIR),sheet=decodeRGB(readFileSync(join(EDITORIAL_DIR,'contact-sheet.png')));
 assert.equal(rows.length,8);assert.equal(new Set(rows.map(a=>a.sha256)).size,8);assert.equal(sheet.w,960);assert.equal(sheet.h,270);
 for(const [j,a] of rows.entries()){
  const {pixels,w,h}=decodeRGB(readFileSync(a.file));assert.equal(w,1280);assert.equal(h,720);assert.ok(new Set(pixels).size>35);
  for(let y=0;y<135;y++)for(let x=0;x<240;x++){
   const src=(Math.floor((y+.5)*720/135)*1280+Math.floor((x+.5)*1280/240))*3,dst=((Math.floor(j/4)*135+y)*960+(j%4)*240+x)*3;
   assert.equal(sheet.pixels[dst],pixels[src]);assert.equal(sheet.pixels[dst+1],pixels[src+1]);assert.equal(sheet.pixels[dst+2],pixels[src+2]);
  }
 }
});
test('Editorial v1: independent inflation reproduces deterministic source pixels and rejects invalid dimensions',()=>{
 for(const a of manifest().assets){
  const slug=a.id.slice('editorial-'.length,-3),w=64,h=36,expected=renderArtwork(slug,w,h);
  assert.deepEqual(decodeRGB(Buffer.from(encodePNG(expected,w,h))).pixels,Buffer.from(expected));
  assert.deepEqual(renderArtwork(slug,w,h),expected);
  // Sample the original source at full resolution, independent of the PNG encoder.
  const actual=decodeRGB(readFileSync(join(EDITORIAL_DIR,a.file))).pixels;
  assert.deepEqual(actual,Buffer.from(renderArtwork(slug,a.width,a.height)));
 }
 assert.throws(()=>renderArtwork('missing',64,36));assert.throws(()=>renderArtwork('solstice',0,36));
});
test('Editorial v1: malformed and tampered files fail closed',async()=>{
 for(const change of [m=>m.assets.pop(),m=>m.assets[0].file='../solstice.png',m=>m.assets[1]=m.assets[0],m=>m.assets[0].focus=[NaN,0],m=>m.assets[0].width=1,m=>m.assets[0].licence='unknown']){
  const m=manifest();change(m);assert.throws(()=>validateManifest(m),/visual pack:/);
 }
 const root=temp();try{
  const a=manifest().assets[0],b=readFileSync(join(EDITORIAL_DIR,a.file));
  assert.throws(()=>checkAsset(root,a));b[b.length-5]^=1;writeFileSync(join(root,a.file),b);
  assert.throws(()=>checkAsset(root,a),/digest mismatch/);
  await assert.rejects(installCollections({pack:'editorial-v1',ids:['hero-aurum-torus-v1'],root,...stubs}),/unknown asset/);
  assert.equal(Object.keys(readLock(root).media).length,0);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('Editorial v1: immutable idempotent imports and CPU/Three Director parity (decoder stubs only)',async()=>{
 const root=temp();try{
  mkdirSync(join(root,'public'),{recursive:true});
  const first=await installCollections({pack:'editorial-v1',root,...stubs});
  assert.equal(first.length,8);assert.ok(first.every(x=>x.status==='added'));
  const second=await installCollections({pack:'editorial-v1',root,...stubs});assert.ok(second.every(x=>x.status==='unchanged'));
  const q=JSON.parse(readFileSync(new URL('../examples/editorial-v1-showcase.request.json',import.meta.url),'utf8'));
  const cpu=await direct(q,{mediaRoot:root}),three=await direct({...q,backend:'three'},{mediaRoot:root});
  const images=p=>sceneImages(p.project).map(a=>[a.media,a.sha256]).sort((a,b)=>a[0].localeCompare(b[0]));
  assert.equal(images(cpu).length,8);assert.deepEqual(images(cpu),images(three));
 }finally{rmSync(root,{recursive:true,force:true});}
});
