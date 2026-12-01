import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStudio} from '../scripts/studio-server.mjs';
import {ROOT} from '../scripts/lemo-dependency.mjs';
test('Studio serves all native Memphis component imports and refuses neighbouring private files',async()=>{
 const dataDir=await mkdtemp(join(tmpdir(),'lemo-studio-')),s=await createStudio({root:ROOT,dataDir}),origin=await s.listen(0);
 try{
  for(const name of ['animation','camera','constants','geometry','index','materials','people','post','world'])assert.equal((await fetch(origin+'/src/visual/lemo-memphis/'+name+'.js')).status,200,name);
  for(const file of ['PROVENANCE.json','LICENSE.txt','other.js','../lemo-scenes-lock.json'])assert.equal((await fetch(origin+'/src/visual/lemo-memphis/'+file)).status,404,file);
  const examples=await (await fetch(origin+'/api/examples')).json();assert.ok(examples.examples.includes('lemo02-memphis-native.json'));
 }finally{await s.close();await rm(dataDir,{recursive:true,force:true});}
});
