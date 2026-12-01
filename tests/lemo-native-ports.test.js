import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {terms,traceAt,chainAt,cameraAt} from '../src/visual/lemo-ports/oscilloscope-math.js';
import {cityFrameRequests,validateCityBank} from '../src/visual/lemo-ports/city-symphony.js';
const reference=JSON.parse(readFileSync(new URL('./fixtures/lemo-math-reference.json',import.meta.url)));
const near=(a,b,tolerance=1e-7)=>{assert.ok(Math.abs(a-b)<tolerance,`${a} differs from source ${b}`);};
test('native Fourier model matches authoritative source samples, chain tips, late gates and frozen signal',()=>{
 const T=reference.timeline,rows=terms(T);assert.equal(rows.length,400);assert.equal(rows.at(-1)[0],799);
 for(const p of reference.points){const c=chainAt(rows,T,p.t);assert.equal(c.radii.length,p.count);c.points.at(-1).forEach((v,i)=>near(v,p.tip[i]));reference.samples.forEach((s,i)=>near(traceAt(rows,T,s,p.t),p.trace[i]));}
});
test('native camera follows source match cut, dive and pullback rather than an invented generic pan',()=>{
 const T=reference.timeline,rows=terms(T);for(const p of reference.points)cameraAt(rows,T,p.t).forEach((v,i)=>near(v,p.camera[i],.0001));
});
test('City exact frame addressing covers split, grid, two-frame flicker and reverse flash',()=>{
 const data={clips:{a:{n:30},b:{n:30}},shots:[{id:'a',kind:'clip',t0:0,t1:1},{id:'split',kind:'split',t0:1,t1:2,left:'a',right:'b'},{id:'grid',kind:'grid',t0:2,t1:3},{id:'flicker',kind:'flicker',t0:3,t1:4,a:'a',b:'b'},{id:'flash',kind:'flash',t0:4,t1:4.2},{id:'black',kind:'black',t0:4.2,t1:5}],grid:[[2,2,1,['a','b']]],flashSources:['a'],flashLengths:[6]};
 assert.deepEqual(cityFrameRequests(data,.999).items,[{kind:'clip',id:'a',frame:29}]);assert.equal(cityFrameRequests(data,1).shot.kind,'split');assert.deepEqual(cityFrameRequests(data,2.1).items.map(x=>x.id),['a','b']);assert.equal(cityFrameRequests(data,3.01).items[0].id,'a');assert.equal(cityFrameRequests(data,3.08).items[0].id,'b');assert.equal(cityFrameRequests(data,4.1).shot.id,'a');assert.deepEqual(cityFrameRequests(data,4.3).items,[]);
});
test('City local bank refuses partial clips, missing photographs, executable URLs and traversal',()=>{
 const prefix='styles/city-symphony/demo/',data={clips:{a:{n:2}},shots:[{kind:'photo',names:['p1']}]},good={version:1,clips:{a:[prefix+'frames/a/0.jpg',prefix+'frames/a/1.jpg']},photos:{p1:prefix+'photos/p1.jpg',lg380:prefix+'photos/page.jpg'}};
 assert.equal(validateCityBank(good,data).length,4);
 for(const mutate of [b=>b.clips.a.pop(),b=>delete b.photos.p1,b=>b.clips.a[0]='https://example.org/a.jpg',b=>b.clips.a[0]=prefix+'../secret.jpg',b=>b.clips.a[0]=prefix+'script.js']){const b=structuredClone(good);mutate(b);assert.throws(()=>validateCityBank(b,data));}
});
