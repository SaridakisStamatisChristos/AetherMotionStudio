// GPU-10 RP-06 pre-render budget (owner 2026-11-28: stop and ask; proposed limits 75 % GPU memory and free RAM − 1 GB;
// adjustable; an unmeasurable GPU → warn and check RAM only). Devices are injected: no test depends on this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BUDGET_DEFAULTS,BUDGET_COSTS,budgetLimits,estimateRender,checkBudget} from '../src/core/render-budget.js';
import {budgetGate,RenderBudgetError,usesThree} from '../scripts/render-budget.mjs';
import {jobBudgetEnv,budgetStop} from '../scripts/studio-server.mjs';
const film=(cinematic,extra={})=>({version:2,id:'t',shots:[{template:'cinematic-graph',backend:'three'}],...(cinematic?{renderProfile:'cinematic-v1',cinematic:{version:1,...cinematic}}:{}),...extra});
const std=film(null),cin=film({materials:'pbr-v1',post:'dof-v1'}),ao=film({materials:'pbr-v1',post:'dof-v1',occlusion:'gtao-v1'});
const big={gpuTotalMiB:8188,freeRamGB:12},small={gpuTotalMiB:4096,freeRamGB:12};
const env=x=>({AETHER_CONCURRENCY:'8',AETHER_GL:'vulkan',...x});

test('estimate: conservative against the GPU-10 measurements, grows with tabs, features and pixels',()=>{
 const g=(s,c)=>estimateRender(s,{concurrency:c,usesGpu:true}).gpuMiB;
 // measured peaks (RTX 4060 Laptop, vulkan): Standard ×8 1508, Cinematic ×8 4358, ×4 2345, + soft shadows ×8 4937 MiB
 for(const [s,c,measured] of [[std,8,1508],[cin,8,4358],[cin,4,2345],[ao,8,4937]]){const e=g(s,c);assert.ok(e>=measured&&e<=measured*1.25,c+' tabs: estimate '+e+' vs measured '+measured);}
 assert.ok(g(cin,8)>g(cin,4)&&g(ao,8)>g(cin,8)&&g(cin,8)>g(std,8));
 assert.ok(g({...cin,format:'square-v1'},8)<g(cin,8),'fewer pixels, smaller post buffers');
 assert.equal(estimateRender(std,{concurrency:8,usesGpu:false}).gpuMiB,null,'software GL / CPU: no GPU estimate');
 for(const c of [0,17,2.5,'8'])assert.throws(()=>estimateRender(std,{concurrency:c,usesGpu:true}),/concurrency/);
});

test('budget-v2 RAM: above every GPU-10 ×3 benchmark run and grows with the film length',()=>{
 const draft=film({characters:'soft-v1'}),r=(s,sec,c=8)=>estimateRender(s,{concurrency:c,usesGpu:true,seconds:sec}).ramGB;
 // max RAM growth over 3 runs (RTX 4060 Laptop, vulkan, 8 tabs): 44.1 s film and a 105.6 s Cinematic film
 for(const [name,s,sec,measured] of [['standard',std,44.1,3.00],['cinematic',cin,44.1,4.20],['soft shadows',ao,44.1,4.16],['draft',draft,44.1,3.92],['long cinematic',cin,105.6,5.13]]){
  const e=r(s,sec);assert.ok(e>=measured&&e<=measured*1.25,name+': estimate '+e+' vs measured '+measured);}
 assert.ok(r(cin,120)>r(cin,60)&&r(cin,60)>r(cin,30),'longer films need more RAM');
 const unknown=estimateRender(cin,{concurrency:8,usesGpu:true});assert.equal(unknown.lengthAssumed,true);assert.equal(unknown.seconds,60);assert.equal(unknown.ramGB,r(cin,60));
 assert.equal(estimateRender(cin,{concurrency:8,usesGpu:true,seconds:44.1}).lengthAssumed,false);
 for(const sec of [0,-5,NaN,Infinity,'60',86401])assert.throws(()=>estimateRender(cin,{concurrency:8,usesGpu:true,seconds:sec}),/seconds/,String(sec));
 // This laptop with 6.3 GB free: a 44 s Cinematic film goes straight through; a 106 s one stops and is offered fewer tabs.
 const laptop={gpuTotalMiB:8188,freeRamGB:6.34};
 assert.equal(checkBudget(cin,{concurrency:8,usesGpu:true,seconds:44.1},laptop).ok,true);
 const long=checkBudget(cin,{concurrency:8,usesGpu:true,seconds:105.6},laptop);assert.equal(long.ok,false);assert.ok(long.fitsConcurrency>=1&&long.fitsConcurrency<8);
 assert.ok(checkBudget(cin,{concurrency:long.fitsConcurrency,usesGpu:true,seconds:105.6},laptop).ok,'the offered tab count fits the same length');
 assert.equal(budgetGate({scene:cin,env:env(),device:laptop,seconds:44.1,log:()=>{}}).estimate.seconds,44.1,'the gate passes the length through');
});

test('decision: fits on the 8 GB card; stops with choices on a 4 GB card; names the largest tab count that fits',()=>{
 const ok=checkBudget(ao,{concurrency:8,usesGpu:true},big);assert.equal(ok.ok,true);assert.deepEqual(ok.diagnostics,[]);
 assert.equal(ok.allowed.gpuMiB,Math.floor(8188*.75));
 const no=checkBudget(cin,{concurrency:8,usesGpu:true},small);assert.equal(no.ok,false);
 const d=no.diagnostics.find(x=>x.severity==='error');assert.equal(d.code,'RP-06');assert.match(d.message,/GPU memory.*75 % of 4\.0 GB/);
 assert.ok(no.fitsConcurrency>=1&&no.fitsConcurrency<8);assert.ok(checkBudget(cin,{concurrency:no.fitsConcurrency,usesGpu:true},small).ok,'the suggested tab count really fits');
 assert.ok(!checkBudget(cin,{concurrency:no.fitsConcurrency+1,usesGpu:true},small).ok,'and it is the largest');
 assert.deepEqual(d.choices,['render anyway','render with '+no.fitsConcurrency+' parallel tabs (slower, less memory)','switch to GPU Standard','cancel']);
 // RAM: free − 1 GB
 const tight=checkBudget(std,{concurrency:8,usesGpu:true},{gpuTotalMiB:8188,freeRamGB:2});assert.equal(tight.ok,false);assert.match(tight.diagnostics[0].message,/RAM.*1 GB kept free/);
 assert.ok(!tight.diagnostics[0].choices.includes('switch to GPU Standard'),'a Standard film is not offered Standard');
});

test('unmeasurable GPU: a warning, RAM is still checked; software GL never checks GPU memory',()=>{
 const r=checkBudget(cin,{concurrency:8,usesGpu:true},{gpuTotalMiB:null,freeRamGB:12});assert.equal(r.ok,true);
 assert.deepEqual(r.diagnostics.map(x=>[x.severity,x.path]),[['warning','device.gpu']]);
 assert.equal(checkBudget(cin,{concurrency:8,usesGpu:true},{gpuTotalMiB:null,freeRamGB:1}).ok,false,'RAM still stops it');
 const sw=budgetGate({scene:cin,env:env({AETHER_GL:'swangle'}),device:{gpuTotalMiB:null,freeRamGB:12},log:()=>{}});assert.equal(sw.estimate.usesGpu,false);assert.equal(sw.decision,'within');
});

test('limits: defaults, percent and gigabytes from settings or env, bad values refused',()=>{
 assert.deepEqual(budgetLimits(),BUDGET_DEFAULTS);assert.deepEqual(BUDGET_DEFAULTS,{gpuShare:.75,ramKeepGB:1});
 assert.deepEqual(budgetLimits({gpuSharePct:'60',ramKeepGB:'2'}),{gpuShare:.6,ramKeepGB:2});assert.deepEqual(budgetLimits({gpuSharePct:'',ramKeepGB:''}),BUDGET_DEFAULTS);
 for(const v of ['5','99','abc',-1])assert.throws(()=>budgetLimits({gpuSharePct:v}),/GPU memory share/);
 for(const v of ['-1','40','x'])assert.throws(()=>budgetLimits({ramKeepGB:v}),/RAM to keep free/);
 assert.equal(BUDGET_COSTS.margin>1,true,'estimates are conservative');
});

test('gate: stop (RP-06 error with the ways to choose), render anyway on request, fewer tabs fit, bad override value refused',()=>{
 assert.throws(()=>budgetGate({scene:cin,env:env(),device:small,log:()=>{}}),e=>e instanceof RenderBudgetError&&e.code==='RP-06'&&/AETHER_BUDGET=override/.test(e.message)&&/AETHER_CONCURRENCY=\d/.test(e.message));
 const logs=[];const o=budgetGate({scene:cin,env:env({AETHER_BUDGET:'override'}),device:small,log:m=>logs.push(m)});assert.equal(o.decision,'override');assert.match(logs.join(' '),/rendering anyway/);
 const fit=checkBudget(cin,{concurrency:8,usesGpu:true},small).fitsConcurrency;assert.equal(budgetGate({scene:cin,env:env({AETHER_CONCURRENCY:String(fit)}),device:small,log:()=>{}}).decision,'within');
 assert.throws(()=>budgetGate({scene:cin,env:env({AETHER_BUDGET:'yes'}),device:big}),/AETHER_BUDGET must be override/);
 const share=budgetGate({scene:cin,env:env({AETHER_GPU_SHARE:'90'}),device:{gpuTotalMiB:6144,freeRamGB:12},log:()=>{}});assert.equal(share.limits.gpuShare,.9);assert.equal(share.decision,'within');
 assert.throws(()=>budgetGate({scene:cin,env:env(),device:{gpuTotalMiB:6144,freeRamGB:12},log:()=>{}}),/RP-06/,'the same card at the default 75 % stops');
 assert.equal(usesThree({version:2,shots:[{template:'cinematic-graph',backend:'cpu'}]}),false);
});

test('Studio: job options become render settings (validated); a stop is read back from the job log',()=>{
 assert.deepEqual(jobBudgetEnv({}),{});
 assert.deepEqual(jobBudgetEnv({budget:'override',concurrency:3,limits:{gpuSharePct:60,ramKeepGB:2}}),{AETHER_BUDGET:'override',AETHER_CONCURRENCY:'3',AETHER_GPU_SHARE:'60',AETHER_RAM_KEEP_GB:'2'});
 for(const bad of [{budget:'yes'},{concurrency:0},{concurrency:17},{concurrency:'4'},{limits:{gpuSharePct:5}},{limits:{ramKeepGB:99}},{limits:{other:1}},{limits:[]}])assert.throws(()=>jobBudgetEnv(bad),e=>e.status===400,JSON.stringify(bad));
 let err;try{budgetGate({scene:cin,env:env(),device:small,log:()=>{}});}catch(e){err=e;}
 const s=budgetStop('Rendering…\n'+err.message+'\n');assert.equal(s.stopped,true);assert.match(s.reason,/GPU memory/);assert.equal(s.fitsConcurrency,checkBudget(cin,{concurrency:8,usesGpu:true},small).fitsConcurrency);assert.equal(s.cinematic,true);
 assert.equal(budgetStop('Native CLI exited 1'),null,'other failures show no budget choices');
});
