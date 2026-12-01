import {validateProject} from '/src/core/timeline.js';
import {drawFilm} from '/src/core/draw-film.js';
import {hasSourceScene,createSourceProvider} from '/src/visual/lemo-source-provider.js';
import {sourceStyleProject,sourceStyleChoices} from '/src/studio/lemo-form.js';
// DUAL-05: the preview does not load local media yet (DUAL-07); images show as labelled placeholders here only.
import {setMediaPreview} from '/src/visual/media-registry.js';
setMediaPreview(true);
import {defaultSpeech} from '/src/studio/production.js';
import {calmTurns} from '/src/core/calm.js';
import {editProject,applyShotEdit,reorderShot,setBackend,setProfile,setStaging,addAsset,removeAsset,previewState,addFoundryAsset,setSpeakers,setLineSpeaker,bindSpeaker} from '/src/studio/model.js';
// STUDIO-01: the Director form maps to a request in src/studio/director-form.js (casts, Reels, script help; tested).
import {STUDIO_CASTS,STUDIO_DEFAULTS,STUDIO_CONTENT,STUDIO_FORMATS,STUDIO_THEMES,STUDIO_CAPTIONS,STUDIO_SOUND,STUDIO_MUSIC,STUDIO_FONTS,STUDIO_LIGHTS,formProblems,directorRequest,scriptHelp,scriptPrompt,cleanScript} from '/src/studio/director-form.js';
import {sceneFontFaces} from '/src/visual/fonts.js';
import {createPreviewMedia} from '/src/visual/preview-media.js';
import {webSha256} from '/src/core/media.js';
import {formatOf} from '/src/core/formats.js';
import {finishedSummary,reelsSummary,rendererLine} from '/src/studio/finished.js';
import {SETTINGS_KEY,SETTINGS_DEFAULTS,readSettings,writeSettings} from '/src/studio/settings.js';
import {PICKER_KINDS,scriptSentences,pickerVisual,addVisual,removeVisual,listVisuals} from '/src/studio/visual-picker.js';
import {jobProgress,formatSeconds} from '/src/studio/progress.js';
const languageOf=voice=>voice.startsWith('b')?'en-gb':'en-us';
const $=id=>document.getElementById(id),state={project:null,revision:null,savedId:null,dirty:true,shot:0,frame:0,playing:false,preview:null,prepared:null,three:null,job:null,catalog:null,lastFrame:0,timer:null,drawEpoch:0};
function status(text,error=false){$('status').textContent=text;$('status').className=error?'error':'';}
async function api(path,method='GET',data){const response=await fetch(path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json','X-Aether-Studio':'1'},...(data===undefined?{}:{body:JSON.stringify(data)})});const x=await response.json();if(!response.ok)throw Error(x.error??response.statusText);return x;}
function action(fn){return async e=>{e?.preventDefault();try{await fn(e);}catch(e){status(e.message,true);}};}
function opt(value,label=value){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
function fill(select,items){select.replaceChildren(...items.map(x=>Array.isArray(x)?opt(...x):opt(x)));}
function button(label,fn,cls=''){const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=action(fn);return b;}
function requireProject(){if(!state.project)throw Error('Create or load a project first');return state.project;}
function stop(){state.playing=false;$('play').textContent='Play';$('audio').pause();}
function invalidate(){stop();state.drawEpoch++;state.sources?.dispose();state.sources=null;state.prepared=null;$('previewMode').value='draft';$('audio').removeAttribute('src');$('audio').load();state.preview=null;state.frame=0;state.three?.dispose();state.three=null;}
function install(p,revision=null,savedId=null){validateProject(p);invalidate();state.project=p;state.revision=revision;state.savedId=savedId;state.dirty=revision===null;state.shot=0;refresh();}
function commit(p){validateProject(p);invalidate();state.project=p;state.dirty=true;state.shot=Math.min(state.shot,Math.max(0,(p.shots?.length??1)-1));refresh();}
function duration(){return state.preview?.timeline?.durationFrames??360;}
function time(f){const s=Math.floor(f/30);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function selected(){return state.project?.shots?.[state.shot];}
function refresh(){
 const p=state.project;if(!p)return;
 state.preview=previewState(p,$('previewMode').value==='prepared'?state.prepared:null);
 $('empty').hidden=true;$('title').textContent=p.title;$('projectId').value=p.id;$('projectTitle').value=p.title;$('voice').value=p.voice;
 const graph=p.shots?.find(s=>s.template==='cinematic-graph');$('backend').value=graph?.backend??'cpu';$('profile').value=graph?.fidelity?'polished':'original';
 $('backend').disabled=$('profile').disabled=$('stageProject').disabled=$('stageTalk').disabled=$('calmTurns').disabled=!graph;$('revision').textContent=state.revision?(state.dirty?'Unsaved edits · base '+state.revision.slice(0,10):'Saved '+state.revision.slice(0,10)):'Unsaved project';
 $('json').value=JSON.stringify(p,null,2);$('previewLabel').textContent=state.preview.mode+' · reduced-resolution shared renderer; final export is native Remotion';
 $('duration').textContent=time(duration())+' · '+(p.shots?.length??1)+' shots';
 $('scrub').max=duration()-1;state.frame=Math.min(state.frame,duration()-1);
 renderTimeline();renderInspector();void paint();
}
function renderTimeline(){
 const el=$('shots');el.replaceChildren();const p=state.project;if(!p)return;
 if(p.version===1){const b=button(p.title,()=>seek(0),'shot selected');el.append(b);return;}
 const timeline=state.preview.timeline;
 p.shots.forEach((s,i)=>{const b=button('',()=>{state.shot=i;renderTimeline();renderInspector();seek(timeline.shots[i].startFrame);},'shot'+(state.shot===i?' selected':''));b.style.flexGrow=String((timeline.shots[i].endFrame-timeline.shots[i].startFrame)/30);const title=document.createElement('strong');title.textContent=s.heading??s.id;const small=document.createElement('small');small.textContent=((timeline.shots[i].endFrame-timeline.shots[i].startFrame)/30).toFixed(1)+'s · '+(s.durationFrames===null?'auto':'fixed');b.append(title,small);el.append(b);});
 $('up').disabled=state.shot===0||$('previewMode').value==='prepared';$('down').disabled=state.shot>=p.shots.length-1||$('previewMode').value==='prepared';
}
function renderInspector(){
 const s=selected(),graph=s?.template==='cinematic-graph';$('heading').value=s?.heading??'';$('subheading').value=s?.subheading??'';$('narration').value=s?.narration?.join('\n')??'';$('frames').value=s?.durationFrames??'';$('environment').value=s?.environment??'laboratory';$('camera').value=s?.cameraRig?.preset??'establishing';
 $('applyShot').disabled=!graph;$('shotAssets').replaceChildren();
 if(graph)for(const a of s.assets){const row=document.createElement('div');row.className='asset-row';const name=document.createElement('span');name.textContent=a.asset+(a.identity?' · '+a.identity:'');const input=document.createElement('input');input.type='number';input.min='-2.4';input.max='2.4';input.step='.1';input.value=a.tracks.x?.[0]?.[1]??0;input.title='X position (replaces X track)';input.onchange=action(()=>{const assets=structuredClone(selected().assets);assets.find(x=>x.id===a.id).tracks.x=[[0,Number(input.value)]];commit(applyShotEdit(requireProject(),state.shot,{assets}));});row.append(name,input,button('×',()=>commit(removeAsset(requireProject(),state.shot,a.id))));$('shotAssets').append(row);}
 renderSpeakers();
}
// TALK-04 speaker editor: speaker rows (name, voice) are applied together; line speakers and character bindings of the
// selected shot apply immediately. Every edit goes through the validated model functions (rejections leave it as is).
function select(items,value,onchange){const el=document.createElement('select');fill(el,items);el.value=value;el.onchange=action(()=>onchange(el.value));return el;}
function speakerRow(id,s){const row=document.createElement('div');row.className='asset-row';row.dataset.speaker=id;const label=document.createElement('span');label.textContent=id;const name=document.createElement('input');name.value=s.name;name.maxLength=24;name.dataset.field='name';const voice=select(state.catalog?.voices??[s.voice],s.voice,()=>{});voice.dataset.field='voice';row.append(label,name,voice,button('×',()=>row.remove()));return row;}
function renderSpeakers(){
 const p=state.project,s=selected(),speech=p?.version===2?p.speech:null;$('addSpeaker').disabled=$('applySpeakers').disabled=!speech;
 $('speakers').replaceChildren(...(speech?Object.entries(speech.speakers).map(([id,x])=>speakerRow(id,x)):[Object.assign(document.createElement('small'),{textContent:'Speakers need a speech project (Generate & render, or a speech example).'})]));
 $('lineSpeakers').replaceChildren();if(!speech||!s)return;
 const ids=Object.keys(speech.speakers);if(!ids.length)return;
 s.narration.forEach((t,i)=>{const row=document.createElement('label');row.textContent='Line '+(i+1)+': '+t.slice(0,40);row.append(select([['','Narrator (default)'],...ids.map(id=>[id,speech.speakers[id].name])],speech.shotSpeakers[s.id]?.[i]??'',v=>{if(!v)throw Error('Choose a speaker');commit(setLineSpeaker(requireProject(),state.shot,i,v));status('Line speaker set.');}));$('lineSpeakers').append(row);});
 if(s.template==='cinematic-graph')for(const id of ids){const row=document.createElement('label');row.textContent=speech.speakers[id].name+' appears as';row.append(select([['','(not shown)'],...s.assets.map(a=>[a.id,a.id+' · '+a.asset])],s.speakerAssets?.[id]??'',v=>{commit(bindSpeaker(requireProject(),state.shot,id,v||null));status('Speaker binding updated.');}));$('lineSpeakers').append(row);}
}
// DUAL-07: the preview loads the film's own fonts and library pictures (served read-only by the Studio server), so it
// shows what the render draws. Anything that cannot load stays a labelled placeholder here only (the render checks again).
// DUAL-07 (audit repair): fonts load once per film; pictures go through the preview media manager, which verifies the
// actual bytes like the native renderer, keeps only the current film's pictures (closing the rest), merges concurrent
// loads and ignores loads and diagnostics from films that were replaced. DUAL-09: at most two pictures load at once,
// and switching films aborts the fetches the new film does not need.
const previewFonts=new WeakMap();
function previewFontsFor(scene){let job=previewFonts.get(scene);if(job)return job;job=(async()=>{const notes=[];
 await Promise.all(sceneFontFaces(scene).map(f=>new FontFace(f.css,'url(/'+f.path+')',{weight:String(f.weight)}).load().then(x=>{document.fonts.add(x);}).catch(()=>{notes.push('font '+f.font);})));return notes;})();previewFonts.set(scene,job);return job;}
const previewMedia=createPreviewMedia({fetchBytes:async(file,signal)=>{const r=await fetch('/media/'+file,{signal});if(!r.ok)throw Error('missing public/media/'+file+' (HTTP '+r.status+')');return new Uint8Array(await r.arrayBuffer());},decode:(bytes,type)=>createImageBitmap(new Blob([bytes],{type})),sha256Hex:webSha256});
async function previewAssets(scene){
 const [fonts,media]=await Promise.all([previewFontsFor(scene),previewMedia.sync(scene)]);
 if(!media.current)return media;// a newer film owns the label
 const notes=[...fonts,...media.diagnostics];
 $('previewLabel').textContent=notes.length?'Preview could not load '+notes.join('; ')+'. Placeholders are shown; the native render checks every picture again and stops on any failure.':(state.preview?.mode?state.preview.mode+' · ':'')+(state.previewGl&&scene.version===2&&scene.shots.some(x=>x.backend==='three')?'preview graphics: '+state.previewGl+' · ':'')+'reduced-resolution shared renderer; final export is native Remotion';
 return media;
}
async function paint(){
 const p=state.preview;if(!p)return;const epoch=++state.drawEpoch,frame=state.frame;
 const active=p.scene.version===2?p.scene.shots[p.timeline.shots.findIndex(s=>frame<s.endFrame)]:null;
 try{
  if(active?.backend==='three'&&!state.three){
   const {createThreeBackend}=await import('/src/visual/three-backend.js');if(epoch!==state.drawEpoch)return;
   // GPU-11 step 2 repair: the preview gets the film's render profile like the native render (src/index.jsx); with no
   // options a Cinematic film previewed as GPU Standard and a film with 3D visuals failed to preview.
   const {threeOptions}=await import('/src/core/render-profiles.js');if(epoch!==state.drawEpoch)return;state.three=createThreeBackend(threeOptions(p.scene));
   // DUAL-07 audit repair: name the preview's own WebGL adapter (it may differ from the native render's)
   const ad=state.three.adapter();state.previewGl=ad.renderer+(ad.source==='masked'?' (masked by the browser)':'');
  }
  if(epoch!==state.drawEpoch)return;
  await previewAssets(p.scene);if(epoch!==state.drawEpoch)return;
  // DUAL-07: the preview canvas takes the film's format (half the logical size: 360×640, 640×360 or 360×360)
  const F=p.scene.version===2?formatOf(p.scene):null,W=F?F.logical.w/2:360,H=F?F.logical.h/2:640,cv=$('canvas');if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
  if(hasSourceScene(p.scene)){if(!state.sources)state.sources=createSourceProvider({resolveURL:p=>'/'+p,renderer:state.three?.sourceRenderer()??null});await state.sources.prepare(p.scene,p.timeline,frame);if(epoch!==state.drawEpoch)return;}
  const ctx=cv.getContext('2d');ctx.clearRect(0,0,W,H);drawFilm(ctx,p.scene,p.timeline,frame,W,H,state.three,state.sources??null);
  $('scrub').value=frame;$('clock').textContent=time(frame)+' / '+time(duration());
 }catch(e){if(epoch!==state.drawEpoch)return;stop();$('previewLabel').textContent='Preview failed (no automatic backend substitution): '+e.message;status('Preview: '+e.message,true);}
}
function seek(f){state.frame=Math.max(0,Math.min(duration()-1,Math.round(f)));if($('audio').src&&$('previewMode').value==='prepared')$('audio').currentTime=state.frame/30;void paint();}
function tick(now){if(!state.playing)return;const audio=$('audio'),f=$('previewMode').value==='prepared'&&audio.src&&!audio.paused?Math.floor(audio.currentTime*30):Math.floor((now-state.playStart)/1000*30)+state.playFrame;state.frame=Math.min(duration()-1,f);void paint();if(f>=duration()-1){stop();return;}requestAnimationFrame(tick);}
async function play(){requireProject();if(state.playing){stop();return;}if(state.frame>=duration()-1)seek(0);state.playStart=performance.now();state.playFrame=state.frame;state.playing=true;$('play').textContent='Pause';if($('previewMode').value==='prepared'&&$('audio').src){try{$('audio').currentTime=state.frame/30;await $('audio').play();}catch(e){stop();throw Error('Prepared audio playback failed: '+e.message);}}requestAnimationFrame(tick);}
function renderAssets(){const query=$('search').value.toLowerCase(),category=$('category').value,objects=state.catalog?.catalog.objects??[];$('assets').replaceChildren();for(const a of objects.filter(a=>(!category||a.category===category)&&a.id.includes(query)).slice(0,250)){const b=button(a.id.replaceAll('-',' '),()=>commit(addAsset(requireProject(),state.shot,a.id)));const s=document.createElement('span');s.textContent='+';b.append(s);$('assets').append(b);}}
async function projects(){const x=await api('/api/projects');fill($('projects'),[['','Select a saved project'],...x.projects.map(p=>[p.id,p.title??p.id+' (invalid)'])]);if(state.savedId)$('projects').value=state.savedId;}
async function save(){const p=requireProject();const rev=p.id===state.savedId?state.revision:null;const x=await api('/api/projects/'+p.id,'PUT',{project:p,revision:rev});if(state.project!==p)throw Error('Project changed while saving; reload the saved revision before continuing.');state.revision=x.revision;state.savedId=p.id;state.dirty=false;$('revision').textContent='Saved '+x.revision.slice(0,10);await projects();status('Saved locally: '+p.id);}
function downloadJSON(){const p=requireProject(),url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=p.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
// GPU-10 RP-06 (owner: stop and ask): every job carries the person's render limits; extra = {budget:'override'} or
// {concurrency:N} when they chose one of the offered ways after a stop.
function renderLimits(){return {gpuSharePct:Number($('limitGpu').value),ramKeepGB:Number($('limitRam').value)};}
async function start(mode,extra={}){await save();state.lastMode=mode;const tier=$('directTier').value==='draft'?{tier:'draft'}:{};const j=await api('/api/jobs','POST',{id:state.project.id,revision:state.revision,mode,quality:$('quality').checked,repair:$('repair').checked,limits:renderLimits(),...tier,...extra});state.job=j.id;await poll();status('Started local '+mode+' job '+j.id);}
function budgetChoices(j){const b=j.budget,box=$('budgetChoices');box.hidden=!b?.stopped;if(!b?.stopped)return;
 // GPU-10 Draft suggestion (owner: "Suggest + manual"): a Cinematic film about to render without a graphics card
 const draft=b.kind==='draft';for(const id of ['budgetAnyway','budgetFewer','budgetStandard'])$(id).style.display=draft?'none':'';for(const id of ['budgetDraft','budgetFull'])$(id).style.display=draft?'':'none';
 if(draft){$('budgetReason').textContent='Stopped before rendering: this computer has no graphics card for this Cinematic film (full quality would take a long time). Choose how to go on:';$('budgetDraft').textContent='Render as Draft (about '+b.draftMinutes+' min)';return;}
 $('budgetReason').textContent='Stopped before rendering: this film probably does not fit this computer ('+b.reason.replace(/^this film probably does not fit this computer with /,'with ')+'). Choose how to go on:';
 $('budgetFewer').style.display=b.fitsConcurrency?'':'none';$('budgetFewer').textContent='Render with '+b.fitsConcurrency+' parallel tab'+(b.fitsConcurrency>1?'s':'')+' (slower, less memory)';$('budgetFewer').dataset.n=String(b.fitsConcurrency??'');
 $('budgetStandard').style.display=b.cinematic?'':'none';}
async function showJob(id){state.job=id;const j=await api('/api/jobs/'+id);$('jobState').textContent=j.status+' / '+j.phase;budgetChoices(j);$('logs').textContent=j.log+(j.error?'\nERROR: '+j.error:'');$('logs').scrollTop=$('logs').scrollHeight;$('downloads').replaceChildren();const base='/api/jobs/'+id+'/files/';
 for(const file of j.files){const a=document.createElement('a');a.href=base+file+'?download=1';a.textContent=file;$('downloads').append(a);}
 // Owner: "add the finished film with download button": a finished job shows the film large, a Download button, the
 // captions and one plain line (length, size, checks); the log and the file list fold away below it.
 showProgress(j);
 const v=$('film');
 if(j.status==='succeeded'&&j.files.includes('film.mp4')){
  if(v.getAttribute('src')!==base+'film.mp4')v.src=base+'film.mp4';
  $('downloadFilm').href=base+'film.mp4?download=1';$('downloadFilm').setAttribute('download',j.projectId+'.mp4');
  $('downloadCaptions').hidden=!j.files.includes('captions.srt');if(j.files.includes('captions.srt')){$('downloadCaptions').href=base+'captions.srt?download=1';$('downloadCaptions').setAttribute('download',j.projectId+'.srt');}
  if(state.finishedFacts!==id){state.finishedFacts=id;$('finishedFacts').textContent='';
   const [q,p,t]=await Promise.all(['quality-report.json','probe.json','render-timing.json'].map(n=>j.files.includes(n)?api(base+n).catch(()=>null):null));
   if(state.job===id)$('finishedFacts').textContent=finishedSummary(q,p).text+' · '+rendererLine(t);}
  showReels(j,base);
  document.body.classList.add('has-film');
  if($('finished').hidden){$('finished').hidden=false;if(state.scrolledTo!==id){state.scrolledTo=id;$('finished').scrollIntoView({behavior:'smooth',block:'start'});}}
 }else{$('finished').hidden=true;v.removeAttribute('src');document.body.classList.remove('has-film');}
 if(j.status==='succeeded'&&!state.dirty&&j.projectId===state.project?.id&&j.revision===state.revision&&j.files.includes('props.json')&&!state.prepared){
  const props=await api(base+'props.json');validateProject(props.scene);if(state.dirty||state.job!==id||j.projectId!==state.project?.id||j.revision!==state.revision)return;state.prepared=props;
  if(j.files.includes('preview-audio.wav'))$('audio').src=base+'preview-audio.wav';
 }
 if(j.status!=='running'&&j.files.includes('quality-report.json')){const q=await api(base+'quality-report.json');$('report').textContent=JSON.stringify({status:q.status,errors:q.errors,warnings:q.warnings,issues:q.issues,repair:q.repair,cost:q.cost,humanReview:q.humanReview},null,2);}
}
// Owner choice "render progress bar": one bar for the whole job, read from the job log (src/studio/progress.js). It
// shows while a job runs and when it stops on an error; a finished film shows the "Your film is ready" panel instead.
function showProgress(j){const p=jobProgress(j),box=$('progress'),bar=$('progressBar');
 if(!p||j.status==='succeeded'){box.hidden=true;return;}
 box.hidden=false;box.classList.toggle('failed',p.step==='failed');$('progressLabel').textContent=p.label;
 // speech has no frame count: an animated "working" bar there, never a made-up share
 if(['starting','speech'].includes(p.step)&&!p.measured)bar.removeAttribute('value');else bar.value=p.percent;
 $('progressPct').textContent=p.measured||p.percent>0?p.percent+'%':'';
 const t=Date.parse(j.createdAt),so=p.active&&Number.isFinite(t)?formatSeconds((Date.now()-t)/1000)+' so far':'';
 $('progressDetail').textContent=[p.detail,so].filter(Boolean).join(' · ');}
// Owner choice 3: "Make Reels cover" (POST /api/jobs/<id>/reels, scripts/reels-export.mjs exportReels): the cover picture,
// a download and the Reels check in plain words (finished.js reelsSummary). The film is never changed.
function paintReels(report){const r=reelsSummary(report);$('reelsFacts').textContent=r.text;$('reelsFacts').className=r.ok?'':'warn';$('reelsNotes').replaceChildren(...r.notes.map(n=>{const li=document.createElement('li');li.textContent=n;return li;}));}
function showReels(j,base){const has=j.files.includes('reels-cover.jpg');$('makeReels').hidden=has;$('reelsResult').hidden=!has;
 if(has&&state.reelsShown!==j.id){state.reelsShown=j.id;$('reelsCover').src=base+'reels-cover.jpg';$('downloadCover').href=base+'reels-cover.jpg?download=1';$('downloadCover').setAttribute('download',j.projectId+'-reels-cover.jpg');
  api(base+'reels-report.json').then(r=>{if(state.job===j.id)paintReels(r);}).catch(e=>status(e.message,true));}}
$('makeReels').onclick=action(async()=>{const id=state.job;if(!id)throw Error('No finished film selected');$('makeReels').disabled=true;status('Making the Reels cover…');
 try{const r=await api('/api/jobs/'+id+'/reels','POST',{});status(reelsSummary(r.report).text+(r.created?'':' (made earlier)'));}finally{$('makeReels').disabled=false;}await showJob(id);});
let polling=false;
async function poll(){if(polling)return;polling=true;try{const x=await api('/api/jobs');fill($('jobs'),[['','Session jobs'],...x.jobs.map(j=>[j.id,j.projectId+' · '+j.mode+' · '+j.status])]);if(state.job){$('jobs').value=state.job;await showJob(state.job);}for(const id of ['prepare','render'])$(id).disabled=!!x.active;}finally{polling=false;}}
$('save').onclick=action(save);$('export').onclick=action(downloadJSON);$('play').onclick=action(play);$('scrub').oninput=()=>seek(Number($('scrub').value));$('search').oninput=renderAssets;$('category').onchange=renderAssets;
$('projects').onchange=action(async()=>{if(!$('projects').value)return;const x=await api('/api/projects/'+$('projects').value);install(x.project,x.revision,x.project.id);status('Loaded '+x.project.id);});
$('examples').onchange=action(async()=>{if(!$('examples').value)return;const x=await api('/api/examples/'+$('examples').value);install(x.project);status('Example imported; choose a project ID and save.');});
$('import').onchange=action(async()=>{const f=$('import').files[0];if(!f)return;if(f.size>1024*1024)throw Error('Project JSON too large');install(JSON.parse(await f.text()));status('Imported project; save to persist.');});
// GPU-08: Soft contact shadows only in the Advanced view and only for GPU Cinematic; the Simple view always sends off.
function softShadows(){return !document.body.classList.contains('simple')&&$('directBackend').value==='cinematic'&&$('directSoftShadows').checked;}
function cinematicOnly(){for(const e of document.querySelectorAll('.cinematic-only'))e.style.display=$('directBackend').value==='cinematic'?'':'none';}
// GPU-11 (owner "Lights + look switches"): like Soft contact shadows, the look controls count only in the Advanced view
// with GPU Cinematic; otherwise the defaults are sent (the request is then exactly the earlier one).
function lookFields(){const on=!document.body.classList.contains('simple')&&$('directBackend').value==='cinematic';
 return {lights:on?$('directLights').value:STUDIO_DEFAULTS.lights,materials:on?$('directMaterials').checked:true,textures:on?$('directTextures').checked:true,depthOfField:on?$('directDof').checked:true,shots:on?$('directShots').checked:true};}
// GPU-11 (owner "Warn while choosing"): combinations the Director refuses show next to the form with one-click fixes,
// and Generate stays off until they are fixed (src/studio/director-form.js formProblems).
const FORM_FIELDS={cast:'directCast',content:'directContent',format:'directFormat',titles:'directTitles',reels:'directReels',theme:'directTheme',font:'directFont',backend:'directBackend',softShadows:'directSoftShadows',lights:'directLights',materials:'directMaterials',textures:'directTextures',depthOfField:'directDof',shots:'directShots',visuals:'directVisuals'};
function showProblems(){const list=formProblems(directorForm()),box=$('formProblems');box.replaceChildren();box.hidden=!list.length;
 for(const b of $('director').querySelectorAll('button[type=submit]'))b.disabled=list.length>0;
 for(const x of list){const row=document.createElement('p');row.dataset.field=x.field;row.textContent=x.message+' ';
  for(const f of x.fixes){const b=document.createElement('button');b.type='button';b.textContent=f.label;b.onclick=()=>{for(const [k,v] of Object.entries(f.set)){const el=$(FORM_FIELDS[k]);if(el.type==='checkbox')el.checked=v;else el.value=v;}cinematicOnly();scriptInfo();status('Fixed: '+f.label+'.');};row.append(b);}
  box.append(row);}}
// GPU-11 step 2 (owner "Simple picker"): 3D visuals without JSON. The picker writes into the Visuals box (Advanced view)
// and lists what the box holds in plain words; src/studio/visual-picker.js checks every visual with the Director's rule.
function pickFields(){const k=PICKER_KINDS[$('pickKind').value],box=$('pickFields');box.replaceChildren();
 for(const f of k.fields){const l=document.createElement('label');l.textContent=f.label;let el;
  if(f.type==='select'){el=document.createElement('select');fill(el,Object.entries(f.options));}
  else{el=document.createElement(f.type==='lines'?'textarea':'input');if(f.type==='lines')el.rows=4;el.placeholder=f.placeholder??'';}
  el.id='pick_'+f.id;l.append(el);box.append(l);}}
// "Stays until" offers only the chosen sentence and later ones, so the two can never be out of order.
function pickSentences(){const s=scriptSentences($('script').value),cut=x=>[x,x.length>70?x.slice(0,69)+'…':x];
 const at=$('pickAt'),keepAt=at.value;fill(at,s.length?s.map(cut):[['','(write the script first)']]);if(s.includes(keepAt))at.value=keepAt;
 const th=$('pickThrough'),keep=th.value,later=s.slice(Math.max(0,s.indexOf(at.value))+1);fill(th,[['','(only this sentence)'],...later.map(cut)]);if(later.includes(keep))th.value=keep;}
function visualList(){const box=$('visual3dList');box.replaceChildren();
 for(const v of listVisuals($('directVisuals').value)){const row=document.createElement('p'),t=document.createElement('span'),b=document.createElement('button');
  t.textContent=(v.index+1)+'. '+v.summary;b.type='button';b.textContent='Remove';b.dataset.remove=String(v.index);
  b.onclick=action(()=>{$('directVisuals').value=removeVisual($('directVisuals').value,v.index);visualList();showProblems();status('Visual '+(v.index+1)+' removed.');});row.append(t,b);box.append(row);}}
function directorForm(){return {id:'film-'+Date.now().toString(36),topic:$('topic').value,script:$('script').value,seconds:Number($('seconds').value),cast:$('directCast').value,backend:$('directBackend').value,softShadows:softShadows(),...lookFields(),profile:$('directProfile').value,voice:$('directVoice').value,staging:$('directStaging').checked,reels:$('directReels').checked,speakerNames:$('directNames').checked,titles:$('directTitles').checked,content:$('directContent').value,format:$('directFormat').value,theme:$('directTheme').value,captionStyle:$('directCaptions').value,soundtrack:$('directSound').value,music:$('directMusic').value,font:$('directFont').value,visuals:$('directVisuals').value};}
// Owner: "give a list of advice … so whoever uses it could be able to choose": length choices under the count. "Use N s"
// sets Seconds; "Keep" closes the choice for this script and length; "Shorten" is a hint (the script is the owner's).
let keptLength=null;
function lengthChoices(h){const box=$('lengthChoices'),key=h.words+'/'+$('seconds').value;box.replaceChildren();if(!h.choices.length||keptLength===key)return;
 for(const c of h.choices){if(c.hint){const t=document.createElement('small');t.textContent=c.label+': '+c.detail+'.';box.append(t);continue;}
  const b=document.createElement('button');b.type='button';b.dataset.choice=c.id;b.textContent=c.label;b.title=c.detail;const d=document.createElement('small');d.textContent=c.detail;b.append(d);
  b.onclick=()=>{if(c.id==='seconds'){$('seconds').value=String(c.seconds);keptLength=null;status('Seconds set to '+c.seconds+'.');}else{keptLength=key;status('Keeping '+$('seconds').value+' s.');}scriptInfo();};box.append(b);}}
function scriptInfo(){rememberSettings();const cast=$('directCast').value,h=scriptHelp($('script').value,$('seconds').value,cast,$('directContent').value);$('scriptCount').textContent=h.summary;$('scriptCount').className=h.verdict==='ok'||h.verdict==='empty'?'muted':'warn';lengthChoices(h);$('scriptTurns').textContent=h.turns;const narrator=cast==='narrator';$('directVoice').disabled=$('directStaging').disabled=!narrator;for(const el of document.querySelectorAll('.narrator-only'))el.hidden=!narrator;
 try{$('scriptPrompt').value=scriptPrompt({topic:$('topic').value,seconds:Number($('seconds').value),cast,format:$('directFormat').value,content:$('directContent').value});}catch(e){$('scriptPrompt').value='Set the seconds (6–300) to get the prompt. '+e.message;}
 pickSentences();visualList();showProblems();}
fill($('directCast'),Object.entries(STUDIO_CASTS).map(([id,c])=>[id,c.label]));$('directCast').value=STUDIO_DEFAULTS.cast;
fill($('directLights'),Object.entries(STUDIO_LIGHTS));$('directLights').value=STUDIO_DEFAULTS.lights;
fill($('pickKind'),Object.entries(PICKER_KINDS).map(([k,x])=>[k,x.label]));pickFields();$('pickKind').onchange=pickFields;$('pickAt').onchange=pickSentences;
$('pickAdd').onclick=action(()=>{const k=$('pickKind').value,fields=Object.fromEntries(PICKER_KINDS[k].fields.map(f=>[f.id,$('pick_'+f.id).value]));
 const v=pickerVisual({kind:k,fields,at:$('pickAt').value,through:$('pickThrough').value,script:$('script').value});
 $('directVisuals').value=addVisual($('directVisuals').value,v,$('script').value);visualList();showProblems();status('3D visual added: '+PICKER_KINDS[k].label+'.');});
$('directVisuals').addEventListener('input',visualList);
// DUAL-07 choices (labels from src/studio/director-form.js; remembered like the other choices)
for(const [k,table] of [['content',STUDIO_CONTENT],['format',STUDIO_FORMATS],['theme',STUDIO_THEMES],['captionStyle',STUDIO_CAPTIONS],['soundtrack',STUDIO_SOUND],['music',STUDIO_MUSIC],['font',STUDIO_FONTS]]){const el=$({content:'directContent',format:'directFormat',theme:'directTheme',captionStyle:'directCaptions',soundtrack:'directSound',music:'directMusic',font:'directFont'}[k]);fill(el,Object.entries(table));el.value=STUDIO_DEFAULTS[k];el.onchange=k==='content'||k==='format'?scriptInfo:rememberSettings;}
async function mediaLibrary(){const box=$('mediaLibrary');try{const r=await fetch('/api/media'),x=await r.json();if(!r.ok)throw Error(x.error??'HTTP '+r.status);box.replaceChildren(...(x.media.length?x.media.map(m=>Object.assign(document.createElement('div'),{textContent:m.id+' · '+m.format+' '+m.width+'×'+m.height+' · '+m.licence+(m.attribution?' · '+m.attribution:''),title:m.source})):[Object.assign(document.createElement('span'),{textContent:'No pictures yet.'})]));}catch(e){box.textContent='Picture library unavailable: '+e.message;}}
void mediaLibrary();
// Studio UI refinement (owner: "Simple 'Make a film' view"): the page opens in the simple view (film form, preview,
// production result); Advanced shows the full editor (workspace, library, Foundry, timeline, inspector, speakers, JSON).
function setMode(advanced){document.body.classList.toggle('simple',!advanced);$('mode').setAttribute('aria-pressed',String(advanced));$('mode').textContent=advanced?'Simple view':'Advanced';}
$('mode').onclick=()=>{setMode(document.body.classList.contains('simple'));rememberSettings();showProblems();};setMode(false);
// Owner choice "the Studio remembers the last settings" (src/studio/settings.js): the Make-a-film choices and the view are
// kept in this browser's localStorage only (never the topic or script). Restored after the catalog fills the voices;
// nothing is written before that, so the defaults shown at load never overwrite what was kept.
let settingsReady=false;
function currentSettings(){return {cast:$('directCast').value,seconds:Number($('seconds').value),backend:$('directBackend').value,softShadows:$('directSoftShadows').checked,lights:$('directLights').value,materials:$('directMaterials').checked,textures:$('directTextures').checked,depthOfField:$('directDof').checked,shots:$('directShots').checked,tier:$('directTier').value,gpuSharePct:Number($('limitGpu').value),ramKeepGB:Number($('limitRam').value),profile:$('directProfile').value,voice:$('directVoice').value,staging:$('directStaging').checked,reels:$('directReels').checked,speakerNames:$('directNames').checked,titles:$('directTitles').checked,content:$('directContent').value,format:$('directFormat').value,theme:$('directTheme').value,captionStyle:$('directCaptions').value,soundtrack:$('directSound').value,music:$('directMusic').value,font:$('directFont').value,advanced:!document.body.classList.contains('simple')};}
function rememberSettings(){if(!settingsReady)return;try{localStorage.setItem(SETTINGS_KEY,writeSettings(currentSettings(),state.catalog?.voices??[]));}catch{}}
function applySettings(s){$('directCast').value=s.cast;$('seconds').value=String(s.seconds);$('directBackend').value=s.backend;$('directSoftShadows').checked=s.softShadows;$('directLights').value=s.lights;$('directMaterials').checked=s.materials;$('directTextures').checked=s.textures;$('directDof').checked=s.depthOfField;$('directShots').checked=s.shots;$('directTier').value=s.tier;$('limitGpu').value=String(s.gpuSharePct);$('limitRam').value=String(s.ramKeepGB);cinematicOnly();$('directProfile').value=s.profile;if(s.voice)$('directVoice').value=s.voice;else $('directVoice').selectedIndex=0;$('directStaging').checked=s.staging;$('directReels').checked=s.reels;$('directNames').checked=s.speakerNames;$('directTitles').checked=s.titles;$('directContent').value=s.content;$('directFormat').value=s.format;$('directTheme').value=s.theme;$('directCaptions').value=s.captionStyle;$('directSound').value=s.soundtrack;$('directMusic').value=s.music;$('directFont').value=s.font;setMode(s.advanced);scriptInfo();}
function restoreSettings(){let text=null;try{text=localStorage.getItem(SETTINGS_KEY);}catch{}const s=readSettings(text,state.catalog?.voices??[]);applySettings(s);settingsReady=true;return text!==null;}
$('director').addEventListener('change',rememberSettings);$('director').addEventListener('change',showProblems);$('directVisuals').addEventListener('input',showProblems);
$('resetSettings').onclick=action(()=>{try{localStorage.removeItem(SETTINGS_KEY);}catch{}settingsReady=false;applySettings(SETTINGS_DEFAULTS);settingsReady=true;status('Choices reset to the defaults.');});
for(const id of ['script','seconds','topic'])$(id).oninput=scriptInfo;$('directCast').onchange=scriptInfo;scriptInfo();
$('copyPrompt').onclick=action(async()=>{const t=$('scriptPrompt');try{await navigator.clipboard.writeText(t.value);}catch{t.select();if(!document.execCommand('copy'))throw Error('Copy failed: select the prompt and press Ctrl+C');}status('Prompt copied. Paste it into Claude chat.');});
$('cleanScript').onclick=action(()=>{const r=cleanScript($('script').value);if(!r.lines)throw Error('Paste the script from Claude chat first');$('script').value=r.script;if(r.topic&&!$('topic').value.trim())$('topic').value=r.topic.slice(0,180);scriptInfo();status('Script cleaned: '+r.lines+' lines'+(r.topic?'; topic: '+r.topic:'')+'.');});
// Owner's first Studio film: a pasted "Topic: …" line was spoken and shifted every turn. The script is always cleaned
// before planning (cleanScript: speaker names, numbering, headings, Topic line), so nothing extra is ever spoken.
function autoClean(){const raw=$('script').value;if(!raw.trim())return;const c=cleanScript(raw);$('script').value=c.script;if(c.topic&&!$('topic').value.trim())$('topic').value=c.topic.slice(0,180);scriptInfo();}
$('directBackend').addEventListener('change',cinematicOnly);for(const id of ['limitGpu','limitRam'])$(id).addEventListener('change',rememberSettings);
$('director').onsubmit=action(async e=>{autoClean();const produce=e.submitter?.dataset.produce==='true';const q=directorRequest(directorForm());if(produce)q.speech??=defaultSpeech(q.seconds);status('Planning offline…');const x=await api('/api/direct','POST',q);install(x.project);if(produce)await start('render');else status('Director generated '+x.project.shots.length+' shots. Review and save.');});
// GEN-01: general dialogue staging and the opt-in calm-turns pass (both pure and validated; results are reported).
$('stageTalk').onclick=action(()=>{const p=requireProject();if(p.version!==2||!p.speech)throw Error('Dialogue staging needs a v2 speech project');const s=setStaging(p,'talk-v1');commit(s);status('Dialogue staged: '+s.shots.filter(x=>x.speakerAssets).length+' shots with bound speakers (review, then save).');});
$('calmTurns').onclick=action(()=>{const r=calmTurns(requireProject());commit(r.project);$('report').textContent=JSON.stringify({changes:r.changes.map(({shot,asset,degPerSecBefore,degPerSecAfter})=>({shot,asset,degPerSecBefore,degPerSecAfter})),unresolved:r.unresolved},null,2);status('Calm turns: '+r.changes.length+' changed, '+r.unresolved.length+' left as is (see report).');});
$('stageProject').onclick=action(()=>{const p=requireProject();if(p.version!==2)throw Error('Staging requires a v2 project');commit(setStaging(p,'art-v1'));status('Staged for camera: lighting parity, faces and facing applied (review, then save).');});
$('applyProject').onclick=action(()=>{let p=editProject(requireProject(),p=>{p.id=$('projectId').value;p.title=$('projectTitle').value;p.voice=$('voice').value;});const graphs=p.shots?.filter(s=>s.template==='cinematic-graph')??[];if(graphs.length){if(graphs[0].backend!==$('backend').value)p=setBackend(p,$('backend').value);if(!!graphs[0].fidelity!==($('profile').value==='polished'))p=setProfile(p,$('profile').value);}commit(p);status('Project settings applied.');});
$('applyShot').onclick=action(()=>{const s=selected();if(!s)throw Error('Select a shot');const changes={heading:$('heading').value,subheading:$('subheading').value,narration:$('narration').value.split('\n').map(x=>x.trim()).filter(Boolean),durationFrames:$('frames').value===''?null:Number($('frames').value),environment:$('environment').value};if(s.cameraRig?.preset!==$('camera').value)changes.cameraRig={...(s.cameraRig??{}),preset:$('camera').value};commit(applyShotEdit(requireProject(),state.shot,changes));status('Shot edits applied.');});
$('addSpeaker').onclick=action(()=>{const taken=new Set([...$('speakers').querySelectorAll('[data-speaker]')].map(r=>r.dataset.speaker));let n=1;while(taken.has('speaker-'+n))n++;$('speakers').append(speakerRow('speaker-'+n,{name:'Speaker '+n,voice:'af_heart'}));});
$('applySpeakers').onclick=action(()=>{const speakers={};for(const r of $('speakers').querySelectorAll('[data-speaker]')){const voice=r.querySelector('[data-field=voice]').value;speakers[r.dataset.speaker]={name:r.querySelector('[data-field=name]').value,voice,language:languageOf(voice)};}commit(setSpeakers(requireProject(),speakers));status('Speakers applied.');});
$('applyJson').onclick=action(()=>{const p=JSON.parse($('json').value);commit(p);status('JSON validated and applied.');});
$('up').onclick=action(()=>{const i=state.shot;commit(reorderShot(requireProject(),i,i-1));state.shot=i-1;refresh();});$('down').onclick=action(()=>{const i=state.shot;commit(reorderShot(requireProject(),i,i+1));state.shot=i+1;refresh();});
$('previewMode').onchange=action(()=>{stop();if($('previewMode').value==='prepared'&&!state.prepared){$('previewMode').value='draft';throw Error('Prepare or render the current saved project first');}state.preview=previewState(requireProject(),$('previewMode').value==='prepared'?state.prepared:null);state.frame=0;refresh();});
$('inspect').onclick=action(async()=>{const q=await api('/api/inspect','POST',{project:requireProject()});$('report').textContent=JSON.stringify({scope:q.scope,issues:q.issues,checks:q.checks?{motion:q.checks.motion.warnings,visibility:q.checks.visibility.warnings,crowding:q.checks.crowding?.warnings,reels:q.checks.reels?.warnings,timeline:q.checks.motion.timeline}:undefined,shots:q.shots.map(s=>({shot:s.shot,metrics:s.metrics})),contentVerification:q.contentVerification},null,2);status('Draft geometry inspection complete.');});
$('budgetDraft').onclick=action(()=>{$('directTier').value='draft';rememberSettings();return start(state.lastMode??'render',{tier:'draft'});});$('budgetFull').onclick=action(()=>start(state.lastMode??'render',{tier:'full'}));
$('budgetAnyway').onclick=action(()=>start(state.lastMode??'render',{budget:'override'}));$('budgetFewer').onclick=action(()=>start(state.lastMode??'render',{concurrency:Number($('budgetFewer').dataset.n)}));
$('budgetStandard').onclick=action(()=>{$('directBackend').value='three';cinematicOnly();rememberSettings();$('budgetChoices').hidden=true;status('GPU Standard chosen: press "Generate & render film" again.');});
$('prepare').onclick=action(()=>start('prepare'));$('render').onclick=action(()=>start('render'));$('jobs').onchange=action(async()=>{if($('jobs').value)await showJob($('jobs').value);});
function lemoPicker(){
 const panel=document.createElement('details');panel.className='fold';const summary=document.createElement('summary');summary.textContent='LEMO scenes';panel.append(summary);const box=document.createElement('div');box.className='stack';panel.append(box);
 const select=document.createElement('select');select.id='lemoStyle';select.setAttribute('aria-label','LEMO scene');for(const s of sourceStyleChoices()){const o=document.createElement('option');o.value=s.id;o.textContent=s.name+' · '+(s.kind==='canvas'?'CPU / GPU':'GPU Cinematic')+(s.available?(s.missingInputs?' · local inputs needed':' · inputs prepared'):' · pending adapter');o.disabled=!s.available;select.append(o);}box.append(select);
 const fields={};for(const [id,labelText] of [['from','Source start (seconds)'],['to','Source end (seconds)'],['seconds','Film seconds']]){const label=document.createElement('label');label.textContent=labelText;const input=document.createElement('input');input.type='number';input.step='0.1';input.min=id==='seconds'?'6':'0';input.id='lemo-'+id;label.append(input);box.append(label);fields[id]=input;}
 select.onchange=()=>{const p=sourceStyleProject(select.value),s=p.shots[0];fields.from.value=s.lemo.from;fields.to.value=s.lemo.to;fields.seconds.value=s.durationFrames/30;};select.value='art-deco';select.onchange();
 const note=document.createElement('small');note.textContent='Landscape scene with local Kokoro narration. GPU scenes require Cinematic. “Inputs prepared” is an asset check; representative scenes have been frame-tested. Scenes marked “local inputs needed” must be prepared before preview/render.';box.append(note);const button=document.createElement('button');button.type='button';button.textContent='Load scene';button.onclick=action(()=>{const p=sourceStyleProject(select.value,{from:Number(fields.from.value),to:Number(fields.to.value),seconds:Number(fields.seconds.value)});install(p);const choice=sourceStyleChoices().find(s=>s.id===select.value);status(choice.missingInputs?'Scene connected; '+choice.missingInputs+' local inputs need preparation before preview/render. See the LEMO scene guide.':'LEMO scene loaded. Edit the narration, then save or render when needed.');});box.append(button);document.querySelector('.library').prepend(panel);
}
async function init(){state.catalog=await api('/api/catalog');fill($('voice'),state.catalog.voices);fill($('directVoice'),state.catalog.voices);const kept=restoreSettings();fill($('camera'),state.catalog.cameras);const cats=[...new Set(state.catalog.catalog.objects.map(o=>o.category))];fill($('category'),[['','All categories'],...cats]);$('assetCount').textContent='· '+state.catalog.catalog.objects.length;renderAssets();lemoPicker();const ex=await api('/api/examples');fill($('examples'),[['','Import an example'],...ex.examples]);await projects();await poll();setInterval(()=>poll().catch(e=>status(e.message,true)),1800);status(kept?'Local engine ready. Your last choices are back (Reset choices to start fresh).':'Local engine ready.');}

let foundryRows=[],foundrySelected=null;
async function foundryPacks(){const p=await api('/api/foundry/packs');fill($('foundryPack'),[['','All packs'],...[...new Set([...p.builtins,...p.installed.map(x=>x.id)])].map(x=>[x,x])]);}
$('findFoundry').onclick=action(async()=>{const q=new URLSearchParams({q:$('foundrySearch').value,limit:'300',...( $('foundryPack').value?{pack:$('foundryPack').value}:{})});const x=await api('/api/foundry/search?'+q);foundryRows=x.assets.filter(a=>a.kind!=='legacy');fill($('foundryResults'),foundryRows.map((a,i)=>[String(i),a.name+' · '+a.kind+' · '+(a.revision??'inspect revision').slice(0,16)]));foundrySelected=null;});
$('foundryResults').onchange=()=>{foundrySelected=null;};
$('foundryPreview').onclick=action(async()=>{const a=foundryRows[Number($('foundryResults').value)];if(!a)throw Error('Select a Foundry asset');const q=new URLSearchParams({kind:a.kind,id:a.id,lod:$('foundryLod').value,view:$('foundryView').value,lighting:$('foundryLight').value,...(a.revision?{revision:a.revision}:{})});const x=await api('/api/foundry/asset?'+q);foundrySelected=x.entry;$('foundryImage').src=x.preview;$('foundryImage').hidden=false;$('foundryInfo').textContent=JSON.stringify({revision:x.entry.revision,digest:x.entry.digest,license:x.entry.license,dimensions:x.info.dimensions,materials:x.info.materials,anchors:x.info.anchors,metrics:x.info.metrics,warnings:x.info.warnings,nativeThree:'unverified'},null,2);});
$('foundryAdd').onclick=action(()=>{if(!foundrySelected)throw Error('Inspect the exact revision first');commit(addFoundryAsset(requireProject(),state.shot,foundrySelected,Number($('foundryLod').value)));status('Pinned Foundry asset inserted.');});
$('foundryExport').onclick=action(async()=>{const id=$('foundryPack').value;if(!id)throw Error('Select a pack');const x=await api('/api/foundry/pack?'+new URLSearchParams({id}));const url=URL.createObjectURL(new Blob([JSON.stringify(x.pack,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=id+'.pack.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('foundryImport').onchange=action(async()=>{const f=$('foundryImport').files[0];if(!f)return;if(f.size>512*1024)throw Error('Pack too large');await api('/api/foundry/pack','POST',{pack:JSON.parse(await f.text())});await foundryPacks();status('Pack verified and installed locally.');});
init().then(foundryPacks).catch(e=>status(e.message,true));
