// GPU-09 sci3d-v1 (GPU Cinematic only; owner 2026-11-28: orbits, molecules, maths surfaces, 3D data and networks):
// validated data only, real reference values, Cinematic-only capability, Director visuals with scene3d, bounded and
// deterministic frames, preflight counts the 3D geometry.
import test from 'node:test';
import {repeatsNarration} from '../src/director/aids.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SCI3D_KINDS,ORBITS,MOLECULES,SURFACES,LIMITS,validateScene3d,scene3dAt,bondAngle} from '../src/core/science3d.js';
import {CAPABILITIES,requiredCapabilities,RenderProfileError} from '../src/core/render-profiles.js';
import {validateProject} from '../src/core/timeline.js';
import {direct,sciCamera} from '../src/director/index.js';
import {request} from '../src/director/schema.js';
import {dofParams} from '../src/visual/cinematic-post.js';
const load=n=>JSON.parse(readFileSync(new URL('../examples/'+n,import.meta.url),'utf8'));
const V='sci3d-v1';
const specs=[{version:V,kind:'orbit',preset:'earth-moon'},{version:V,kind:'orbit',preset:'inner-planets',turns:2,tilt:.6},{version:V,kind:'molecule',preset:'methane'},
 {version:V,kind:'surface',fn:'ripple',x:[-6,6],y:[-6,6]},{version:V,kind:'bars',values:[{label:'A',value:0},{label:'B',value:7}],unit:'kg'},
 {version:V,kind:'network',nodes:[{id:'a'},{id:'b',label:'Bee'},{id:'c'}],edges:[['a','b'],['b','c']]}];

test('reference values: bond angles, periods and orbit radii as stored',()=>{
 assert.ok(Math.abs(bondAngle('water')-104.5)<.01);assert.ok(Math.abs(bondAngle('carbon-dioxide')-180)<.01);
 assert.ok(Math.abs(bondAngle('methane')-109.47)<.01);assert.ok(Math.abs(bondAngle('ammonia')-107.8)<.01);
 for(const m of Object.values(MOLECULES))for(const d of m.dirs)assert.ok(Math.abs(Math.hypot(...d)-1)<1e-9,'unit directions');
 const p=Object.fromEntries(ORBITS['inner-planets'].bodies.map(b=>[b.id,b]));
 assert.equal(p.earth.period,365.26);assert.equal(p.mars.a,1.524);assert.equal(ORBITS['earth-moon'].bodies[0].period,27.32);
 // Kepler's third law holds for the stored values within 1 % (P² ∝ a³, P in years)
 for(const b of Object.values(p))assert.ok(Math.abs((b.period/365.26)**2/b.a**3-1)<.01,b.id);
 assert.equal(SURFACES.saddle.f(2,1),3);assert.equal(SURFACES.ripple.f(0,0),1);
});

test('frames: every kind is bounded, deterministic and moves as described',()=>{
 for(const s of specs){validateScene3d(s);const a=scene3dAt(s,.3),b=scene3dAt(structuredClone(s),.3);assert.deepEqual(a,b,s.kind);
  assert.ok(a.prims.length>0&&a.prims.length<200,s.kind);assert.ok(Number.isFinite(a.bounds.radius)&&a.bounds.radius<=LIMITS.size[1]*1.1);
  for(const pr of a.prims)for(const k of ['c','a','b'])if(pr[k])assert.ok(pr[k].every(Number.isFinite),s.kind+' '+k);}
 // inner planets: Mercury moves 365.26/87.97 ≈ 4.15 times as fast as the Earth
 const ang=(s,p,i)=>{const f=scene3dAt(s,p).prims.filter(x=>x.type==='sphere');return f[i].c;};
 const s=specs[1];assert.notDeepEqual(ang(s,0,1),ang(s,.1,1));
 // bars grow in the first third, then hold; a zero value stays flat; the value label appears when grown
 const g0=scene3dAt(specs[4],0),g1=scene3dAt(specs[4],.5);assert.ok(g0.prims[1].size[1]<g1.prims[1].size[1]);assert.ok(g1.labels.some(l=>l.text==='7 kg'));
 assert.ok(!g0.labels.some(l=>l.text==='7 kg'));
 // labels can be switched off; notes and titles are screen labels
 assert.equal(scene3dAt({...specs[0],labels:false},.5).labels.length,0);assert.ok(scene3dAt(specs[0],.5).labels.some(l=>l.screen==='note'&&/not to scale/.test(l.text)));
});

test('negatives: unknown kinds, presets, formulas, out-of-range numbers, bad data are refused with the path',()=>{
 const bad=[[{version:'sci3d-v2',kind:'orbit',preset:'earth-moon'},/version/],[{version:V,kind:'galaxy'},/kind/],[{version:V,kind:'orbit',preset:'pluto'},/preset/],
  [{version:V,kind:'orbit',preset:'earth-moon',turns:7},/turns/],[{version:V,kind:'orbit',preset:'earth-moon',speed:1},/unknown field/],
  [{version:V,kind:'molecule',preset:'caffeine'},/preset/],[{version:V,kind:'surface',fn:'x=>x'},/fn/],[{version:V,kind:'surface',fn:'saddle',x:[-20,2]},/\.x/],
  [{version:V,kind:'surface',fn:'saddle',y:[1,1.2]},/\.y/],[{version:V,kind:'bars',values:[{label:'A',value:1}]},/values/],
  [{version:V,kind:'bars',values:[{label:'A',value:-1},{label:'B',value:2}]},/value/],[{version:V,kind:'bars',values:[{label:'A',value:0},{label:'B',value:0}]},/above 0/],
  [{version:V,kind:'bars',values:[{label:'<b>',value:1},{label:'B',value:2}]},/label/],[{version:V,kind:'network',nodes:[{id:'a'},{id:'a'}],edges:[['a','a']]},/duplicate id/],
  [{version:V,kind:'network',nodes:[{id:'a'},{id:'b'}],edges:[['a','c']]},/edges\[0\]/],[{version:V,kind:'network',nodes:[{id:'a'},{id:'b'}],edges:[['a','b'],['b','a']]},/duplicate edge/],
  [{version:V,kind:'molecule',preset:'water',size:9},/size/],[{version:V,kind:'molecule',preset:'water',center:[0,-1,0]},/center/]];
 for(const [s,re] of bad)assert.throws(()=>validateScene3d(s,'shots[0].scene3d'),e=>/^shots\[0\]\.scene3d/.test(e.message)&&re.test(e.message),JSON.stringify(s));
 assert.deepEqual(SCI3D_KINDS,['orbit','molecule','surface','bars','network']);
});

test('capability sci3d-v1: Cinematic only, derived from shots, refused without the profile (RP-03)',async()=>{
 assert.deepEqual(CAPABILITIES['sci3d-v1'].profiles,['cinematic-v1']);
 const {project}=await direct(load('gpu09-moon.request.json'));validateProject(project);
 assert.ok(requiredCapabilities(project).includes('sci3d-v1'));
 const plain=structuredClone(project);delete plain.renderProfile;delete plain.cinematic;
 assert.throws(()=>validateProject(plain),e=>e instanceof RenderProfileError&&e.code==='RP-03'&&/sci3d-v1/.test(e.message));
});

test('Director: scene3d visuals make their own shots (at … through), framed, no set piece; requests are checked',async()=>{
 const q=load('gpu09-moon.request.json'),{project}=await direct(q),sci=project.shots.filter(s=>s.scene3d);
 // owner repair: every content shot shows a 3D visual (the first one from the start), never a catalog set piece
 assert.deepEqual(project.shots.map(s=>s.scene3d.kind+':'+s.scene3d.preset),['orbit:earth-moon','orbit:earth-moon','orbit:earth-moon','orbit:inner-planets','bars:undefined']);
 assert.deepEqual(project.shots.map(s=>s.narration.length),[1,1,4,3,1]);assert.ok(project.shots[0].composition,'the opening keeps its title card');
 // aids-v2: no card repeats a spoken sentence
 for(const s of project.shots)if(s.composition)assert.equal(repeatsNarration(s.composition,s.narration),false,s.id);
 // one run = continuous time and camera drift across the cuts (no restart, no jump)
 const run=project.shots.slice(0,3);assert.equal(run[0].scene3d.time[0],0);assert.equal(run[2].scene3d.time[1],1);
 for(let i=1;i<run.length;i++){assert.equal(run[i].scene3d.time[0],run[i-1].scene3d.time[1]);assert.deepEqual(scene3dAt(run[i].scene3d,0).prims,scene3dAt(run[i-1].scene3d,1).prims);assert.equal(run[i].camera.x[0][1],run[i-1].camera.x[1][1]);}
 const shapes=(await direct(load('gpu09-shapes.request.json'))).project;assert.ok(shapes.shots.every(s=>s.scene3d&&s.assets.length===0),'no set piece in any shot');
 assert.deepEqual(shapes.shots.map(s=>s.scene3d.kind),['surface','surface','surface','molecule','molecule','network','network'],'a lead-in sentence takes the next visual; the closing one keeps the last');
 for(const bad of [[.5,.5],[-.1,.5],[0,1.2],[.2],'0,1'])assert.throws(()=>validateScene3d({version:V,kind:'molecule',preset:'water',time:bad},'x'),/x\.time/,String(bad));
 for(const s of sci){assert.deepEqual(s.assets,[]);assert.deepEqual(s.effects,[]);assert.equal(s.cameraRig,undefined);assert.deepEqual(s.camera,sciCamera(s.scene3d));}
 for(const size of [.6,1.6,3]){const z=sciCamera({size}).zoom[0][1];assert.ok(z>=850&&z<=1350,String(z));}
 assert.throws(()=>request({...q,renderProfile:undefined}),/need renderProfile 'cinematic-v1'/);
 assert.throws(()=>request({...q,content:'mixed-v1'}),/no characters/);
 assert.throws(()=>request({...q,visuals:[{at:q.visuals[0].at}]}),/a composition or a scene3d required/);
 assert.throws(()=>request({...q,visuals:[{...q.visuals[0],scene3d:{version:V,kind:'orbit',preset:'pluto'}}]}),/request\.visuals\[0\]\.scene3d\.preset/);
 assert.throws(()=>request({...q,visuals:[{...q.visuals[0],through:''}]}),/through/);
});

test('depth of field keeps the 3D visual sharp; preflight counts its geometry',async()=>{
 const s={camera:{position:[0,2.6,7.5],target:[0,1.2,0],zoom:1200},assets:[],scene3dBounds:{center:[0,1.2,0],radius:1.7}},p=dofParams(s);
 const d=Math.hypot(0,1.4,7.5);assert.ok(p.near<=d-1.6&&p.far>=d+1.6,'the whole bounding sphere is in focus');
 const {project}=await direct(load('gpu09-shapes.request.json'));
 const {inspectShot}=await import('../src/quality/preflight.js');
 for(const s of project.shots.filter(x=>x.scene3d)){const issues=inspectShot({...s,durationFrames:300}).issues??inspectShot({...s,durationFrames:300});assert.ok(!JSON.stringify(issues).includes('EMPTY_GEOMETRY'),s.id);
  const empty={...s,durationFrames:300};delete empty.scene3d;assert.ok(JSON.stringify(inspectShot(empty)).includes('EMPTY_GEOMETRY'),'without the 3D visual the shot is empty');}
});
