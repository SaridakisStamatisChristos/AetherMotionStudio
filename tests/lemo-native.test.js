import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateProject} from '../src/core/timeline.js';
import {validateLemoScene,lemoAt} from '../src/core/lemo-scenes.js';
import {requiredCapabilities,threeOptions} from '../src/core/render-profiles.js';
import {inspectProject} from '../src/quality/preflight.js';
import {estimateRender} from '../src/core/render-budget.js';
import {motionCheck,visibilityCheck} from '../src/quality/motion-check.js';
import {visibility2Check} from '../src/quality/visibility.js';
import {crowdingCheck} from '../src/quality/crowding.js';
import {draftScene} from '../src/core/render-quality.js';
const base=()=>JSON.parse(readFileSync(new URL('../examples/lemo02-memphis-native.json',import.meta.url),'utf8'));
test('native Memphis is a bounded explicit Cinematic provider on the existing Three backend',()=>{
 const p=base();validateProject(p);assert.deepEqual(requiredCapabilities(p),['shared','lemo-scene-v1']);assert.equal(threeOptions(p).lemo,'scene-v1');
 assert.deepEqual(lemoAt(p.shots[0].lemo,.5).time,5.625);const q=inspectProject(p);assert.equal(q.issues.filter(i=>i.severity==='error').length,0);assert.ok(q.issues.some(i=>i.code==='LEMO_PROVIDER_GEOMETRY'));
});
test('native provider rejects renderer switches, unsupported formats, hidden content and executable scene data',()=>{
 for(const change of [p=>delete p.renderProfile,p=>p.shots[0].backend='cpu',p=>delete p.format,p=>p.format='vertical-v1',p=>p.shots[0].assets=[{id:'a',asset:'retro-robot',tracks:{}}],p=>p.shots[0].composition={version:'compose-v2',region:'full',items:[]},p=>p.cinematic.post='dof-v1',p=>delete p.shots[1].lemo]){
  const p=base();change(p);assert.throws(()=>validateProject(p));
 }
 for(const patch of [{scene:'../main.js'},{scene:'unknown'},{from:-1},{to:46},{from:10,to:2},{from:NaN},{code:'bad'}])assert.throws(()=>validateLemoScene({...base().shots[0].lemo,...patch}));
 for(const patch of [{camera:{zoom:[[0,1000]]}},{environment:'amber'},{lighting:'parity-v1'},{look:'crafted-v1'},{cameraInterpolation:'linear'},{bodyLanguage:true}]){const p=base();Object.assign(p.shots[0],patch);assert.throws(()=>validateProject(p));}
 assert.throws(()=>draftScene(base()),/no qualified Draft/);
 const empty=JSON.parse(readFileSync(new URL('../examples/lemo01-bauhaus-area.json',import.meta.url),'utf8'));empty.renderProfile='cinematic-v1';empty.cinematic={version:1,lemo:'scene-v1'};empty.shots.forEach(s=>s.backend='three');assert.throws(()=>validateProject(empty),/native LEMO/);
});

test('graph geometry diagnostics explicitly decline to certify source-provider motion or visibility',()=>{
 const p=base(),t={fps:30,shots:p.shots.map((s,i)=>({id:s.id,startFrame:i*180,endFrame:(i+1)*180}))};
 for(const r of [motionCheck(p,t),visibilityCheck(p),visibility2Check(p,t),crowdingCheck(p,t)]){
  assert.equal(r.shots.length,4);assert.ok(r.shots.every(s=>s.status==='not-evaluated'));assert.deepEqual(r.warnings,[]);
 }
 const r=inspectProject(p);assert.ok(!r.issues.some(i=>i.code==='LOW_PROJECTED_MOTION'));assert.ok(r.shots.every(s=>s.metrics.meanProjectedCenterMotion===null));
});
test('native provider reserves fixed post/shadow and world memory without changing legacy estimates',()=>{
 const p=base(),cost=estimateRender(p,{concurrency:1,usesGpu:true,seconds:24});assert.equal(cost.parts.lemoScene,650);
 const old=base();old.shots.forEach(s=>delete s.lemo);delete old.cinematic;delete old.renderProfile;
 assert.ok(!('lemoScene' in estimateRender(old,{concurrency:1,usesGpu:true,seconds:24}).parts));
});
