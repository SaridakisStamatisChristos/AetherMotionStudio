// GPU-11 step 3 'variety-v1' (owner 2026-11-29 "Cinematic films only"): varied calm shots for GPU Cinematic films (wide
// opening, push-ins, gentle side angles, over-the-shoulder for questions), every one checked: characters whole inside
// the safe area, no head covered, no new prop behind a head. CPU Classic and GPU Standard films never change.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {direct} from '../src/director/index.js';
import {request} from '../src/director/schema.js';
import {validateProject} from '../src/core/timeline.js';
import {CAPABILITIES,CINEMATIC_DEFAULTS,requiredCapabilities,validateCinematic} from '../src/core/render-profiles.js';
import {shotVariety,measureShot,SHOT_VARIETY} from '../src/director/shot-variety.js';

const q=JSON.parse(readFileSync(new URL('../examples/gpu06-dialogue.request.json',import.meta.url),'utf8'));
const script=t=>'What is this about? It is about '+t.toLowerCase()+'. Why does it matter? Because it shapes how we live every single day of our lives and our work. Can you tell me more? Yes, there is a lot to learn.';
const {shots:_,...noShots}=CINEMATIC_DEFAULTS;
const film=async(topic,extra={})=>(await direct({...q,id:'gpu11-shots',topic,script:script(topic),...extra})).project;
const cams=p=>({...p,shots:p.shots.map(({camera,cameraRig,...s})=>s)});

test('capability: shot-variety-v1 is GPU Cinematic only, the Cinematic default, and refused elsewhere',()=>{
 assert.deepEqual(CAPABILITIES['shot-variety-v1'].profiles,['cinematic-v1']);assert.equal(CAPABILITIES['shot-variety-v1'].since,'GPU-11');
 assert.equal(CINEMATIC_DEFAULTS.shots,'variety-v1');
 assert.deepEqual(requiredCapabilities({cinematic:{version:1,shots:'variety-v1'}}),['shared','shot-variety-v1']);
 for(const bad of ['variety-v2','on',true,1])assert.throws(()=>validateCinematic({version:1,shots:bad}),/shots: variety-v1 or absent/,String(bad));
 // without the Cinematic profile the block is refused (RP-03), never ignored
 const {renderProfile,...standard}=q;
 for(const backend of ['three','cpu'])assert.throws(()=>request({...standard,backend,cinematic:{version:1,shots:'variety-v1'}}),/RP-03/,backend);
});

test('CPU Classic and GPU Standard films are returned unchanged (no cinematic block, no pass)',async()=>{
 const {renderProfile,...standard}=q;
 const p=await film('Why we dream',{...standard,renderProfile:undefined});
 assert.equal(p.cinematic,undefined);assert.equal(shotVariety(p).project,p,'same object back');
 const cpu=await film('Why we dream',{...standard,backend:'cpu',renderProfile:undefined});assert.equal(shotVariety(cpu).project,cpu);
});

test('a Cinematic dialogue film: wide opening, push-ins, side and over-the-shoulder angles, all checked',async()=>{
 const off=await film('Why we dream',{cinematic:{...noShots}});
 const {project:p,report}=shotVariety({...off,cinematic:{...off.cinematic,shots:'variety-v1'}});
 validateProject(p);
 const kinds=Object.fromEntries(report.shots.map(x=>[x.shot,x.kind]));
 assert.equal(report.kept.filter(k=>k.kind).length,0,'every planned shot found a safe camera (angle or push-in)');
 assert.equal(kinds['shot-1'],'wide','the film opens wide');
 for(const s of off.shots)if(s.narration?.some(t=>t.includes('?'))&&s.id!=='shot-1'&&!/-single$/.test(s.id)&&kinds[s.id]){const x=report.shots.find(y=>y.shot===s.id);assert.ok(x.kind==='ots'||x.planned==='ots',s.id+' asks a question');}
 assert.ok(['push','side','ots'].every(k=>Object.values(kinds).includes(k)),JSON.stringify(report));
 // calm variety: neighbouring changed shots differ in kind or side
 const order=report.shots.map(x=>x.kind+':'+Math.sign(x.x??0));for(let i=1;i<order.length;i++)assert.notEqual(order[i],order[i-1],'shots '+(i)+'/'+(i+1));
 // every changed shot keeps everyone whole and adds no prop behind a head; unchanged fields are identical
 for(const x of report.shots){const s=p.shots.find(y=>y.id===x.shot),before=off.shots.find(y=>y.id===x.shot),m=measureShot(s),b=measureShot(before);
  assert.equal(m.fail,undefined,x.shot);for(const pair of m.behind)assert.ok(b.behind.has(pair),x.shot+' '+pair);}
 assert.deepEqual(cams(p).shots,cams(off).shots,'only cameras change');
 // the camera stays inside the rig limits; the over-the-shoulder camera is lower and closer
 for(const s of p.shots){for(const v of s.camera?.x??[])assert.ok(Math.abs(v[1])<=5);for(const v of s.camera?.z??[])assert.ok(v[1]>=6&&v[1]<=12);}
 const ots=report.shots.find(x=>x.kind==='ots'),os=p.shots.find(s=>s.id===ots.shot);assert.deepEqual(os.camera.y,[[0,SHOT_VARIETY.ots.y]]);
 // deterministic, and what direct() gives with the default block
 assert.deepEqual(shotVariety({...off,cinematic:{...off.cinematic,shots:'variety-v1'}}),{project:p,report});
 const def=await film('Why we dream');assert.deepEqual(def.shots,p.shots);assert.equal(def.cinematic.shots,'variety-v1');
});

test('solo shots, authored cameras and narrator films: kept or varied only where safe',async()=>{
 const p=await film('Why forests matter',{script:'Why do forests matter so much to all of us? Forests clean the air we breathe and they hold the soil in place when heavy rain falls on the hills. Is that all they do? No. They are home to most of the animals and plants that live on land.'});
 const {report}=shotVariety({...p,shots:p.shots});
 for(const s of p.shots.filter(s=>/-single$/.test(s.id)))assert.ok(!report.shots.some(x=>x.shot===s.id),s.id+' keeps its solved framing');
 // a shot with its own camera tracks is kept as authored
 const authored={...p,shots:p.shots.map(s=>s.id==='shot-2'?{...s,camera:{x:[[0,.5]]}}:s)};
 const r=shotVariety(authored).report;assert.ok(r.kept.some(x=>x.shot==='shot-2'&&x.reason==='camera tracks of its own'));
 assert.deepEqual(shotVariety(authored).project.shots.find(s=>s.id==='shot-2').camera,{x:[[0,.5]]});
 // a narrator Cinematic film is varied too, and validates
 const {dialogue,...narr}=q;const n=(await direct({...narr,id:'gpu11-narr',topic:'Why we dream'})).project;validateProject(n);
 assert.equal(n.cinematic.shots,'variety-v1');
});

test('negative: a camera that cuts a character, covers a head or puts a prop behind a head is refused',async()=>{
 const off=await film('Ancient Egypt and its pharaohs',{cinematic:{...noShots}}),s=off.shots[0];
 // one speaker straight behind the other: the near one covers the far one's head
 // (the shorter student behind the taller scientist; the other way round the taller head shows, rightly allowed)
 const [h,g]=Object.values(s.speakerAssets),gx=s.assets.find(a=>a.id===g).tracks.x[0][1];
 const behind={...s,assets:s.assets.map(a=>a.id===h?{...a,tracks:{...a.tracks,x:[[0,gx]],z:[[0,-1]]}}:a)};
 assert.equal(measureShot(behind).fail,'covered');
 // a camera swung far out: someone leaves the 9:16 safe area
 assert.equal(measureShot({...s,camera:{x:[[0,5]]},cameraRig:{...s.cameraRig,preset:'medium',padding:0,targetOffset:[.6,0,0]}},{...SHOT_VARIETY,safe:{x:[200,520],y:[310,1040]}}).fail,'edge');
 // a tight safe area no film fits: every candidate refused, the shot kept as planned and the reason given
 const tiny={...SHOT_VARIETY,safe:{x:[300,420],y:[600,700]}};
 const {project,report}=shotVariety({...off,cinematic:{...off.cinematic,shots:'variety-v1'}},tiny);
 assert.equal(report.shots.length,0);assert.ok(report.kept.length>0&&report.kept.every(k=>k.reason));
 assert.deepEqual(project.shots,off.shots,'nothing changed');
 // the hall has props on both sides: angles that put a prop behind a head are refused; the shot falls back to a calm
 // push-in (straight on) or stays as planned, and the report says why
 const {project:hp,report:hall}=shotVariety({...off,cinematic:{...off.cinematic,shots:'variety-v1'}});
 const why=[...hall.shots,...hall.kept].flatMap(k=>k.tried??[]);
 assert.ok(why.every(w=>/^(wide|ots|side|push): (edge|covered|prop behind a head)$/.test(w)),JSON.stringify(why));
 assert.ok(why.includes('side: prop behind a head')||why.includes('ots: prop behind a head'),'the prop check is exercised');
 const fell=hall.shots.filter(x=>x.planned);assert.ok(fell.length>0,'a refused angle falls back');
 for(const x of fell){assert.equal(x.kind,'push');assert.ok(['ots','side'].includes(x.planned));const sh=hp.shots.find(y=>y.id===x.shot);assert.deepEqual(sh.camera,{});assert.equal(sh.cameraRig.preset,'push-in');}
});
