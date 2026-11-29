// GPU-11 step 2 (owner 2026-11-29 "Simple picker"): 3D visuals added without JSON. src/studio/visual-picker.js writes
// the same Visuals list the JSON box holds, checked by the Director's own sci3d-v1 rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PICKER_KINDS,scriptSentences,pickerScene3d,pickerVisual,addVisual,removeVisual,listVisuals} from '../src/studio/visual-picker.js';
import {SCI3D_KINDS,validateScene3d} from '../src/core/science3d.js';
import {directorRequest,formProblems} from '../src/studio/director-form.js';
import {request} from '../src/director/schema.js';
import {direct} from '../src/director/index.js';
const script='Narrator: Why does the Moon change its shape?\nThe Moon circles the Earth about once a month. Sunlight always lights half of it.\nWe see a different part of that half each night.\nWater molecules bend at about one hundred and four degrees.\nPlants feed rabbits, and rabbits feed foxes.';
const S=scriptSentences(script);
const fields={orbit:{preset:'earth-moon'},molecule:{preset:'water'},surface:{fn:'ripple'},bars:{bars:'June = 40\nJuly = 85\nAugust = 1,200',unit:'kg'},network:{links:'Sun - Plants\nPlants - Rabbits\nRabbits → Foxes'}};

test('the picker offers every 3D kind and reads the script as the Director does',()=>{
 assert.deepEqual(Object.keys(PICKER_KINDS),[...SCI3D_KINDS]);
 assert.deepEqual(S,['Why does the Moon change its shape?','The Moon circles the Earth about once a month.','Sunlight always lights half of it.','We see a different part of that half each night.','Water molecules bend at about one hundred and four degrees.','Plants feed rabbits, and rabbits feed foxes.'],'speaker names removed, long lines split at sentence ends');
 assert.deepEqual(scriptSentences(''),[]);assert.deepEqual(scriptSentences(undefined),[]);
});

test('each kind gives valid sci3d-v1 data from plain fields',()=>{
 for(const k of SCI3D_KINDS)assert.doesNotThrow(()=>validateScene3d(pickerScene3d(k,fields[k])),k);
 const b=pickerScene3d('bars',fields.bars);assert.deepEqual(b.values,[{label:'June',value:40},{label:'July',value:85},{label:'August',value:1200}]);assert.equal(b.unit,'kg');
 const n=pickerScene3d('network',fields.network);assert.deepEqual(n.nodes.map(x=>x.label),['Sun','Plants','Rabbits','Foxes']);assert.equal(n.edges.length,3);
 const same=pickerScene3d('network',{links:'Red cell - red-cell\nRed cell - Blood'});assert.equal(new Set(same.nodes.map(x=>x.id)).size,same.nodes.length,'ids stay unique when names look alike');
 assert.equal(pickerScene3d('network',{links:'Sun - plants\nPLANTS - Rabbits'}).nodes.length,3,'names match whatever their capitals');
});

test('negative: unclear fields are explained in plain words',()=>{
 for(const [k,f,re] of [['volcano',{},/kind/],['orbit',{preset:'mars-phobos'},/what orbits/],['molecule',{},/molecule/],['surface',{fn:'x*y'},/surface/],
  ['bars',{bars:'June = 40'},/2–12 bars/],['bars',{bars:'June 40\nJuly = 85'},/line 1.*name = value/],['bars',{bars:'A = 0\nB = 0'},/above 0/],['bars',{bars:'A = -3\nB = 2'},/line 1/],
  ['bars',{bars:Array.from({length:13},(_,i)=>'B'+i+' = 1').join('\n')},/2–12/],['bars',{bars:'A = 1\nB = 2',unit:'kilograms per m2'},/unit/],
  ['bars',{bars:'An extremely long bar name here = 1\nB = 2'},/longer than 24/],['bars',{bars:'<b> = 1\nB = 2'},/not allowed/],
  ['network',{links:''},/at least one link/],['network',{links:'Sun Plants'},/A - B/],['network',{links:'Sun - sun'},/two different/],['network',{links:'Sun - Plants\nPlants - Sun'},/already there/],
  ['network',{links:Array.from({length:17},(_,i)=>'Hub - N'+i).join('\n')},/16 different/]])
  assert.throws(()=>pickerScene3d(k,f),re,k+' '+JSON.stringify(f));
});

test('placement: at and stays-until are sentences of the script, in order',()=>{
 const v=pickerVisual({kind:'orbit',fields:fields.orbit,at:S[1],through:S[3],script});assert.equal(v.at,S[1]);assert.equal(v.through,S[3]);
 assert.equal(pickerVisual({kind:'orbit',fields:fields.orbit,at:S[1],through:S[1],script}).through,undefined,'the same sentence = only this sentence');
 assert.equal(pickerVisual({kind:'orbit',fields:fields.orbit,at:S[1],through:'',script}).through,undefined);
 assert.throws(()=>pickerVisual({kind:'orbit',fields:fields.orbit,at:'Not in the script.',script}),/sentence where/);
 assert.throws(()=>pickerVisual({kind:'orbit',fields:fields.orbit,at:S[3],through:S[1],script}),/later sentence/);
 assert.throws(()=>pickerVisual({kind:'orbit',fields:fields.orbit,at:S[1],through:'Nope.',script}),/stays until/);
 assert.throws(()=>pickerVisual({kind:'orbit',fields:fields.orbit,at:S[1],script:''}),/script first/);
});

test('the Visuals list: add, list in plain words, remove; a broken box is never overwritten',()=>{
 const chart={at:S[0],composition:{version:'compose-v2',items:[]}};
 let t=addVisual(JSON.stringify([chart]),pickerVisual({kind:'molecule',fields:fields.molecule,at:S[4],script}));
 t=addVisual(t,pickerVisual({kind:'bars',fields:fields.bars,at:S[1],through:S[2],script}));
 assert.deepEqual(listVisuals(t).map(x=>x.summary),['Chart, equation or picture · at "Why does the Moon change its shape?"','Molecule: Water · H2O · at "Water molecules bend at about one hundred and f…"','3D bars: 3 bars · at "The Moon circles the Earth about once a month." until "Sunlight always lights half of it."']);
 assert.deepEqual(JSON.parse(removeVisual(t,0)).map(x=>x.scene3d.kind),['molecule','bars']);assert.equal(removeVisual(addVisual('',chart),0),'');
 for(const box of ['{bad','{"a":1}'])assert.throws(()=>addVisual(box,chart),/fix or clear it first/);
 assert.throws(()=>removeVisual(t,7),/No such/);assert.deepEqual(listVisuals('{bad'),[]);
 assert.throws(()=>addVisual(JSON.stringify(Array(24).fill(chart)),chart),/24/);
});

test('one visual per shot: shared sentences are refused in the picker, warned in the form, refused by the request',()=>{
 const clean=S.join('\n'),orbit=pickerVisual({kind:'orbit',fields:fields.orbit,at:S[1],through:S[3],script:clean});
 const one=addVisual('',orbit,clean),bars=pickerVisual({kind:'bars',fields:fields.bars,at:S[2],script:clean});
 assert.throws(()=>addVisual(one,bars,clean),/Visual 1 already shows at these sentences/);
 assert.doesNotThrow(()=>addVisual(one,pickerVisual({kind:'bars',fields:fields.bars,at:S[4],script:clean}),clean),'the next free sentence is fine');
 assert.doesNotThrow(()=>addVisual(one,pickerVisual({kind:'bars',fields:fields.bars,at:S[0],script:clean}),clean),'an earlier free sentence is fine');
 // a box written by hand with a clash: warned with a fix, and refused by the request
 const both=addVisual(one,bars),form={id:'film-o',topic:'Moon',script:clean,seconds:30,cast:'narrator',voice:'af_heart',backend:'cinematic',profile:'polished',content:'explainer-v1',visuals:both};
 const p=formProblems(form);assert.equal(p.length,1);assert.match(p[0].message,/Visuals 1 and 2 share the sentence "Sunlight always lights half of it\."/);
 assert.deepEqual(formProblems({...form,...p[0].fixes[0].set}),[]);assert.equal(JSON.parse(p[0].fixes[0].set.visuals).length,1);
 assert.throws(()=>directorRequest(form),/share the sentence.*remove visual 2/);
 // too long for one shot
 const long=Array.from({length:10},(_,i)=>'Sentence number '+(i+1)+' is here.').join('\n'),L=scriptSentences(long);
 assert.throws(()=>addVisual('',pickerVisual({kind:'orbit',fields:fields.orbit,at:L[0],through:L[8],script:long}),long),/9 sentences; at most 8/);
 assert.doesNotThrow(()=>addVisual('',pickerVisual({kind:'orbit',fields:fields.orbit,at:L[0],through:L[7],script:long}),long));
});

test('end to end: a picked visual of every kind is accepted by the form and the Director and lands in a shot',async()=>{
 const clean=S.join('\n');
 for(const k of SCI3D_KINDS){
  const visuals=addVisual('',pickerVisual({kind:k,fields:fields[k],at:S[1],through:S[2],script:clean}));
  const form={id:'film-p',topic:'Why does the Moon change its shape?',script:clean,seconds:30,cast:'narrator',voice:'af_heart',backend:'cinematic',profile:'polished',content:'explainer-v1',visuals};
  assert.deepEqual(formProblems(form),[],k);
  const q=request(directorRequest(form)),r=await direct(q),p=r.project??r;
  assert.ok(p.shots.some(s=>s.scene3d?.kind===k),k+': a shot carries the 3D visual');
 }
});

test('the page: the picker section shows for GPU Cinematic in both views and writes into the Visuals box',()=>{
 const html=readFileSync(new URL('../studio/index.html',import.meta.url),'utf8'),app=readFileSync(new URL('../studio/app.js',import.meta.url),'utf8');
 assert.match(html,/<fieldset class="group cinematic-only" id="picker3d">/,'not Advanced-only');
 for(const id of ['visual3dList','pickKind','pickAt','pickThrough','pickFields','pickAdd'])assert.match(html,new RegExp('id="'+id+'"'),id);
 assert.match(app,/\$\('directVisuals'\)\.value=addVisual\(\$\('directVisuals'\)\.value,v,\$\('script'\)\.value\)/,'adds are checked against the script (one visual per shot)');
 assert.match(app,/\$\('pickAt'\)\.onchange=pickSentences/,'Stays until follows Appears at');
 // repair found in the click-through: the Studio preview must use the film's profile, as the native render does
 assert.match(app,/state\.three=createThreeBackend\(threeOptions\(p\.scene\)\)/);assert.doesNotMatch(app,/createThreeBackend\(\)/);
 assert.match(app,/pickSentences\(\);visualList\(\);showProblems\(\);\}/,'sentences and the list follow the script');
});
