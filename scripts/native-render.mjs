import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {validateProject,validateTimeline} from '../src/core/timeline.js';
import {renderSettings} from './perf-options.mjs';
import {profileReport} from '../src/core/render-profiles.js';
import {budgetGate,qualityGate} from './render-budget.mjs';
// The installed three.js version (its package.json is not exported, so it is read from disk); null when unreadable.
export function threeVersion(root){try{return JSON.parse(readFileSync(join(root,'node_modules','three','package.json'),'utf8')).version??null;}catch{return null;}}
export function runChecked(root,bin,args,env=process.env){
 const p=spawnSync(bin,args,{cwd:root,stdio:'inherit',env});
 if(p.error)throw p.error;if(p.status!==0)throw Error(bin+' failed: '+(p.status??p.signal));
}
export function remotionRenderArgs({film,propsPath,usesThree,concurrency,gl,hardwareAcceleration}){
 return ['render','src/index.jsx','AetherFilm',film,'--props='+propsPath,'--codec=h264','--concurrency='+concurrency,...(usesThree?['--gl='+gl]:[]),...(hardwareAcceleration!=='disable'?['--hardware-acceleration='+hardwareAcceleration]:[])];
}
export function renderNative({root,out,scene,timeline,quality=false,python=process.env.PYTHON||(process.platform==='win32'?'python':'python3'),env=process.env}){
 validateProject(scene);if(scene.version===2)validateTimeline(scene,timeline);
 if(!existsSync(join(root,'public','audio',scene.id+'.wav')))throw Error('Prepared soundtrack missing');
 const propsPath=join(out,'props.json');
 // GPU-10: the quality tier and the budget come first: the props Remotion renders are the tier's scene (a Draft must
 // never render the full film).
 const tier=qualityGate({scene,env,frames:timeline?.durationFrames??900});scene=tier.scene;
 const budget=budgetGate({scene,env,seconds:(timeline?.durationFrames??900)/(timeline?.fps??30)});
 writeFileSync(propsPath,JSON.stringify({scene,timeline}));
 const pkg=JSON.parse(readFileSync(join(root,'node_modules/@remotion/cli/package.json'),'utf8'));
 const bin=typeof pkg.bin==='string'?pkg.bin:pkg.bin.remotion;
 const usesThree=scene.version===2&&scene.shots.some(s=>s.template==='cinematic-graph'&&s.backend==='three');
 // Explicit opt-in settings (LOCAL-03): AETHER_CONCURRENCY (default 2), AETHER_GL (Three only, default swangle),
 // AETHER_HW_ENCODE (default disable). Defaults produce the exact historical CLI arguments.
 // GPU-10 RP-06: the pre-render budget check (stop and ask; AETHER_BUDGET=override renders anyway).
 const settings=renderSettings(env),{concurrency,gl,hardwareAcceleration}=settings,start=performance.now();
 runChecked(root,process.execPath,[join(root,'node_modules/@remotion/cli',bin),...remotionRenderArgs({film:join(out,'film.mp4'),propsPath,usesThree,...settings})],env);
 // DUAL-07 audit repair: the WebGL adapter behind this GL route, measured in Remotion's Chromium with the same gl option
 // (scripts/gl-probe.mjs); 'unknown' when it cannot be read. Identity only: it never changes or fails the render.
 const renderSeconds=(performance.now()-start)/1000;// measured before the probe, which is not part of the render
 let adapter=null;if(usesThree){const p=spawnSync(process.execPath,[join(root,'scripts','gl-probe.mjs'),gl],{cwd:root,env,encoding:'utf8',timeout:120000});try{adapter=JSON.parse(String(p.stdout).trim().split('\n').pop());}catch{adapter={gl,renderer:'unknown',vendor:'unknown',source:'unknown',error:'probe failed'};}}
 // GPU-00 / ADR-001 report fields: render profile, profile table, capabilities used and the three.js version.
 const three=usesThree?threeVersion(root):null;
 const timing={renderSeconds,backend:usesThree?'three':'cpu',gl:usesThree?gl:null,...(adapter?{adapter}:{}),concurrency,hardwareAcceleration,...profileReport(scene,{three}),quality:{tier:tier.tier,version:tier.version,dropped:tier.dropped},budget:{version:budget.version,decision:budget.decision,estimate:budget.estimate,allowed:budget.allowed,limits:budget.limits,device:budget.device}};
 writeFileSync(join(out,'render-timing.json'),JSON.stringify(timing,null,2));
 runChecked(root,python,['scripts/verify.py',out],env);if(quality)runChecked(root,python,['scripts/quality_media.py',out],env);
 return timing;
}
