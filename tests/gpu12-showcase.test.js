// GPU-12 step 1 (owner 2026-11-29: "I draft, you approve" → scripts approved as written; landscape for the explainer and
// the product film; one ~3 min reliability film; Standard twins for the dialogue and the product film): the showcase
// requests stay valid, cover the four kinds the directive names, and plan offline without hand edits.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {direct} from '../src/director/index.js';
import {request} from '../src/director/schema.js';
import {validateProject} from '../src/core/timeline.js';
import {requiredCapabilities} from '../src/core/render-profiles.js';

const read=n=>JSON.parse(readFileSync(new URL('../examples/gpu12-'+n+'.request.json',import.meta.url),'utf8'));
const FILMS=['sunset','workshop','tides','printer','long'];

test('showcase requests: valid, GPU Cinematic, the four kinds of the directive and a long case',()=>{
 const q=Object.fromEntries(FILMS.map(n=>[n,request(read(n))]));
 for(const [n,x] of Object.entries(q)){assert.equal(x.renderProfile,'cinematic-v1',n);assert.equal(x.id,'gpu12-'+n);assert.equal(x.cinematic.shots,'variety-v1',n);}
 assert.ok(q.sunset.dialogue,'character dialogue');
 assert.equal(q.workshop.sets,'topic-v4');assert.equal(q.workshop.cinematic.lights,'night-v1','environment-led narrative');
 assert.ok(q.tides.visuals.every(v=>v.scene3d),'scientific explainer with 3D visuals');
 assert.equal(q.printer.content,'mixed-v1','product film');
 assert.ok(q.long.seconds>=180,'long reliability case');
 // landscape versions: the explainer and the product film (a content mode is required)
 for(const n of ['tides','printer'])assert.doesNotThrow(()=>request({...read(n),format:'landscape-v1'}),n);
});

test('showcase requests plan offline into valid Cinematic projects; twins only where Standard can draw them',async()=>{
 for(const n of FILMS){const p=(await direct(read(n))).project;validateProject(p);assert.ok(requiredCapabilities(p).includes('shot-variety-v1'),n);}
 // the explainer's 3D visuals are Cinematic only, so it has no GPU Standard twin (owner chose the product film instead)
 const {renderProfile,cinematic,...std}=read('tides');assert.throws(()=>request(std),/scene3d/);
 for(const n of ['sunset','printer']){const {renderProfile:_r,cinematic:_c,...s}=read(n);assert.doesNotThrow(()=>request(s),n);}
});
