// GPU-09 sci3d-v1 drawing on the Three backend (Cinematic only): the primitives of scene3dAt (src/core/science3d.js)
// as real spheres, cylinders, rings, boxes and one vertex-coloured surface mesh, in their own group. Geometries are
// shared unit shapes scaled per mesh; materials are cached by colour and surface; the surface mesh is cached by key
// (bounded). Labels are not drawn here: they are drawn flat on the 2D path (src/visual/draw-graph.js), never blurred.
import {scene3dAt} from '../core/science3d.js';
export function createScienceLayer(THREE,scene){
 const group=new THREE.Group();group.visible=false;scene.add(group);
 const unit={sphere:new THREE.SphereGeometry(1,40,24),cylinder:new THREE.CylinderGeometry(1,1,1,20,1),box:new THREE.BoxGeometry(1,1,1)},rings=new Map(),meshes=new Map(),mats=new Map(),pool=[];
 const up=new THREE.Vector3(0,1,0),A=new THREE.Vector3(),B=new THREE.Vector3(),D=new THREE.Vector3();
 function material(color,surface){const k=color+'|'+surface;let m=mats.get(k);if(m)return m;
  m=surface==='emissive'?new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.4,roughness:.6}):new THREE.MeshPhysicalMaterial({color,roughness:surface==='glossy'?.28:.62,metalness:0,clearcoat:surface==='glossy'?.6:0,clearcoatRoughness:.3});
  mats.set(k,m);return m;}
 function ring(radius,tube){const k=Math.round(radius*1e4)+':'+Math.round(tube*1e5);let g=rings.get(k);if(g)return g;g=new THREE.TorusGeometry(radius,tube,8,160);if(rings.size>64){for(const x of rings.values())x.dispose();rings.clear();}rings.set(k,g);return g;}
 const surfaceMat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.5,side:THREE.DoubleSide});
 function surface(pr){let g=meshes.get(pr.key);if(g)return g;g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pr.positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(pr.colors,3));g.setIndex(pr.indices);g.computeVertexNormals();
  if(meshes.size>8){for(const x of meshes.values())x.dispose();meshes.clear();}meshes.set(pr.key,g);return g;}
 function update(spec,p){
  if(!spec){group.visible=false;return null;}
  const f=scene3dAt(spec,p);let i=0;
  for(const pr of f.prims){let m=pool[i++];if(!m){m=new THREE.Mesh();m.castShadow=true;m.receiveShadow=true;group.add(m);pool.push(m);}
   m.visible=true;m.rotation.set(0,0,0);m.scale.set(1,1,1);m.quaternion.identity();
   if(pr.type==='sphere'){m.geometry=unit.sphere;m.material=material(pr.color,pr.surface??'matte');m.position.set(...pr.c);m.scale.setScalar(pr.r);m.castShadow=pr.surface!=='emissive';}
   else if(pr.type==='box'){m.geometry=unit.box;m.material=material(pr.color,'matte');m.position.set(...pr.c);m.scale.set(...pr.size);m.castShadow=true;}
   else if(pr.type==='cylinder'){A.set(...pr.a);B.set(...pr.b);D.subVectors(B,A);const len=D.length();m.geometry=unit.cylinder;m.material=material(pr.color,'matte');m.position.addVectors(A,B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(up,D.normalize());m.scale.set(pr.r,len,pr.r);m.castShadow=true;}
   else if(pr.type==='ring'){m.geometry=ring(pr.radius,pr.tube);m.material=material(pr.color,'matte');m.position.set(...pr.c);m.rotation.set(Math.PI/2+pr.tilt,0,0);m.castShadow=false;}
   else if(pr.type==='mesh'){m.geometry=surface(pr);m.material=surfaceMat;m.position.set(0,0,0);m.castShadow=true;}
  }
  for(;i<pool.length;i++)pool[i].visible=false;group.visible=true;return f;
 }
 function dispose(){scene.remove(group);for(const g of Object.values(unit))g.dispose();for(const g of rings.values())g.dispose();for(const g of meshes.values())g.dispose();for(const m of mats.values())m.dispose();surfaceMat.dispose();}
 return {update,dispose};
}
