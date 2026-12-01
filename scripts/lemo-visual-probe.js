// Browser-only compatibility probe, deliberately outside AetherFilm and its profile/default contracts.
import * as THREE from 'three';
import {ss,mulberry,monotone} from '/lemo/core/lib.js';
import {makePost} from '/lemo/core/three/post.js';
import {makePost as makeCrt} from '/lemo/core/post/crt.js';

const width=640,height=360;
const labels=['Canvas helpers','Three.js 0.180 baseline','LEMO depth of field + bloom','LEMO depth of field + GTAO','LEMO CRT'];
const canvases=labels.map(label=>{
 const section=document.createElement('section'),title=document.createElement('div'),canvas=document.createElement('canvas');
 title.textContent=label;canvas.width=width;canvas.height=height;section.append(title,canvas);document.body.append(section);return canvas;
});
const picture=document.createElement('canvas');picture.width=width;picture.height=height;
const crt=makeCrt(canvases[4]);
const scenes=canvases.slice(1,4).map((canvas,i)=>{
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(width,height);
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{throw Error('Shader compilation failed: '+gl.getProgramInfoLog(program)+' '+gl.getShaderInfoLog(vertex)+' '+gl.getShaderInfoLog(fragment));};
 const scene=new THREE.Scene();scene.background=new THREE.Color('#142331');
 const camera=new THREE.PerspectiveCamera(42,width/height,.1,40);camera.position.set(0,1.3,6);camera.lookAt(0,.1,0);
 scene.add(new THREE.HemisphereLight('#e5f7ff','#333028',2));
 const light=new THREE.DirectionalLight('#fff0df',4);light.position.set(3,5,4);scene.add(light);
 const group=new THREE.Group();scene.add(group);
 for(let j=0;j<7;j++){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(.8,.8,.8),new THREE.MeshStandardMaterial({color:['#38c8b3','#e6ac58','#6f99df'][j%3],roughness:.35,metalness:.1}));
  mesh.position.set((j%3-1)*1.3,Math.floor(j/3)*.65-.5,-Math.floor(j/3)*1.8);group.add(mesh);
 }
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshStandardMaterial({color:'#59727a',roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-1;scene.add(floor);
 const post=i?makePost(renderer,scene,camera,width,height,{ao:i===2,ssaa:1}):null;
 if(post){post.dof.focus=6;post.dof.aper=24;post.dof.maxCoc=12;post.bloom.strength=.15;}
 return {renderer,scene,camera,group,post};
});
function variedPixels(canvas,gl){
 const bytes=new Uint8Array(width*height*4);
 if(gl)gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
 else bytes.set(canvas.getContext('2d').getImageData(0,0,width,height).data);
 let lo=255,hi=0,nonzero=0,hash=2166136261;
 for(let i=0;i<bytes.length;i++){hash=Math.imul(hash^bytes[i],16777619);if(i%4===0){lo=Math.min(lo,bytes[i]);hi=Math.max(hi,bytes[i]);if(bytes[i]+bytes[i+1]+bytes[i+2]>12)nonzero++;}}
 if(hi-lo<24||nonzero<width*height*.25)throw Error('Blank or uniform compatibility frame');
 return {minRed:lo,maxRed:hi,nonzeroPixels:nonzero,pixelFingerprint:(hash>>>0).toString(16)};
}
window.probe=frame=>{
 if(!Number.isSafeInteger(frame)||frame<0||frame>90)throw Error('Invalid probe frame');
 const t=frame/30,rng=mulberry(83),ctx=picture.getContext('2d');
 ctx.fillStyle='#132937';ctx.fillRect(0,0,width,height);
 const curve=monotone([[0,.1],[.5,.4],[1,.9]]);
 for(let i=0;i<20;i++){
  ctx.fillStyle=['#e6ac58','#38c8b3','#e9f2f7'][i%3];ctx.beginPath();
  ctx.arc(30+rng()*580,30+rng()*300,8+curve(ss((Math.sin(t+i)+1)/2))*18,0,Math.PI*2);ctx.fill();
 }
 ctx.fillStyle='#f4f4ed';ctx.font='bold 30px sans-serif';ctx.fillText('AetherMotion + LEMO',32,65);
 canvases[0].getContext('2d').drawImage(picture,0,0);crt.render(picture,null,frame,null,{track:0,flick:0});
 const reports=[variedPixels(canvases[0])];
 for(const {renderer,scene,camera,group,post} of scenes){
  group.rotation.y=Math.sin(t)*.12;
  if(post)post.composer.render(0);else renderer.render(scene,camera);
  const gl=renderer.getContext();if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Three.js WebGL error');
  reports.push(variedPixels(renderer.domElement,gl));
 }
 if(crt.gl.isContextLost()||crt.gl.getError()!==crt.gl.NO_ERROR)throw Error('CRT WebGL error');
 reports.push(variedPixels(canvases[4],crt.gl));
 const gl=scenes[0].renderer.getContext(),extension=gl.getExtension('WEBGL_debug_renderer_info');
 return {frame,three:THREE.REVISION,renderer:extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),labels,reports};
};
window.ready=true;
window.capture=()=>{
 const sheet=document.createElement('canvas');sheet.width=width*2;sheet.height=(height+36)*3;
 const ctx=sheet.getContext('2d');ctx.fillStyle='#0a141c';ctx.fillRect(0,0,sheet.width,sheet.height);
 ctx.font='18px sans-serif';ctx.fillStyle='#ffffff';
 canvases.forEach((canvas,i)=>{const x=(i%2)*width,y=Math.floor(i/2)*(height+36);ctx.fillText(labels[i],x+10,y+25);ctx.drawImage(canvas,x,y+36);});
 return sheet.toDataURL('image/png').split(',')[1];
};
