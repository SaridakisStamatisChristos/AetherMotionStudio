import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceStyleProject,sourceStyleChoices} from '../src/studio/lemo-form.js';
import {validateProject} from '../src/core/timeline.js';
import {LEMO_STYLE_SPECS} from '../src/core/lemo-style-specs.js';
import {requiredCapabilities} from '../src/core/render-profiles.js';
import {plannedTimeline} from '../src/studio/model.js';
import {createSourceProvider} from '../src/visual/lemo-source-provider.js';
import {drawFilm} from '../src/core/draw-film.js';
import {lemoAt} from '../src/core/lemo-scenes.js';

test('one finite style registry drives validated Studio projects and explicit backend capabilities',()=>{
 assert.equal(sourceStyleChoices().length,99);assert.ok(Object.isFrozen(LEMO_STYLE_SPECS));
 for(const s of sourceStyleChoices()){
  assert.ok(Object.isFrozen(LEMO_STYLE_SPECS[s.id]));if(!s.available){assert.throws(()=>sourceStyleProject(s.id),/no compiled native adapter/);continue;}
  const p=sourceStyleProject(s.id);validateProject(p);assert.equal(p.shots[0].lemo.scene,s.id);assert.equal(p.shots[0].lemo.version,2);assert.equal(p.shots[0].assets.length,0);assert.equal(p.format,'landscape-v1');
  assert.deepEqual(requiredCapabilities(p),['shared',s.kind==='canvas'?'lemo-canvas-v1':'lemo-source-gpu-v1']);assert.equal(p.shots[0].backend,s.kind==='canvas'?'cpu':'three');
 }
});
test('source projects refuse GPU fallback, executable/path input, ignored world controls and out-of-range time',()=>{
 for(const patch of [p=>p.shots[0].backend='cpu',p=>delete p.renderProfile,p=>p.cinematic.materials='pbr-v1',p=>p.format='vertical-v1',p=>p.shots[0].lemo.scene='../scene.js',p=>p.shots[0].lemo.code='bad',p=>p.shots[0].lemo.to=Infinity]){const p=sourceStyleProject('lowpoly-island');patch(p);assert.throws(()=>validateProject(p));}
 for(const options of [{seconds:0},{seconds:121},{seconds:NaN},{seconds:6.01},{from:-1},{from:10,to:1},{to:1000}])assert.throws(()=>sourceStyleProject('art-deco',options));assert.equal(sourceStyleProject('art-deco',{seconds:8.1}).shots[0].durationFrames,243);
 const canvas=sourceStyleProject('art-deco');canvas.shots[0].backend='three';validateProject(canvas);assert.deepEqual(requiredCapabilities(canvas),['shared','lemo-canvas-v1']);
});
test('source preparation is serialized and actual drawFilm consumes the exact prepared frame',async()=>{
 const calls=[],pictures=new Map();let frame=null;
 const manager=createSourceProvider({resolveURL:x=>x,loadScene:async id=>({id,async prepare(t){calls.push(['prepare',id,t]);frame={id,t};pictures.set(id,frame);},frame(t){assert.equal(frame.t,t);return frame;},dispose(){calls.push(['dispose',id]);}})});
 const p=sourceStyleProject('art-deco'),t=plannedTimeline(p),x=p.shots[0].lemo;
 assert.throws(()=>manager.frame(lemoAt(x,0)),/not been prepared/);
 await Promise.all([manager.prepare(p,t,10),manager.prepare(p,t,20),manager.prepare(p,t,0)]);
 assert.deepEqual(calls.map(c=>c[0]),['prepare','prepare','prepare']);assert.equal(frame.t,x.from);
 const draw=[];drawFilm({drawImage:(...a)=>draw.push(a)},p,t,0,1920,1080,null,manager);assert.deepEqual(draw,[[frame,0,0,1920,1080]]);
 const other=sourceStyleProject('pixel-rpg');await manager.prepare(other,plannedTimeline(other),0);assert.ok(calls.some(c=>c[0]==='dispose'&&c[1]==='art-deco'));
 manager.dispose();manager.dispose();assert.equal(calls.filter(c=>c[0]==='dispose'&&c[1]==='pixel-rpg').length,1);await assert.rejects(manager.prepare(p,t,0),/disposed/);
});
test('disposing while an adapter loads releases its late result and never paints it',async()=>{
 let resolve,disposed=0;const m=createSourceProvider({resolveURL:x=>x,loadScene:()=>new Promise(r=>resolve=r)}),p=sourceStyleProject('art-deco'),job=m.prepare(p,plannedTimeline(p),0);
 await new Promise(r=>setImmediate(r));m.dispose();resolve({id:'art-deco',prepare(){throw Error('must not draw');},dispose(){disposed++;}});await assert.rejects(job,/disposed/);assert.equal(disposed,1);
});
