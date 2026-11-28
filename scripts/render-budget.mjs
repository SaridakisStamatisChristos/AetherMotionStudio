// GPU-10 RP-06 gate for every native render (renderNative, and early in produce.mjs before speech preparation).
// Owner 2026-11-28: "Stop and ask": a film that probably does not fit this computer does not start; the error names
// the person's choices. Settings: AETHER_GPU_SHARE (percent, default 75), AETHER_RAM_KEEP_GB (default 1),
// AETHER_BUDGET=override ("render anyway"), AETHER_CONCURRENCY (fewer parallel tabs). The Studio passes the same.
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {renderSettings} from './perf-options.mjs';
import {budgetLimits,checkBudget} from '../src/core/render-budget.js';
const SOFTWARE_GL=['swangle','swiftshader'];
export class RenderBudgetError extends Error{constructor(report){const d=report.diagnostics.find(x=>x.severity==='error');
 super('RP-06 over-budget: '+d.message+'. Choices: '+d.choices.map(c=>c==='render anyway'?'render anyway (AETHER_BUDGET=override; Studio: Render anyway)':/^render with (\d+)/.test(c)?c+' (AETHER_CONCURRENCY='+/^render with (\d+)/.exec(c)[1]+')':c).join('; ')+'.');
 this.name='RenderBudgetError';this.code='RP-06';this.report=report;}}
// The GPU's total memory in MiB (NVIDIA via nvidia-smi), or null when it cannot be measured (other vendors, macOS,
// no driver tool). Never guessed.
// The system environment (PATH) is always used to find the tool, whatever render settings are passed.
export function gpuTotalMiB(){
 try{const p=spawnSync('nvidia-smi',['--query-gpu=memory.total','--format=csv,noheader,nounits'],{env:process.env,encoding:'utf8',timeout:15000,windowsHide:true});
  if(p.status!==0)return null;const v=Number(String(p.stdout).trim().split(/\r?\n/)[0]);return Number.isFinite(v)&&v>0?v:null;}catch{return null;}
}
export function probeDevice(env=process.env,{usesGpu}={}){return {gpuTotalMiB:usesGpu?gpuTotalMiB():null,freeRamGB:Math.round(os.freemem()/2**30*100)/100};}
export const usesThree=scene=>scene?.version===2&&scene.shots.some(s=>s.template==='cinematic-graph'&&s.backend==='three');
// device may be injected (tests); returns the report with decision 'within' | 'override'; throws RenderBudgetError.
export function budgetGate({scene,env=process.env,device=null,log=m=>console.warn(m)}){
 const {concurrency,gl}=renderSettings(env),usesGpu=usesThree(scene)&&!SOFTWARE_GL.includes(gl);
 const b=env.AETHER_BUDGET;if(b!==undefined&&b!==''&&b!=='override')throw Error('AETHER_BUDGET must be override or unset');
 const limits=budgetLimits({gpuSharePct:env.AETHER_GPU_SHARE,ramKeepGB:env.AETHER_RAM_KEEP_GB});
 const report=checkBudget(scene,{concurrency,usesGpu},device??probeDevice(env,{usesGpu}),limits);
 for(const d of report.diagnostics.filter(x=>x.severity==='warning'))log('WARNING RP-06: '+d.message);
 if(report.ok)return {...report,decision:'within'};
 if(b==='override'){log('WARNING RP-06: over budget, rendering anyway on request: '+report.diagnostics.find(x=>x.severity==='error').message);return {...report,decision:'override'};}
 throw new RenderBudgetError(report);
}
