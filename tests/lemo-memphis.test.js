import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {createMemphisScene,sampleMemphisCamera} from '../src/visual/lemo-memphis/index.js';
import {createMemphisPost} from '../src/visual/lemo-memphis/post.js';
const folder=new URL('../src/visual/lemo-memphis/',import.meta.url);
const fingerprint=kit=>{
 kit.world.group.updateMatrixWorld(true);const h=createHash('sha256');
 kit.world.group.traverse(o=>h.update(JSON.stringify([o.visible,o.matrixWorld.elements])));
 h.update(JSON.stringify(kit.materials.snapshot()));return h.digest('hex');
};
test('Memphis components build the full procedural world without a browser or renderer',()=>{
 const kit=createMemphisScene();try{
  assert.deepEqual(kit.world.resourceCounts(),{objects:5649,meshes:5364,triangles:315506,geometries:4287,materials:321});
  for(const name of readdirSync(folder).filter(n=>n.endsWith('.js'))){const code=readFileSync(new URL(name,folder),'utf8');
   assert.doesNotMatch(code,/new\s+THREE\.WebGLRenderer|\bdocument\s*\.|\bwindow\s*\.|\bfetch\s*\(|Math\.random\s*\(|Date\.now\s*\(|performance\.now\s*\(/,name);
  }
 }finally{kit.dispose();}
});
test('Memphis seasonal animation is frame addressed and independent of sampling order',()=>{
 const kit=createMemphisScene();try{
  kit.sample(5);const spring=fingerprint(kit);kit.sample(35);assert.notEqual(fingerprint(kit),spring);
  kit.sample(5);assert.equal(fingerprint(kit),spring);
  const {sampleFrame}=kit.animation;sampleFrame(150,30);assert.equal(fingerprint(kit),spring);
  for(const bad of [-1,46,NaN,Infinity,'5'])assert.throws(()=>kit.sample(bad),/Memphis time/);
  for(const [frame,fps] of [[-1,30],[1350,30],[1.5,30],[150,24],[NaN,30]])assert.throws(()=>sampleFrame(frame,fps),/frame address/);
 }finally{kit.dispose();}
});
test('Memphis material/people state is isolated per scene and disposal releases each shared resource once',()=>{
 const a=createMemphisScene(),b=createMemphisScene();try{
  a.sample(5);b.sample(5);const expected=fingerprint(b);a.sample(35);assert.equal(fingerprint(b),expected);
  assert.notEqual(a.materials,b.materials);assert.notEqual(a.world.handles.people,b.world.handles.people);
  const events=new Map(),resources=new Set();a.world.group.traverse(o=>{if(o.geometry)resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])resources.add(m);});
  for(const r of resources)r.addEventListener('dispose',()=>events.set(r,(events.get(r)||0)+1));
  a.dispose();a.dispose();assert.equal(events.size,resources.size);assert.ok([...events.values()].every(n=>n===1));
  assert.throws(()=>a.sample(5),/disposed/);assert.throws(()=>a.animation.sample(5),/disposed/);
  b.sample(35);assert.ok(b.world.group.children.length>0);
 }finally{a.dispose();b.dispose();}
});
test('Memphis camera is sampled data with the original projection and no renderer coupling',()=>{
 const a=sampleMemphisCamera(5),b=sampleMemphisCamera(35);assert.notDeepEqual(a.position,b.position);
 assert.deepEqual(a,sampleMemphisCamera(5));assert.equal(a.fov,30);assert.equal(a.near,.5);assert.equal(a.far,1500);
 assert.deepEqual(a.target,[22,0,9]);for(const x of [...a.position,...a.target])assert.ok(Number.isFinite(x));
});
test('Memphis post restores host renderer/scene state on failure and never disposes the host renderer',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),background=new THREE.Color('#abcabc'),override=new THREE.MeshBasicMaterial();
 scene.background=background;scene.overrideMaterial=override;const particle=new THREE.Object3D();particle.userData.noOutline=true;scene.add(particle);
 const target={},color=new THREE.Color('#123456');let current=target,alpha=.6,calls=0,hostDisposed=false;
 const renderer={domElement:{},getRenderTarget:()=>current,setRenderTarget:t=>current=t,getClearColor:c=>c.copy(color),getClearAlpha:()=>alpha,setClearColor:(c,a)=>{color.set(c);alpha=a;},render(){calls++;if(calls===2)throw Error('device lost');},dispose(){hostDisposed=true;}};
 const pass=createMemphisPost(renderer,scene,camera);
 try{
  assert.throws(()=>pass.render(5,300),/device lost/);assert.equal(current,target);assert.equal(scene.background,background);assert.equal(scene.overrideMaterial,override);assert.equal(particle.visible,true);assert.equal(color.getHexString(),'123456');assert.equal(alpha,.6);
  pass.dispose();pass.dispose();assert.equal(hostDisposed,false);assert.throws(()=>pass.render(5,300),/disposed/);
 }finally{pass.dispose();override.dispose();}
});
test('Memphis generated components retain exact extraction provenance and MIT notice',()=>{
 const p=JSON.parse(readFileSync(new URL('PROVENANCE.json',folder),'utf8'));assert.equal(p.commit,'439b98af08b04400f8fd8a8dd19cd773c0c96532');assert.equal(p.sourceFiles.length,3);
 for(const [name,expected] of Object.entries(p.outputs)){const data=readFileSync(new URL(name,folder),'utf8').replaceAll('\r\n','\n');assert.equal(createHash('sha256').update(data).digest('hex'),expected,name);}
 const license=readFileSync(new URL('LICENSE.txt',folder),'utf8');assert.match(license,/Eian/);assert.match(license,/Permission is hereby granted/);
});
