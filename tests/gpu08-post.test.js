// GPU-08 post-dof-v1 (GPU Cinematic only; owner 2026-11-28: "Real depth of field", "Three's own post tools"):
// the capability and its rules, the in-focus band keeps every subject sharp, bounded and frame-addressed parameters.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAPABILITIES,CINEMATIC_DEFAULTS,validateCinematic,requiredCapabilities,threeOptions,RenderProfileError} from '../src/core/render-profiles.js';
import {validateProject} from '../src/core/timeline.js';
import {POST_MODES,OCCLUSION_MODES,DOF_V1,GTAO_V1,dofParams,dofShader} from '../src/visual/cinematic-post.js';
const load=n=>JSON.parse(readFileSync(new URL('../examples/'+n,import.meta.url),'utf8'));
const swatch=c=>({...load('gpu01-swatches-cinematic.json'),cinematic:c});
const dof={version:1,materials:'pbr-v1',post:'dof-v1'};
const coc=(p,d)=>Math.min(p.maxBlur,Math.max(0,(d>p.far?d-p.far:d<p.near?p.near-d:0)*p.aperture));
// camera on +z looking at the origin; subjects at given z (depth = 8 - z)
const state=(zs,scale=1)=>({camera:{position:[0,1.4,8],target:[0,1.4,0],zoom:900},assets:zs.map((z,i)=>({id:'a'+i,pose:{origin:[i-.5,0,z],scale}}))});

test('capability post-dof-v1: Cinematic only, one mode dof-v1, Director default (owner), closed values',()=>{
 assert.deepEqual(POST_MODES,['dof-v1']);assert.deepEqual(CAPABILITIES['post-dof-v1'].profiles,['cinematic-v1']);
 assert.equal(CINEMATIC_DEFAULTS.post,'dof-v1');
 assert.deepEqual(requiredCapabilities({cinematic:dof}),['shared','pbr-v1','post-dof-v1']);
 validateProject(swatch(dof));validateCinematic({version:1,post:'dof-v1'});
 for(const bad of ['bokeh','dof-v2','',1,null,true])assert.throws(()=>validateCinematic({version:1,post:bad}),/post: dof-v1 or absent/,String(bad));
 const noProfile=swatch(dof);delete noProfile.renderProfile;
 assert.throws(()=>validateProject(noProfile),e=>e instanceof RenderProfileError&&e.code==='RP-03'&&/post-dof-v1/.test(e.message));
 assert.equal(threeOptions(swatch(dof)).post,'dof-v1');assert.equal(threeOptions(swatch({version:1,materials:'pbr-v1'})).post,null);
 assert.deepEqual(threeOptions({...swatch(dof),renderProfile:undefined}),{}); // GPU Standard: no options, no composer
});

test('in-focus band: every subject in front of the camera is sharp, the wall behind them is soft',()=>{
 const s=state([0,-1.5]),p=dofParams(s);
 for(const a of s.assets){const d=8-a.pose.origin[2];assert.equal(coc(p,d),0,'subject at depth '+d);}
 assert.ok(p.near<8&&p.far>9.5,'band spans both subjects');
 assert.ok(coc(p,14)>0,'back wall is soft');assert.equal(coc(p,40),p.maxBlur,'far background is capped');
 // a subject behind the camera does not stretch the band
 const back=dofParams(state([0,20]));assert.deepEqual(back,dofParams(state([0])));
 // no subjects: a minimum band around the camera target
 const empty=dofParams({camera:s.camera,assets:[]});assert.ok(empty.near<=8-DOF_V1.minBand/2+1e-9&&empty.far>=8+DOF_V1.minBand/2-1e-9);
});

test('parameters are bounded, deterministic and come only from the frame state',()=>{
 const s=state([0,-1]);assert.deepEqual(dofParams(s),dofParams(structuredClone(s)));
 const p=dofParams(state([7.99]));assert.ok(p.near>=.05,'near never reaches the camera');
 for(const k of [.001,1e6]){const q=dofParams(state([0],k));assert.ok(Number.isFinite(q.near)&&Number.isFinite(q.far)&&q.far-q.near<=2*4*DOF_V1.margin+DOF_V1.minBand+3);}
 assert.ok(DOF_V1.maxBlur<=.01,'at most 1 % of the frame width');
 for(const bad of [{},{camera:{position:[0,0,0],target:[0,0,0]}},{camera:{position:[0,0,NaN],target:[0,0,1]}}])assert.throws(()=>dofParams(bad),/dofParams/);
 // bad asset poses are skipped, not trusted
 assert.deepEqual(dofParams({...s,assets:[...s.assets,{pose:{origin:[0,NaN,0]}},{pose:null},null]}),dofParams(s));
});

test('shader: bounded taps, no time or randomness, background colour never read as depth',()=>{
 for(const bad of [0,7,65,2.5,'32'])assert.throws(()=>dofShader(bad),/taps 8\.\.64/);
 const sh=dofShader();assert.match(sh.fragmentShader,/i<32;/);assert.doesNotMatch(sh.fragmentShader,/time|rand|noise/i);
 const src=readFileSync(new URL('../src/visual/cinematic-post.js',import.meta.url),'utf8');
 assert.match(src,/scene\.background=null;scene\.overrideMaterial=depthMaterial/);
 const backend=readFileSync(new URL('../src/visual/three-backend.js',import.meta.url),'utf8');
 assert.match(backend,/cine=options\.renderProfile==='cinematic-v1',postFx=\{dof:cine&&options\.post==='dof-v1',ao:cine&&options\.occlusion==='gtao-v1'\}/);
 assert.match(backend,/postFx\.dof\|\|postFx\.ao\?createPostPipeline/);
});

test('capability post-ao-v1: Cinematic only, its own toggle gtao-v1, opt-in, fixed parameters',()=>{
 const ao={version:1,materials:'pbr-v1',occlusion:'gtao-v1'};
 assert.deepEqual(OCCLUSION_MODES,['gtao-v1']);assert.deepEqual(CAPABILITIES['post-ao-v1'].profiles,['cinematic-v1']);
 assert.equal(CINEMATIC_DEFAULTS.occlusion,undefined);
 assert.deepEqual(requiredCapabilities({cinematic:{...ao,post:'dof-v1'}}),['shared','pbr-v1','post-dof-v1','post-ao-v1']);
 validateProject(swatch(ao));
 for(const bad of ['ssao','gtao-v2','',0,null])assert.throws(()=>validateCinematic({version:1,occlusion:bad}),/occlusion: gtao-v1 or absent/,String(bad));
 const noProfile=swatch(ao);delete noProfile.renderProfile;
 assert.throws(()=>validateProject(noProfile),e=>e instanceof RenderProfileError&&e.code==='RP-03'&&/post-ao-v1/.test(e.message));
 assert.equal(threeOptions(swatch(ao)).occlusion,'gtao-v1');assert.equal(threeOptions(swatch(ao)).post,null);
 assert.ok(GTAO_V1.samples<=16&&GTAO_V1.blendIntensity<=1&&GTAO_V1.radius<=.5);
 const src=readFileSync(new URL('../src/visual/cinematic-post.js',import.meta.url),'utf8');
 assert.match(src,/if\(!dof&&!ao\)throw Error/);assert.doesNotMatch(src,/Math\.random/);
});
