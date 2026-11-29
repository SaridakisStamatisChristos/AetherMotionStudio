// aids-v2 (owner 2026-11-29, after the 3D printer showcase: "the upper captions maybe cut them"; FIX-NR: "we dont need
// extra caption box at all"): with captions on screen, a visual aid never repeats a spoken sentence. Real aids (flows,
// lists, numbers, the opening title) stay; typography films keep their large text (it is the picture there).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {direct} from '../src/director/index.js';
import {repeatsNarration} from '../src/director/aids.js';
import {validateProject} from '../src/core/timeline.js';

const load=n=>JSON.parse(readFileSync(new URL('../examples/'+n+'.request.json',import.meta.url),'utf8'));
const card=(t)=>({items:[{id:'card',type:'card',box:[0,0,1,1],body:t}]});

test('repeatsNarration: word-for-word quotes of 4+ words, ignoring case and punctuation',()=>{
 const n=['First, a computer slices the design into hundreds of flat layers.','The printer heats a plastic thread.'];
 assert.equal(repeatsNarration(card('First, a computer slices the design into hundreds of flat layers.'),n),true);
 assert.equal(repeatsNarration(card('the printer heats a PLASTIC thread'),n),true,'case and punctuation ignored');
 // negatives: short labels, paraphrases and words that only overlap are not repeats
 assert.equal(repeatsNarration(card('Flat layers'),n),false,'under 4 words');
 assert.equal(repeatsNarration(card('A computer cuts the model into layers'),n),false,'paraphrase');
 assert.equal(repeatsNarration(card('slices the design into hundreds of tiny dots'),n),false,'not word for word');
 assert.equal(repeatsNarration({items:[{id:'a',type:'arrow',from:'x',to:'y'}]},n),false);
});

test('mixed and explainer films never show a repeated sentence; real aids stay; typography keeps its text',async()=>{
 for(const n of ['gpu12-printer','dual01-forest-mixed','dual01-forest-explainer','dual09-mixed','gpu12-tides']){
  const p=(await direct(load(n))).project;validateProject(p);
  for(const s of p.shots)if(s.composition)assert.equal(repeatsNarration(s.composition,s.narration),false,n+' '+s.id);
  // no generic outline role shown on its own
  for(const s of p.shots)if(s.composition)assert.ok(!s.composition.items.some(x=>/^(context|key idea|how it works|connections|implications|introduction)$/i.test(x.text??'')),n+' '+s.id);
 }
 const forest=(await direct(load('dual01-forest-mixed'))).project;
 assert.ok(forest.shots.some(s=>s.composition?.items.some(x=>x.type==='arrow')),'the flow stays');
 assert.ok(forest.shots.some(s=>s.composition?.items.filter(x=>x.type==='label').length>=3),'the list stays');
 assert.equal((await direct(load('gpu12-printer'))).project.shots[0].composition.items[0].type,'title','the opening title stays');
 const typo=(await direct(load('dual02-forest-typography'))).project;
 assert.ok(typo.shots.every(s=>s.composition),'typography: every shot keeps its text picture');
 assert.ok(typo.shots.some(s=>s.composition.items.some(x=>x.type==='kinetic')),'typography may quote (the text is the picture)');
});
