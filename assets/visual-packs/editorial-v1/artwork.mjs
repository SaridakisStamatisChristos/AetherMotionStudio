// Original AetherMotion Studio editorial artwork; no external resources.
export function renderArtwork(slug,w=1280,h=720){
 const a=new Uint8Array(w*h*3),i0=['solstice','paper-mountains','nocturne','eclipse','silk-current','terracotta','contour-atlas','prism-lab'].indexOf(slug);
 if(i0<0||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>4000000)throw Error('invalid artwork');
 const clamp=(v,l=0,u=1)=>Math.max(l,Math.min(u,v)), mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*clamp(t)), shade=(c,k)=>c.map(v=>v*k), smooth=(x)=>{x=clamp(x);return x*x*(3-2*x);}, edge=(d)=>smooth(.5-d*h*.72), fract=x=>x-Math.floor(x);
 const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos, hypot=Math.hypot, abs=Math.abs;
 const ellipse=(x,y,cx,cy,rx,ry)=> (hypot((x-cx)/rx,(y-cy)/ry)-1)*Math.min(rx,ry);
 const rect=(x,y,cx,cy,rx,ry)=>Math.max(abs(x-cx)-rx,abs(y-cy)-ry);
 const arch=(x,y,cx,cy,r,bottom)=>Math.max(abs(x-cx)-r, y-bottom, y<cy?hypot(x-cx,y-cy)-r:-1);
 const ridge=(x,k)=>.47+k*.085 + .07*sin(x*3.1+k*.7)+.035*sin(x*8.6+k*2)+.018*cos(x*18.2-k)+.008*sin(x*37+k);
 const hash=(n)=>{n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;};
 const towers=Array.from({length:29},(_,j)=>({x:.68+j*.0402,top:.28+hash(j+292)*.35,half:.012+hash(j+110)*.009,seed:j}));
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){
 const x=(px+.5)/h,y=(py+.5)/h,ux=x/(w/h),v=py/h, grain=(hash((px>>1)+Math.imul(py>>1,7919)+i0*101)-.5)*1.8;
 let c=[0,0,0];const put=(col,d,op=1)=>{const t=edge(d)*op;if(t>0)c=mix(c,col,t);};
 if(i0===0){
  c=mix([15,23,37],[169,94,63],smooth(y*.9));const sun=ellipse(x,y,1.235,.40,.265,.265);
  put(mix([255,220,147],[193,76,45],y*.8),sun);
  if(sun<0)put([255,232,174],abs(fract(y*49)-.5)*.020-.001,.28);
  const a1=arch(x,y,1.22,.47,.44,1.02),a2=arch(x,y,1.22,.47,.315,1.02);
  put(mix([33,43,54],[12,18,28],y),Math.max(a1,-a2));
  put([222,158,96],abs(a1)-.0023,.85);put([116,81,62],abs(a2)-.0025);
  for(let k=0;k<6;k++){const top=.75+k*.044;put(mix([48,54,63],[17,25,38],k/5),Math.max(top-y,abs(x-1.22)-(.32+k*.08)));put([156,109,77],Math.max(abs(y-top)-.0018,abs(x-1.22)-(.32+k*.08)),.7);}
  put([22,31,43],.80-y,.45);
 }else if(i0===1){
  c=mix([232,219,190],[178,197,195],y);put([189,57,51],ellipse(x,y,1.23,.37,.22,.22));
  for(let k=0;k<5;k++){const d=ridge(x,k)-y;const colors=[[116,142,146],[79,113,128],[54,84,108],[34,58,81],[21,37,55]];put(colors[k],d);if(d<0)put(mix(colors[k],[215,218,191],.5),abs(d)-.0017,.45);}
  const r=ridge(x,4);if(y>r){let l=sin(x*56+y*15)+.6*cos(y*95+x*5);put([131,157,162],abs(l)-.06,.12);}
 }else if(i0===2){
  c=mix([10,14,32],[86,42,76],smooth(y));put([236,157,105],ellipse(x,y,1.32,.30,.15,.15),.95);
  for(let j=0;j<towers.length;j++){let t=towers[j];if(abs(x-t.x)>t.half+.003)continue;let d=Math.max(abs(x-t.x)-t.half,t.top-y,y-.70);put([15+j%3*6,22+j%3*5,39+j%3*8],d);if(d<0&&y>t.top+.012&&y<.68){let xx=fract((x-t.x+t.half)*100),yy=fract((y-t.top)*53);if(xx>.25&&xx<.68&&yy>.22&&yy<.66&&hash(j*791+Math.floor((y-t.top)*53)*31+Math.floor(xx*3))>.35)put(j%3?[226,143,90]:[91,208,218],-1,.85);}
   if(y>.70&&y<.95&&abs(x-t.x)<t.half*.9&&sin(y*177+j*3)>0)put([121,66,93],-1,(.95-y)*1.9);
  }
  put([160,103,116],abs(y-.704)-.0018,.8);put([10,18,35],.93-y,.45);
 }else if(i0===3){
  let dx=x-1.22,dy=y-.49,r=hypot(dx,dy),ang=Math.atan2(dy,dx);
  c=mix([9,13,31],[45,39,83],Math.exp(-((r-.32)**2)/.14));
  let gx=Math.floor(x*105),gy=Math.floor(y*105),star=hash(gx+gy*911);if(star>.987&&r>.32){const sr=hypot(fract(x*105)-.5,fract(y*105)-.5);put([204,216,240],(sr-.09)/105,star);}
  let fil=.55+.23*sin(ang*19+sin(ang*7)*2)+.13*cos(ang*43);let glow=Math.exp(-abs(r-.259)*55)*(.42+fil*.6);
  c=mix(c,[255,159,83],glow*.84);put([255,237,192],abs(r-.258)-.0021,.9);
  put(mix([5,8,17],[16,21,38],smooth((dy+.26)*1.8)),r-.252);
  put([101,142,196],abs(r-.252)-.0007,.38);
  const orbit=hypot((x-1.22)*.73,(y-.49+(x-1.22)*.23)*2.5);
  if(r>.28)put([106,119,164],abs(orbit-.42)-.0013,.45);
 }else if(i0===4){
  c=mix([9,24,36],[23,57,67],y);
  const colors=[[12,59,68],[30,113,116],[69,162,150],[211,164,92],[36,109,118],[14,57,72],[113,173,165]];
  for(let j=0;j<7;j++){const f=.14+j*.13+.11*sin(x*3.0+j*.37)+.07*sin(x*5.7-j*.24);const d=y-f;const wid=.055+.035*cos(x*2+j);const t=clamp((d/wid+1)/2);const col=mix(shade(colors[j],.45),mix(colors[j],[242,226,173],.42),Math.pow(sin(t*Math.PI),.7));put(col,abs(d)-wid);put(mix(colors[j],[255,229,167],.55),abs(d+wid*.84)-.0018,.75); }
 }else if(i0===5){
  c=mix([228,211,172],[199,177,142],y);
  put([37,63,62],rect(x,y,1.32,.53,.42,.40));put([170,77,52],ellipse(x,y,1.18,.39,.255,.255));
  put([225,173,88],arch(x,y,1.39,.54,.22,.91));put([38,63,65],arch(x,y,1.39,.54,.13,.92));
  put([241,223,174],rect(x,y,.94,.70,.16,.18));
  for(let j=0;j<12;j++){let rr=.14+j*.018;put([92,69,55],Math.max(abs(hypot(x-.86,y-.77)-rr)-.0011, .77-y, x-1.12),.65);}
  put([160,81,54],rect(x,y,1.57,.82,.16,.055));
 }else if(i0===6){
  const dx=x-1.23,dy=y-.53,r=hypot(dx*1.04,dy*1.35);
  const z=r+.043*sin(dx*17+dy*8)+.035*sin(dy*21-dx*5)+.014*cos(dx*41+dy*27);
  c=mix([11,40,47],[41,88,83],smooth(1-r));
  const l=abs(fract(z*24)-.5);put([105,160,139],(l-.028)/24,.65);const m=abs(fract(z*6)-.5);put([189,197,141],(m-.016)/6,.72);
  put([213,157,89],abs(hypot(dx,dy)-.060)-.0017);
  put([226,181,114],ellipse(x,y,1.23,.53,.011,.011));
  put([195,185,126],Math.max(abs(dx)-.0009,abs(dy)-.088),.75);put([195,185,126],Math.max(abs(dy)-.0009,abs(dx)-.088),.75);
 }else{
  c=mix([10,19,37],[42,48,76],Math.exp(-((x-1.16)**2+(y-.5)**2)*3));
  const beam=.48;put([193,223,235],Math.max(abs(y-beam)-.006,x-1.03),.9);
  for(let j=0;j<6;j++){let yy=.48+(x-1.19)*(-.27+j*.105),pal=[[240,85,92],[242,160,81],[234,220,104],[99,213,167],[85,164,236],[171,113,237]];put(pal[j],Math.max(abs(y-yy)-.006,1.19-x),.86);}
  const top=.24,bottom=.79,left=1.04,right=1.49,mid=1.25;
  const d=Math.max((top+(mid-x)*1.18)-y,(top+(x-mid)*1.03)-y,y-bottom,left-x,x-right);
  if(d<0)c=mix(c,mix([54,99,128],[162,216,226],smooth((x-left)/.45)),.44);
  put([164,223,230],abs(d)-.0025,.9);
  put([108,185,218],Math.max(abs(x-mid)-.0019,top-y,y-bottom),.75);
  put([187,221,227],Math.max(abs(y-(.79-(x-mid)*.23))-.0019,left-x,x-right),.75);
 }
 // restrained analog grain and edge darkening; preserve left-side typography space
 const vign=1-.12*clamp(hypot(ux-.53,y-.48));const p=(py*w+px)*3;
 for(let k=0;k<3;k++)a[p+k]=Math.round(clamp(c[k]*vign+grain,0,255));
 }
 return a;
}
export function encodePNG(rgb,w,h){
 const raw=new Uint8Array(h*(w*3+1));for(let y=0;y<h;y++){const off=y*(w*3+1),src=y*w*3;raw[off]=1;for(let x=0;x<w*3;x++)raw[off+1+x]=(rgb[src+x]-(x>=3?rgb[src+x-3]:0))&255;}
 const z=[0x78,0x01];let bits=0,nb=0;const write=(v,n)=>{bits|=v<<nb;nb+=n;while(nb>=8){z.push(bits&255);bits>>>=8;nb-=8;}};const rev=(v,n)=>{let r=0;while(n--){r=(r<<1)|(v&1);v>>>=1;}return r;};
 const sym=v=>{if(v<144)write(rev(v+48,8),8);else if(v<256)write(rev(v-144+400,9),9);else if(v<280)write(rev(v-256,7),7);else write(rev(v-280+192,8),8);};
 const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 const db=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],de=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
 const last=new Int32Array(65536);last.fill(-1);const key=i=>((raw[i]*251+raw[i+1])*251+raw[i+2])&65535;
 write(3,3);let i=0;
 while(i<raw.length){let n=0,d=0;if(i+2<raw.length){const k=key(i),p=last[k];last[k]=i;if(p>=0&&i-p<=32768){const max=Math.min(258,raw.length-i);while(n<max&&raw[p+n]===raw[i+n])n++;d=i-p;}}
 if(n>=3){let l=lb.length-1;while(lb[l]>n)l--;sym(257+l);write(n-lb[l],le[l]);let s=db.length-1;while(db[s]>d)s--;write(rev(s,5),5);write(d-db[s],de[s]);for(let j=1;j<n&&i+j+2<raw.length;j++)last[key(i+j)]=i+j;i+=n;}else{sym(raw[i]);i++;}}
 sym(256);if(nb)z.push(bits&255);
 let s1=1,s2=0;for(const b of raw){s1=(s1+b)%65521;s2=(s2+s1)%65521;}
 const be=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255];z.push(...be((s2<<16)|s1));
 const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
 const chunk=(name,data)=>{const out=new Uint8Array(data.length+12),type=Array.from(name,c=>c.charCodeAt(0));out.set(be(data.length));out.set(type,4);out.set(data,8);let crc=0xffffffff;for(let j=4;j<out.length-4;j++)crc=table[(crc^out[j])&255]^(crc>>>8);out.set(be((crc^0xffffffff)>>>0),out.length-4);return out;};
 const chunks=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',new Uint8Array([...be(w),...be(h),8,2,0,0,0])),chunk('IDAT',new Uint8Array(z)),chunk('IEND',new Uint8Array(0))];const out=new Uint8Array(chunks.reduce((s,c)=>s+c.length,0));let o=0;for(const c of chunks){out.set(c,o);o+=c.length;}return out;
}
