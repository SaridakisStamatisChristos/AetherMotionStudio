// Reusable scene provider; the caller owns the renderer and production/timeline/audio contracts.
import * as THREE from 'three';
import {createMemphisMaterials} from './materials.js';
import {createMemphisWorld} from './world.js';
import {createMemphisAnimation} from './animation.js';
import {applyMemphisCamera,sampleMemphisCamera} from './camera.js';
import {createMemphisLighting,createMemphisPost} from './post.js';
export {sampleMemphisCamera};
export function createMemphisScene(){
 const materials=createMemphisMaterials(),world=createMemphisWorld(materials),animation=createMemphisAnimation(world);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1920/1080,.5,1500),lighting=createMemphisLighting(),passes=new Set();
 scene.background=new THREE.Color(world.background);scene.add(world.group,lighting.sun,lighting.target);
 let disposed=false;
 const alive=()=>{if(disposed)throw Error('Memphis scene has been disposed');};
 return {scene,camera,world,materials,animation,
  sample(t){alive();animation.sample(t);applyMemphisCamera(camera,t);lighting.fit();return sampleMemphisCamera(t);},
  createPost(renderer){alive();const pass=createMemphisPost(renderer,scene,camera);passes.add(pass);return pass;},
  dispose(){if(disposed)return;for(const pass of passes)pass.dispose();passes.clear();world.dispose();lighting.dispose();scene.clear();disposed=true;}
 };
}
