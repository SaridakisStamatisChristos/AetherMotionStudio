// GPU-09 sci3d-v1 (GPU Cinematic only; owner 2026-11-28 chose orbits, molecules, maths surfaces, 3D data and
// networks): 3D scientific and mathematical visuals inside the film's scene. A shot may carry
//   scene3d: {version:'sci3d-v1', kind:'orbit'|'molecule'|'surface'|'bars'|'network', …}
// Everything is data: presets come from the tables below (real periods, orbit radii, bond lengths and angles), maths
// surfaces from a fixed list of formulas (never code from a request), bars and networks from values the author gives.
// Where a picture is not to scale it says so in a note label. Pure, deterministic, frame-addressed by shot progress.
// scene3dAt(spec,p) returns {prims, labels, bounds}: primitives in world units (spheres, cylinders, rings, boxes, one
// surface mesh) drawn by src/visual/science3d-three.js, and labels with 3D anchors drawn flat on the 2D path.
const fail=(p,m)=>{throw Error(p+': '+m)};
export const SCI3D_VERSION='sci3d-v1';
export const SCI3D_KINDS=Object.freeze(['orbit','molecule','surface','bars','network']);
const TAU=Math.PI*2,DEG=Math.PI/180;
const smooth=u=>u<=0?0:u>=1?1:u*u*(3-2*u);

// Orbits. Periods in days (sidereal), semi-major axes in astronomical units (NASA planetary fact sheets).
export const ORBITS=Object.freeze({
 'earth-moon':Object.freeze({title:'The Moon orbits the Earth',note:'Sizes and distance not to scale',ref:'moon',
  center:{id:'earth',label:'Earth',color:'#3a7bd5',r:.34},
  bodies:[{id:'moon',label:'Moon · 27.3 days',period:27.32,a:1,color:'#c9c9c9',r:.11}]}),
 'inner-planets':Object.freeze({title:'The inner planets',note:'Orbit sizes to scale; planet sizes not to scale',ref:'earth',
  center:{id:'sun',label:'Sun',color:'#ffc24a',r:.09,glow:true},
  bodies:[{id:'mercury',label:'Mercury · 88 d',period:87.97,a:.387,color:'#a39a8f',r:.045},{id:'venus',label:'Venus · 225 d',period:224.70,a:.723,color:'#e3c27a',r:.07},
   {id:'earth',label:'Earth · 365 d',period:365.26,a:1,color:'#3a7bd5',r:.075},{id:'mars',label:'Mars · 687 d',period:686.98,a:1.524,color:'#c1440e',r:.055}]})});

// Molecules: bond lengths in ångström and bond angles from standard references (water 0.958 Å, 104.5°; carbon
// dioxide 1.16 Å, linear; methane 1.09 Å, 109.5°; ammonia 1.01 Å, 107.8°). CPK element colours.
export const ELEMENTS=Object.freeze({H:{color:'#f2f2f2',r:.25},C:{color:'#505050',r:.38},N:{color:'#3050f8',r:.36},O:{color:'#e8231c',r:.36}});
const tetra=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(v=>v.map(x=>x/Math.sqrt(3)));
const pyramid=(gammaDeg,n=3)=>{const s2=(1-Math.cos(gammaDeg*DEG))/1.5,a=Math.asin(Math.sqrt(s2));return Array.from({length:n},(_,k)=>{const az=k*TAU/n;return [Math.sin(a)*Math.cos(az),-Math.cos(a),Math.sin(a)*Math.sin(az)];});};
const bent=(deg)=>{const h=deg/2*DEG;return [[Math.sin(h),-Math.cos(h),0],[-Math.sin(h),-Math.cos(h),0]];};
export const MOLECULES=Object.freeze({
 water:Object.freeze({title:'Water · H2O',bond:.958,angle:104.5,center:'O',ligand:'H',dirs:bent(104.5),order:1,facts:['104.5°','0.96 Å']}),
 'carbon-dioxide':Object.freeze({title:'Carbon dioxide · CO2',bond:1.16,angle:180,center:'C',ligand:'O',dirs:[[1,0,0],[-1,0,0]],order:2,facts:['180°','1.16 Å']}),
 methane:Object.freeze({title:'Methane · CH4',bond:1.09,angle:109.5,center:'C',ligand:'H',dirs:tetra,order:1,facts:['109.5°','1.09 Å']}),
 ammonia:Object.freeze({title:'Ammonia · NH3',bond:1.01,angle:107.8,center:'N',ligand:'H',dirs:pyramid(107.8),order:1,facts:['107.8°','1.01 Å']})});
// the angle between two ligand directions of a preset (used by tests to prove the stored geometry)
export function bondAngle(name){const m=MOLECULES[name],[a,b]=m.dirs;return Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])))/DEG;}

// Maths surfaces z = f(x, y): a fixed table (label text and function). Requests choose by name only.
export const SURFACES=Object.freeze({
 paraboloid:Object.freeze({label:'z = x² + y²',f:(x,y)=>x*x+y*y}),
 saddle:Object.freeze({label:'z = x² − y²',f:(x,y)=>x*x-y*y}),
 ripple:Object.freeze({label:'z = sin(r) / r,  r = √(x² + y²)',f:(x,y)=>{const r=Math.hypot(x,y);return r<1e-9?1:Math.sin(r)/r;}}),
 waves:Object.freeze({label:'z = sin(x) · cos(y)',f:(x,y)=>Math.sin(x)*Math.cos(y)})});
export const SURFACE_GRID=48;
export const LIMITS=Object.freeze({size:[.6,3],turns:[0,6],spin:[0,2],tilt:[0,1.2],range:10,bars:[2,12],nodes:[2,16],edges:40,text:24,unit:12});
const PALETTE=['#5fb3d9','#f2a65a','#7bc47f','#d97a9a','#b39ddb','#e6c35c','#6cc3b6','#e07b5f'];

const num=(v,[a,b],p,d)=>{if(v===undefined)return d;if(typeof v!=='number'||!Number.isFinite(v)||v<a||v>b)fail(p,'a number from '+a+' to '+b+' required');return v;};
const text=(v,p,max=LIMITS.text)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f<>]/.test(v))fail(p,'text of 1–'+max+' characters required');return v;};
const keys=(x,allowed,p)=>{if(!x||typeof x!=='object'||Array.isArray(x))fail(p,'object required');for(const k of Object.keys(x))if(!allowed.includes(k))fail(p+'.'+k,'unknown field');};
// time: [from, to] (0 ≤ from < to ≤ 1) maps shot progress to the visual's own animation time, so one visual can run
// on across several shots without jumping at the cuts (default [0, 1]).
const COMMON=['version','kind','size','labels','center','time'];
export function validateScene3d(x,p='scene3d'){
 if(!x||typeof x!=='object'||Array.isArray(x))fail(p,'object required');
 if(x.version!==SCI3D_VERSION)fail(p+'.version',SCI3D_VERSION+' required');
 if(!SCI3D_KINDS.includes(x.kind))fail(p+'.kind',SCI3D_KINDS.join(', ')+' required');
 num(x.size,LIMITS.size,p+'.size');if(x.labels!==undefined&&typeof x.labels!=='boolean')fail(p+'.labels','boolean required');
 if(x.time!==undefined&&(!Array.isArray(x.time)||x.time.length!==2||!x.time.every(Number.isFinite)||x.time[0]<0||x.time[1]>1||x.time[1]-x.time[0]<.01))fail(p+'.time','[from, to] with 0 ≤ from < to ≤ 1 (at least 0.01 apart) required');
 if(x.center!==undefined){if(!Array.isArray(x.center)||x.center.length!==3||!x.center.every(Number.isFinite)||Math.abs(x.center[0])>4||Math.abs(x.center[2])>4||x.center[1]<0||x.center[1]>4)fail(p+'.center','[x, y, z] with |x|, |z| ≤ 4 and 0 ≤ y ≤ 4 required');}
 if(x.kind==='orbit'){keys(x,[...COMMON,'preset','turns','tilt'],p);if(!Object.hasOwn(ORBITS,x.preset))fail(p+'.preset',Object.keys(ORBITS).join(', ')+' required');num(x.turns,LIMITS.turns,p+'.turns');num(x.tilt,LIMITS.tilt,p+'.tilt');}
 else if(x.kind==='molecule'){keys(x,[...COMMON,'preset','spin'],p);if(!Object.hasOwn(MOLECULES,x.preset))fail(p+'.preset',Object.keys(MOLECULES).join(', ')+' required');num(x.spin,LIMITS.spin,p+'.spin');}
 else if(x.kind==='surface'){keys(x,[...COMMON,'fn','x','y','spin'],p);if(!Object.hasOwn(SURFACES,x.fn))fail(p+'.fn',Object.keys(SURFACES).join(', ')+' required');num(x.spin,LIMITS.spin,p+'.spin');
  for(const ax of ['x','y'])if(x[ax]!==undefined){const r=x[ax];if(!Array.isArray(r)||r.length!==2||!r.every(v=>Number.isFinite(v)&&Math.abs(v)<=LIMITS.range)||r[1]-r[0]<.5)fail(p+'.'+ax,'[from, to] within ±'+LIMITS.range+', at least 0.5 apart, required');}}
 else if(x.kind==='bars'){keys(x,[...COMMON,'values','unit','grow'],p);const v=x.values;
  if(!Array.isArray(v)||v.length<LIMITS.bars[0]||v.length>LIMITS.bars[1])fail(p+'.values',LIMITS.bars[0]+'–'+LIMITS.bars[1]+' bars required');
  v.forEach((b,i)=>{keys(b,['label','value'],p+'.values['+i+']');text(b.label,p+'.values['+i+'].label');if(typeof b.value!=='number'||!Number.isFinite(b.value)||b.value<0||b.value>1e12)fail(p+'.values['+i+'].value','a number from 0 to 1e12 required');});
  if(!v.some(b=>b.value>0))fail(p+'.values','at least one value above 0 required');
  if(x.unit!==undefined)text(x.unit,p+'.unit',LIMITS.unit);if(x.grow!==undefined&&typeof x.grow!=='boolean')fail(p+'.grow','boolean required');}
 else{keys(x,[...COMMON,'nodes','edges','spin'],p);num(x.spin,LIMITS.spin,p+'.spin');const n=x.nodes;
  if(!Array.isArray(n)||n.length<LIMITS.nodes[0]||n.length>LIMITS.nodes[1])fail(p+'.nodes',LIMITS.nodes[0]+'–'+LIMITS.nodes[1]+' nodes required');
  const ids=new Set();n.forEach((v,i)=>{keys(v,['id','label'],p+'.nodes['+i+']');if(typeof v.id!=='string'||!/^[a-z0-9][a-z0-9-]{0,23}$/.test(v.id))fail(p+'.nodes['+i+'].id','a short lowercase id required');if(ids.has(v.id))fail(p+'.nodes['+i+'].id','duplicate id');ids.add(v.id);if(v.label!==undefined)text(v.label,p+'.nodes['+i+'].label');});
  const e=x.edges;if(!Array.isArray(e)||e.length<1||e.length>LIMITS.edges)fail(p+'.edges','1–'+LIMITS.edges+' edges required');const seen=new Set();
  e.forEach((d,i)=>{const q=p+'.edges['+i+']';if(!Array.isArray(d)||d.length!==2||!d.every(v=>ids.has(v)))fail(q,'[from id, to id] of two nodes required');if(d[0]===d[1])fail(q,'an edge joins two different nodes');const k=[...d].sort().join('|');if(seen.has(k))fail(q,'duplicate edge');seen.add(k);});}
 return x;
}

const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const rotY=(v,t)=>[v[0]*Math.cos(t)+v[2]*Math.sin(t),v[1],-v[0]*Math.sin(t)+v[2]*Math.cos(t)];
const rotX=(v,t)=>[v[0],v[1]*Math.cos(t)-v[2]*Math.sin(t),v[1]*Math.sin(t)+v[2]*Math.cos(t)];
const r3=v=>v.map(x=>Math.round(x*1e5)/1e5);
// One frame of a scene3d spec at shot progress p (0..1).
export function scene3dAt(spec,p0){
 const p=spec.time?spec.time[0]+(spec.time[1]-spec.time[0])*p0:p0,size=spec.size??1.6,C=spec.center??[0,1.2,0],labels=spec.labels!==false,prims=[],lab=[];
 const L=(t,at,kind='name')=>{if(labels)lab.push({text:t,at:r3(at),kind});};
 if(spec.kind==='orbit'){const o=ORBITS[spec.preset],tilt=spec.tilt??.45,turns=spec.turns??1,ref=o.bodies.find(b=>b.id===o.ref),amax=Math.max(...o.bodies.map(b=>b.a));
  const W=v=>add(C,rotX(v,tilt));
  prims.push({type:'sphere',c:r3(C),r:o.center.r*size,color:o.center.color,surface:o.center.glow?'emissive':'matte'});L(o.center.label,add(C,[0,o.center.r*size+.12,0]));
  for(const [i,b] of o.bodies.entries()){const R=b.a/amax*size,th=TAU*turns*(ref.period/b.period)*p+i*1.3;
   prims.push({type:'ring',c:r3(C),radius:R,tube:.006*size,tilt,color:'#8fa3b8'});
   const at=W([R*Math.cos(th),0,-R*Math.sin(th)]);prims.push({type:'sphere',c:r3(at),r:b.r*size,color:b.color,surface:'matte'});L(b.label,add(at,[0,b.r*size+.1,0]));}
  if(labels)lab.push({text:o.note,screen:'note',kind:'note'});
  return {prims,labels:lab,bounds:{center:C,radius:size*1.05},title:o.title};}
 if(spec.kind==='molecule'){const m=MOLECULES[spec.preset],k=size/1.7,spin=.5*Math.sin(TAU*(spec.spin??.5)*p); // rocks ±0.5 rad, so the shape keeps facing the camera
  const P=v=>add(C,rotY(rotX(v,-.25),spin));
  const center=[0,0,0],ligs=m.dirs.map(d=>mul(d,m.bond));
  const atom=(el,pos)=>prims.push({type:'sphere',c:r3(P(mul(pos,k))),r:ELEMENTS[el].r*k,color:ELEMENTS[el].color,surface:'glossy'});
  for(const l of ligs){const off=m.order===2?[[0,.07,0],[0,-.07,0]]:[[0,0,0]];for(const o of off)prims.push({type:'cylinder',a:r3(P(mul(add(center,o),k))),b:r3(P(mul(add(l,o),k))),r:(m.order===2?.06:.09)*k,color:'#b8bec7'});}
  atom(m.center,center);for(const l of ligs)atom(m.ligand,l);
  L(m.center,add(P(mul(center,k)),[0,ELEMENTS[m.center].r*k+.08,0]));L(m.ligand,add(P(mul(ligs[0],k)),[0,ELEMENTS[m.ligand].r*k+.08,0]));
  L(m.facts[0],add(C,[0,-size*.62,0]),'value');{const l=ligs[ligs.length-1],mid=P(mul(mul(l,.5),k)),side=Math.sign(mid[0]-C[0])||1;L(m.facts[1],add(mid,[side*.42*k,.12*k,0]),'value');}
  if(labels)lab.push({text:m.title,screen:'title',kind:'title'});
  return {prims,labels:lab,bounds:{center:C,radius:size*.75},title:m.title};}
 if(spec.kind==='surface'){const S=SURFACES[spec.fn],xr=spec.x??[-2,2],yr=spec.y??[-2,2],n=SURFACE_GRID,zs=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)zs.push(S.f(xr[0]+(xr[1]-xr[0])*i/n,yr[0]+(yr[1]-yr[0])*j/n));
  const zmin=Math.min(...zs),zmax=Math.max(...zs),zspan=zmax-zmin||1,half=size/2,h=size*.55,spin=TAU*(spec.spin??.15)*p;
  const P=v=>add(C,rotY(v,spin));
  const pos=[],col=[];const ramp=u=>u<.5?mix('#2f5fd0','#2fb5a0',u*2):mix('#2fb5a0','#f2d05a',(u-.5)*2);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const u=(zs[j*(n+1)+i]-zmin)/zspan;pos.push(...r3(P([-half+size*i/n,-h/2+h*u,half-size*j/n])));col.push(...ramp(u));}
  const idx=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;idx.push(a,c,b,b,c,d);}
  prims.push({type:'mesh',key:'surface:'+spec.fn+':'+xr+':'+yr+':'+size+':'+Math.round(spin*1e4),positions:pos,colors:col,indices:idx});
  const ax=(a,b,c)=>prims.push({type:'cylinder',a:r3(P(a)),b:r3(P(b)),r:.008*size,color:c});
  const y0=-h/2-.04;ax([-half,y0,half],[half+.12,y0,half],'#e8eef5');ax([-half,y0,half],[-half,y0,-half-.12],'#e8eef5');ax([-half,y0,half],[-half,h/2+.15,half],'#e8eef5');
  L('x: '+fmt(xr[0])+' to '+fmt(xr[1]),P([half*.3,y0-.1,half+.15]),'value');L('y: '+fmt(yr[0])+' to '+fmt(yr[1]),P([-half-.15,y0-.1,-half*.3]),'value');
  L('z: '+fmt(zmin)+' to '+fmt(zmax),P([-half,h/2+.25,half]),'value');
  if(labels)lab.push({text:S.label,screen:'title',kind:'title'});
  return {prims,labels:lab,bounds:{center:C,radius:size*.8},title:S.label};}
 if(spec.kind==='bars'){const v=spec.values,max=Math.max(...v.map(b=>b.value)),n=v.length,w=size*1.6/n,g=spec.grow===false?1:smooth(Math.min(1,p*3)),H=size*.9,base=C[1]-H/2;
  for(const [i,b] of v.entries()){const x=C[0]-size*.8+w*(i+.5),h=Math.max(.002,b.value/max*H*g);
   prims.push({type:'box',c:r3([x,base+h/2,C[2]]),size:r3([w*.62,h,w*.62]),color:PALETTE[i%PALETTE.length]});
   L(b.label,[x,base-.12,C[2]+w*.35],'axis');if(g>.98)L(fmt(b.value)+(spec.unit?' '+spec.unit:''),[x,base+h+.1,C[2]],'value');}
  prims.push({type:'box',c:r3([C[0],base-.01,C[2]]),size:r3([size*1.7,.02,w*.9]),color:'#7d8794'});
  return {prims,labels:lab,bounds:{center:C,radius:size*.95}};}
 // network: nodes on a sphere (golden-angle spiral, in the given order), deterministic; slow turn
 const nodes=spec.nodes,n=nodes.length,R=size*.6,spin=TAU*(spec.spin??.2)*p,at={};
 nodes.forEach((v,i)=>{const y=n===1?0:1-2*(i+.5)/n,r=Math.sqrt(1-y*y),t=i*2.39996323;at[v.id]=add(C,rotY([R*r*Math.cos(t),R*y*.8,R*r*Math.sin(t)],spin));});
 for(const [a,b] of spec.edges)prims.push({type:'cylinder',a:r3(at[a]),b:r3(at[b]),r:.012*size,color:'#9fb2c8'});
 nodes.forEach((v,i)=>{prims.push({type:'sphere',c:r3(at[v.id]),r:.07*size,color:PALETTE[i%PALETTE.length],surface:'glossy'});L(v.label??v.id,add(at[v.id],[0,.07*size+.09,0]));});
 return {prims,labels:lab,bounds:{center:C,radius:size*.75}};
}
function mix(a,b,u){const A=hex(a),B=hex(b);return A.map((v,i)=>Math.round((v+(B[i]-v)*u)*1000)/1000);}
function hex(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);}
function fmt(v){const a=Math.abs(v);return a>=1e6?(v/1e6).toFixed(a>=1e7?0:1)+'M':a>=1e3?(Math.round(v)).toLocaleString('en-US'):a>=10?String(Math.round(v*10)/10):String(Math.round(v*100)/100);}
