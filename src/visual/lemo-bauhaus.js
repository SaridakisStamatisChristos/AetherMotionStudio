import {BAUHAUS_PAPER,quantityScale} from '../core/lemo-bauhaus.js';
import {FORMATS,DEFAULT_FORMAT} from '../core/formats.js';
export function drawBauhausPaper(ctx,p,frames,format){
 const {logical:L,regions:{full:r}}=FORMATS[format??DEFAULT_FORMAT];
 ctx.save();ctx.globalAlpha=1;ctx.fillStyle=BAUHAUS_PAPER;ctx.fillRect(0,0,L.w,L.h);
 // Static tooth fixed in paper coordinates, with no mutable random state or external texture.
 ctx.fillStyle='#e7e2d7';
 for(let y=0;y<L.h;y+=19)for(let x=0;x<L.w;x+=19)ctx.fillRect(x+(x*7+y*11)%13,y+(x*3+y*5)%11,1,1);
 const grid=Math.max(0,Math.min(1,p*frames/18,(1-p)*frames/12));
 ctx.strokeStyle='#d9d3c7';ctx.lineWidth=1;ctx.beginPath();
 for(let x=r.x;x<=r.x+r.w;x+=48){ctx.moveTo(x,r.y);ctx.lineTo(x,r.y+r.h*grid);}
 for(let y=r.y;y<=r.y+r.h;y+=48){ctx.moveTo(r.x,y);ctx.lineTo(r.x+r.w*grid,y);}
 ctx.stroke();ctx.restore();
}
export function drawBauhausShape(ctx,x,p,start,frames){
 const b=x.box,cx=b.x+b.w/2,cy=b.y+b.h/2;
 const u=(p-start)/Math.max(1e-6,Math.min(x.end-start,1.5*30/frames));
 const scale=x.quantity?quantityScale(x.quantity,u):1,r=Math.min(b.w,b.h)*.5*scale;
 ctx.globalAlpha=1;ctx.fillStyle=x.tone.mark;
 if(x.shape==='rect')ctx.fillRect(cx-r,cy-r,r*2,r*2);
 else {ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();}
}
