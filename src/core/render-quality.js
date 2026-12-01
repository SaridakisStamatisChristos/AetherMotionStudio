// GPU-10 quality tiers (owner 2026-11-28: "i would love a draft that will allow computers without graphic card to run
// it"; then "Keep story, simpler shading" and "Suggest + manual"). A tier is a render setting, never a change to the
// film: 'full' draws the film as authored; 'draft' renders a Cinematic film with the same story (rounded characters,
// rooms, 3D visuals, camera, captions, sound) but without the expensive looks: realistic materials, textures, the
// Cinematic light rig, depth of field and soft shadows. Draft is declared in the output name, the report and the log.
export const QUALITY_TIERS=Object.freeze(['full','draft']);
export const DRAFT_VERSION='draft-v1';
// Cinematic feature keys a Draft leaves out (characters stays: its cost is small, measured below).
export const DRAFT_DROPS=Object.freeze(['materials','textures','lights','post','occlusion']);
// Software-GL (swangle, no graphics card) render cost per frame, measured on the reference laptop (24 threads, 8 tabs,
// gpu08-classroom, 60-frame clips minus bundling): GPU Standard ≈ 0.33 s, rounded characters only ≈ 0.39 s (Draft),
// realistic materials only ≈ 0.6 s, all Cinematic looks without depth of field ≈ 0.97 s, full Cinematic ≈ 1.95 s.
export const SOFTWARE_SECONDS_PER_FRAME=Object.freeze({draft:.39,full:1.95,refThreads:24});
export function validTier(t,path='quality'){if(!QUALITY_TIERS.includes(t))throw Error(path+': '+QUALITY_TIERS.join(' or ')+' required');return t;}
// The scene a Draft render draws; {scene, dropped}. Only Cinematic films change (other films have nothing to drop).
export function draftScene(scene){
 if(scene?.shots?.some(s=>s.lemo))throw Error('LEMO source providers have no qualified Draft treatment; choose full quality. No source shader or world is silently simplified.');
 if(scene?.renderProfile!=='cinematic-v1'||!scene.cinematic)return {scene,dropped:[]};
 const c={...scene.cinematic},dropped=DRAFT_DROPS.filter(k=>Object.hasOwn(c,k));for(const k of dropped)delete c[k];
 return {scene:{...scene,cinematic:c},dropped};
}
// Rough minutes for a software-GL render on a computer like the reference (scaled by CPU threads; never a promise).
export function softwareMinutes(frames,tier,threads=SOFTWARE_SECONDS_PER_FRAME.refThreads){
 validTier(tier);if(!Number.isFinite(frames)||frames<=0)throw Error('frames: a positive number required');
 const k=SOFTWARE_SECONDS_PER_FRAME.refThreads/Math.max(1,Math.min(256,threads));return Math.max(1,Math.round(frames*SOFTWARE_SECONDS_PER_FRAME[tier]*k/60));
}
