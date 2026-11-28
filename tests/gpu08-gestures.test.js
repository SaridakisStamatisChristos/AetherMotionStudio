// GPU-08 follow-up (owner 2026-11-28: "they lean and lean … they move their body while talking. better move the
// hands"): Director dialogue films no longer add the idle weight shift; hero films gesture with their hands while
// speaking (one hand at a time, alternating, listeners still), replacing the once-per-line arm beat.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {direct} from '../src/director/index.js';
import {validateProject} from '../src/core/timeline.js';
import {GESTURE,bodyPlan,bodyAt,applyBody,gestureAt} from '../src/core/body.js';
import {localArm} from '../src/visual/catalog-rig.js';
import {defaultSpeech} from '../src/studio/production.js';
import {estimatedTimeline,motionCheck} from '../src/quality/motion-check.js';
import {plannedTimeline} from '../src/studio/model.js';
const read=n=>JSON.parse(readFileSync(new URL('../examples/'+n+'.json',import.meta.url),'utf8'));
const directed=async n=>{const q=read(n);return (await direct({...q,speech:defaultSpeech(q.seconds)})).project;};
const est=p=>estimatedTimeline(p,plannedTimeline(p));

test('Director: no weight shift in dialogue films; hero films gesture, box-character films do not',async()=>{
 const hero=await directed('gpu08-classroom.request');validateProject(hero);
 for(const s of hero.shots.filter(s=>s.bodyLanguage)){assert.equal(s.bodyLanguage.weight,undefined);assert.equal(s.bodyLanguage.gestures,true);}
 const box=await directed('talk04-dialogue.request');
 for(const s of box.shots.filter(s=>s.bodyLanguage)){assert.equal(s.bodyLanguage.weight,undefined);assert.equal(s.bodyLanguage.gestures,undefined);}
 for(const bad of [1,'yes',null]){const x=structuredClone(hero);x.shots.find(s=>s.bodyLanguage).bodyLanguage.gestures=bad;assert.throws(()=>validateProject(x),/boolean/);}
});

test('gesture plan: speakers only, inside their own lines, alternating hands, bounded, beats replaced',async()=>{
 const p=await directed('gpu08-classroom.request'),t=est(p);let total=0;
 for(const [i,s] of p.shots.entries()){if(!s.bodyLanguage?.gestures)continue;
  const ts=t.shots[i],plan=bodyPlan(p,t,i),byId={};total+=plan.gestures.length;
  for(const g of plan.gestures){
   const seg=ts.segments.find(x=>s.speakerAssets[x.speaker??'default']===g.id&&g.frame*1600>=x.startSample&&g.frame*1600<x.endSample);
   assert.ok(seg,'gesture starts inside a line of its own speaker');assert.ok((g.end+GESTURE.settle)*1600<=seg.endSample+1600,'settles by the end of the line');
   assert.ok(g.amp>=GESTURE.amp[0]&&g.amp<=GESTURE.amp[1]);(byId[g.id]??=[]).push(g);}
  for(const list of Object.values(byId))for(let k=1;k<list.length;k++)assert.notEqual(list[k].arm,list[k-1].arm,'hands alternate');
  for(let f=ts.startFrame;f<ts.endFrame;f+=3){const b=bodyAt(p,t,f,i);
   for(const [id,o] of Object.entries(b)){assert.equal(o.beat,undefined);assert.equal(o.beatLeft,undefined);
    for(const k of ['gesture','gestureLeft'])if(o[k]!==undefined)assert.ok(o[k]>0&&o[k]<=1,k+' '+o[k]);
    if(o.gesture!==undefined||o.gestureLeft!==undefined){const g=plan.gestures.find(x=>x.id===id&&f>x.frame&&f<x.end+GESTURE.settle);assert.ok(g,'only during a planned gesture');}}}}
 assert.ok(total>=8,'the film has real hand movement: '+total+' gestures');
 assert.deepEqual(motionCheck(p,t).warnings,[]);
});

test('gesture weight: smooth rise, hold, settle; zero outside; deterministic',()=>{
 const x={frame:100,end:140,amp:.9};
 assert.equal(gestureAt(x,100),0);assert.equal(gestureAt(x,100+GESTURE.rise),.9);assert.equal(gestureAt(x,130),.9);
 assert.equal(gestureAt(x,140+GESTURE.settle),0);assert.equal(gestureAt(x,90),0);
 let last=0,peak=0;for(let f=100;f<=170;f++){const v=gestureAt(x,f);peak=Math.max(peak,Math.abs(v-last));last=v;}
 assert.ok(peak<.15,'no jumps: '+peak);
});

test('arm: gesture brings the hand forward in front of the chest; 0 or absent changes nothing',()=>{
 for(const fam of ['human','robot'])for(const s of [1,-1]){
  const base=localArm(fam,[.6,1.8],s,{}),zero=localArm(fam,[.6,1.8],s,{gesture:0,gestureLeft:0});assert.deepEqual(zero,base);
  const key=s===1?'gesture':'gestureLeft',up=localArm(fam,[.6,1.8],s,{[key]:1});
  assert.ok(up.hand[2]>base.hand[2]+.15,'forward');assert.ok(up.hand[1]>base.hand[1],'higher');assert.equal(Math.sign(up.hand[0]),s,'stays on its side');
  const other=localArm(fam,[.6,1.8],s,{[s===1?'gestureLeft':'gesture']:1});assert.deepEqual(other,base,'the other hand does not move this one');}
 const st={assets:[{id:'a',pose:{}}]};applyBody(st,{a:{gesture:.5,gestureForm:1}});assert.equal(st.assets[0].pose.gesture,.5);assert.equal(st.assets[0].pose.gestureForm,1);
});
