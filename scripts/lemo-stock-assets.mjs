// Reviewed picture inputs only. No upstream shell, narration, score or film renderer.
import {readFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {ROOT,cachePath} from './lemo-dependency.mjs';
import {verifyScenes} from './lemo-scenes.mjs';
import {readRuntimeLock,saveRuntimeLock,storeAsset,downloadAsset,verifyAsset} from './lemo-runtime-assets.mjs';
export async function prepareStock(){
 verifyScenes();const lock=readRuntimeLock(),done=[];
 async function add(path,url,licence,credits){if(lock.files[path]){verifyAsset(lock,path);return;}const bytes=await downloadAsset(url);storeAsset(lock,path,bytes,{url,licence,credits});saveRuntimeLock(lock);done.push(path);}
 const stock=[['photo_studio_loft_hall','hdri','2k','hdr','core/assets/polyhaven/photo_studio_loft_hall_2k.hdr'],['american_walnut_veneer','Diffuse','1k','jpg','core/assets/polyhaven/walnut_diff.jpg'],['american_walnut_veneer','nor_gl','1k','jpg','core/assets/polyhaven/walnut_nor.jpg'],['american_walnut_veneer','Rough','1k','jpg','core/assets/polyhaven/walnut_rough.jpg'],['lythwood_lounge','hdri','2k','hdr','styles/paper-popup/demo/assets/lythwood_lounge_2k.hdr']];
 const metadata=new Map();for(const [id,type,size,format,path] of stock){if(lock.files[path]){verifyAsset(lock,path);continue;}if(!metadata.has(id))metadata.set(id,JSON.parse((await downloadAsset('https://api.polyhaven.com/files/'+id)).toString()));const row=metadata.get(id)[type]?.[size]?.[format];if(!row?.url||row.size>32*1024**2)throw Error('Stock source differs from bounded recipe: '+id);await add(path,row.url,'CC0-1.0','Poly Haven: https://polyhaven.com/a/'+id+'; source LEMO CREDITS');}
 for(const name of ['EMSCasualHand','EMSDelight'])await add('styles/chalkboard/demo/fonts/'+name+'.svg','https://gitlab.com/oskay/svg-fonts/-/raw/master/fonts/EMS/'+name+'.svg','OFL-1.1','Sheldon B. Michaels / Windell H. Oskay; pinned chalkboard CREDITS');
 const output=join(ROOT,'node_modules/.cache/aether-lemo-prepared/news-package');mkdirSync(output,{recursive:true});
 await new Promise((ok,no)=>{const python=process.env.PYTHON||join(ROOT,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python'),p=spawn(python,[join(ROOT,'scripts/lemo-plates.py'),cachePath(ROOT,'styles/news-package/demo/assets/plates'),output],{stdio:'inherit',windowsHide:true});p.on('error',no);p.on('exit',c=>c===0?ok():no(Error('Image preparation exited '+c)));});
 for(const name of ['datacenter','wafer'])storeAsset(lock,'styles/news-package/demo/assets/plate_'+name+'.jpg',readFileSync(join(output,'plate_'+name+'.jpg')),{licence:'see pinned news-package CREDITS (original source AI plate)',recipe:'scripts/lemo-plates.py; reviewed source duotone',source:'styles/news-package/demo/assets/plates/plate_'+name+'.jpg'});
 saveRuntimeLock(lock);return {prepared:done};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(JSON.stringify(await prepareStock()));
