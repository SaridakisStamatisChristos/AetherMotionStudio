import {RECIPES} from './catalog-data.js';
import {add,rx,ry,rz} from './vectors.js';
const specs=new Map(Object.values(RECIPES).flat().map(([id,family,args])=>[id,Object.freeze({family,args:Object.freeze([...args])})]));
export const recipeSpec=id=>specs.get(id);
export const hasHands=id=>id==='retro-robot'||['robot','human'].includes(recipeSpec(id)?.family);
export function localArm(family,args,s,pose){
 const [w,h]=args,open=pose.open??0;
 const shoulder=family==='robot'?[s*w*.63,h*.64,0]:[s*w*.57,h*.78,0];
 const rest=family==='robot'?[s*w*(.78+.28*open),h*(.35+.14*open),.08]:[s*w*(.65+open*.2),h*(.45+open*.2),.12];
 const pitch=s===1?(pose.armPitch??0):(pose.leftArmPitch??0),spread=s===1?(pose.armSpread??0):(pose.leftArmSpread??0);
 const reach=family==='robot'?pose.params?.reach:undefined;
 if(reach!==undefined&&reach>1){
  // POLISH-02 opt-in telescoping robot arm: extends (and lifts the shoulder slightly) only as the arm rises above
  // horizontal, so rest and forward poses are unchanged. u: 0 at pitch -1.2 (just below horizontal), 1 at -2.8.
  const u=Math.min(1,Math.max(0,(-pitch-1.2)/1.6)),e=(reach-1)*u*u*(3-2*u),sh=[shoulder[0],shoulder[1]+h*.06*e,shoulder[2]];
  return {shoulder:sh,hand:add(rz(rx(rest.map((v,i)=>(v-shoulder[i])*(1+e)),pitch),spread),sh)};
 }
 const hand=pitch||spread?add(rz(rx(rest.map((v,i)=>v-shoulder[i]),pitch),spread),shoulder):rest;
 // GPU-08 follow-up conversational gesture (pose.gesture / gestureLeft 0..1, src/core/body.js): the hand moves toward a
 // point in front of the chest (form 0 open and outward, form 1 explaining, nearer the centre and a little higher);
 // the hero skeleton bends the elbow. Absent or 0 = unchanged.
 const g=s===1?(pose.gesture??0):(pose.gestureLeft??0);
 if(!(g>0))return {shoulder,hand};
 const f=(s===1?pose.gestureForm:pose.gestureFormLeft)?1:0,k=Math.min(1,g);
 const target=family==='robot'?[s*w*(.6-.12*f),h*(.44+.04*f),.34]:[s*w*(.44-.14*f),h*(.53+.05*f),.36];
 return {shoulder,hand:hand.map((v,i)=>v+(target[i]-v)*k)};
}
export function catalogHandAnchor(id,pose,s=1){
 const q=recipeSpec(id);if(!q||!hasHands(id))throw Error('unsupported hand anchor');
 const {hand}=localArm(q.family,q.args,s,pose),p=pose.params??{};
 return add(ry(hand.map((v,i)=>v*(pose.scale??1)*([p.width??1,p.height??1,p.depth??1][i])),pose.yaw??0),pose.origin??[0,0,0]);
}
export function recipeRig(id){
 const family=recipeSpec(id)?.family??'legacy',root=['x','y','z','yaw','scale'],arm=['armPitch','armSpread','grip'];
 const channels=id==='retro-robot'?[...root,'walking','open','headRoll','headYaw','blink',...arm]:id==='treasure-chest'?[...root,'open']:id==='energy-core'?[...root,'pulse']:family==='robot'?[...root,'walking','open','blink',...arm]:family==='human'?[...root,'walking','open',...arm]:family==='animal'?[...root,'walking']:root;
 const components=hasHands(id)?[{id:'root',parent:null},{id:'body',parent:'root'},{id:'head',parent:'body'},{id:'left-arm',parent:'body'},{id:'left-hand',parent:'left-arm'},{id:'right-arm',parent:'body'},{id:'right-hand',parent:'right-arm'}]:[{id:'root',parent:null}];
 return {family,channels,anchors:hasHands(id)?['right-hand','left-hand']:['origin'],components};
}
