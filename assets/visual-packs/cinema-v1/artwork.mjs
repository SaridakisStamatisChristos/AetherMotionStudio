// Original deterministic raster artwork. No runtime renderer changes, no remote assets.
export function renderArtwork(kind,W,H){
 const out=new Uint8Array(W*H*3),pi=Math.PI,cl=(a,l=0,h=1)=>Math.max(l,Math.min(h,a)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t)},fract=x=>x-Math.floor(x);
 const hash=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
 const noise=(x,y)=>{let i=Math.floor(x),j=Math.floor(y),a=fract(x),b=fract(y);a=a*a*(3-2*a);b=b*b*(3-2*b);return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b)};
 const fb=(x,y)=>.54*noise(x,y)+.26*noise(x*2.03+13,y*2.03-7)+.13*noise(x*4.11-19,y*4.11+3)+.07*noise(x*8.13+5,y*8.13+9);
 const blend=(a,b,t)=>[mix(a[0],b[0],cl(t)),mix(a[1],b[1],cl(t)),mix(a[2],b[2],cl(t))],add=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
 const ga=x=>Math.exp(-x*x),line=(d,w)=>1-sm(w*.25,w,Math.abs(d));
 const aspect=W/H;
 const nodes=Array.from({length:34},(_,i)=>[.24+.74*hash(i,91),.08+.86*hash(i,92),.55+.45*hash(i,93)]);
 const edges=[];for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){let dx=(nodes[j][0]-nodes[i][0])*aspect,dy=nodes[j][1]-nodes[i][1],d=dx*dx+dy*dy;if(d<.039&&hash(i,j)>.23)edges.push([i,j,dx,dy,d]);}
 const seg=(x,y,a,b)=>{let dx=b[0]-a[0],dy=b[1]-a[1],t=cl(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)};
 const stars=(u,v)=>{const x=u*W/3,y=v*H/3,a=hash(Math.floor(x),Math.floor(y));return a>.992?Math.pow(a,16)*ga(Math.hypot(fract(x)-.5,fract(y)-.5)*5):0};
 function mountain(u,k){const x=u*(3.3+k*1.6)+k*13;return .47+k*.078-.125*(1-Math.abs(2*noise(x,8+k)-1))-.1*fb(x*2,22+k)-.035*Math.sin(x*5.7);}
 for(let Y=0,p=0;Y<H;Y++)for(let X=0;X<W;X++,p+=3){
  const u=(X+.5)/W,v=(Y+.5)/H,x=(u-.5)*aspect,y=v-.5,grain=(hash(X,Y)-.5)*1.5;
  let c;
  if(kind==="orbital-dawn"){
   const px=(u-.73)*aspect,py=v-.65,r=.48,d=Math.hypot(px,py),sunx=(u-.495)*aspect,suny=v-.245;
   c=blend([4,8,22],[22,30,58],ga((v-.34)*2.5)*.8);
   c=add(c,[19,46,87],Math.pow(fb(u*6+v*8,v*8),3)*ga((v-.26-u*.19)*4));
   c=add(c,[190,220,255],stars(u,v));c=add(c,[248,131,45],ga(Math.hypot(sunx,suny)*7)*.6);
   if(d<r){const nx=px/r,ny=py/r,nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny)),lon=Math.atan2(nx,nz),lat=Math.asin(ny),land=fb(lon*4.3+8,lat*5.4+4),cloud=fb(lon*10+lat*3+13,lat*12+Math.sin(lon*8)*.9),lit=cl(-nx*.62-ny*.73+nz*.27);
    const ocean=blend([5,17,42],[25,112,150],Math.pow(lit,.65)),ground=blend([25,34,32],[120,146,101],lit);
    c=blend(ocean,ground,sm(.49,.59,land));c=blend(c,[194*lit+19,217*lit+22,226*lit+35],sm(.51,.73,cloud)*.88);c=add(c,[45,111,205],Math.pow(1-nz,4)*(.2+lit));
   }else c=add(c,[47,119,255],Math.exp(-(d-r)*90)*.9);
   c=add(c,[255,165,65],ga(Math.hypot(sunx,suny)*29)*1.1);c=add(c,[255,211,154],ga(Math.hypot(sunx,suny)*100)*1.3);
   c=add(c,[222,122,53],ga(suny*210)*ga(sunx*2.2)*.34);
  } else if(kind==="alpine-ember"){
   const glow=ga((u-.72)*3.2)*ga((v-.36)*4.3),cloud=fb(u*9,v*21+u*3);
   c=blend([25,38,77],[226,123,84],sm(0,.57,v));c=add(c,[46,42,19],glow);c=blend(c,[91,75,105],sm(.53,.73,cloud)*.54*(1-v));
   const sun=Math.hypot((u-.72)*aspect,v-.31);c=blend(c,[255,221,157],1-sm(.053,.056,sun));
   const lake=v>.76,yy=lake?.76-(v-.76)*.85:v,uu=lake?u+.009*Math.sin(v*210+u*8):u;
   for(let k=0;k<5;k++){const h=mountain(uu,k);if(yy>h){const ridge=fb(uu*30+k*7,yy*30),shade=cl((mountain(uu+.003,k)-h)*95+.55),snow=(1-sm(.012,.13,yy-h))*sm(.37,.72,ridge)*(.6+.4*shade);
      const palette=[[117,100,124],[84,85,110],[55,69,92],[28,49,65],[13,30,43]][k];
      c=blend(palette,[235,191,163],snow*(k<3?.8:.26));c=add(c,[25,28,30],shade*.45);
   }}
   if(lake){const rip=noise(u*15,v*280)*.6+noise(u*40,v*90)*.4;c=blend(c,[8,31,43],.35+.3*sm(.76,1,v));c=add(c,[204,124,62],glow*sm(.58,.8,rip)*.65);c=add(c,[36,72,86],line(Math.sin(v*370+noise(u*5,v*24)*2),.18)*.22);}
  } else if(kind==="desert-monolith"){
   const sun=Math.hypot((u-.72)*aspect,v-.32),sky=blend([24,26,52],[220,116,76],sm(0,.64,v));
   c=add(sky,[58,36,13],ga((u-.72)*3)*ga((v-.32)*4));c=blend(c,[255,211,140],1-sm(.065,.067,sun));
   c=blend(c,[132,84,86],sm(.54,.77,fb(u*7,v*22))*.32);
   for(let k=0;k<5;k++){let h=.48+k*.105+.037*Math.sin(u*(7+k*1.7)+k*1.9)+.035*Math.sin(u*(14+k)+k);if(v>h){let slope=Math.cos(u*(7+k*1.7)+k*1.9),ripple=Math.sin((v-h)*145/(.8+k*.24)+fb(u*6,v*9)*7);
      c=blend([49+12*k,24+5*k,35],[201-14*k,111-8*k,54-4*k],cl(.56+slope*.29+ripple*.033));c=add(c,[13,8,5],fb(u*43,v*87));}}
   const cx=.69,top=.235,bot=.79,half=.053;
   if(v>bot-.035&&v<bot+.07&&u>cx-.21&&u<cx+.07)c=blend(c,[30,19,23],ga((v-bot+(u-cx)*.20)*50)*sm(cx-.21,cx,u)*.77);
   if(v>top&&v<bot&&u>cx-half&&u<cx+half){const q=(u-cx)/half;c=q<.12?blend([12,17,28],[39,48,54],fb(u*35,v*40)*.55):blend([47,40,44],[115,79,61],(q-.12)*.4);c=add(c,[235,154,76],ga((u-(cx+half))*450)*.8);c=add(c,[160,113,70],ga((v-top)*450)*.6);}
   if(v>top-.024&&v<top&&Math.abs(u-cx)<half*(v-(top-.024))/.024)c=blend([57,53,60],[154,116,83],sm(cx-half,cx+half,u));
  } else if(kind==="abyssal-light"){
   const haze=fb(u*7+v*3,v*5),caustic=Math.sin(u*48+v*12+fb(u*4,v*6)*12)*Math.sin(u*28-v*38+fb(u*7,v*9)*11);
   c=blend([7,83,104],[3,12,35],sm(0,1,v));c=add(c,[15,114,128],haze*.7*(1-v));
   for(let i=0;i<7;i++){const origin=.46+i*.047,slope=(i-2.8)*.22;let width=.012+.065*v;c=add(c,[39,155,156],ga((u-origin-v*slope)/width)*(.45+.5*hash(i,17))*Math.pow(1-v,1.3));}
   c=add(c,[73,145,151],sm(.53,.92,caustic)*ga(v*6)*.8);
   const floor=.81+.055*Math.sin(u*10)+.041*fb(u*8,6);
   if(v>floor)c=blend([6,20,36],[23,74,77],fb(u*24,v*28)*.75);
   for(let k=0;k<5;k++){const ox=.55+k*.103,oy=.85+.035*Math.sin(k*2),rx=.045+.025*hash(k,8);const xx=(u-ox)/rx,yy=(v-oy)/(.22+.07*hash(k,7)),a=Math.atan2(yy,xx),d=Math.hypot(xx,yy),lobe=.72+.23*Math.sin(a*7+k)+.12*Math.sin(a*13);if(d<lobe&&yy<.7){const tex=fb(xx*7+k,yy*9);c=blend([9,33,49],[44,160,151],tex*.65+(.55-d*.5));c=add(c,[111,213,178],ga((d-lobe+.04)*15)*.35);}}
   c=add(c,[92,174,197],stars(u,v)*.42);
  } else if(kind==="silicon-city"){
   const qx=(u-.66)*aspect,qy=v-.5,rx=qx*.88+qy*.48,ry=-qx*.48+qy*.88;
   c=blend([6,15,28],[15,43,53],ga(Math.hypot(qx,qy)*2.2));
   const gx=rx*25,gy=ry*25,ix=Math.floor(gx),iy=Math.floor(gy),fx=fract(gx),fy=fract(gy),lane=Math.min(Math.abs(fx-.12),Math.abs(fy-.12));
   const route=(hash(ix,iy)>.34?line(lane,.045):0);
   c=add(c,[25,103,103],route*.55);c=add(c,[47,91,97],line(Math.min(fx,fy),.025)*.3);
   const box=Math.max(Math.abs(rx)/.34,Math.abs(ry)/.29);
   if(box<1.17&&box>1.015){const pin=(line(fract((Math.abs(rx)>.34?ry:rx)*55)-.5,.20));c=blend(c,[205,148,69],pin*(.5+.45*ga((box-1.08)*13)));}
   if(box<1){const bevel=sm(.90,1,box),tex=fb(rx*100,ry*100);c=blend([15,27,42],[65,82,91],tex*.40);c=blend(c,[105,142,146],bevel*.72);
    if(box<.73){const panel=cl((.73-box)*25);const g1=fract(rx*46),g2=fract(ry*46),cell=hash(Math.floor(rx*46),Math.floor(ry*46));c=blend(c,[18,56,65],panel);c=add(c,[83,153,151],line(Math.min(g1,g2),.06)*.52);c=add(c,[209,130,54],(cell>.79?ga((g1-.5)*7)*ga((g2-.5)*7):0)*.8);}
    if(box<.30){c=blend([21,37,48],[99,151,154],ga(box*2)*.75);c=add(c,[90,235,219],line(box-.26,.018));}}
   c=add(c,[62,145,154],ga((box-1)*15)*.17);c=add(c,[200,119,49],ga((ry+.28)*70)*ga(rx*3)*.2);
  } else if(kind==="neural-constellation"){
   c=blend([5,12,30],[25,42,69],fb(u*5,v*6)*.8);c=add(c,[16,30,61],ga((v-.55+.2*Math.sin(u*5))*4)*.7);
   for(const [i,j,dx,dy,d] of edges){const a=nodes[i],xx=(u-a[0])*aspect,yy=v-a[1],t=cl((xx*dx+yy*dy)/d),dist2=(xx-t*dx)**2+(yy-t*dy)**2;if(dist2<.0006){const b=ga(Math.sqrt(dist2)*260),g=ga(Math.sqrt(dist2)*65);const pulse=.45+.55*ga((t-hash(i,j+2))*6);c=add(c,[39,130,171],g*.35);c=add(c,[102,200,234],b*pulse*.9);}}
   for(const [a,b,size] of nodes){let dx=(u-a)*aspect,dy=v-b,d2=dx*dx+dy*dy;if(d2<.008){let d=Math.sqrt(d2);c=add(c,[43,136,203],ga(d*42)*size*.75);c=add(c,[230,210,160],ga(d*220/size)*1.15);}}
   c=add(c,[135,174,223],stars(u,v)*.38);
  } else if(kind==="amber-vault"){
   const vx=(u-.66)*aspect,vy=v-.46,rad=Math.max(Math.abs(vx)/.9,Math.abs(vy)/.58);
   c=blend([10,14,24],[39,35,46],ga(rad*1.5));const depth=-Math.log(Math.max(.035,rad));
   const f=fract(depth*2.05),edge=line(f-.1,.036),band=sm(.10,.18,f)*(1-sm(.83,.96,f));
   c=blend(c,[79,57,51],band*.42);c=add(c,[255,146,56],edge*(.4+.55*cl(rad)));
   const angle=Math.atan2(vy/.58,vx/.9),rib=line(Math.sin(angle*12),.065);
   c=add(c,[157,105,66],rib*.34);c=add(c,[166,100,47],ga((f-.1)*13)*.25);
   if(v>.46){const floor=(v-.46),pers=(u-.66)/Math.max(.02,floor),tile=line(fract(pers*1.5)-.5,.035)*.7+line(fract(1/Math.max(.04,floor)*.28)-.5,.035)*.6;c=blend(c,[24,24,31],sm(.15,.55,floor)*.8);c=add(c,[113,69,44],tile*.5);c=add(c,[199,97,28],ga(vx*4)*ga(floor*4)*.35);}
   c=add(c,[254,180,90],ga(Math.hypot(vx,vy)*22)*.9);
  } else if(kind==="quantum-ribbons"){
   c=blend([9,10,26],[28,25,53],ga((u-.62)*2.7)*ga((v-.5)*3));
   for(let i=0;i<8;i++){const f=i/7,center=.52+.19*Math.sin(u*6.2+f*1.7)+.11*Math.sin(u*11-f*1.2)+f*.10-.05,spread=.024+.024*Math.sin(u*4+i*.7)**2,d=(v-center)/spread;
    const edge=ga((Math.abs(d)-.88)*5),fill=1-sm(.72,1.1,Math.abs(d)),light=cl(.5+.5*Math.cos(u*8+i*.55));
    const col=blend([16,119,142],[137,76,205],.5+.5*Math.sin(i*.7+u*3));
    c=add(c,col,ga(d*.45)*.13);c=blend(c,col,fill*(.3+.38*light));c=add(c,[106,208,233],edge*(.3+.4*light));c=add(c,[231,173,255],ga((d+.35)*8)*fill*.35);}
   c=add(c,[153,171,210],stars(u,v)*.23);
  } else throw Error("unknown artwork "+kind);
  const vignette=1-.19*cl((x*x+y*y)*.8),lift=.93+.07*ga((u-.65)*2);
  for(let k=0;k<3;k++)out[p+k]=Math.round(cl(c[k]*vignette*lift+grain,0,255));
 }
 return out;
}
export function encodePNG(rgb,w,h){
 const raw=new Uint8Array(h*(w*3+1)),stride=w*3;
 for(let y=0;y<h;y++){const off=y*(stride+1),s=y*stride;raw[off]=1;for(let x=0;x<stride;x++)raw[off+1+x]=(rgb[s+x]-(x>=3?rgb[s+x-3]:0))&255;}
 // Fixed-Huffman DEFLATE, greedy single-candidate LZ77. All PNG bytes reproducible with no dependencies.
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
 const chunks=[Uint8Array.from([137,80,78,71,13,10,26,10]),chunk("IHDR",Uint8Array.from([...be(w),...be(h),8,2,0,0,0])),chunk("IDAT",z),chunk("IEND",new Uint8Array())];
 const out=new Uint8Array(chunks.reduce((s,c)=>s+c.length,0));let pos=0;for(const c of chunks){out.set(c,pos);pos+=c.length;}return out;
}
