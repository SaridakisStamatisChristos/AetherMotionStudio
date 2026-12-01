// Private local adaptation of the pinned LEMO Bauhaus Shapes guide (lemo-lock.json).
// Reuses compose-v2 and both backends' shared 2D overlay. Quantities remain authored data.
export const BAUHAUS='lemo-bauhaus-v1';
export const BAUHAUS_TYPES=Object.freeze(['title','label','shape','arrow','counter']);
export const BAUHAUS_PAPER='#f6f2e8';
const tone=mark=>Object.freeze({fill:BAUHAUS_PAPER,edge:'#b9b1a3',text:'#23303b',sub:'#455361',mark});
export const BAUHAUS_TONES=Object.freeze({neutral:tone('#233d4d'),accent:tone('#006b67'),warm:tone('#a74f25'),cool:tone('#3c518a')});
export function validateQuantity(q,path='quantity'){
 if(!q||typeof q!=='object'||Array.isArray(q)||Object.keys(q).length!==3||Object.keys(q).some(k=>!['from','to','reference'].includes(k)))throw Error(path+': {from, to, reference} required');
 for(const k of ['from','to','reference'])if(typeof q[k]!=='number'||!Number.isFinite(q[k])||q[k]<.01||q[k]>1e6)throw Error(path+'.'+k+': finite value from 0.01 to 1000000 required');
 if(q.from>q.reference||q.to>q.reference)throw Error(path+': reference must cover both quantities');
 return {...q};
}
export function quantityScale(q,u){const t=Math.max(0,Math.min(1,u)),e=t*t*(3-2*t);return Math.sqrt((q.from+(q.to-q.from)*e)/q.reference);}
