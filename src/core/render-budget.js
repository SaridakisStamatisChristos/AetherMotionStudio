// GPU-10 RP-06 pre-render budget check (owner 2026-11-28: "Stop and ask"; keep the proposed limits; adjustable in the
// Studio's Advanced view and by environment variables; a GPU whose memory cannot be measured → warn and check RAM only).
// Pure: the estimate of what a film needs on this machine, and the decision against the device and the limits.
// Limits are relative to the rendering machine (CAMPAIGN_B_PROTOCOL.md "Budget"): GPU memory ≤ gpuShare of the device,
// RAM growth ≤ free RAM − ramKeepGB. Wall time is never predicted or used to block (it is measured and reported).
import {FORMATS,DEFAULT_FORMAT} from './formats.js';
// budget-v2 (GPU-10 step 3, owner 2026-11-29 "Re-measure, count length"): RAM gets a per-minute term; GPU costs are
// unchanged from budget-v1 (they stayed above every ×3 benchmark run).
export const BUDGET_VERSION='budget-v2';
export const BUDGET_DEFAULTS=Object.freeze({gpuShare:.75,ramKeepGB:1});
export const BUDGET_LIMITS=Object.freeze({gpuShare:[.1,.95],ramKeepGB:[0,32]});
// Costs measured on the reference machine (GPU-10 calibration 2026-11-28: RTX 4060 Laptop 8 GB, vulkan, 1080×1920,
// gpu08-classroom film; peak GPU memory Standard ×8 tabs 1508 MiB, Cinematic depth of field ×8 4358 MiB and ×4 2345 MiB,
// + soft shadows ×8 4937 MiB; RAM growth 2.5–3.7 GB, noisy). Per parallel render tab, plus a fixed base; full-frame
// buffers (post effects) scale with the frame's pixel count. `margin` makes the estimate conservative.
export const BUDGET_COSTS=Object.freeze({refPixels:1080*1920,margin:1.1,
 gpu:Object.freeze({baseMiB:340,tabMiB:150,cinematicTabMiB:60,dofTabMiB:300,aoTabMiB:75}),
 // RAM: budget-v1 fitted the single 8-tab calibration runs (Standard 2.48 GB, Cinematic 3.60, + soft shadows 3.72) and
 // came out low in the GPU-10 ×3 benchmark (max growth: Standard 3.00, Cinematic 4.20, + soft shadows 4.16, Draft 3.92
 // on the 44 s film; Cinematic 5.13 on a 106 s film). budget-v2 adds minuteGB (≈ 0.83 GB per extra minute measured
 // between the two lengths) so every measured run is covered; per-tab costs unchanged. System-wide RAM is noisy.
 ram:Object.freeze({baseGB:.4,tabGB:.26,cinematicTabGB:.14,minuteGB:.85}),defaultSeconds:60});
const bad=(p,m)=>{throw Error(p+': '+m)};
// Limits from Studio settings or environment variables (percent and gigabytes as typed by people).
export function budgetLimits({gpuSharePct,ramKeepGB}={}){
 const L={...BUDGET_DEFAULTS};
 if(gpuSharePct!==undefined&&gpuSharePct!==''){const v=Number(gpuSharePct);if(!Number.isFinite(v)||v<BUDGET_LIMITS.gpuShare[0]*100||v>BUDGET_LIMITS.gpuShare[1]*100)bad('GPU memory share','a percentage from '+BUDGET_LIMITS.gpuShare[0]*100+' to '+BUDGET_LIMITS.gpuShare[1]*100+' required');L.gpuShare=v/100;}
 if(ramKeepGB!==undefined&&ramKeepGB!==''){const v=Number(ramKeepGB);if(!Number.isFinite(v)||v<BUDGET_LIMITS.ramKeepGB[0]||v>BUDGET_LIMITS.ramKeepGB[1])bad('RAM to keep free','gigabytes from '+BUDGET_LIMITS.ramKeepGB[0]+' to '+BUDGET_LIMITS.ramKeepGB[1]+' required');L.ramKeepGB=v;}
 return L;
}
// What one native render of `scene` needs with `concurrency` tabs. usesGpu: a Three film on a hardware GL route.
// seconds: the film's length (renders pass it; when absent a 60 s film is assumed and the estimate says so).
export function estimateRender(scene,{concurrency,usesGpu,seconds}){
 if(!Number.isSafeInteger(concurrency)||concurrency<1||concurrency>16)bad('concurrency','1–16 required');
 const lengthKnown=seconds!==undefined&&seconds!==null;
 if(lengthKnown&&!(Number.isFinite(seconds)&&seconds>0&&seconds<=86400))bad('seconds','a positive film length required');
 const sec=lengthKnown?seconds:BUDGET_COSTS.defaultSeconds;
 const C=BUDGET_COSTS,f=FORMATS[scene?.format??DEFAULT_FORMAT]??FORMATS[DEFAULT_FORMAT],k=f.width*f.height/C.refPixels;
 const cine=scene?.renderProfile==='cinematic-v1',x=cine?scene.cinematic??{}:{},dof=x.post==='dof-v1',ao=x.occlusion==='gtao-v1';
 const parts={base:C.gpu.baseMiB,tabs:C.gpu.tabMiB*concurrency,cinematic:cine?C.gpu.cinematicTabMiB*concurrency:0,depthOfField:dof?C.gpu.dofTabMiB*k*concurrency:0,softShadows:ao?C.gpu.aoTabMiB*k*concurrency:0};
 // Original Memphis uses fixed 2x colour/normal targets and a 4096 shadow map. Reserve their cost explicitly;
 // this opt-in allowance does not alter historical budget-v2 estimates or claim a measured performance result.
 const lemo=scene?.shots?.some(s=>s.lemo?.scene==='memphis-diorama');if(lemo)parts.lemoScene=650*concurrency;
 const gpuMiB=usesGpu?Math.round(Object.values(parts).reduce((a,b)=>a+b,0)*C.margin):null;
 const ramGB=Math.round((C.ram.baseGB+concurrency*(C.ram.tabGB+(cine?C.ram.cinematicTabGB:0)+(lemo ? .35 : 0))+C.ram.minuteGB*sec/60)*C.margin*100)/100;
 return {version:BUDGET_VERSION,concurrency,usesGpu,seconds:Math.round(sec*10)/10,lengthAssumed:!lengthKnown,gpuMiB,ramGB,parts:usesGpu?parts:null,features:{cinematic:cine,depthOfField:dof,softShadows:ao}};
}
// Decision. device: {gpuTotalMiB: number|null (null = could not be measured), freeRamGB: number}.
// Returns {ok, diagnostics, fitsConcurrency}: ok false = over budget (RP-06 error with the person's choices).
export function checkBudget(scene,{concurrency,usesGpu,seconds},device,limits=BUDGET_DEFAULTS){
 const e=estimateRender(scene,{concurrency,usesGpu,seconds}),d=[],gpuAllow=usesGpu&&Number.isFinite(device?.gpuTotalMiB)?Math.floor(device.gpuTotalMiB*limits.gpuShare):null;
 const ramAllow=Number.isFinite(device?.freeRamGB)?Math.round((device.freeRamGB-limits.ramKeepGB)*100)/100:null;
 const fits=c=>{const x=estimateRender(scene,{concurrency:c,usesGpu,seconds});return (gpuAllow===null||x.gpuMiB<=gpuAllow)&&(ramAllow===null||x.ramGB<=ramAllow);};
 if(usesGpu&&gpuAllow===null)d.push({code:'RP-06',severity:'warning',path:'device.gpu',message:'GPU memory could not be measured on this machine; only free RAM is checked',choices:['continue']});
 if(ramAllow===null)d.push({code:'RP-06',severity:'warning',path:'device.ram',message:'free RAM could not be measured; only GPU memory is checked',choices:['continue']});
 const overGpu=gpuAllow!==null&&e.gpuMiB>gpuAllow,overRam=ramAllow!==null&&e.ramGB>ramAllow;
 let fitsConcurrency=null;for(let c=concurrency-1;c>=1;c--)if(fits(c)){fitsConcurrency=c;break;}
 if(overGpu||overRam){
  const why=[overGpu?'needs about '+(e.gpuMiB/1024).toFixed(1)+' GB of GPU memory; the limit here is '+(gpuAllow/1024).toFixed(1)+' GB ('+Math.round(limits.gpuShare*100)+' % of '+(device.gpuTotalMiB/1024).toFixed(1)+' GB)':null,
   overRam?'needs about '+e.ramGB.toFixed(1)+' GB of RAM; '+Math.max(0,ramAllow).toFixed(1)+' GB may be used now ('+device.freeRamGB.toFixed(1)+' GB free, '+limits.ramKeepGB+' GB kept free)':null].filter(Boolean);
  d.push({code:'RP-06',severity:'error',path:'render.budget',message:'this film probably does not fit this computer with '+concurrency+' parallel tabs: '+why.join('; '),
   choices:['render anyway',...(fitsConcurrency?['render with '+fitsConcurrency+' parallel tab'+(fitsConcurrency>1?'s':'')+' (slower, less memory)']:[]),...(e.features.cinematic?['switch to GPU Standard']:[]),'cancel']});}
 return {version:BUDGET_VERSION,ok:!(overGpu||overRam),estimate:e,limits:{...limits},device:{gpuTotalMiB:usesGpu?device?.gpuTotalMiB??null:null,freeRamGB:device?.freeRamGB??null},allowed:{gpuMiB:gpuAllow,ramGB:ramAllow},fitsConcurrency,diagnostics:d};
}
