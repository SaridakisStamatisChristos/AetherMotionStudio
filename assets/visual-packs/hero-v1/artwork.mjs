// Original deterministic signed-distance-field hero artwork. Offline CPU source, not a native mesh.
export function renderHero(kind,W,H){
 const out=new Uint8Array(W*H*4),cl=(a,l=0,h=1)=>Math.max(l,Math.min(h,a)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{let m=Math.hypot(...a);return a.map(x=>x/m)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>a+(b-a)*t,ga=x=>Math.exp(-x*x);
 const shapes=[],materials=[];
 const mat=(color,metal,rough,emit=0,pattern="")=>{materials.push({color,metal,rough,emit,pattern});return materials.length-1;};
 const sphere=(p,r,m)=>shapes.push({t:0,p,r,m});
 const torus=(p,n,R,r,m)=>shapes.push({t:1,p,n:unit(n),R,r,m});
 const capsule=(a,b,r,m)=>{const d=b.map((v,i)=>v-a[i]);shapes.push({t:2,p:a,d,den:dot(d,d),r,m});};
 const crystal=(p,r,m)=>shapes.push({t:3,p,r,m});
 const disc=(p,lo,hi,h,m)=>shapes.push({t:4,p,lo,hi,h,m});
 let radius=2.1,scale=2.35,cam=[3.6,2.9,6.6];
 if(kind==="aurum-torus"){
  const gold=mat([.96,.57,.14],.92,.17);
  torus([0,0,0],[.28,.72,.63],1.22,.39,gold);
  radius=1.68;scale=1.82;cam=[2.6,2.4,6.6];
 }else if(kind==="cobalt-gyroscope"){
  const metal=mat([.69,.81,.94],.88,.18),gold=mat([.85,.54,.19],.83,.22),blue=mat([.025,.18,.52],.53,.14);
  torus([0,0,0],[0,1,0],1.38,.115,metal);
  torus([0,0,0],[1,.22,.07],1.17,.105,gold);
  torus([0,0,0],[.12,.28,1],.97,.10,metal);
  sphere([0,0,0],.67,blue);radius=1.55;scale=1.72;
 }else if(kind==="emerald-crystal"){
  const gem=mat([.045,.56,.35],.69,.12,0,"gem");
  crystal([0,0,0],1.64,gem);radius=2.12;scale=2.24;cam=[3.4,1.9,6.8];
 }else if(kind==="molecular-cluster"){
  const silver=mat([.67,.75,.81],.77,.25),carbon=mat([.08,.14,.21],.48,.21),cyan=mat([.03,.55,.72],.36,.22),coral=mat([.92,.15,.12],.33,.26),white=mat([.85,.88,.92],.23,.27);
  const center=[0,0,0],ps=[[1.27,.20,.14],[-1.11,.45,.2],[.02,-.88,1.12],[-.20,.74,-1.03],[.46,-1.16,-.55]];
  sphere(center,.52,carbon);
  ps.forEach((p,i)=>{capsule(center,p,.105,silver);sphere(p,i<3?.40:.29,[cyan,coral,cyan,white,white][i]);});
  radius=1.83;scale=1.95;cam=[3.4,2.4,7];
 }else if(kind==="reactor-core"){
  const alloy=mat([.22,.29,.35],.9,.27),light=mat([.025,.65,.95],.25,.25,.65),orb=mat([.055,.43,.85],.35,.17,.22,"plasma"),trim=mat([.64,.75,.79],.86,.19);
  sphere([0,0,0],.73,orb);
  torus([0,0,0],[.18,.72,.68],1.12,.20,alloy);
  torus([0,0,0],[.18,.72,.68],1.33,.045,light);
  torus([0,0,0],[.84,.19,-.4],1.00,.09,trim);
  torus([0,0,0],[.12,1,0],1.46,.06,trim);
  radius=1.62;scale=1.75;
 }else if(kind==="ringed-world"){
  const planet=mat([.81,.58,.35],.05,.60,0,"planet"),ringA=mat([.73,.63,.49],.13,.58,0,"ring"),ringB=mat([.83,.77,.64],.10,.64,0,"ring"),ringC=mat([.49,.42,.36],.12,.7,0,"ring");
  sphere([0,0,0],1.04,planet);
  disc([0,0,0],1.28,1.47,.014,ringC);disc([0,0,0],1.50,1.80,.018,ringA);disc([0,0,0],1.86,2.03,.012,ringB);
  radius=2.06;scale=2.16;cam=[3.2,3.8,7.2];
 }else throw Error("unknown hero "+kind);
 let selected=0;
 function sdf(x,y,z,select=false){
  let best=1e6;
  for(let i=0;i<shapes.length;i++){
   const s=shapes[i],a=x-s.p[0],b=y-s.p[1],c=z-s.p[2];let d;
   if(s.t===0)d=Math.sqrt(a*a+b*b+c*c)-s.r;
   else if(s.t===1){const q=a*s.n[0]+b*s.n[1]+c*s.n[2],u=Math.sqrt(Math.max(0,a*a+b*b+c*c-q*q))-s.R;d=Math.sqrt(u*u+q*q)-s.r;}
   else if(s.t===2){const h=cl((a*s.d[0]+b*s.d[1]+c*s.d[2])/s.den),u=a-h*s.d[0],v=b-h*s.d[1],w=c-h*s.d[2];d=Math.sqrt(u*u+v*v+w*w)-s.r;}
   else if(s.t===3){d=(Math.abs(a*.86+c*.5)+Math.abs(b*.80)+Math.abs(c*.86-a*.5)-s.r)*.61;}
   else{const rr=Math.sqrt(a*a+c*c),dx=Math.max(s.lo-rr,rr-s.hi),dy=Math.abs(b)-s.h;d=Math.min(Math.max(dx,dy),0)+Math.hypot(Math.max(dx,0),Math.max(dy,0));}
   if(d<best){best=d;if(select)selected=s.m;}
  }return best;
 }
 const F=unit(cam.map(x=>-x)),U=unit(cross(F,[0,1,0])),V=cross(U,F),L1=unit([-3,6,5]),L2=unit([4,2,-3]),L3=unit([-.7,-1,4]),view=F.map(x=>-x);
 const env=(rx,ry,rz)=>{
  const panel1=ga((rx+.45)*2.6)*ga((ry-.57)*2.0)*cl((rz+.3)*2),panel2=ga((rx-.74)*4.0)*ga((ry-.3)*2.8)*cl((rz+.8)*1.3);
  const rim=ga((ry-.82)*4.8)*ga((rz+.55)*2.6),floor=cl(-ry);
  return [.14+.12*floor+1.9*panel1+1.4*panel2+1.0*rim,.17+.095*floor+1.75*panel1+1.65*panel2+1.20*rim,.22+.06*floor+1.53*panel1+1.9*panel2+1.35*rim];
 };
 function shadow(x,y,z,n,l){let t=.018,visibility=1;for(let i=0;i<11&&t<3.2;i++){let d=sdf(x+n[0]*.009+l[0]*t,y+n[1]*.009+l[1]*t,z+n[2]*.009+l[2]*t);if(d<.001)return .12;visibility=Math.min(visibility,10*d/t);t+=Math.max(d,.035);}return cl(visibility,.12,1);}
 function sample(px,py){
  const u=(px/W*2-1)*scale,v=(1-py/H*2)*scale;
  const ox=cam[0]+U[0]*u+V[0]*v,oy=cam[1]+U[1]*u+V[1]*v,oz=cam[2]+U[2]*u+V[2]*v;
  const b=ox*F[0]+oy*F[1]+oz*F[2],cc=ox*ox+oy*oy+oz*oz-radius*radius,disc=b*b-cc;
  if(disc<0)return null;
  let t=Math.max(0,-b-Math.sqrt(disc)),end=-b+Math.sqrt(disc),x,y,z,d=1,closest=1;
  for(let i=0;i<92&&t<=end+.002;i++){x=ox+F[0]*t;y=oy+F[1]*t;z=oz+F[2]*t;d=sdf(x,y,z);closest=Math.min(closest,d);if(d<.0011)break;t+=Math.max(.0008,d*.90);}
  if(d>=.0011||t>end+.002)return null;
  sdf(x,y,z,true);const m=materials[selected],e=.0017;
  const n=unit([sdf(x+e,y,z)-sdf(x-e,y,z),sdf(x,y+e,z)-sdf(x,y-e,z),sdf(x,y,z+e)-sdf(x,y,z-e)]);
  const nv=cl(dot(n,view)),R=n.map((a,i)=>2*nv*a-view[i]),environment=env(...R);
  let base=m.color.slice(),em=m.emit;
  if(m.pattern==="planet"){
   const lat=y/1.04,lon=Math.atan2(z,x),turb=.055*Math.sin(lon*4+lat*19)+.022*Math.sin(lon*11-lat*37);
   const bands=.5+.24*Math.sin((lat+turb)*36)+.16*Math.sin((lat+turb)*73)+.08*Math.sin((lat+turb)*151),storm=ga((lat-.22)*18)*ga((Math.sin(lon+.6)) *8);
   base=[mix(.44,.94,bands),mix(.29,.80,bands),mix(.19,.62,bands)];base[0]+=storm*.15;base[1]-=storm*.06;
  }else if(m.pattern==="ring"){const rr=Math.hypot(x,z),stripe=.65+.23*Math.sin(rr*210)+.09*Math.sin(rr*521);base=base.map(a=>a*stripe);}
  else if(m.pattern==="gem"){const stripe=.5+.5*Math.sin((x+y*.3+z*.5)*19);base=base.map(a=>a*(.73+.27*stripe));}
  else if(m.pattern==="plasma"){const a=Math.atan2(z,x),v0=.5+.5*Math.sin(a*7+y*13+2*Math.sin(y*12-a*3));em+=v0*.23;base[1]+=.15*v0;}
  const nl1=cl(dot(n,L1)),nl2=cl(dot(n,L2)),nl3=cl(dot(n,L3));
  const sh1=nl1>.02?shadow(x,y,z,n,L1):1,sh2=nl2>.02?shadow(x,y,z,n,L2):1;
  let ao=1;for(const dist of [.05,.13,.25])ao-=cl((dist-sdf(x+n[0]*dist,y+n[1]*dist,z+n[2]*dist))/dist)*.11;
  ao=cl(ao,.56,1);
  const H1=unit(L1.map((a,i)=>a+view[i])),H2=unit(L2.map((a,i)=>a+view[i]));
  const gloss=12+Math.pow(1-m.rough,3)*105,fres=.04+.96*Math.pow(1-nv,5);
  const spec1=Math.pow(cl(dot(n,H1)),gloss)*sh1,spec2=Math.pow(cl(dot(n,H2)),gloss)*sh2;
  const diffuse=(.14+.68*nl1*sh1+.35*nl2*sh2+.16*nl3)*ao;
  const rgb=base.map((a,i)=>{
   let val=a*diffuse*(1-m.metal*.68)+environment[i]*(m.metal*a*.79+(1-m.metal)*fres*.43)*ao;
   val+=(spec1*(i===0?1.1:1)+spec2*(i===2?1.35:1))*((.30+.7*m.metal)*a+.1);
   val+=a*em;val=cl((val*(2.51*val+.03))/(val*(2.43*val+.59)+.14));return Math.round(Math.pow(val,1/2.2)*255);
  });
  return {rgb,nv};
 }
 for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p+=4){
  const s=sample(x+.5,y+.5);
  // Four-sample silhouette coverage for grazing surfaces; otherwise one high-resolution interior sample.
  if(s&&s.nv>.15){out.set(s.rgb,p);out[p+3]=255;continue;}
  if(!s){
   // Test diagonal quarter samples only near possible object coverage; captures thin ring edges.
   const a=sample(x+.20,y+.20),b=sample(x+.80,y+.80);if(!a&&!b)continue;
   const samples=[a,b,sample(x+.2,y+.8),sample(x+.8,y+.2)].filter(Boolean);
   for(let k=0;k<3;k++)out[p+k]=Math.round(samples.reduce((n,q)=>n+q.rgb[k],0)/samples.length);out[p+3]=Math.round(samples.length*255/4);continue;
  }
  const ss=[sample(x+.25,y+.25),sample(x+.75,y+.25),sample(x+.25,y+.75),sample(x+.75,y+.75)].filter(Boolean);
  if(ss.length){for(let k=0;k<3;k++)out[p+k]=Math.round(ss.reduce((n,q)=>n+q.rgb[k],0)/ss.length);out[p+3]=Math.round(ss.length*255/4);}
 }
 return out;
}
export function encodePNG(rgb,w,h,channels=3){
 const raw=new Uint8Array(h*(w*channels+1)),stride=w*channels;
 for(let y=0;y<h;y++){const off=y*(stride+1),s=y*stride;raw[off]=1;for(let x=0;x<stride;x++)raw[off+1+x]=(rgb[s+x]-(x>=channels?rgb[s+x-channels]:0))&255;}
 const bits=[];let acc=0,n=0;const put=(v,k)=>{acc|=v<<n;n+=k;while(n>=8){bits.push(acc&255);acc>>>=8;n-=8;}};
 const rev=(v,k)=>{let r=0;while(k--){r=(r<<1)|(v&1);v>>>=1;}return r;};
 const lit=v=>{if(v<144)put(rev(48+v,8),8);else if(v<256)put(rev(400+v-144,9),9);else if(v<280)put(rev(v-256,7),7);else put(rev(192+v-280,8),8);};
 const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 const db=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],de=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
 const table=new Int32Array(65536);table.fill(-1);const key=i=>((raw[i]*251+raw[i+1])*251+raw[i+2])&65535;
 put(3,3);let i=0;
 while(i<raw.length){let l=0,d=0;if(i+2<raw.length){const k=key(i),j=table[k];table[k]=i;if(j>=0&&i-j<=32768&&raw[j]===raw[i]&&raw[j+1]===raw[i+1]&&raw[j+2]===raw[i+2]){d=i-j;l=3;while(l<258&&i+l<raw.length&&raw[j+l]===raw[i+l])l++;}}
  if(l>=3){let a=lb.length-1;while(lb[a]>l)a--;lit(257+a);put(l-lb[a],le[a]);let b=db.length-1;while(db[b]>d)b--;put(rev(b,5),5);put(d-db[b],de[b]);for(let z=1;z<l&&i+z+2<raw.length;z++)table[key(i+z)]=i+z;i+=l;}else{lit(raw[i]);i++;}}
 lit(256);if(n)bits.push(acc&255);
 let a=1,b=0;for(const x of raw){a=(a+x)%65521;b=(b+a)%65521;}
 const be=x=>[(x>>>24)&255,(x>>>16)&255,(x>>>8)&255,x&255];
 const z=Uint8Array.from([0x78,0x01,...bits,...be((b<<16)|a)]);
 const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
 const chunk=(type,data)=>{const t=Array.from(type,c=>c.charCodeAt(0)),o=new Uint8Array(data.length+12);o.set(be(data.length));o.set(t,4);o.set(data,8);let crc=0xffffffff;for(let i=4;i<8+data.length;i++)crc=crcTable[(crc^o[i])&255]^(crc>>>8);o.set(be((crc^0xffffffff)>>>0),8+data.length);return o;};
 const chunks=[Uint8Array.from([137,80,78,71,13,10,26,10]),chunk("IHDR",Uint8Array.from([...be(w),...be(h),8,channels===4?6:2,0,0,0])),chunk("IDAT",z),chunk("IEND",new Uint8Array())];
 const out=new Uint8Array(chunks.reduce((s,c)=>s+c.length,0));let pos=0;for(const c of chunks){out.set(c,pos);pos+=c.length;}return out;
}
