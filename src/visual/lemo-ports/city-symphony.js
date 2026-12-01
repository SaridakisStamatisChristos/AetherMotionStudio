// Native composition of the authoritative shot list and local decoded footage.
// Image preparation/clip extraction is an asset stage, never a second film render.
export function validateCityBank(bank,data){
 const base='styles/city-symphony/demo/',paths=[];if(bank?.version!==1||!bank.clips||!bank.photos||Array.isArray(bank.clips)||Array.isArray(bank.photos))throw Error('Invalid City Symphony frame bank');
 for(const [id,clip] of Object.entries(data.clips)){const frames=bank.clips[id];if(!Array.isArray(frames)||frames.length!==clip.n||clip.n<1||clip.n>9000)throw Error('City frame count differs: '+id);paths.push(...frames);}
 const names=new Set(['lg380',...data.shots.filter(x=>x.kind==='photo').flatMap(x=>x.names)]);for(const id of names){if(typeof bank.photos[id]!=='string')throw Error('City photograph missing: '+id);paths.push(bank.photos[id]);}
 if(paths.length>12000||paths.some(p=>typeof p!=='string'||!p.startsWith(base)||!/^[-A-Za-z0-9_./]+\.(?:png|jpg|webp)$/.test(p)||p.split('/').some(s=>s==='..'||s==='.'||!s)))throw Error('Unsafe or unbounded City picture bank');return [...new Set(paths)];
}
export function cityFrameRequests(data,t){
 const shot=data.shots.find(x=>t>=x.t0&&t<x.t1)??data.shots.at(-1);const clip=(id,local)=>({kind:'clip',id,frame:Math.max(0,Math.min(data.clips[id].n-1,Math.floor(local*30)))});
 if(shot.kind==='clip')return {shot,items:[clip(shot.id,t-shot.t0)]};
 if(shot.kind==='photo')return {shot,items:[{kind:'photo',id:shot.names[Math.floor((t-shot.t0)*30/2)%shot.names.length]}]};
 if(shot.kind==='flicker')return {shot,items:[clip(Math.floor((t-shot.t0)*30/2)%2?shot.b:shot.a,(t-shot.t0)%.5)]};
 if(shot.kind==='split')return {shot,items:[clip(shot.left,t-shot.t0),clip(shot.right,t-shot.t0)]};
 if(shot.kind==='grid'){const stage=data.grid.filter(x=>x[0]<=t).at(-1);return {shot,grid:stage,items:stage[3].map(id=>clip(id,(t-stage[0])%1))};}
 if(shot.kind==='flash'){let frame=Math.floor((t-shot.t0)*30),i=0;while(i<data.flashLengths.length-1&&frame>=data.flashLengths[i])frame-=data.flashLengths[i++];const id=data.flashSources[i],original=data.shots.find(x=>x.id===id);return cityFrameRequests(data,(original.t0+original.t1)/2);}
 return {shot,items:shot.kind==='page'?[{kind:'photo',id:'lg380'}]:[]};
}
export default async function create(s){
 const data=await(await s.fetch('city/timeline.json')).json(),bank=await(await s.fetch('city/frames.json')).json();validateCityBank(bank,data);const c=s.document.createElement('canvas');c.width=1920;c.height=1080;s.document.body.append(c);const g=c.getContext('2d');let prepared=null;const images=new Map();
 s.window.prepare=async t=>{const state=cityFrameRequests(data,t),wanted=new Set();for(const item of state.items){const p=item.kind==='clip'?bank.clips[item.id]?.[item.frame]:bank.photos[item.id];if(!p)throw Error('Missing local City Symphony input: '+item.id+' '+(item.frame??''));wanted.add(p);if(!images.has(p)){const response=await s.fetch(p),blob=await response.blob(),im=await createImageBitmap(blob);images.set(p,im);}item.path=p;}for(const [p,im] of images)if(!wanted.has(p)){im.close();images.delete(p);}prepared={...state,t};};
 const cover=(im,x,y,w,h,scale=1,dx=0,dy=0)=>{const z=Math.max(w/im.width,h/im.height)*scale;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.drawImage(im,x+(w-im.width*z)/2+dx,y+(h-im.height*z)/2+dy,im.width*z,im.height*z);g.restore();};
 s.window.render=t=>{if(prepared?.t!==t)throw Error('City frame not prepared');const {shot,items,grid}=prepared;g.fillStyle='#050505';g.fillRect(0,0,1920,1080);const u=Math.max(0,Math.min(1,(t-shot.t0)/(shot.t1-shot.t0)));
  if(shot.kind==='grid'){const [,cols,rows]=grid;items.forEach((v,i)=>cover(images.get(v.path),i%cols*1920/cols,Math.floor(i/cols)*1080/rows,1920/cols-3,1080/rows-3));}
  else if(shot.kind==='split')items.forEach((v,i)=>cover(images.get(v.path),i*960,0,960,1080));
  else if(items.length){const im=images.get(items[0].path),motion=shot.motion??[...(shot.s??[1,1]),...(shot.drift??[0,0])],z=motion[0]+(motion[1]-motion[0])*u;if(shot.kind==='photo'||shot.kind==='page'){const page=shot.kind==='page',scale=page?1.06+.5*u:shot.id==='s01_orbit'?(t<.45?1+.5*(1-Math.pow(1-t/.45,3)):1.5+.6*Math.pow((t-.45)/3.55,2)):z,cw=Math.min(im.width,im.height*16/9)/scale,ch=cw*9/16,centre=page?[.5+.01*u,.78+.065*u]:shot.c,cx=Math.max(cw/2,Math.min(im.width-cw/2,centre[0]*im.width)),cy=Math.max(ch/2,Math.min(im.height-ch/2,centre[1]*im.height));g.drawImage(im,cx-cw/2,cy-ch/2,cw,ch,0,0,1920,1080);}else cover(im,0,0,1920,1080,z,motion[2]*u,motion[3]*u);}
  // Shared local Canvas grade, explicitly not the Python LUT/bloom renderer.
  g.globalCompositeOperation='soft-light';g.fillStyle='rgba(180,120,67,.12)';g.fillRect(0,0,1920,1080);g.globalCompositeOperation='source-over';g.fillStyle='#000';const bar=(1080-1920/1.85)/2;g.fillRect(0,0,1920,bar);g.fillRect(0,1080-bar,1920,bar);
 };s.window.dispose=()=>{for(const im of images.values())im.close();images.clear();};s.window.READY=true;return s.window;
}
