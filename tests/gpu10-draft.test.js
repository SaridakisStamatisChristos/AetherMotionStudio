// GPU-10 quality tiers (owner 2026-11-28: a Draft that lets computers without a graphics card render; "Keep story,
// simpler shading"; "Suggest + manual"). Draft is a render setting, declared, never a change to the film.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {QUALITY_TIERS,DRAFT_DROPS,draftScene,softwareMinutes,validTier} from '../src/core/render-quality.js';
import {requiredCapabilities,threeOptions} from '../src/core/render-profiles.js';
import {validateProject} from '../src/core/timeline.js';
import {direct} from '../src/director/index.js';
import {qualityGate,RenderQualityError} from '../scripts/render-budget.mjs';
import {parseProduction} from '../scripts/production-options.mjs';
import {jobBudgetEnv,budgetStop} from '../scripts/studio-server.mjs';
import {checkedSettings} from '../src/studio/settings.js';
const load=n=>JSON.parse(readFileSync(new URL('../examples/'+n,import.meta.url),'utf8'));
const env=x=>({AETHER_CONCURRENCY:'8',AETHER_GL:'vulkan',...x});

test('draft scene: drops only the expensive looks; story, characters and 3D visuals stay; still a valid film',async()=>{
 assert.deepEqual(QUALITY_TIERS,['full','draft']);assert.deepEqual(DRAFT_DROPS,['materials','textures','lights','post','occlusion']);
 for(const n of ['gpu08-classroom.request.json','gpu09-moon.request.json']){const {project}=await direct(load(n)),d=draftScene(project);validateProject(d.scene);
  assert.equal(d.scene.renderProfile,'cinematic-v1');assert.equal(d.scene.cinematic.characters,'soft-v1');assert.deepEqual(d.scene.shots,project.shots,'shots unchanged');
  assert.ok(d.dropped.includes('materials')&&d.dropped.includes('post'));assert.ok(!requiredCapabilities(d.scene).some(c=>['pbr-v1','env-light-v1','proc-texture-v1','post-dof-v1','post-ao-v1'].includes(c)));
  assert.deepEqual(Object.fromEntries(Object.entries(threeOptions(d.scene)).filter(([,v])=>v!==null)),{renderProfile:'cinematic-v1',characters:'soft-v1'});
  assert.ok(project.cinematic.materials,'the input film is not modified');}
 const std={version:2,id:'x',shots:[]};assert.equal(draftScene(std).scene,std);assert.deepEqual(draftScene(std).dropped,[]);
});

test('software GL: a Cinematic film with no tier chosen stops and asks (RP-05) with both times; a chosen tier renders',()=>{
 const scene={version:2,id:'x',renderProfile:'cinematic-v1',cinematic:{version:1,materials:'pbr-v1',post:'dof-v1',characters:'soft-v1'},shots:[{template:'cinematic-graph',backend:'three'}]};
 assert.throws(()=>qualityGate({scene,env:env({AETHER_GL:'swangle'}),frames:1324,threads:24,log:()=>{}}),e=>e instanceof RenderQualityError&&e.code==='RP-05'&&e.info.draftMinutes<e.info.fullMinutes&&/render as Draft, about \d+ min/.test(e.message)&&/AETHER_QUALITY=full/.test(e.message));
 const logs=[];const d=qualityGate({scene,env:env({AETHER_GL:'swangle',AETHER_QUALITY:'draft'}),frames:1324,log:m=>logs.push(m)});
 assert.equal(d.tier,'draft');assert.equal(d.version,'draft-v1');assert.equal(d.scene.cinematic.post,undefined);assert.match(logs[0],/DRAFT.*leaves out materials, post/);
 assert.equal(qualityGate({scene,env:env({AETHER_GL:'swangle',AETHER_QUALITY:'full'}),frames:1324}).scene,scene,'full anyway');
 assert.equal(qualityGate({scene,env:env(),frames:1324}).tier,'full','a graphics card: no stop, full');
 assert.equal(qualityGate({scene:{...scene,renderProfile:undefined,cinematic:undefined},env:env({AETHER_GL:'swangle'}),frames:1324}).tier,'full','Standard films never stop');
 assert.throws(()=>qualityGate({scene,env:env({AETHER_QUALITY:'fast'}),frames:10}),/AETHER_QUALITY: full or draft/);
 assert.ok(softwareMinutes(1324,'draft')<softwareMinutes(1324,'full'));assert.ok(softwareMinutes(1324,'draft',8)>softwareMinutes(1324,'draft',24),'fewer threads, longer');
 assert.throws(()=>validTier('ultra'),/full or draft/);
});

test('command line: --quality draft names its outputs -draft; misuse is refused',()=>{
 const read=()=>JSON.stringify(load('gpu08-classroom.request.json'));
 const o=parseProduction(['--request','x.json','--backend','three','--quality','draft','--id','t1'],{read});assert.deepEqual(o.ids,['t1-cinematicv1-polished-draft']);assert.equal(o.quality,'draft');
 assert.deepEqual(parseProduction(['--request','x.json','--backend','three','--id','t2'],{read}).ids,['t2-cinematicv1-polished'],'default unchanged');
 assert.throws(()=>parseProduction(['--request','x.json','--backend','three','--quality','draft','--compare','standard','--id','t3'],{read}),/cannot be combined/);
 assert.throws(()=>parseProduction(['--request','x.json','--backend','three','--quality','fast','--id','t4'],{read}),/draft or full/);
 const plain=()=>JSON.stringify({...load('gpu08-classroom.request.json'),renderProfile:undefined});
 assert.throws(()=>parseProduction(['--request','x.json','--backend','three','--quality','draft','--id','t5'],{read:plain}),/for Cinematic films/);
});

test('Studio: the tier travels with the job, the stop offers Draft with its time, the choice is remembered',()=>{
 assert.deepEqual(jobBudgetEnv({tier:'draft'}),{AETHER_QUALITY:'draft'});assert.throws(()=>jobBudgetEnv({tier:'fast'}),e=>e.status===400);
 let err;try{qualityGate({scene:{version:2,id:'x',renderProfile:'cinematic-v1',cinematic:{version:1},shots:[{template:'cinematic-graph',backend:'three'}]},env:env({AETHER_GL:'swangle'}),frames:900,threads:24});}catch(e){err=e;}
 const s=budgetStop('…\n'+err.message+'\n');assert.equal(s.kind,'draft');assert.equal(s.draftMinutes,err.info.draftMinutes);
 assert.equal(checkedSettings({tier:'draft'}).tier,'draft');assert.equal(checkedSettings({tier:'fast'}).tier,'full');
 const html=readFileSync(new URL('../studio/index.html',import.meta.url),'utf8');assert.match(html,/<select id="directTier"><option value="full">Full<\/option><option value="draft">Draft \(no graphics card needed\)<\/option><\/select>/);
});

test('render order: the tier and the budget are applied before the render props are written (a Draft never renders the full film)',()=>{
 const nr=readFileSync(new URL('../scripts/native-render.mjs',import.meta.url),'utf8'),q=nr.indexOf('const tier=qualityGate('),b=nr.indexOf('const budget=budgetGate('),w=nr.indexOf('writeFileSync(propsPath,');
 assert.ok(q>0&&b>q&&w>b,'qualityGate, then budgetGate, then the props');assert.match(nr,/scene=tier\.scene;/);
});
