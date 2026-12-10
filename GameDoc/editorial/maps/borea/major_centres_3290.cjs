// First three tiers of Borea settlement model. Run node major_centres_3290.cjs.
const {earthRadiusKm,planets}=require('../planet_profiles.json');
function generate(reg,suit,base,nodes,validation){
 const [W,H]=reg.grid,N=W*H,R=planets.borea.radiusEarth*earthRadiusKm,rad=Math.PI/180;
 const dec=l=>{const a=new Uint8Array(N);let i=0;for(const [v,c] of l.runs){a.fill(v,i,i+c);i+=c}if(i!==N)throw Error("bad grid");return a};
 const urban=dec(suit.layers.urban),industrial=dec(suit.layers.industrial),transport=dec(suit.layers.transport),agrarian=dec(suit.layers.agrarian),water=dec(reg.layers.waterResources),ag=dec(reg.layers.agriculture);
 const quotas=[[0,2,10],[0,0,1],[0,0,1],[0,0,1],[0,0,1],[3,12,58],[4,14,68],[0,2,10]],budgets=[70,6,8,10,6,390,450,60].map(x=>x*1e6);
 const classes=["mega","largest","large"],targets=[105e6,120e6,150e6],cont=new Uint8Array(N),candidates=Array.from({length:8},()=>[]);
 const lon=x=>-180+(x+.5)*360/W,lat=y=>90-(y+.5)*180/H;
 const coord=k=>[lon(k%W),lat(Math.floor(k/W))];
 const cell=([x,y])=>Math.min(H-1,Math.max(0,Math.floor((90-y)*H/180)))*W+((Math.floor((x+180)*W/360)%W+W)%W);
 function inside(x,y,pts){let hit=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [a,b]=pts[i],[c,d]=pts[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
 function vec([x,y]){x*=rad;y*=rad;return [Math.cos(y)*Math.cos(x),Math.cos(y)*Math.sin(x),Math.sin(y)]}
 function chord(a,b){return (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2}
 function km(a,b){return 2*R*Math.asin(Math.min(1,Math.sqrt(chord(a,b))/2))}
 const polys=base.features.filter(f=>f.properties.category==="continent");
 const score=k=>.5*urban[k]+.22*transport[k]+.18*industrial[k]+.10*agrarian[k];
 for(let k=0;k<N;k++){if(!urban[k]||ag[k]===5||water[k]===6)continue;const xy=coord(k);for(const f of polys){if(inside(...xy,f.geometry.coordinates[0])){let n=f.properties.number;cont[k]=n;candidates[n-1].push({k,xy,v:vec(xy),score:score(k)});break}}}
 let placed=[],relocations=[],used=new Set();
 const count=(n,t)=>placed.filter(f=>f.continent===n&&f.kind===t).length;
 function add(n,t,xy,anchor=null,source=null){let k=cell(xy);if(!urban[k]||water[k]===6||ag[k]===5||cont[k]!==n||used.has(k))throw Error("invalid site "+n+" "+xy);if(count(n,t)>=quotas[n-1][classes.indexOf(t)])throw Error("quota "+n+" "+t);used.add(k);const id=anchor||"C"+String(placed.length+1).padStart(3,"0");placed.push({id,continent:n,kind:t,coordinates:xy,v:vec(xy),score:score(k),anchor,source,indices:{urban:urban[k],industrial:industrial[k],transport:transport[k],agrarian:agrarian[k]},population:0});}
 const vs=new Map(validation.sites.map(s=>[s.id,s]));
 // Keep all 28 existing anchors represented, but do not move the source geographic features.
 for(const f of nodes.features){const q=f.properties,n=q.continent,id=q.id,xy=f.geometry.coordinates;let t=q.kind==="major"?"mega":"large";if(id==="U12"||["U14","U15","U26","U27"].includes(id))t="largest";
 let use=xy,k=cell(xy),source="existing_anchor";if(!urban[k]||water[k]===6||ag[k]===5||cont[k]!==n){const v=vec(xy);let best=null;for(const a of candidates[n-1]){if(used.has(a.k))continue;const d=km(v,a.v);if(!best||d<best.d)best={...a,d};}if(!best)throw Error("no candidate "+id);use=best.xy;source="nearest_ice_free_screened_cell";relocations.push({id,original:xy,residential_candidate:use,distance_km:Math.round(best.d),original_water_class:water[k],original_agriculture_class:ag[k],original_altitude_m:vs.get(id)?.z,original_hazard_index:vs.get(id)?.risk});}
 add(n,t,use,id,source);
 }
 // Place higher tiers first. Distance-weighted score avoids crowding while preserving regional clustering.
 for(let ti=1;ti<3;ti++){const t=classes[ti];for(let n=1;n<=8;n++){const cand=candidates[n-1],minKm=ti===1?150:80,ideal=ti===1?400:220;
 while(count(n,t)<quotas[n-1][ti]){let best=null;const local=placed.filter(f=>f.continent===n);for(const a of cand){if(used.has(a.k))continue;let d=1e9;for(const f of local){const d2=chord(a.v,f.v);if(d2<d)d=d2}d=2*R*Math.asin(Math.min(1,Math.sqrt(d)/2));if(d<minKm)continue;
 const quality=a.score*(.65+.35*Math.min(1,d/ideal));if(!best||quality>best.quality)best={...a,quality};}
 if(!best)throw Error("spacing prevents quota "+n+" "+t);add(n,t,best.xy,null,"screened_candidate");}
 }}
 // Bounded deterministic population allocation per global tier. Capital fixed at 7M.
 function allocate(t,target,min,max){let group=placed.filter(f=>f.kind===t),fixed=group.filter(f=>f.id==="U12");for(const f of fixed)f.population=7e6;let rest=group.filter(f=>f.id!=="U12"),remaining=target-fixed.length*7e6;const w=rest.map(f=>(.65+.7*f.score/100)*(1+.12*Math.sin((placed.indexOf(f)+1)*2.39996)));let lo=0,hi=target;for(let i=0;i<60;i++){let m=(lo+hi)/2,sum=w.reduce((a,x)=>a+Math.max(min,Math.min(max,x*m)),0);if(sum>remaining)hi=m;else lo=m}for(let i=0;i<rest.length;i++)rest[i].population=Math.floor(Math.max(min,Math.min(max,w[i]*lo)));let delta=remaining-rest.reduce((a,f)=>a+f.population,0);for(let i=0;delta>0;i=(i+1)%rest.length){if(rest[i].population<max){rest[i].population++;delta--}}if(group.reduce((a,f)=>a+f.population,0)!==target)throw Error("population");}
 allocate("mega",targets[0],10e6,25e6);allocate("largest",targets[1],2e6,9e6);allocate("large",targets[2],500000,1999999);
 const summary=budgets.map((b,i)=>{const a=placed.filter(f=>f.continent===i+1),total=a.reduce((s,f)=>s+f.population,0),counts=classes.map(t=>a.filter(f=>f.kind===t).length);if(counts.some((v,j)=>v!==quotas[i][j])||total>b)throw Error("budget "+(i+1));return {continent:i+1,counts,population:total,remaining_population:b-total}});
 if(placed.length!==187||used.size!==187)throw Error("count");
 let closest=Infinity;for(let i=0;i<placed.length;i++)for(let j=0;j<i;j++)closest=Math.min(closest,km(placed[i].v,placed[j].v));
 const geo={type:"FeatureCollection",name:"Borea_major_centres_3290",properties:{status:"screened_draft_not_final_siting",year:3290,count:placed.length,population:375e6,notes:"Coarse 768×384 screening, not verified local DEM. Existing anchors are not overwritten. Population units are exclusive accounting units; capital agglomeration population not duplicated by subsequent satellite records. No legal borders inferred."},features:placed.map(({coordinates,v,...p})=>({type:"Feature",properties:p,geometry:{type:"Point",coordinates}}))};
 return {geo,diagnostics:{status:"coarse_screened_draft",counts:classes.map(t=>placed.filter(f=>f.kind===t).length),population_by_tier:targets,summary,relocations,minimum_pair_distance_km:Math.round(closest),excluded_ice_cells:0,unallocated_population:625e6,limitations:["No independently regenerated elevation/slope grid; coarse glacier and suitability masks only.","No validated local water or energy capacities; northern settlements depend on engineered supply.","Regional S01–S07 budgets and detailed urban footprints not spatially enforced; no legal boundaries.","Existing anchor coordinates remain unchanged in source atlas."]}};
}
const fs=require('fs'),path=require('path');
const names=["regional_draft.json","settlement_suitability_draft.json","continents_draft.geojson","settlements_draft.geojson","validation_draft.json"];
const data=names.map(n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8')));
const out=generate(...data);
fs.writeFileSync(path.join(__dirname,'major_centres_3290.geojson'),JSON.stringify(out.geo)+'\n');
fs.writeFileSync(path.join(__dirname,'major_centres_validation.json'),JSON.stringify(out.diagnostics,null,2)+'\n');
console.log(JSON.stringify(out.diagnostics,null,2));
