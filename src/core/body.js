// TALK-03 body language while talking. A shot with bound speakers (speakerAssets) may opt into
// `bodyLanguage: {beats?, nods?, blinks?, sway?}`. Everything is derived per frame from the measured timeline:
// - beats: at most one per line: the speaker's arm lifts briefly at the line's loudest frame of the shared speech
//   envelope (measured emphasis, not word-level or forced alignment);
// - nods: only the addressee (whom the speaker is looking at) nods as a line ends, at most once per 4 s;
// - blinks: each bound character blinks on a fixed per-character schedule (hash of its ID);
// - sway: heads of all bound characters tilt slowly and continuously.
// Applied after graph evaluation (head pose keys, blink, additive arm pitch). Beats skip characters that hold props,
// aim, or have authored arm tracks/actions, so attachments and aims never drift. Bounded and deterministic.
import {speakerAt} from './talk.js';
import {focusPlan} from './dialogue.js';
import {smooth} from './motion.js';
import {recipeSpec} from '../visual/catalog-rig.js';

const fail=(p,m)=>{throw Error(p+': '+m)};
// Speeds tuned after owner review ("the heads move too fast"): first version peaked ~93°/s on nods and the sway jumped
// when a listener became the speaker. Now: gentle nods (≤ ~30°/s), continuous sway on every bound character.
// Second owner review ("too many movements and nods"): r2 had 8–9 nods and 4–5 beats per character in 17 s. Now a
// per-shot event plan: at most one arm beat per line (its loudest frame, lines ≥ beatMinPhrase frames), no head nod on
// beats, and only the addressee nods as a line ends, at most once per nodMinGap frames.
// Third owner review ("still a bit much movement, especially nodding"): smaller nods (0.07 rad), at most one per
// character per 8 s, none from an addressee who replies next (the reply acknowledges), and half the sway.
// GEN-11 opt-in weight shift (bodyLanguage.weight): each bound character stands on one leg for 6–9 s (per-character
// schedule from its ID), then moves its hips over the other foot in 1.5 s. Lean ±0.022 rad about the ground point,
// peak ≈ 2.5°/s: calm, below every motion limit.
export const WEIGHT=Object.freeze({amp:.022,holdMin:180,holdSpread:90,move:45});
export const BODY=Object.freeze({beatFrames:18,beatMinPhrase:45,minGap:20,peakMin:600,peakRadius:5,beatPitch:.35,nodFrames:30,nodLead:10,nodMinGap:240,listenNod:.07,swayAmp:.015,swayPeriod:150,blinkFrames:[.55,.15,.1,.35,.8]});
const KEYS=['beats','nods','blinks','sway','weight','breathing','gaze','expressions','gestures'];
// GPU-08 follow-up (owner 2026-11-28: "they lean and lean … they move their body while talking. better move the
// hands"): opt-in conversational hand gestures. While a character speaks, its line is cut into chunks of
// GESTURE.chunk frames; each chunk (≥ GESTURE.min frames) gets one gesture of the next hand (alternating): the hand
// rises in front of the chest (elbow bends through the hero IK) in `rise` frames, holds, and settles in `settle`
// frames. Two forms (open/explain) chosen per gesture by hash. Listeners keep their hands still. Replaces beats for
// the characters that gesture. Deterministic, bounded 0..1 per arm.
export const GESTURE=Object.freeze({chunk:66,min:30,lead:4,rise:14,settle:18,gap:8,amp:[.8,1]});
// GPU-06 opt-in keys (drawn by hero detail 4; other builders ignore the pose keys), all calm and deterministic:
// - breathing: chest rise and fall, period BREATH.period frames, per-character phase;
// - gaze: the eyes look toward the character the body faces (dialogue focusPlan), a quick saccade at each change;
// - expressions: while speaking, a question raises the brows, an exclamation brings a bigger smile, other lines a
//   light smile; listeners keep a soft smile. Ramps of BREATH.ramp frames at phrase starts and ends.
export const BREATH=Object.freeze({period:120,ramp:8});
export const EXPRESSIONS=Object.freeze({question:{brow:.8,smile:.2},exclaim:{brow:.35,smile:.8},line:{brow:.15,smile:.35},listen:{brow:0,smile:.45}});
// GEN-15 step 2 follow-up (owner: "the characters move their left hand only"): opt-in alternateArms. Beats used to
// lift only the right arm (pose armPitch); with alternateArms each character's beats alternate right, left, right …
// across the film (counted over earlier shots that also alternate). Not an 'enable' key: it only changes beats.
const OPTIONS=['alternateArms'];
const ARM_ACTIONS=['point','wave','reach','grasp','release','carry'];
export function validateBodyLanguage(project){
 project.shots.forEach((s,i)=>{
  if(s.bodyLanguage===undefined)return;
  const p='shots['+i+'].bodyLanguage',x=s.bodyLanguage;
  if(!x||typeof x!=='object'||Array.isArray(x))fail(p,'object required');
  for(const [k,v] of Object.entries(x)){if(!KEYS.includes(k)&&!OPTIONS.includes(k))fail(p+'.'+k,'unknown field');if(typeof v!=='boolean')fail(p+'.'+k,'boolean required');}
  if(!KEYS.some(k=>x[k]===true))fail(p,'enable at least one of '+KEYS.join(', '));
  if(s.speakerAssets===undefined)fail(p,'speakerAssets required');
 });
}
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;};
// Rise (40 %) then settle: 0 at u=0 and u=1, 1 at u=.4.
const bump=u=>u<0||u>=1?0:u<.4?smooth(u/.4):1-smooth((u-.4)/.6);
const peakCache=new WeakMap();
// Emphasis peaks: local maxima of the envelope above peakMin, at least minGap frames apart (earliest wins on ties).
export function emphasisPeaks(t){
 let c=peakCache.get(t);if(c)return c;
 const v=t.speechEnvelope?.values??[],out=[],R=BODY.peakRadius;let last=-Infinity;
 for(let f=0;f<v.length;f++){
  if(v[f]<BODY.peakMin||f-last<BODY.minGap)continue;
  let top=true;for(let k=Math.max(0,f-R);k<=Math.min(v.length-1,f+R);k++)if(v[k]>v[f]||(v[k]===v[f]&&k<f)){top=false;break;}
  if(top){out.push(f);last=f;}
 }
 peakCache.set(t,out);return out;
}
export function beatEligible(s,id){
 const a=s.assets.find(x=>x.id===id);if(!a)return false;
 if(a.aim||Object.hasOwn(a.tracks??{},'armPitch')||Object.hasOwn(a.tracks??{},'leftArmPitch')||(a.actions??[]).some(x=>ARM_ACTIONS.includes(x.name)))return false;
 return !s.assets.some(o=>{const w=o.attachment===undefined?[]:Array.isArray(o.attachment)?o.attachment:[o.attachment];return w.some(x=>x.parent===id);});
}
// Per bound character at `frame` of timeline shot `index`: {nod?, tilt?, blink?, beat?}.
const planCache=new WeakMap();
// Per-shot event plan from the measured timeline: beats [{id, frame}] and nods [{id, frame}] (frame = motion start).
export function bodyPlan(project,t,index){
 let byShot=planCache.get(t);if(!byShot){byShot=new Map();planCache.set(t,byShot);}
 if(byShot.has(index))return byShot.get(index);
 const s=project.shots[index],ts=t.shots[index],v=t.speechEnvelope?.values??[],beats=[],nods=[],lastNod={};
 const focus=focusPlan({...s,durationFrames:ts.endFrame-ts.startFrame},ts),n=(ts.endFrame-ts.startFrame)*1600,base=ts.startFrame*1600;
 for(const [k,g] of ts.segments.entries()){
  const who=s.speakerAssets[g.speaker??'default'];if(who===undefined)continue;
  const a=Math.ceil(g.startSample/1600),e=Math.floor(g.endSample/1600);
  if(e-a>=BODY.beatMinPhrase&&beatEligible(s,who)){let best=-1;for(let f=a;f<e;f++)if(best<0||(v[f]??0)>(v[best]??0))best=f;if(best>=0&&(v[best]??0)>=BODY.peakMin)beats.push({id:who,frame:best});}
  const at=(g.startSample-base)/n,addressee=(focus[who]??[]).filter(x=>x.at<=at+1e-9).at(-1)?.target;
  const next=ts.segments[k+1],replies=next!==undefined&&s.speakerAssets[next.speaker??'default']===addressee;
  const start=e-BODY.nodLead;if(addressee&&addressee!==who&&!replies&&(lastNod[addressee]===undefined||start-lastNod[addressee]>=BODY.nodMinGap)){nods.push({id:addressee,frame:start});lastNod[addressee]=start;}
 }
 const gestures=[];
 if(s.bodyLanguage?.gestures){const count={};
  for(const g of ts.segments){const who=s.speakerAssets[g.speaker??'default'];if(who===undefined||!beatEligible(s,who))continue;
   const a=Math.ceil(g.startSample/1600),e=Math.floor(g.endSample/1600);
   for(let f=a+GESTURE.lead;e-f>=GESTURE.min;f+=GESTURE.chunk){const k=count[who]=(count[who]??((hash(who)+index)%2))+1,h=hash(who+'/g'+index+'/'+f);
    gestures.push({id:who,frame:f,end:Math.min(f+GESTURE.chunk-GESTURE.gap,e)-GESTURE.settle,arm:k%2?'right':'left',form:h%2,amp:GESTURE.amp[0]+(GESTURE.amp[1]-GESTURE.amp[0])*((h>>>3)%100)/99});}}}
 const plan={beats,nods,gestures};byShot.set(index,plan);
 if(s.bodyLanguage?.alternateArms){
  // beats of each character before this shot (earlier alternating shots), so the sides keep alternating across cuts
  const seen={};for(let j=0;j<index;j++){const sj=project.shots[j];if(!sj?.bodyLanguage?.alternateArms||!sj.speakerAssets)continue;for(const x of bodyPlan(project,t,j).beats)seen[x.id]=(seen[x.id]??0)+1;}
  for(const x of beats){const k=seen[x.id]??0;x.arm=k%2?'left':'right';seen[x.id]=k+1;}
 }
 return plan;
}
export function bodyAt(project,t,frame,index){
 const s=project.shots[index],bl=s?.bodyLanguage;if(!bl||!s.speakerAssets)return null;
 const out={},plan=bodyPlan(project,t,index);
 for(const [sp,id] of Object.entries(s.speakerAssets)){
  const o={};
  // Started beats and nods always finish (no cut when the speaker changes).
  if(bl.gestures)for(const x of plan.gestures){if(x.id!==id)continue;const g=gestureAt(x,frame);if(g<=0)continue;
   const k=x.arm==='left'?'gestureLeft':'gesture';if(g>(o[k]??0)){o[k]=g;o[k==='gesture'?'gestureForm':'gestureFormLeft']=x.form;}}
  if(bl.beats&&!bl.gestures)for(const x of plan.beats){if(x.id!==id)continue;const a=bump((frame-x.frame)/BODY.beatFrames);if(a>0){if(x.arm==='left')o.beatLeft=-BODY.beatPitch*a;else o.beat=-BODY.beatPitch*a;}}
  if(bl.nods)for(const x of plan.nods){if(x.id!==id)continue;const u=bump((frame-x.frame)/BODY.nodFrames);if(u>0)o.nod=Math.max(o.nod??0,BODY.listenNod*u);}
  // Sway on every bound character (continuous across speaker changes).
  if(bl.sway)o.tilt=BODY.swayAmp*Math.sin(2*Math.PI*frame/BODY.swayPeriod+(hash(id)%628)/100);
  if(bl.weight&&weightEligible(s,id))o.hip=weightAt(id,frame);
  if(bl.breathing)o.breath=Math.round((.5+.5*Math.sin(2*Math.PI*frame/BREATH.period+(hash(id+'/breath')%628)/100))*1000)/1000;
  if(bl.gaze||bl.expressions)Object.assign(o,faceAt(project,t,frame,index,id,bl));
  if(bl.blinks&&!Object.hasOwn(s.assets.find(x=>x.id===id)?.tracks??{},'blink')){
   const h=hash(id),period=75+h%60,phase=(frame+h%period)%period;o.blink=phase<BODY.blinkFrames.length?BODY.blinkFrames[phase]:1;
  }
  out[id]=o;
 }
 return out;
}
// Gesture weight of one planned gesture at a frame: smooth rise, hold, smooth settle (0 outside), times its amplitude.
export function gestureAt(x,frame){
 const u=frame-x.frame;if(u<=0)return 0;
 const up=smooth(Math.min(1,u/GESTURE.rise)),down=frame<=x.end?1:1-smooth(Math.min(1,(frame-x.end)/GESTURE.settle));
 return Math.round(x.amp*Math.min(up,down)*1000)/1000;
}
// GPU-06: gaze and expression keys of one bound character at the frame (absolute timeline frame).
const focusCache=new WeakMap();
function faceAt(project,t,frame,index,id,bl){
 const s=project.shots[index],ts=t.shots[index],o={};
 if(bl.gaze){let byShot=focusCache.get(t);if(!byShot){byShot=new Map();focusCache.set(t,byShot);}
  if(!byShot.has(index))byShot.set(index,focusPlan({...s,durationFrames:ts.endFrame-ts.startFrame},ts));
  const at=(frame-ts.startFrame)/Math.max(1,ts.endFrame-ts.startFrame),target=(byShot.get(index)[id]??[]).filter(x=>x.at<=at+1e-9).at(-1)?.target;
  const x0=a=>{const tr=s.assets.find(q=>q.id===a)?.tracks?.x;return Array.isArray(tr)?tr[0][1]:0;};
  if(target!==undefined&&target!==id)o.gaze=Math.round(Math.max(-1,Math.min(1,(x0(target)-x0(id))/1.2))*.8*1000)/1000;}
 if(bl.expressions){const own=ts.segments.find(g=>s.speakerAssets[g.speaker??'default']===id&&frame*1600+800>=g.startSample&&frame*1600+800<g.endSample);
  if(own){const text=own.text.trim(),e=text.endsWith('?')?EXPRESSIONS.question:text.endsWith('!')?EXPRESSIONS.exclaim:EXPRESSIONS.line;
   const a=Math.ceil(own.startSample/1600),z=Math.floor(own.endSample/1600),r=smooth(Math.max(0,Math.min(1,Math.min(frame-a,z-frame)/BREATH.ramp)));
   o.brow=Math.round(e.brow*r*1000)/1000;o.smile=Math.round((EXPRESSIONS.listen.smile+(e.smile-EXPRESSIONS.listen.smile)*r)*1000)/1000;}
  else{o.brow=EXPRESSIONS.listen.brow;o.smile=EXPRESSIONS.listen.smile;}}
 return o;
}
// GEN-11: hip lean at a frame (deterministic per character ID; continuous, smooth moves between the two sides).
export function weightAt(id,frame){
 const h=hash(id+'/weight'),period=WEIGHT.holdMin+h%WEIGHT.holdSpread,t=Math.max(0,frame+h%period),k=Math.floor(t/period),u=t-k*period;
 const side=k%2?1:-1,from=k===0&&u<WEIGHT.move?0:-side,v=u<WEIGHT.move?from+(side-from)*smooth(u/WEIGHT.move):side;
 return Math.round(WEIGHT.amp*v*1e5)/1e5;
}
// Weight shifts only for human and robot rigs that stand (no x/z tracks or walking): walkers already move their hips.
function weightEligible(s,id){
 const a=s.assets.find(x=>x.id===id);if(!a)return false;
 const fam=recipeSpec(a.asset)?.family;if(fam!=='human'&&fam!=='robot')return false;
 const moves=k=>{const tr=a.tracks?.[k];return Array.isArray(tr)&&tr.some(q=>q[1]!==tr[0][1]);};
 return !moves('x')&&!moves('z')&&!a.tracks?.walking;
}
export function applyBody(state,body){
 if(!body)return state;
 for(const a of state.assets){const o=body[a.id];if(!o)continue;const pose={...a.pose};
  if(o.nod!==undefined||o.tilt!==undefined){pose.nod=o.nod??0;pose.tilt=o.tilt??0;}
  if(o.blink!==undefined)pose.blink=o.blink;
  if(o.hip!==undefined)pose.hip=o.hip;
  for(const k of ['breath','gaze','brow','smile','gesture','gestureLeft','gestureForm','gestureFormLeft'])if(o[k]!==undefined)pose[k]=o[k];
  if(o.beat!==undefined)pose.armPitch=Math.max(-2.8,Math.min(1,(pose.armPitch??0)+o.beat));
  if(o.beatLeft!==undefined)pose.leftArmPitch=Math.max(-2.8,Math.min(1,(pose.leftArmPitch??0)+o.beatLeft));
  a.pose=pose;}
 return state;
}
