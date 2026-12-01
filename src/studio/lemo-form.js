import {LEMO_STYLE_SPECS} from '../core/lemo-style-specs.js';
import {validateProject} from '../core/timeline.js';
export const sourceStyleChoices=()=>Object.entries(LEMO_STYLE_SPECS).map(([id,s])=>({id,name:s.name,kind:s.kind,available:s.implementation==='source-pack-v1',missingInputs:s.missingInputs}));
export function sourceStyleProject(id,{from,to,seconds=12,voice='af_heart'}={}){
 const spec=LEMO_STYLE_SPECS[id];if(!spec||spec.implementation!=='source-pack-v1')throw Error('This style has no compiled native adapter yet');
 if(!Number.isFinite(seconds)||seconds<6||seconds>120||Math.abs(seconds*30-Math.round(seconds*30))>1e-8)throw Error('Choose a frame-exact duration from 6 to 120 seconds');
 from??=Math.max(0,Math.min(spec.duration-seconds,spec.duration*.3));to??=Math.min(spec.duration,from+seconds);const gpu=spec.kind!=='canvas';
 return validateProject({version:2,id:('lemo-'+id).slice(0,48),title:spec.name,voice,format:'landscape-v1',...(gpu?{renderProfile:'cinematic-v1',cinematic:{version:1,lemo:'source-v1'}}:{}),shots:[{id:'scene',template:'cinematic-graph',backend:gpu?'three':'cpu',durationFrames:Math.round(seconds*30),transitionFrames:0,narration:['AetherMotion presents the '+spec.name+' scene.'],heading:spec.name.slice(0,42),subheading:'Local LEMO scene adaptation',titles:'none',environment:'laboratory',camera:{},assets:[],effects:[],lemo:{version:2,scene:id,from,to}}]});
}
