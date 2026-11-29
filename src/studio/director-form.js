// STUDIO-01 "script to film": the Studio Director form as pure data. `directorRequest` maps the form fields to a
// Director request (the server validates it again with src/director/schema.js `request`); `scriptHelp` gives the live
// word count and the owner script rules (docs/SCRIPT_FORMAT.md). Browser-safe: no Node or director imports.
import {requestSpeech} from './production.js';
import {CINEMATIC_DEFAULTS,LIGHT_PRESET_IDS} from '../core/render-profiles.js';
const bad=m=>{throw Error(m)};
// Casts offered by the form. `interview` is the same cast and voices as examples/gen01-interview.request.json (and the
// owner's forest script example); `trio` is the TALK-04 three-person cast the form offered before (round-robin turns);
// `narrator` keeps the earlier non-dialogue form (one narrator voice, optional art-v1 staging).
export const STUDIO_CASTS=Object.freeze({
 interview:Object.freeze({label:'Student + Explorer (interview)',fields:{audience:'curious beginners',tone:'friendly',style:'interview',language:'en-us',voice:'af_bella',seed:1},
  dialogue:{style:'interview',speakers:[{id:'host',name:'Student',voice:'af_bella',language:'en-us',character:'student'},{id:'guest',name:'Explorer',voice:'bm_george',language:'en-gb',character:'explorer-robot'}]}}),
 trio:Object.freeze({label:'Engineer, Robot, Scientist (conversation)',fields:{},
  dialogue:{speakers:[{id:'eng',name:'Engineer',voice:'af_heart',language:'en-us',character:'engineer'},{id:'robo',name:'Robot',voice:'am_michael',language:'en-us',character:'service-robot'},{id:'sci',name:'Scientist',voice:'bf_emma',language:'en-gb',character:'scientist'}]}}),
 narrator:Object.freeze({label:'Narrator only (no characters)',fields:{},dialogue:null})
});
// Owner 2026-11-26: roles in captions "Off by default" and "No titles at all" for new films (both are checkboxes).
// GPU-08 (owner 2026-11-28: "keep it but make it clickable on ui . choose if yes or no . but in advanced . in simple it
// can be off by default"): backend 'cinematic' = GPU Cinematic (Three.js with renderProfile cinematic-v1 and the
// Director's Cinematic defaults); softShadows (Advanced view only, default off) adds ambient occlusion (gtao-v1).
export const STUDIO_BACKENDS=Object.freeze({three:'GPU Standard · Three.js (WebGL)',cinematic:'GPU Cinematic · Three.js (WebGL), depth of field',cpu:'CPU Classic · CPU Canvas'});
// GPU-11 (owner 2026-11-29 "Lights + look switches"): Advanced-view Cinematic look controls. Defaults = the Director's
// Cinematic defaults, so a form left at them sends exactly the request it sent before.
export const STUDIO_LIGHTS=Object.freeze({'auto-v1':'Automatic (matches the room)','neutral-studio-v1':'Neutral studio','warm-interior-v1':'Warm interior','forest-daylight-v1':'Forest daylight','night-v1':'Night','scientific-dark-v1':'Scientific dark'});
export const STUDIO_LOOKS=Object.freeze({materials:'Realistic materials',textures:'Surface textures',depthOfField:'Depth of field (soft background blur)',shots:'Varied camera shots (wide opening, push-ins, side and over-the-shoulder angles)'});
export const STUDIO_DEFAULTS=Object.freeze({cast:'interview',backend:'three',softShadows:false,lights:'auto-v1',materials:true,textures:true,depthOfField:true,shots:true,profile:'polished',seconds:60,reels:false,speakerNames:false,titles:false,content:'none',format:'vertical-v1',theme:'aether-v1',captionStyle:'box-v1',soundtrack:'mix',music:'soft',font:'auto'});
// DUAL-07 choices (labels shown in the Studio; IDs are the validated Director capabilities). Defaults = earlier films.
export const STUDIO_CONTENT=Object.freeze({none:'Characters only (classic)','mixed-v1':'Characters + visual aids','explainer-v1':'Explainer (no characters)','typography-v1':'Typography (no characters)'});
export const STUDIO_FORMATS=Object.freeze({'vertical-v1':'Vertical 9:16 (1080×1920)','landscape-v1':'Landscape 16:9 (1920×1080)','square-v1':'Square 1:1 (1080×1080)'});
export const STUDIO_THEMES=Object.freeze({'aether-v1':'Dark','paper-v1':'Paper (light)','contrast-v1':'High contrast'});
export const STUDIO_CAPTIONS=Object.freeze({'box-v1':'Dark box','paper-v1':'Paper','contrast-v1':'High contrast'});
export const STUDIO_SOUND=Object.freeze({mix:'Narration and music','silent':'Silent (captions only)'});
export const STUDIO_MUSIC=Object.freeze({soft:'Soft (default)',off:'Off',louder:'Louder'});
export const STUDIO_FONTS=Object.freeze({auto:'Automatic',inter:'Inter',merriweather:'Merriweather','jetbrains-mono':'JetBrains Mono','noto-sans':'Noto Sans'});
const pick=(v,table,what,dflt)=>{const x=v??dflt;if(!Object.hasOwn(table,x))bad('Unknown '+what+': '+String(x));return x;};
// About 2.2 spoken words per second (docs/SCRIPT_FORMAT.md): 60 s → 120–140 words, 30 s → 60–70.
export const WORDS_PER_SECOND=Object.freeze({min:2,max:7/3});
// Spoken words per second at which the calm dialogue pace (0.92) was kept in measured films (see scriptHelp).
// 2.15 separates the measurements: 138 words / 65 s (2.12, kept) and 136–139 words / 60 s (2.27–2.32, not kept).
export const CALM_WORDS_PER_SECOND=2.15;
export function wordRange(seconds){
 if(!Number.isSafeInteger(seconds)||seconds<6||seconds>300)bad('Seconds must be a whole number from 6 to 300');
 return {min:Math.round(seconds*WORDS_PER_SECOND.min),max:Math.round(seconds*WORDS_PER_SECOND.max)};
}
// form: {topic, script, seconds, cast, backend, profile, voice (narrator only), staging (narrator only), reels, id,
// speakerNames (owner's checkbox "Speaker names in captions"; false → speech.captions.speakerNames false)}.
export function directorRequest(form){
 if(!form||typeof form!=='object')bad('Form data required');
 const topic=typeof form.topic==='string'?form.topic.trim():'',script=typeof form.script==='string'?form.script.trim():'';
 if(!topic)bad(script?'Add a topic: one short question (it picks the set and shows as the subtitle)':'Add a topic, or a topic and a script');
 const seconds=typeof form.seconds==='number'?form.seconds:Number(form.seconds);wordRange(seconds);
 if(!Object.hasOwn(STUDIO_CASTS,form.cast))bad('Unknown cast: '+String(form.cast));
 if(!Object.hasOwn(STUDIO_BACKENDS,form.backend))bad('Unknown backend: '+String(form.backend));
 if(!['polished','original'].includes(form.profile))bad('Unknown profile: '+String(form.profile));
 if(typeof form.id!=='string'||!form.id)bad('Request ID required');
 if(![true,false,undefined].includes(form.softShadows))bad('Soft contact shadows must be on or off');
 if(form.softShadows===true&&form.backend!=='cinematic')bad('Soft contact shadows need the backend "'+STUDIO_BACKENDS.cinematic+'": choose it, or untick Soft contact shadows');
 const cast=STUDIO_CASTS[form.cast],cine=form.backend==='cinematic',look=cinematicLook(form);
 const q={version:1,id:form.id,topic,seconds,...structuredClone(cast.fields),backend:cine?'three':form.backend,profile:form.profile};
 if(cine){q.renderProfile='cinematic-v1';if(look)q.cinematic=look;}
 if(cast.dialogue)q.dialogue=structuredClone(cast.dialogue);
 else{if(typeof form.voice!=='string'||!form.voice)bad('Choose a narrator voice');q.voice=form.voice;if(form.staging)q.staging='art-v1';}
 if(script)q.script=script;
 if(form.reels===true)q.delivery='reels-v1';else if(form.reels!==false&&form.reels!==undefined)bad('Reels must be on or off');
 if(![true,false,undefined].includes(form.speakerNames))bad('Speaker names must be on or off');
 if(![true,false,undefined].includes(form.titles))bad('Titles must be on or off');
 // owner's checkbox "Titles on top": unticked (the default) = a clean top
 q.titles=form.titles===true?'shots':'none';
 // names only ever show with two or more speakers, so the narrator request is left unchanged
 // DUAL-07: content mode, format, look and sound. Impossible combinations are refused here with the fix to make.
 const D=STUDIO_DEFAULTS,content=pick(form.content,STUDIO_CONTENT,'content mode',D.content),format=pick(form.format,STUDIO_FORMATS,'format',D.format),theme=pick(form.theme,STUDIO_THEMES,'theme',D.theme),captionStyle=pick(form.captionStyle,STUDIO_CAPTIONS,'caption style',D.captionStyle),soundtrack=pick(form.soundtrack,STUDIO_SOUND,'sound',D.soundtrack),music=pick(form.music,STUDIO_MUSIC,'music level',D.music),font=pick(form.font,STUDIO_FONTS,'font',D.font);
 if(content!=='none'){
  if(cast.dialogue&&content!=='mixed-v1')bad('"'+STUDIO_CONTENT[content]+'" cannot use a character cast: choose the cast "'+STUDIO_CASTS.narrator.label+'", or the content "'+STUDIO_CONTENT['mixed-v1']+'"');
  if(form.titles===true)bad('Titles on top cannot be combined with visual aids (the aids take that space): untick Titles on top');
  q.content=content;delete q.titles;
 }
 if(format!=='vertical-v1'){
  if(content==='none')bad('Landscape and square need a content mode (Characters + visual aids, Explainer or Typography): choose one, or keep Vertical');
  if(form.reels===true)bad('Instagram Reels is 9:16 only: untick Reels, or keep Vertical');
  q.format=format;
 }
 if(theme!=='aether-v1'||font!=='auto'){if(content==='none')bad('Theme and font style the visual aids: choose a content mode first');if(theme!=='aether-v1')q.theme=theme;if(font!=='auto')q.font=font;}
 if(captionStyle!=='box-v1')q.captionStyle=captionStyle;
 if(soundtrack!=='mix')q.soundtrack=soundtrack;
 if(music!=='soft')q.music=music;
 // Advanced: authored visuals (data, equations, images) as JSON; the Director validates every field.
 const visuals=typeof form.visuals==='string'?form.visuals.trim():'';
 if(visuals){if(content==='none')bad('Visuals need a content mode: choose one first');if(!script)bad('Visuals attach to sentences of the script: add the script');
  let v;try{v=JSON.parse(visuals);}catch(e){bad('Visuals: not valid JSON ('+String(e.message).slice(0,120)+')');}
  if(!Array.isArray(v))bad('Visuals: a JSON list [ {"at": "…", "composition": {…}} ] is required');
  // GPU-11: the Director's 3D-visual rule (src/director/schema.js), refused here already with the fix to make.
  if(v.some(x=>x?.scene3d)){if(!cine)bad('3D visuals need the backend "'+STUDIO_BACKENDS.cinematic+'": choose it, or remove the 3D visuals');
   if(!['explainer-v1','typography-v1'].includes(content))bad('3D visuals need the content "'+STUDIO_CONTENT['explainer-v1']+'" or "'+STUDIO_CONTENT['typography-v1']+'" (no characters): choose one, or remove the 3D visuals');}
  const clash=visualOverlap(v,script);if(clash)bad(clash.message+' Choose other sentences, or remove visual '+(clash.index+1));
  q.visuals=v;}
 // speech defaults: names hidden for dialogue unless ticked; content modes fitted and mastered (same rule as produce.mjs)
 if((cast.dialogue&&form.speakerNames===false)||q.content)q.speech=requestSpeech(q,{speakerNames:form.speakerNames===true});
 // DUAL-07 audit repair (finding 1): a classic narrator film that asks for a caption style, a silent soundtrack or a music
 // level needs speech settings for them. It gets the default narrator speech (exact length, no fitting: the same speech
 // the render button always added), so its duration semantics do not change. Dialogue casts get theirs from the Director.
 else if(!cast.dialogue&&(q.captionStyle!==undefined||q.soundtrack!==undefined||q.music!==undefined))q.speech=requestSpeech(q);
 return q;
}
// GPU-11 step 2: the sentences of a script as the Director reads them (one sentence per line; long lines split at . ? !).
export function scriptSentences(script){
 const t=typeof script==='string'&&script.trim()?cleanScript(script).script:'';
 return t?t.split(/\n+/).flatMap(l=>l.split(/(?<=[.!?]["')\]]?)\s+/)).map(s=>s.trim()).filter(Boolean):[];
}
// One visual per shot (the Director's rule): visuals whose at … through name whole sentences must not share one, and
// one visual spans at most 8. Returns null, or {index, other?, message} for the first clash. Visuals that quote part
// of a sentence are left to the Director, which checks them by spoken phrase.
export const MAX_VISUAL_SENTENCES=8;
export function visualOverlap(visuals,script){
 const S=scriptSentences(script),spans=[];
 (Array.isArray(visuals)?visuals:[]).forEach((v,index)=>{const from=S.indexOf(v?.at);if(from<0)return;const to=v.through===undefined?from:S.indexOf(v.through);if(to<from)return;spans.push({index,from,to});});
 for(const s of spans)if(s.to-s.from+1>MAX_VISUAL_SENTENCES)return {index:s.index,message:'Visual '+(s.index+1)+' stays for '+(s.to-s.from+1)+' sentences; at most '+MAX_VISUAL_SENTENCES+' fit one shot.'};
 const sorted=[...spans].sort((a,b)=>a.from-b.from||a.index-b.index);
 for(let k=1;k<sorted.length;k++)if(sorted[k].from<=sorted[k-1].to){const [a,b]=[sorted[k-1],sorted[k]].sort((x,y)=>x.index-y.index);
  return {index:b.index,other:a.index,message:'Visuals '+(a.index+1)+' and '+(b.index+1)+' share the sentence "'+S[sorted[k].from].slice(0,60)+'"; one visual per shot.'};}
 return null;
}
// GPU-11: the Cinematic look of the form, or null when every control is at its default (the Director then applies
// CINEMATIC_DEFAULTS itself, exactly as before). Look controls away from their defaults need GPU Cinematic.
export function cinematicLook(form){
 const D=STUDIO_DEFAULTS,lights=form.lights??D.lights;
 if(!Object.hasOwn(STUDIO_LIGHTS,lights)||!LIGHT_PRESET_IDS.includes(lights))bad('Unknown lighting: '+String(lights));
 for(const k of Object.keys(STUDIO_LOOKS))if(![true,false,undefined].includes(form[k]))bad(STUDIO_LOOKS[k]+' must be on or off');
 const off=Object.keys(STUDIO_LOOKS).filter(k=>form[k]===false);
 if(lights===D.lights&&!off.length&&form.softShadows!==true)return null;
 if(form.backend!=='cinematic')bad('Lighting and look switches need the backend "'+STUDIO_BACKENDS.cinematic+'": choose it, or reset them');
 const c={...CINEMATIC_DEFAULTS,lights};
 for(const [k,key] of [['materials','materials'],['textures','textures'],['depthOfField','post'],['shots','shots']])if(form[k]===false)delete c[key];
 if(form.softShadows===true)c.occlusion='gtao-v1';
 return c;
}
// GPU-11 (owner 2026-11-29 "Warn while choosing"): the combinations directorRequest refuses, as plain messages next to
// the setting, each with one-click fixes ({label, set: {field: value}}). Empty = the form can be generated (a test keeps
// this in step with directorRequest). Topic, script length and the ID are not checked here (the form shows those).
export function formProblems(form){
 const f={...STUDIO_DEFAULTS,...form},p=[],add=(field,message,fixes=[])=>p.push({field,message,fixes});
 const dialogue=!!STUDIO_CASTS[f.cast]?.dialogue,cine=f.backend==='cinematic';
 if(f.content!=='none'&&dialogue&&f.content!=='mixed-v1')add('content','"'+STUDIO_CONTENT[f.content]+'" has no characters, but the cast has speakers.',[{label:'Use the narrator',set:{cast:'narrator'}},{label:'Use '+STUDIO_CONTENT['mixed-v1'],set:{content:'mixed-v1'}}]);
 if(f.content!=='none'&&f.titles===true)add('titles','Titles on top and visual aids use the same space.',[{label:'Untick Titles on top',set:{titles:false}}]);
 if(f.format!=='vertical-v1'&&f.content==='none')add('format','Landscape and square need a content mode.',[{label:'Keep Vertical',set:{format:'vertical-v1'}},{label:'Use '+STUDIO_CONTENT['mixed-v1'],set:{content:'mixed-v1'}}]);
 if(f.format!=='vertical-v1'&&f.reels===true)add('reels','Instagram Reels is vertical only.',[{label:'Untick Reels',set:{reels:false}},{label:'Keep Vertical',set:{format:'vertical-v1'}}]);
 if((f.theme!=='aether-v1'||f.font!=='auto')&&f.content==='none')add('theme','Theme and font style the visual aids; this film has none.',[{label:'Reset theme and font',set:{theme:'aether-v1',font:'auto'}},{label:'Use '+STUDIO_CONTENT['mixed-v1'],set:{content:'mixed-v1'}}]);
 if(!cine&&f.softShadows===true)add('softShadows','Soft contact shadows are GPU Cinematic only.',[{label:'Switch to GPU Cinematic',set:{backend:'cinematic'}},{label:'Untick Soft contact shadows',set:{softShadows:false}}]);
 if(!cine&&(f.lights!==STUDIO_DEFAULTS.lights||Object.keys(STUDIO_LOOKS).some(k=>f[k]===false)))add('lights','Lighting and look switches are GPU Cinematic only.',[{label:'Switch to GPU Cinematic',set:{backend:'cinematic'}},{label:'Reset the look',set:{lights:STUDIO_DEFAULTS.lights,materials:true,textures:true,depthOfField:true,shots:true}}]);
 const raw=typeof f.visuals==='string'?f.visuals.trim():'';
 if(raw){
  let v=null;try{v=JSON.parse(raw);}catch{add('visuals','The Visuals box is not valid JSON.');}
  if(v!==null&&!Array.isArray(v))add('visuals','The Visuals box needs a JSON list.');
  if(f.content==='none')add('visuals','Visuals need a content mode.',[{label:'Use '+STUDIO_CONTENT[dialogue?'mixed-v1':'explainer-v1'],set:{content:dialogue?'mixed-v1':'explainer-v1'}}]);
  if(!(typeof f.script==='string'&&f.script.trim()))add('visuals','Visuals attach to sentences of the script: add the script.');
  const clash=Array.isArray(v)&&typeof f.script==='string'&&f.script.trim()?visualOverlap(v,f.script):null;
  if(clash){const rest=v.filter((_,k)=>k!==clash.index);add('visuals',clash.message,[{label:'Remove visual '+(clash.index+1),set:{visuals:rest.length?JSON.stringify(rest,null,1):''}}]);}
  if(Array.isArray(v)&&v.some(x=>x?.scene3d)){
   if(!cine)add('backend','3D visuals need GPU Cinematic.',[{label:'Switch to GPU Cinematic',set:{backend:'cinematic'}}]);
   if(!['explainer-v1','typography-v1'].includes(f.content))add('content','3D visuals need a film without characters (Explainer or Typography).',[{label:'Use the narrator and Explainer',set:{cast:'narrator',content:'explainer-v1'}}]);
  }
 }
 return p;
}
// Live help under the Script box. Counts what will be spoken (the cleaned script), flags lines the Director would
// split or reject, and gives length advice. Since Fix A, dialogue films (interview, trio) are as long as their speech
// plus calm pauses, at most the chosen seconds: a long script needs more seconds (never extra silence), and a short
// script makes a shorter film. Narrator films keep the exact length, so they keep the old advice.
// Owner's first Studio film: Claude's "Topic: …" line was spoken and shifted every turn (the Student explained, the
// Explorer asked), so pasted extras are flagged here and removed automatically on Generate (studio/app.js).
// DUAL-07: content-mode films are fitted to their speech too (requestSpeech), so they get the fitted-length advice.
export function scriptHelp(script,seconds,cast='interview',content='none'){
 const raw=typeof script==='string'?script.trim():'',cleaned=raw?cleanScript(raw):{script:'',topic:null,lines:0},text=cleaned.script;
 let range=null;try{range=wordRange(Number(seconds));}catch{}
 const words=text?text.split(/\s+/).length:0;
 const lines=text?text.split(/\n+/).map(x=>x.trim()).filter(Boolean):[];
 const sentences=text?text.split(/(?<=[.!?])\s+/).filter(Boolean).length:0;
 const notes=[],rawLines=raw?raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[];
 if(raw&&(cleaned.topic!==null||rawLines.join('\n')!==text))notes.push('a Topic line, speaker names, numbering or headings were pasted: they are removed on Generate (or press Clean up now)');
 if(lines.some(l=>l.length>=140))notes.push('a line is 140 characters or longer (it will be split)');
 if(text.split(/\s+/).some(w=>w.replace(/[^A-Za-z]/g,'').length>32))notes.push('a word is longer than 32 letters');
 if(/https?:\/\/|```|<\/?script/i.test(raw))notes.push('links or code are not allowed');
 if(lines.some(l=>!/[.!?]["')\]]?$/.test(l)))notes.push('every line should end with . ? or !');
 // Owner: "instead of tighten the word range why not give a list of advice … so whoever uses it could be able to
 // choose". Zones (measured: the calm pace 0.92 held at 138 words / 65 s, about 2.12 words per second, and was not kept
 // at 136–139 words / 60 s, about 2.3): calm (≤ CALM words/s), tight (calm … range max: fits, slightly faster speech),
 // long (over the range max), short. Each zone offers choices; the page applies a "seconds" choice to the form.
 let verdict='empty';
 if(words&&range)verdict=words<range.min?'short':words>range.max?'long':words>Math.floor(Number(seconds)*CALM_WORDS_PER_SECOND)?'tight':'ok';
 const fits=cast!=='narrator'||content!=='none',sec=Number(seconds);
 const calmSeconds=Math.min(300,Math.max(6,Math.ceil(words/CALM_WORDS_PER_SECOND)));
 const suggestedSeconds=['long','tight'].includes(verdict)?calmSeconds:null;
 const estimate=Math.max(6,Math.round(words/2.2)),trim=Math.max(0,words-Math.floor(sec*CALM_WORDS_PER_SECOND));
 const choices=[];
 if(verdict==='tight'||verdict==='long'){
  choices.push({id:'seconds',seconds:calmSeconds,label:'Use '+calmSeconds+' s',detail:fits?'calm pace; the film runs only as long as the speech needs':'calm pace'});
  choices.push({id:'keep',label:'Keep '+sec+' s',detail:verdict==='tight'?'the speech will be a little faster':'the speech will be faster'});
  if(verdict==='long')choices.push({id:'shorten',label:'Shorten',detail:'remove about '+trim+' words'+(cast==='narrator'?'':' (remove a question and its answer together, so the turns stay in order)'),hint:true});
 }
 if(verdict==='short'&&!fits){choices.push({id:'seconds',seconds:estimate,label:'Use '+estimate+' s',detail:'no long silences'});choices.push({id:'keep',label:'Keep '+sec+' s',detail:'expect long silences'});}
 const advice={empty:'No script: the Director writes draft lines from the topic.',ok:'Good length, calm pace.',
  tight:'Fits '+sec+' s, but the speech will be a little faster than the calm pace. Choose below.',
  long:'Too long for '+sec+' s at the calm pace. Choose below.',
  short:fits?'Short script: the film will be about '+estimate+' s (it follows the speech, without long silences).':'Too few words for '+sec+' s: expect long silences. Choose below.'}[verdict];
 return {words,sentences,lines:lines.length,range,verdict,notes,suggestedSeconds,choices,
  summary:words+' words, '+sentences+' sentences'+(range?' (aim for '+range.min+'–'+range.max+' for '+sec+' s)':'')+'. '+advice+(notes.length?' Check: '+notes.join('; ')+'.':''),
  turns:cast==='trio'?'Turns rotate Engineer → Robot → Scientist, one sentence each.':cast==='narrator'?'One narrator reads every sentence.':'Turns alternate Student, Explorer, Student… one sentence each, starting with the Student.'};
}
// STUDIO-01 prompt guidance: the Claude-chat prompt from docs/SCRIPT_FORMAT.md, filled in for the chosen topic,
// seconds and cast (the owner copies it into Claude chat and pastes the answer into Script).
const CAST_PROMPT=Object.freeze({
 interview:{who:'a dialogue between a curious Student and an expert Explorer robot',order:'Lines alternate strictly: line 1 Student, line 2 Explorer, line 3 Student, and so on. Start with the Student, end with either.',voices:'Student lines short (questions or reactions); Explorer lines 10–20 words.'},
 trio:{who:'a conversation between an Engineer, a Robot and a Scientist',order:'Lines rotate strictly: line 1 Engineer, line 2 Robot, line 3 Scientist, then again from the Engineer.',voices:'Lines 6–18 words; each speaker adds something new.'},
 narrator:{who:'a single narrator explaining the topic',order:'One narrator speaks every line.',voices:'Lines 8–18 words.'}
});
export function lineRange(seconds){const w=wordRange(seconds);return {min:Math.max(3,Math.round(w.min/8.6)),max:Math.max(3,Math.round(w.max/8.75))};}
// DUAL-07: the prompt names the chosen shape (vertical, landscape or square) and, for content modes, asks for
// lines that work as on-screen text (the defaults give exactly the earlier prompt).
const SHAPE={'vertical-v1':'vertical','landscape-v1':'landscape (16:9)','square-v1':'square'};
export function scriptPrompt({topic='',seconds=60,cast='interview',format='vertical-v1',content='none'}={}){
 if(!Object.hasOwn(SHAPE,format))bad('Unknown format: '+String(format));if(!Object.hasOwn(STUDIO_CONTENT,content))bad('Unknown content mode: '+String(content));
 if(!Object.hasOwn(CAST_PROMPT,cast))bad('Unknown cast: '+String(cast));
 const s=Number(seconds),w=wordRange(s),l=lineRange(s),c=CAST_PROMPT[cast],t=typeof topic==='string'&&topic.trim()?topic.trim():'<YOUR TOPIC>';
 return ['Write a script for a '+s+'-second '+SHAPE[format]+' educational video: '+c.who+'.','Topic: '+t,'','Rules:',...(content==='none'?[]:['- The key words and numbers of each line are shown on screen, so give concrete numbers, short lists and clear steps where they help.']),
  '- Plain text only, one sentence per line, no speaker names, no headings, no numbering.','- '+c.order,
  '- Every line is exactly one sentence ending in . ? or !','- Each line under 140 characters. '+c.voices,
  '- '+l.min+'–'+l.max+' lines, '+w.min+'–'+w.max+' words in total.',
  '- Spell out numbers and abbreviations (say "carbon dioxide", not "CO2"). No word longer than 32 letters.',
  '- Facts must be accurate and simple for curious beginners; friendly tone.',
  'Also give me a one-line topic question (under 60 characters), on its own first line starting with "Topic:".'].join('\n');
}
// Tidy a script pasted from a chat: drop speaker names of any offered cast ("Student:", "**Explorer:**"), numbering,
// bullets, markdown emphasis, wrapping quotes and blank lines. A "Topic: …" line is returned separately.
const NAMES=['Student','Explorer','Engineer','Robot','Scientist','Narrator','Host','Guest'];
export function cleanScript(text){
 if(typeof text!=='string')bad('Script text required');
 let topic=null;const lines=[];
 for(let raw of text.split(/\r?\n/)){
  let x=raw.replace(/\*\*|__/g,'').trim();if(!x||/^```/.test(x)||/^#+\s/.test(x)||/^[-*_]{3,}$/.test(x))continue;
  const tm=/^topic(?: question)?\s*[:\-–]\s*(.+)$/i.exec(x);if(tm){topic=tm[1].trim().replace(/^["“](.*)["”]$/,'$1');continue;}
  x=x.replace(/^(?:\d+[.)]|[-*•])\s+/,'').replace(new RegExp(String.raw`^(?:${NAMES.join('|')})\s*(?:\([^)]*\))?\s*:\s*`,'i'),'').replace(/^["“](.*)["”]$/,'$1').trim();
  if(x)lines.push(x);
 }
 return {script:lines.join('\n'),topic,lines:lines.length};
}
