// Native point rasterization of the pinned analytic model's geometry samples.
// Positions/colours come from the source; the Canvas glow is a versioned adaptation.
export default async function create(s){
 const canvas=s.document.createElement('canvas');canvas.width=1920;canvas.height=1080;s.document.body.append(canvas);const g=canvas.getContext('2d');
 const data=await(await s.fetch('particles/particles.json')).json();
 if(data.version!==1||data.fps!==60||data.stride!==7||data.points>30000||data.chunks.length>64)throw Error('Invalid Firefly geometry contract');
 let prepared=null,chunk=null,chunkID=-1;
 s.window.prepare=async t=>{
  const fi=Math.min(t*data.fps,Math.ceil(data.duration*data.fps)),ci=Math.min(Math.floor(fi/60),data.chunks.length-1),meta=data.chunks[ci];
  if(ci!==chunkID){const bytes=await(await s.fetch('particles/'+meta.file)).arrayBuffer(),stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),raw=await new Response(stream).arrayBuffer();
   if(raw.byteLength!==(meta.last-meta.first+1)*data.points*7*4)throw Error('Firefly geometry size differs');chunk=new Float32Array(raw);chunkID=ci;
  }
  prepared={t,a:Math.min(Math.floor(fi)-meta.first,meta.last-meta.first),b:Math.min(Math.ceil(fi)-meta.first,meta.last-meta.first),u:fi-Math.floor(fi)};
 };
 const sprites=new Map();
 function sprite(r,g,b,level){const key=[r,g,b,level].join(',');if(sprites.has(key))return sprites.get(key);const c=s.document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),v=x.createRadialGradient(32,32,0,32,32,32);v.addColorStop(0,`rgba(${r},${g},${b},1)`);v.addColorStop(.12,`rgba(${r},${g},${b},.8)`);v.addColorStop(.4,`rgba(${r},${g},${b},.13)`);v.addColorStop(1,`rgba(${r},${g},${b},0)`);x.fillStyle=v;x.fillRect(0,0,64,64);sprites.set(key,c);return c;}
 // Finite sprite palette is prepared once. No asset I/O or unbounded caches in draw.
 const palette=[];for(let r=0;r<4;r++)for(let gg=0;gg<4;gg++)for(let b=0;b<4;b++)palette.push(sprite(r*85,gg*85,b*85,0));
 s.window.render=t=>{if(prepared?.t!==t)throw Error('Firefly frame not prepared');const {a,b,u}=prepared,n=data.points,stride=n*7;g.fillStyle='#030708';g.fillRect(0,0,1920,1080);g.globalCompositeOperation='lighter';
  for(let i=0;i<n;i++){const j=a*stride+i*7,k=b*stride+i*7,v=q=>chunk[j+q]+(chunk[k+q]-chunk[j+q])*u,x=v(0),y=v(1),lvl=Math.max(0,Math.min(4,v(2))),lum=Math.max(0,v(3));if(lum<.0001||x<-100||x>2020||y<-100||y>1180)continue;const r=Math.max(0,Math.min(3,Math.round(v(4)*3))),gg=Math.max(0,Math.min(3,Math.round(v(5)*3))),bl=Math.max(0,Math.min(3,Math.round(v(6)*3))),size=7*Math.pow(2.15,lvl);g.globalAlpha=Math.min(1,Math.sqrt(lum)*.7);g.drawImage(palette[r*16+gg*4+bl],x-size/2,y-size/2,size,size);}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
 };
 s.window.READY=true;return s.window;
}
