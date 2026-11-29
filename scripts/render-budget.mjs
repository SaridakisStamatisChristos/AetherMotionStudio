// GPU-10 RP-06 gate for every native render (renderNative, and early in produce.mjs before speech preparation).
// Owner 2026-11-28: "Stop and ask": a film that probably does not fit this computer does not start; the error names
// the person's choices. Settings: AETHER_GPU_SHARE (percent, default 75), AETHER_RAM_KEEP_GB (default 1),
// AETHER_BUDGET=override ("render anyway"), AETHER_CONCURRENCY (fewer parallel tabs). The Studio passes the same.
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {renderSettings} from './perf-options.mjs';
import {budgetLimits,checkBudget} from '../src/core/render-budget.js';
import {DRAFT_VERSION,validTier,draftScene,softwareMinutes} from '../src/core/render-quality.js';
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
// GPU-10 quality tiers (owner: Draft for computers without a graphics card; "Suggest + manual"). AETHER_QUALITY:
// unset = not chosen, 'full' or 'draft'. A Cinematic film about to render on software GL with no tier chosen stops and
// asks (RP-05 software-gl, now a stop with choices); an explicit tier always renders.
export class RenderQualityError extends Error{constructor(info){super('RP-05 software-gl-stop: this Cinematic film would render without a graphics card (software GL '+info.gl+'), about '+info.fullMinutes+' min at full quality on a computer like the reference. Choices: render as Draft, about '+info.draftMinutes+' min (AETHER_QUALITY=draft; Studio: Render as Draft); render full Cinematic anyway (AETHER_QUALITY=full); cancel.');this.name='RenderQualityError';this.code='RP-05';this.info=info;}}
export function qualityGate({scene,env=process.env,frames,threads=os.cpus().length,log=m=>console.warn(m)}){
 const raw=env.AETHER_QUALITY,chosen=raw===undefined||raw===''?null:validTier(raw,'AETHER_QUALITY'),{gl}=renderSettings(env),cine=scene?.renderProfile==='cinematic-v1';
 if(cine&&chosen===null&&usesThree(scene)&&SOFTWARE_GL.includes(gl))throw new RenderQualityError({gl,frames,draftMinutes:softwareMinutes(frames,'draft',threads),fullMinutes:softwareMinutes(frames,'full',threads)});
 if(chosen!=='draft')return {tier:'full',version:null,scene,dropped:[]};
 const d=draftScene(scene);if(d.dropped.length)log('DRAFT ('+DRAFT_VERSION+'): leaves out '+d.dropped.join(', ')+'; story, characters, 3D visuals, captions and sound unchanged');
 return {tier:'draft',version:DRAFT_VERSION,scene:d.scene,dropped:d.dropped};
}
export const usesThree=scene=>scene?.version===2&&scene.shots.some(s=>s.template==='cinematic-graph'&&s.backend==='three');
// device may be injected (tests); returns the report with decision 'within' | 'override'; throws RenderBudgetError.
// seconds: the film's length (budget-v2 RAM grows with it).
export function budgetGate({scene,env=process.env,device=null,seconds,log=m=>console.warn(m)}){
 const {concurrency,gl}=renderSettings(env),usesGpu=usesThree(scene)&&!SOFTWARE_GL.includes(gl);
 const b=env.AETHER_BUDGET;if(b!==undefined&&b!==''&&b!=='override')throw Error('AETHER_BUDGET must be override or unset');
 const limits=budgetLimits({gpuSharePct:env.AETHER_GPU_SHARE,ramKeepGB:env.AETHER_RAM_KEEP_GB});
 const report=checkBudget(scene,{concurrency,usesGpu,seconds},device??probeDevice(env,{usesGpu}),limits);
 for(const d of report.diagnostics.filter(x=>x.severity==='warning'))log('WARNING RP-06: '+d.message);
 if(report.ok)return {...report,decision:'within'};
 if(b==='override'){log('WARNING RP-06: over budget, rendering anyway on request: '+report.diagnostics.find(x=>x.severity==='error').message);return {...report,decision:'override'};}
 throw new RenderBudgetError(report);
}
