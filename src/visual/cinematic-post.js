// GPU-08 post-dof-v1 (Cinematic only, film.cinematic.post 'dof-v1'): real depth of field from the scene depth,
// drawn on the GPU with three's own EffectComposer (three/examples, part of the installed 'three' package; owner
// approval 2026-11-28 "Three's own post tools"). Every shot subject stays sharp: the in-focus band spans the view
// depth of all subjects in front of the camera, and only what lies behind or clearly in front of them softens.
// Parameters come from the frame's evaluated state only (frame-addressed, deterministic, bounded). Captions and
// overlays are drawn afterwards on the shared 2D path, so they are never blurred. GPU Standard never creates it.
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';

export const POST_MODES=Object.freeze(['dof-v1']);
// Blur radius = clamp((distance outside the band) * aperture, 0, maxBlur) in units of the frame width.
// margin: extra sharp depth around the subjects (world units, scaled by subject size); taps: samples per pixel.
export const DOF_V1=Object.freeze({aperture:.0016,maxBlur:.0075,margin:.55,minBand:.6,taps:32});

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
// The in-focus band for one frame: {near, far, aperture, maxBlur} (view depth along the camera axis).
export function dofParams(state,P=DOF_V1){
 const c=state?.camera;if(!c||!finite(c.position)||!finite(c.target))throw Error('dofParams: camera position and target required');
 const f=sub(c.target,c.position),len=Math.hypot(...f);if(!(len>1e-6))throw Error('dofParams: camera target equals position');
 const fw=f.map(v=>v/len);let near=len,far=len;
 for(const a of state.assets??[]){const o=a?.pose?.origin;if(!finite(o))continue;const k=Number.isFinite(a.pose.scale)?Math.max(.2,Math.min(4,a.pose.scale)):1;
  // a subject's body spans about one scale unit up from its origin; take its centre depth with a scaled margin
  const d=dot(sub([o[0],o[1]+.9*k,o[2]],c.position),fw);if(d<=.05)continue;near=Math.min(near,d-P.margin*k);far=Math.max(far,d+P.margin*k);}
 // GPU-09: a 3D science visual is a subject too (its bounding sphere stays sharp)
 const b=state.scene3dBounds;if(b&&finite(b.center)&&Number.isFinite(b.radius)){const d=dot(sub(b.center,c.position),fw);if(d>.05){near=Math.min(near,d-b.radius);far=Math.max(far,d+b.radius);}}
 near=Math.max(.05,Math.min(near,len-P.minBand/2));far=Math.max(far,len+P.minBand/2);
 return {near,far,aperture:P.aperture,maxBlur:P.maxBlur};
}

// Depth-aware gather on a golden-angle disc. Each tap is weighted by its own blur size, so a sharp subject never
// bleeds a halo onto the soft background behind it; the centre tap always counts.
export function dofShader(taps=DOF_V1.taps){
 if(!Number.isInteger(taps)||taps<8||taps>64)throw Error('dofShader: taps 8..64');
 return {name:'AetherDofV1',
  uniforms:{tDiffuse:{value:null},tDepth:{value:null},cameraNear:{value:.1},cameraFar:{value:60},focusNear:{value:1},focusFar:{value:2},aperture:{value:DOF_V1.aperture},maxBlur:{value:DOF_V1.maxBlur},aspect:{value:9/16}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:['#include <packing>','varying vec2 vUv;uniform sampler2D tDiffuse;uniform sampler2D tDepth;',
   'uniform float cameraNear;uniform float cameraFar;uniform float focusNear;uniform float focusFar;uniform float aperture;uniform float maxBlur;uniform float aspect;',
   'float viewDepth(vec2 p){float z=unpackRGBAToDepth(texture2D(tDepth,p));return -perspectiveDepthToViewZ(z,cameraNear,cameraFar);}',
   'float coc(float d){float o=d>focusFar?d-focusFar:(d<focusNear?focusNear-d:0.0);return clamp(o*aperture,0.0,maxBlur);}',
   'void main(){float c0=coc(viewDepth(vUv));vec4 base=texture2D(tDiffuse,vUv);if(c0<=0.00002){gl_FragColor=base;return;}',
   ' vec4 sum=base;float wsum=1.0;',
   ' for(int i=1;i<'+taps+';i++){float fi=float(i);float r=sqrt(fi/'+taps+'.0)*c0;float a=fi*2.39996323;',
   '  vec2 q=vUv+vec2(cos(a),sin(a)*aspect)*r;float cq=coc(viewDepth(q));float w=clamp(cq/max(r,0.00001),0.0,1.0);',
   '  sum+=texture2D(tDiffuse,q)*w;wsum+=w;}',
   ' gl_FragColor=sum/wsum;}'].join('\n')};
}

// GPU-08 post-ao-v1 (film.cinematic.occlusion 'gtao-v1'; owner 2026-11-28 "Try it now", the contact shadows and
// ambient occlusion GPU-02 deferred): three's GTAOPass, soft darkening where things touch the floor and in corners.
// Its noise and sample patterns are fixed (no randomness); the shadow map is not re-rendered for its normal pass.
export const OCCLUSION_MODES=Object.freeze(['gtao-v1']);
export const GTAO_V1=Object.freeze({radius:.3,distanceExponent:1,thickness:1,scale:1,samples:16,blendIntensity:.85,denoiseRadius:14,denoiseSamples:24});
class SteadyGTAOPass extends GTAOPass{render(r,w,rb){const au=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;try{super.render(r,w,rb);}finally{r.shadowMap.autoUpdate=au;}}}

// The composer for one Three backend ({dof, ao} select the effects; at least one). render(state,W,H) draws the frame
// through it; dispose() frees every target.
export function createPostPipeline(THREE,renderer,scene,camera,{dof=false,ao=false}={},P=DOF_V1,A=GTAO_V1){
 if(!dof&&!ao)throw Error('createPostPipeline: no effect selected');
 const target=new THREE.WebGLRenderTarget(16,16,{type:THREE.HalfFloatType,samples:4});
 const composer=new EffectComposer(renderer,target);composer.setPixelRatio(1);
 composer.addPass(new RenderPass(scene,camera));
 let gtao=null;if(ao){gtao=new SteadyGTAOPass(scene,camera,16,16,undefined,{radius:A.radius,distanceExponent:A.distanceExponent,thickness:A.thickness,scale:A.scale,samples:A.samples},{radius:A.denoiseRadius,samples:A.denoiseSamples});gtao.blendIntensity=A.blendIntensity;composer.addPass(gtao);}
 const d=dof?dofStage(THREE,renderer,scene,camera,composer,P):null;
 composer.addPass(new OutputPass());
 let w=0,h=0;
 function render(state,W,H){
  if(W!==w||H!==h){composer.setSize(W,H);w=W;h=H;}
  d?.update(state,W,H);composer.render();
 }
 function dispose(){composer.dispose();target.dispose();gtao?.dispose();d?.dispose();}
 return {render,dispose,depthOfField:!!dof,occlusion:!!ao};
}
function dofStage(THREE,renderer,scene,camera,composer,P){
 const depthTarget=new THREE.WebGLRenderTarget(16,16,{type:THREE.UnsignedByteType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
 const depthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,blending:THREE.NoBlending});
 const dof=new ShaderPass(dofShader(P.taps));
 // The depth image is drawn just before the blur pass, without the background colour (it would read as depth)
 // and without re-rendering the shadow map.
 const depthPass={enabled:true,needsSwap:false,clear:false,renderToScreen:false,setSize(w,h){depthTarget.setSize(w,h);},dispose(){},
  render(r){const bg=scene.background,ov=scene.overrideMaterial,au=r.shadowMap.autoUpdate,cc=r.getClearColor(new THREE.Color()),ca=r.getClearAlpha();
   scene.background=null;scene.overrideMaterial=depthMaterial;r.shadowMap.autoUpdate=false;r.setClearColor(0xffffff,1);r.setRenderTarget(depthTarget);r.clear();r.render(scene,camera);
   scene.background=bg;scene.overrideMaterial=ov;r.shadowMap.autoUpdate=au;r.setClearColor(cc,ca);}};
 composer.addPass(depthPass);composer.addPass(dof);
 function update(state,W,H){
  const p=dofParams(state,P),u=dof.uniforms;
  u.tDepth.value=depthTarget.texture;u.cameraNear.value=camera.near;u.cameraFar.value=camera.far;u.focusNear.value=p.near;u.focusFar.value=p.far;u.aperture.value=p.aperture;u.maxBlur.value=p.maxBlur;u.aspect.value=W/H;
 }
 function dispose(){depthTarget.dispose();depthMaterial.dispose();dof.dispose?.();}
 return {update,dispose};
}
