// GPU-11 step 3 'variety-v1' (owner 2026-11-29: "Cinematic films only"): calm, varied camera shots for GPU Cinematic
// films, selected by film.cinematic.shots 'variety-v1' (a Cinematic capability, so CPU Classic and GPU Standard films
// never get it). A Director pass over the finished project; every shot it does not change stays exactly as before.
// - Eligible: cinematic-graph shots framed by the camera rig (framing 'group' or 'single') with no camera tracks of
//   their own (authored or mirrored cameras are kept). Dialogue solo shots (GEN-06 '-single') keep their solved framing.
// - Plan, in film order: the first eligible shot is a wide opening (establishing preset, more room around the cast);
//   a dialogue shot with a question between two speakers is an over-the-shoulder angle from the listener's side (the
//   camera lower and closer beside the listener, the asker seen past them, both whole); the others alternate a calm
//   push-in and a gentle side angle (the side changes each time).
// - Checked, never trusted: at nine points through the shot every character must stay fully inside the 9:16 safe area
//   (the GEN-06 singles area, or the Reels area), no head may be covered by a nearer character, and no set piece or tall
//   room prop may stand behind a head where the shot as planned before had none. A candidate that fails tries a gentler
//   one, then (side and over-the-shoulder) a calm push-in; when none passes, the shot is kept as it was and the report
//   says why.
// Deterministic: derived from the project only; both backends draw the same camera.
import {evaluateGraph} from '../core/graph.js';
import {geometryBounds} from '../core/cinematography.js';
import {createProjection} from '../visual/mesh.js';
import {recipeSpec} from '../visual/catalog-rig.js';
import {REELS} from '../core/reels-layout.js';
import {SINGLES} from '../core/singles.js';
import {pieceSize,SIGHTLINE} from './rooms.js';

export const SHOT_VARIETY=Object.freeze({version:'variety-v1',
 wide:Object.freeze({preset:'establishing',paddings:Object.freeze([.2,.14]),fallback:'pull-back'}),
 push:Object.freeze({preset:'push-in'}),
 // side angle: the camera starts x metres to one side and drifts drift metres back toward the middle
 side:Object.freeze({preset:'medium',xs:Object.freeze([2.4,1.9,1.4]),drift:.4}),
 // over the shoulder: lower (y) and closer (z start → end) beside the listener
 ots:Object.freeze({preset:'medium',xs:Object.freeze([3.2,2.7,2.2]),drift:.2,y:2.7,z:Object.freeze([7.9,7.5])}),
 cycle:Object.freeze(['push','side']),
 fallback:Object.freeze({ots:Object.freeze(['ots','push']),side:Object.freeze(['side','push'])}),
 head:.24,cover:.25,behind:.1,samples:SINGLES.samples,safe:SINGLES.safe,frame:SINGLES.frame});
const isChar=asset=>asset==='retro-robot'||['human','robot','animal'].includes(recipeSpec(asset)?.family);
const r2=v=>Math.round(v*100)/100;
const ownCamera=s=>['x','y','z','zoom'].some(k=>s.camera?.[k]!==undefined);
const firstX=a=>a.tracks?.x?.[0]?.[1]??0;

function box(a,project){const b=geometryBounds([a]);if(!b)return null;let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,d=0;
 for(const x of [b.lo[0],b.hi[0]])for(const y of [b.lo[1],b.hi[1]])for(const z of [b.lo[2],b.hi[2]]){const q=project([x,y,z]);if(!(q[2]>.1))return null;x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);d+=q[2]/8;}
 return {b:[x0,y0,x1,y1],d};}
const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
const area=a=>Math.max(1e-6,(a[2]-a[0])*(a[3]-a[1]));
// Tall room props of the film's dressing (only these can rise behind a head).
function tallDressing(s){return (s.dressing??[]).filter(([id,,,yaw,scale])=>pieceSize(id,yaw,scale).height>SIGHTLINE.tall).map(([id,x,z,yaw,scale],k)=>({id:'dressing-'+k,asset:id,pose:{origin:[x,0,z],yaw,scale}}));}

// Measures one shot: {fail: 'edge'|'covered', at} when a character leaves the safe area or a head is covered by a
// nearer character; otherwise {behind: Set of 'prop|character' pairs where a prop stands behind a head}.
export function measureShot(shot,P=SHOT_VARIETY,safe=P.safe){
 const behind=new Set(),room=tallDressing(shot);
 for(const progress of P.samples){
  const st=evaluateGraph(shot,progress),c=st.camera,project=createProjection(c.position,c.target,c.zoom,[P.frame.width/2,P.frame.height/2]);
  const chars=[],props=[];
  for(const a of st.assets){const m=box(a,project);if(isChar(a.asset)){if(!m)return {fail:'edge',at:progress,id:a.id};chars.push({id:a.id,...m});}else if(m)props.push({id:a.id,...m});}
  for(const a of room){const m=box(a,project);if(m)props.push({id:a.id,...m});}
  for(const ch of chars){const [x0,y0,x1,y1]=ch.b;if(x0<safe.x[0]||x1>safe.x[1]||y0<safe.y[0]||y1>safe.y[1])return {fail:'edge',at:progress,id:ch.id};
   const head=[x0,y0,x1,y0+P.head*(y1-y0)];
   for(const o of chars)if(o!==ch&&o.d<ch.d&&overlap(head,o.b)>P.cover*area(head))return {fail:'covered',at:progress,id:ch.id};
   for(const p of props)if(p.d>ch.d&&p.b[1]<head[3]&&overlap(head,p.b)>P.behind*area(head))behind.add(p.id+'|'+ch.id);}
 }
 return {behind};
}
// Candidate cameras for one kind in order of preference: the planned side first (widest angle first), then the
// mirrored side (over the asker's shoulder for a question). A wide opening that fails becomes a calm pull-back to wide.
function candidates(kind,shot,sign,P){
 const rig=shot.cameraRig,cam=shot.camera??{};
 if(kind==='wide')return [...P.wide.paddings.map(padding=>({rig:{...rig,preset:P.wide.preset,padding},camera:cam})),{rig:{...rig,preset:P.wide.fallback,padding:P.wide.paddings[0]},camera:cam}];
 if(kind==='push')return [{rig:{...rig,preset:P.push.preset},camera:cam}];
 const k=P[kind];
 return [sign,-sign].flatMap(sg=>k.xs.map(x=>({rig:{...rig,preset:k.preset},camera:{...cam,x:[[0,r2(sg*x)],[1,r2(sg*(x-k.drift))]],...(kind==='ots'?{y:[[0,k.y]],z:[[0,k.z[0]],[1,k.z[1]]]}:{})},x:r2(sg*x),...(sg!==sign?{mirrored:true}:{})})));
}
// The question of a two-speaker dialogue shot, if any: {asker, listener} asset IDs.
function question(s,speech){
 const ids=speech?.shotSpeakers?.[s.id],bound=s.speakerAssets;if(!ids||!bound)return null;
 const chars=[...new Set(Object.values(bound))];if(chars.length!==2)return null;
 const k=(s.narration??[]).findIndex(t=>/\?/.test(t));if(k<0)return null;
 const asker=bound[ids[k]];if(!asker)return null;
 return {asker,listener:chars.find(id=>id!==asker)};
}
export function shotVariety(project,P=SHOT_VARIETY){
 const report={version:P.version,shots:[],kept:[]};
 if(project.cinematic?.shots!==P.version)return {project,report};
 const safe=project.delivery===REELS.version?REELS.characters:P.safe;
 let first=true,turn=0,sides=0;
 const shots=project.shots.map(s=>{
  if(s.template!=='cinematic-graph'||!['group','single'].includes(s.cameraRig?.framing))return s;
  if(/-single$/.test(s.id)){report.kept.push({shot:s.id,reason:'solo shot keeps its solved framing'});return s;}
  if(ownCamera(s)){report.kept.push({shot:s.id,reason:'camera tracks of its own'});return s;}
  const q=question(s,project.speech);
  let kind,sign=1;
  if(first)kind='wide';
  else if(q){kind='ots';const lx=firstX(s.assets.find(a=>a.id===q.listener)??{}),ax=firstX(s.assets.find(a=>a.id===q.asker)??{});sign=lx>=ax?1:-1;}
  else{kind=P.cycle[turn++%P.cycle.length];if(kind==='side')sign=sides++%2?-1:1;}
  first=false;
  // props already behind a head in the shot as planned are not new (a shot that fails the check itself allows none)
  const before=measureShot(s,P,safe),known=before.fail?new Set():before.behind,why=[];
  // an angle that fails everywhere falls back to the calm push-in (straight on, where the room layout is sightline-safe)
  for(const k of P.fallback[kind]??[kind])for(const c of candidates(k,s,sign,P)){
   const next={...s,cameraRig:c.rig,camera:c.camera},m=measureShot(next,P,safe);
   if(m.fail){why.push(k+': '+m.fail);continue;}
   if([...m.behind].some(x=>!known.has(x))){why.push(k+': prop behind a head');continue;}
   report.shots.push({shot:s.id,kind:k,...(k!==kind?{planned:kind,tried:why}:{}),preset:c.rig.preset,...(c.x!==undefined?{x:c.x}:{}),...(c.mirrored?{mirrored:true}:{}),...(c.rig.padding!==s.cameraRig.padding?{padding:c.rig.padding}:{})});
   return next;
  }
  report.kept.push({shot:s.id,kind,reason:'no '+kind+' camera keeps everyone whole and every head clear',tried:why});
  return s;
 });
 return {project:{...project,shots},report};
}
