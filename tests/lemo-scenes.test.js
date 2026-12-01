import test from 'node:test';
import assert from 'node:assert/strict';
import {readSceneLock,validateSceneLock} from '../scripts/lemo-scenes.mjs';
import {readFileSync} from 'node:fs';
test('all 99 source scenes share the core pin and contain bounded source and committed assets',()=>{
 const lock=readSceneLock();assert.equal(lock.styles.length,99);assert.equal(lock.files.length,2675);assert.equal(lock.assets.length,36);
 assert.ok(lock.files.every(f=>!f.path.includes('node_modules')));assert.ok(lock.assets.every(f=>!f.path.includes('/music/')));
});
test('durable catalogue distinguishes native support, limited themes and unported source for all 99 scenes',()=>{
 const c=JSON.parse(readFileSync(new URL('../docs/integrations/LEMO_SCENES.json',import.meta.url),'utf8')),lock=readSceneLock();
 assert.equal(c.commit,lock.commit);assert.deepEqual(c.styles.map(s=>s.id),lock.styles);assert.equal(c.styles.filter(s=>s.native==='cinematic-v1').length,1);assert.equal(c.styles.filter(s=>s.native==='theme-only').length,1);
 assert.ok(c.styles.every(s=>Array.isArray(s.sourceProbe?.missing)&&s.nextAction));assert.equal(c.styles.filter(s=>s.pictureLanguage==='python').length,2);
});
test('scene source boundary rejects executable substitutions, traversal, pin drift and oversize inputs',()=>{
 for(const change of [l=>l.commit='0'.repeat(40),l=>l.styles.push(l.styles[0]),l=>l.files[0].path='../main.js',l=>l.files[0].path='C:/bad.js',l=>l.files[0].path='styles/unknown/demo/main.js',l=>l.files[0].bytes=Infinity,l=>l.files[0].bytes=9*1024*1024,l=>l.files[0].gitBlob='invalid',l=>l.files.push(l.files[0])]){
  const lock=structuredClone(readSceneLock());change(lock);assert.throws(()=>validateSceneLock(lock));
 }
});
