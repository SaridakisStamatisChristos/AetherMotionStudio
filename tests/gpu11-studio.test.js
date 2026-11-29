// GPU-11 step 1 (owner 2026-11-29): Advanced-view Cinematic look controls ("Lights + look switches") and warnings while
// choosing ("Warn while choosing"): formProblems lists exactly what directorRequest refuses, with one-click fixes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STUDIO_LIGHTS,STUDIO_LOOKS,STUDIO_DEFAULTS,directorRequest,formProblems,cinematicLook} from '../src/studio/director-form.js';
import {CINEMATIC_DEFAULTS,LIGHT_PRESET_IDS} from '../src/core/render-profiles.js';
import {request} from '../src/director/schema.js';
const base={id:'film-t',topic:'How do we learn best?',script:'How do we learn?\nBy testing ourselves.',seconds:30,cast:'interview',backend:'cinematic',profile:'polished',voice:'af_heart'};

test('look controls at their defaults send exactly the earlier request',()=>{
 const before=directorRequest(base),explicit=directorRequest({...base,lights:'auto-v1',materials:true,textures:true,depthOfField:true});
 assert.deepEqual(explicit,before);assert.equal(before.cinematic,undefined,'the Director applies its Cinematic defaults itself');
 assert.deepEqual(directorRequest({...base,softShadows:true}).cinematic,{...CINEMATIC_DEFAULTS,occlusion:'gtao-v1'},'soft shadows as before');
 for(const b of ['three','cpu'])assert.deepEqual(directorRequest({...base,backend:b,...STUDIO_DEFAULTS,id:'film-t',topic:base.topic,script:base.script,seconds:30,cast:'interview',profile:'polished'}).cinematic,undefined);
});

test('lighting and look switches reach the request and pass the Director schema',()=>{
 assert.deepEqual(Object.keys(STUDIO_LIGHTS),[...LIGHT_PRESET_IDS],'every preset offered, none invented');
 assert.deepEqual(Object.keys(STUDIO_LOOKS),['materials','textures','depthOfField','shots']);
 const night=directorRequest({...base,lights:'night-v1'});assert.equal(night.cinematic.lights,'night-v1');assert.equal(night.cinematic.post,'dof-v1');
 const plain=directorRequest({...base,materials:false,textures:false,depthOfField:false,softShadows:true});
 assert.deepEqual(plain.cinematic,{version:CINEMATIC_DEFAULTS.version,lights:'auto-v1',characters:'soft-v1',shots:'variety-v1',occlusion:'gtao-v1'});
 // GPU-11 step 3: "Varied camera shots" unticked drops cinematic.shots (the earlier calm cameras)
 assert.deepEqual(directorRequest({...base,shots:false}).cinematic,{version:CINEMATIC_DEFAULTS.version,materials:'pbr-v1',lights:'auto-v1',textures:'proc-v1',characters:'soft-v1',post:'dof-v1'});
 for(const q of [night,plain,directorRequest({...base,lights:'scientific-dark-v1',depthOfField:false})])assert.doesNotThrow(()=>request(q),JSON.stringify(q.cinematic));
});

test('negative: look controls outside GPU Cinematic or with unknown values are refused',()=>{
 for(const b of ['three','cpu'])for(const x of [{lights:'night-v1'},{materials:false},{depthOfField:false}])
  assert.throws(()=>directorRequest({...base,backend:b,...x}),/GPU Cinematic/,b+' '+JSON.stringify(x));
 for(const x of [{lights:'disco-v1'},{lights:'constructor'},{materials:'off'},{textures:0},{depthOfField:null}])assert.throws(()=>cinematicLook({...base,...x}),undefined,JSON.stringify(x));
});

test('3D visuals: refused in the form unless GPU Cinematic with Explainer or Typography',()=>{
 const v=JSON.stringify([{at:'By testing ourselves.',scene3d:{kind:'orbits'}}]),narr={...base,cast:'narrator',content:'explainer-v1',visuals:v};
 assert.equal(directorRequest(narr).visuals.length,1);assert.deepEqual(formProblems(narr),[]);
 assert.throws(()=>directorRequest({...narr,backend:'three'}),/3D visuals need the backend/);
 assert.throws(()=>directorRequest({...base,content:'mixed-v1',visuals:v}),/3D visuals need the content/);
 assert.deepEqual(formProblems({...narr,backend:'three'}).map(p=>p.fixes[0].set),[{backend:'cinematic'}]);
});

test('formProblems agrees with directorRequest on every combination, and every fix removes its problem',()=>{
 const visuals=['','[{"at":"By testing ourselves.","composition":{}}]','[{"at":"By testing ourselves.","scene3d":{"kind":"orbits"}}]','{bad'];
 let n=0,fixed=0;
 for(const cast of ['interview','trio','narrator'])for(const content of ['none','mixed-v1','explainer-v1','typography-v1'])for(const format of ['vertical-v1','landscape-v1','square-v1'])
 for(const reels of [false,true])for(const titles of [false,true])for(const theme of ['aether-v1','paper-v1'])for(const backend of ['three','cinematic','cpu'])for(const softShadows of [false,true])
 for(const lights of ['auto-v1','night-v1'])for(const vis of visuals)for(const script of [base.script,'']){
  const form={...base,cast,content,format,reels,titles,theme,backend,softShadows,lights,visuals:vis,script};n++;
  const probs=formProblems(form);let err=null;try{directorRequest(form);}catch(e){err=e;}
  assert.equal(probs.length===0,err===null,JSON.stringify({cast,content,format,reels,titles,theme,backend,softShadows,lights,vis,script:!!script,probs:probs.map(p=>p.message),err:err?.message}));
  for(const p of probs){assert.ok(p.message&&p.field);for(const f of p.fixes){fixed++;assert.ok(!formProblems({...form,...f.set}).some(q=>q.message===p.message),'fix "'+f.label+'" removes: '+p.message);}}
 }
 assert.ok(n>20000&&fixed>1000,n+' forms, '+fixed+' fixes');
});

test('the page: look controls only for Cinematic in Advanced, problems shown with fixes, Generate off while any remain',()=>{
 const html=readFileSync(new URL('../studio/index.html',import.meta.url),'utf8'),app=readFileSync(new URL('../studio/app.js',import.meta.url),'utf8');
 for(const id of ['directLights','directMaterials','directTextures','directDof'])assert.match(html,new RegExp('class="(check )?adv cinematic-only"[^>]*>(<input )?[^<]*<?[^>]*id="'+id+'"'),id);
 assert.match(html,/id="formProblems"[^>]*role="alert"/);
 assert.match(app,/function lookFields\(\)\{const on=!document\.body\.classList\.contains\('simple'\)&&\$\('directBackend'\)\.value==='cinematic';/,'Simple view and other backends send the defaults');
 assert.match(app,/b\.disabled=list\.length>0/);assert.match(app,/addEventListener\('change',showProblems\)/);
});
