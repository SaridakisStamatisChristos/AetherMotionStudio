// Bounded source-scene contract. Pinned source is developer-owned code, never supplied by scene JSON.
export const LEMO_SCENE_VERSION='lemo-scene-v1';
export const LEMO_NATIVE=Object.freeze({
 'memphis-diorama':Object.freeze({version:1,duration:45,format:'landscape-v1',profile:'cinematic-v1',triangles:315506,meshes:5364})
});
export function validateLemoScene(x,path='lemo'){
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error(path+': object required');
 for(const k of Object.keys(x))if(!['version','scene','from','to'].includes(k))throw Error(path+'.'+k+': unknown field');
 if(x.version!==1)throw Error(path+'.version: 1 required');
 if(typeof x.scene!=='string'||!Object.hasOwn(LEMO_NATIVE,x.scene))throw Error(path+'.scene: no native adapter for '+JSON.stringify(x.scene));
 const spec=LEMO_NATIVE[x.scene];for(const k of ['from','to'])if(typeof x[k]!=='number'||!Number.isFinite(x[k])||x[k]<0||x[k]>spec.duration)throw Error(path+'.'+k+': seconds within source duration required');
 if(x.to<=x.from)throw Error(path+': to must follow from');return x;
}
export function validateLemoShot(s,path='shot',format){
 if(s.lemo===undefined)return;validateLemoScene(s.lemo,path+'.lemo');const spec=LEMO_NATIVE[s.lemo.scene];
 if(format!==spec.format)throw Error(path+'.lemo: requires '+spec.format+'; no silent crop or reflow');
 if(s.assets?.length!==0||s.effects?.length!==0||s.titles!=='none'||Object.keys(s.camera??{}).length||s.environment!=='laboratory'||['scene3d','composition','overlays','layers','dressing','fidelity','cameraRig','cameraInterpolation','geometryProfile','materialProfile','lighting','look','speakerAssets','dialogue','bodyLanguage','continuity','titleHold'].some(k=>s[k]!==undefined))throw Error(path+'.lemo: owns the picture; assets/effects empty, titles none, empty camera, laboratory envelope, no additional world/composition/effect fields');
}
export function lemoAt(x,p){return {...x,time:x.from+(x.to-x.from)*p};}
export const lemoCheckScope=s=>({shot:s.id,status:'not-evaluated',reason:'LEMO source owns geometry and camera; graph-asset checks do not measure this provider. Inspect decoded frames.'});
