// GPU-11 step 2 (owner 2026-11-29 "Simple picker"): add 3D science and maths visuals (GPU-09 sci3d-v1) without writing
// JSON. The person picks the kind, the sentence of the script where it appears (and optionally the sentence it stays
// until), and fills a few plain fields; this module writes the visual into the same Visuals list the JSON box holds
// (the box stays for experts). Every visual is checked with validateScene3d, the Director's own rule. Pure, browser-safe.
import {ORBITS,MOLECULES,SURFACES,LIMITS,SCI3D_VERSION,validateScene3d} from '../core/science3d.js';
import {scriptSentences,visualOverlap} from './director-form.js';
export {scriptSentences};
const bad=m=>{throw Error(m)};
const SURFACE_NAMES=Object.freeze({paraboloid:'Bowl',saddle:'Saddle',ripple:'Ripple',waves:'Waves'});
// The picker's kinds and fields, as data the page builds its controls from.
export const PICKER_KINDS=Object.freeze({
 orbit:Object.freeze({label:'Orbits (planets and moons)',fields:[{id:'preset',label:'What orbits',type:'select',options:Object.fromEntries(Object.entries(ORBITS).map(([k,o])=>[k,o.title]))}]}),
 molecule:Object.freeze({label:'Molecule',fields:[{id:'preset',label:'Molecule',type:'select',options:Object.fromEntries(Object.entries(MOLECULES).map(([k,m])=>[k,m.title]))}]}),
 surface:Object.freeze({label:'Maths surface',fields:[{id:'fn',label:'Surface',type:'select',options:Object.fromEntries(Object.entries(SURFACES).map(([k,s])=>[k,SURFACE_NAMES[k]+' · '+s.label]))}]}),
 bars:Object.freeze({label:'3D bar chart',fields:[{id:'bars',label:'Bars, one per line: name = value',type:'lines',placeholder:'June = 40\nJuly = 85\nAugust = 120'},{id:'unit',label:'Unit (optional)',type:'text',placeholder:'kg'}]}),
 network:Object.freeze({label:'Network (things and their links)',fields:[{id:'links',label:'Links, one per line: A - B',type:'lines',placeholder:'Sun - Plants\nPlants - Rabbits\nRabbits - Foxes'}]})
});
const label=(s,where)=>{const x=s.trim();if(!x)bad(where+': a name is missing');if(x.length>LIMITS.text)bad(where+': "'+x+'" is longer than '+LIMITS.text+' characters');if(/[<>\u0000-\u001f]/.test(x))bad(where+': "'+x+'" has characters that are not allowed');return x;};
const slug=(s,used)=>{let b=s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,20)||'node';if(!/^[a-z0-9]/.test(b))b='n'+b;let id=b,k=2;while(used.has(id))id=b.slice(0,20)+'-'+k++;used.add(id);return id;};
const lines=v=>(typeof v==='string'?v:'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
// The scene3d data for one kind from the picker's fields (plain words in every error).
export function pickerScene3d(kind,fields={}){
 if(!Object.hasOwn(PICKER_KINDS,kind))bad('Choose what kind of 3D visual to add');
 const s={version:SCI3D_VERSION,kind};
 if(kind==='orbit'||kind==='molecule'){const opts=PICKER_KINDS[kind].fields[0].options;if(!Object.hasOwn(opts,fields.preset))bad('Choose '+(kind==='orbit'?'what orbits':'a molecule'));s.preset=fields.preset;}
 else if(kind==='surface'){if(!Object.hasOwn(SURFACES,fields.fn))bad('Choose a surface');s.fn=fields.fn;}
 else if(kind==='bars'){
  const rows=lines(fields.bars);if(rows.length<LIMITS.bars[0]||rows.length>LIMITS.bars[1])bad('Give '+LIMITS.bars[0]+'–'+LIMITS.bars[1]+' bars, one per line (name = value)');
  s.values=rows.map((r,i)=>{const m=/^(.+?)\s*[=:]\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*$/.exec(r);if(!m)bad('Bar line '+(i+1)+' ("'+r+'"): write it as name = value, for example June = 40');return {label:label(m[1],'Bar line '+(i+1)),value:Number(m[2].replace(/,/g,''))};});
  if(!s.values.some(b=>b.value>0))bad('At least one bar needs a value above 0');
  const u=typeof fields.unit==='string'?fields.unit.trim():'';if(u){if(u.length>LIMITS.unit)bad('The unit is longer than '+LIMITS.unit+' characters');s.unit=label(u,'Unit');}
 }else{
  const rows=lines(fields.links);if(!rows.length)bad('Give at least one link, one per line (A - B)');if(rows.length>LIMITS.edges)bad('At most '+LIMITS.edges+' links');
  const ids=new Map(),used=new Set(),edges=[],seen=new Set();
  rows.forEach((r,i)=>{const m=/^(.+?)\s+(?:-|–|->|→)\s+(.+)$/.exec(r);if(!m)bad('Link line '+(i+1)+' ("'+r+'"): write it as A - B, for example Sun - Plants');
   const [a,b]=[m[1],m[2]].map(x=>label(x,'Link line '+(i+1)));if(a.toLowerCase()===b.toLowerCase())bad('Link line '+(i+1)+': a link joins two different things');
   const id=x=>{const k=x.toLowerCase();if(!ids.has(k))ids.set(k,{id:slug(x,used),label:x});return ids.get(k).id;};const e=[id(a),id(b)],key=[...e].sort().join('|');
   if(seen.has(key))bad('Link line '+(i+1)+': "'+a+' - '+b+'" is already there');seen.add(key);edges.push(e);});
  if(ids.size>LIMITS.nodes[1])bad('At most '+LIMITS.nodes[1]+' different things in one network');
  s.nodes=[...ids.values()];s.edges=edges;
 }
 return validateScene3d(s,'3D visual');
}
// One visual for the Visuals list: {at, through?, scene3d}. at and through must be sentences of the script, in order.
export function pickerVisual({kind,fields,at,through,script}){
 const sentences=scriptSentences(script);if(!sentences.length)bad('Write or paste the script first: a 3D visual appears at one of its sentences');
 const i=sentences.indexOf(at);if(i<0)bad('Choose the sentence where the 3D visual appears');
 const v={at,scene3d:pickerScene3d(kind,fields)};
 if(through!==undefined&&through!==''&&through!==at){const j=sentences.indexOf(through);if(j<0)bad('Choose the sentence the 3D visual stays until');if(j<i)bad('"Stays until" must be the same or a later sentence');v.through=through;}
 return v;
}
// The Visuals box text ('' or a JSON list) with one visual added / removed. A box that is not a JSON list is never
// overwritten: the person is told to fix or clear it first.
const parseList=text=>{const t=typeof text==='string'?text.trim():'';if(!t)return [];let v;try{v=JSON.parse(t);}catch{bad('The Visuals box is not valid JSON: fix or clear it first (Advanced view)');}if(!Array.isArray(v))bad('The Visuals box needs a JSON list: fix or clear it first (Advanced view)');return v;};
// With the script, a visual that would share a sentence with one already in the list is refused (one visual per shot).
export function addVisual(text,visual,script){const v=parseList(text);if(v.length>=24)bad('At most 24 visuals in one film');
 if(script!==undefined){const c=visualOverlap([...v,visual],script);if(c&&c.index===v.length)bad(c.other!==undefined?'Visual '+(c.other+1)+' already shows at these sentences: choose other sentences, or remove it first':c.message);}
 return JSON.stringify([...v,visual],null,1);}
export function removeVisual(text,index){const v=parseList(text);if(!Number.isSafeInteger(index)||index<0||index>=v.length)bad('No such visual');v.splice(index,1);return v.length?JSON.stringify(v,null,1):'';}
// A plain-words line for each visual in the box (3D ones by kind and preset; others as "chart or picture").
export function listVisuals(text){
 let v;try{v=parseList(text);}catch{return [];}
 const short=s=>{const x=String(s??'');return x.length>48?x.slice(0,47)+'…':x;};
 return v.map((x,index)=>{const s=x?.scene3d,k=s?.kind;let what='Chart, equation or picture';
  if(k==='orbit')what='Orbits: '+(ORBITS[s.preset]?.title??s.preset);else if(k==='molecule')what='Molecule: '+(MOLECULES[s.preset]?.title??s.preset);
  else if(k==='surface')what='Surface: '+(SURFACE_NAMES[s.fn]??s.fn);else if(k==='bars')what='3D bars: '+(s.values?.length??0)+' bars';else if(k==='network')what='Network: '+(s.nodes?.length??0)+' things';
  return {index,threeD:!!s,summary:what+' · at "'+short(x?.at)+'"'+(x?.through?' until "'+short(x.through)+'"':'')};});
}
