import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BAUHAUS,quantityScale,validateQuantity} from '../src/core/lemo-bauhaus.js';
import {layoutComposition,THEMES,contrast} from '../src/core/composition.js';
import {validateProject} from '../src/core/timeline.js';
import {validateSpeechConfig,LEMO_SFX} from '../src/core/speech.js';
import {drawBauhausShape,drawBauhausPaper} from '../src/visual/lemo-bauhaus.js';
const source=JSON.parse(readFileSync(new URL('../examples/lemo01-bauhaus-area.json',import.meta.url),'utf8'));

test('Bauhaus scene validates on CPU and native Three, with the same authored quantities',()=>{
 for(const backend of ['cpu','three']){const p=structuredClone(source);p.shots.forEach(s=>s.backend=backend);validateProject(p);}
 const items=layoutComposition(source.shots[1].composition).items.filter(x=>x.type==='shape');
 assert.deepEqual(items.map(x=>x.quantity.to),[1,2]);assert.equal(items[0].box.w,items[1].box.w);
 const radii=items.map(x=>quantityScale(x.quantity,1));assert.ok(Math.abs((radii[1]/radii[0])**2-2)<1e-12);
 for(const change of [x=>x.quantity.reference=3,x=>x.box[2]=.3,x=>x.shape='rect']){const c=structuredClone(source.shots[1].composition);change(c.items[2]);assert.throws(()=>layoutComposition(c),/common reference/);}
});
test('Bauhaus quantity interpolation preserves authored endpoint areas and never overshoots',()=>{
 const q={from:1,to:2,reference:2};validateQuantity(q);
 assert.ok(Math.abs(quantityScale(q,0)**2-.5)<1e-12);assert.equal(quantityScale(q,1),1);
 let last=0;for(let i=0;i<=100;i++){const r=quantityScale(q,i/100);assert.ok(r>=last&&r<=1);last=r;}
 for(const bad of [{from:0,to:2,reference:2},{from:1,to:3,reference:2},{from:1,to:NaN,reference:2},{from:1,to:2,reference:2,code:'bad'},null])assert.throws(()=>validateQuantity(bad),/quantity/);
});
test('Bauhaus is opt-in; its quantity field cannot alter existing themes or draw hidden world content',()=>{
 const c=structuredClone(source.shots[0].composition);
 for(const theme of ['aether-v1','paper-v1','contrast-v1'])assert.throws(()=>layoutComposition({...c,theme}),/quantity.*unknown field/);
 assert.throws(()=>layoutComposition({...c,region:'upper'}),/requires full/);
 for(const shape of ['ring','triangle']){const q=structuredClone(c);q.items[1].shape=shape;assert.throws(()=>layoutComposition(q),/shape/);}
 const p=structuredClone(source);p.shots[0].assets=[{id:'a',asset:'retro-robot',tracks:{}}];assert.throws(()=>validateProject(p),/character-free/);
 for(const patch of [{titles:undefined},{overlays:[]},{scene3d:{}}]){const p=structuredClone(source);Object.assign(p.shots[0],patch);assert.throws(()=>validateProject(p));}
});
test('Bauhaus palette has readable text; geometric marks remain opaque on both paths',()=>{
 for(const t of Object.values(THEMES[BAUHAUS]))for(const key of ['text','sub','mark'])assert.ok(contrast(t[key],t.fill)>=4.5,key);
 const calls=[],ctx={globalAlpha:.1,fillRect:(...a)=>calls.push(a),beginPath(){},arc:(...a)=>calls.push(a),fill(){}};
 const x=layoutComposition(source.shots[1].composition).items.find(x=>x.type==='shape');
 drawBauhausShape(ctx,x,.5,0,210);assert.equal(ctx.globalAlpha,1);assert.equal(calls.length,1);assert.ok(calls[0].every(Number.isFinite));
});
test('Bauhaus static paper and construction grid are frame addressed in every supported aspect ratio',()=>{
 const render=(format,p)=>{const calls=[];const ctx=new Proxy({globalAlpha:1},{get:(o,k)=>k in o?o[k]:(...a)=>calls.push([k,...a]),set:(o,k,v)=>(o[k]=v,true)});drawBauhausPaper(ctx,p,210,format);return calls;};
 for(const fmt of ['vertical-v1','landscape-v1','square-v1']){assert.deepEqual(render(fmt,.5),render(fmt,.5));assert.notDeepEqual(render(fmt,0),render(fmt,.5));}
});
test('LEMO cues are a closed allowlist, with no arbitrary Python function or path from scene data',()=>{
 for(const type of LEMO_SFX){const c=structuredClone(source.speech);c.cues[0].type=type;validateSpeechConfig(c,source.shots);}
 for(const type of ['lemo-radio','lemo-__dict__','lemo-../pop','LEMO-pop']){const c=structuredClone(source.speech);c.cues[0].type=type;assert.throws(()=>validateSpeechConfig(c,source.shots),/cue.type/);}
});
