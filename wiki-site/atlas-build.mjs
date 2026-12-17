import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';

export function buildAtlas(folder, profile, output, {modelFile}={}) {
  const local = name => fs.readFileSync(path.join(folder,name),'utf8');
  const shared = name => fs.readFileSync(new URL(name,import.meta.url),'utf8');
  const registry = local('../../planetary_atlas_registry.md');
  const entries = [...registry.matchAll(/^\| ([GCWESTHV]\d{2}) \| ([^|]+) \|/gm)].map(m=>[m[1],m[2].trim()]);
  const ids = 'G01 G02 G03 C01 C02 C03 W01 W02 W03 E01 E02 E03 S01 S02 T01 T02 T03 H01 H02 V01 V02 V03 V04';
  if(entries.map(e=>e[0]).join(' ')!==ids)throw Error('Check atlas registry codes and order');
  const script=local('atlas.js');
  const fields=JSON.parse(local('atlas.json'));
  const actual=[...script.matchAll(/^([A-Z]{1,2}\d{1,2}):\[/gm)].map(m=>m[1]);
  if(new Set(actual).size!==actual.length||actual.join(' ')!==[ids,...fields.extras].join(' '))throw Error('Missing, duplicate or reordered atlas layer');
  const compressed=fs.readFileSync(path.join(folder,'model.json.gz'));
  const data=gunzipSync(compressed).toString();
  const model=JSON.parse(data);
  if(model.R!==profile.radiusKm||model.scale!==profile.minKmPerPixel||model.w!==profile.geography.modelWidth)
    throw Error('Rebuild '+folder);
  const vars={...fields,CSS:shared('borea-globe.css'),INDEX:JSON.stringify(Object.fromEntries(entries)),
    SPECIFIC:local('atlas.html'), MODELURL:modelFile??'',
    SCRIPT:shared('atlas-geography.js')+'\n'+script.replace('__SCALES__',()=>shared('atlas-scales.js'))
      .replace('__MODEL__',()=>modelFile?'undefined':data)};
  const html=shared('atlas-shell.html').replace(/__([A-Z]+)__/g,(_,key)=>{
    if(!(key in vars))throw Error('Missing atlas field '+key);
    return vars[key]
  });
  if(modelFile)fs.writeFileSync(path.join(path.dirname(output),modelFile),compressed);
  fs.writeFileSync(output,html);
}

// Embed the same interface in all generated pages, including offline copies.
export function attachAtlasInterface(file,world,registry,{waitForModel=false}={}){
 const source=fs.readFileSync(new URL('atlas-interface.js',import.meta.url),'utf8');
 const entries=[...fs.readFileSync(registry,'utf8').matchAll(/^\| ([GCWESTHV]\d{2}) \| ([^|]+) \|/gm)];
 const names=Object.fromEntries(entries.map(m=>[m[1],m[2].trim()]));
 const script=source.replace('__WORLD_ID__',JSON.stringify(world)).replace('__COMMON_MAPS__',()=>JSON.stringify(names));
 const html=fs.readFileSync(file,'utf8');
 if(html.includes('function mountAtlas('))throw Error('Use original template for '+world);
 const startup=waitForModel?'atlasReady.then(ready=>{if(ready!==false){\n'+script+'\n}});':script;
 fs.writeFileSync(file,html.replace(/<\/(body|html)>/i,tag=>'<script>\n'+startup+'<\/script>\n'+tag));
}
