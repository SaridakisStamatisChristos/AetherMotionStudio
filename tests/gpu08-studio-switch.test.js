// GPU-08 Studio switch (owner 2026-11-28: "keep it but make it clickable on ui . choose if yes or no . but in advanced .
// in simple it can be off by default"): GPU Cinematic in the backend list; Soft contact shadows (ambient occlusion,
// gtao-v1) as a yes/no switch in the Advanced view, off by default; the Simple view never sends it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STUDIO_BACKENDS,STUDIO_DEFAULTS,directorRequest} from '../src/studio/director-form.js';
import {SETTINGS_DEFAULTS,checkedSettings,readSettings,writeSettings} from '../src/studio/settings.js';
import {rendererLine} from '../src/studio/finished.js';
import {request} from '../src/director/schema.js';
import {CINEMATIC_DEFAULTS,requiredCapabilities} from '../src/core/render-profiles.js';
const form=x=>({id:'film-test',topic:'How do we learn best?',seconds:60,cast:'interview',backend:'three',profile:'polished',...x});

test('backends: Standard (default), Cinematic, Classic; Cinematic = three + cinematic-v1 with the Director defaults',()=>{
 assert.deepEqual(Object.keys(STUDIO_BACKENDS),['three','cinematic','cpu']);assert.equal(STUDIO_DEFAULTS.backend,'three');
 const std=directorRequest(form({}));assert.equal(std.renderProfile,undefined);assert.equal(std.cinematic,undefined);
 const cin=directorRequest(form({backend:'cinematic'}));assert.equal(cin.backend,'three');assert.equal(cin.renderProfile,'cinematic-v1');assert.equal(cin.cinematic,undefined);
 assert.deepEqual(request(cin).cinematic,{...CINEMATIC_DEFAULTS},'the server fills the Cinematic defaults (depth of field)');
 assert.equal(directorRequest(form({backend:'cpu'})).backend,'cpu');
 for(const bad of ['gpu','Cinematic','',null])assert.throws(()=>directorRequest(form({backend:bad})),/Unknown backend/);
});

test('Soft contact shadows: off by default; on adds gtao-v1 to Cinematic only; refused elsewhere with the fix',()=>{
 assert.equal(STUDIO_DEFAULTS.softShadows,false);assert.equal(SETTINGS_DEFAULTS.softShadows,false);
 const off=directorRequest(form({backend:'cinematic',softShadows:false}));assert.equal(off.cinematic,undefined);
 const on=request(directorRequest(form({backend:'cinematic',softShadows:true})));
 assert.deepEqual(on.cinematic,{...CINEMATIC_DEFAULTS,occlusion:'gtao-v1'});assert.ok(requiredCapabilities(on).includes('post-ao-v1'));
 for(const backend of ['three','cpu'])assert.throws(()=>directorRequest(form({backend,softShadows:true})),/Soft contact shadows need the backend "GPU Cinematic/);
 for(const bad of [1,'yes',null])assert.throws(()=>directorRequest(form({backend:'cinematic',softShadows:bad})),/on or off/);
});

test('settings: Cinematic and the switch are remembered; junk falls back field by field',()=>{
 const s=checkedSettings({backend:'cinematic',softShadows:true});assert.equal(s.backend,'cinematic');assert.equal(s.softShadows,true);
 assert.deepEqual(readSettings(writeSettings(s)),s);
 const junk=checkedSettings({backend:'ultra',softShadows:'yes'});assert.equal(junk.backend,'three');assert.equal(junk.softShadows,false);
});

test('page: the switch sits in the Advanced view, shows only for Cinematic, and Simple always sends off',()=>{
 const html=readFileSync(new URL('../studio/index.html',import.meta.url),'utf8');
 assert.match(html,/<option value="cinematic">GPU Cinematic/);
 assert.match(html,/<label class="check adv cinematic-only"[^>]*><input id="directSoftShadows" type="checkbox"> Soft contact shadows<\/label>/);
 assert.doesNotMatch(html,/id="directSoftShadows" type="checkbox" checked/,'unticked by default');
 const app=readFileSync(new URL('../studio/app.js',import.meta.url),'utf8');
 assert.match(app,/function softShadows\(\)\{return !document\.body\.classList\.contains\('simple'\)&&\$\('directBackend'\)\.value==='cinematic'&&\$\('directSoftShadows'\)\.checked;\}/);
 assert.match(app,/softShadows:softShadows\(\)/);
 assert.equal(rendererLine({backend:'three',gl:'vulkan',renderProfile:'cinematic-v1',adapter:{renderer:'X'}}),'rendered with GPU Cinematic, Three.js (WebGL, GL route vulkan, adapter X)');
});
