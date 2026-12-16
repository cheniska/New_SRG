// Borea small-city screening. Run node small_centres_3290.cjs.
const {earthRadiusKm,planets}=require('../planet_profiles.json');
function generate(reg,suit,base,major,medium){
 const [W,H]=reg.grid,N=W*H,R=planets.borea.radiusEarth*earthRadiusKm,rad=Math.PI/180;
 const dec=l=>{const a=new Uint8Array(N);let i=0;for(const [v,c] of l.runs){a.fill(v,i,i+c);i+=c}if(i!==N)throw Error("bad grid");return a};
 const u=dec(suit.layers.urban),a=dec(suit.layers.agrarian),i=dec(suit.layers.industrial),t=dec(suit.layers.transport),water=dec(reg.layers.waterResources),ag=dec(reg.layers.agriculture);
 const budgets=[70,6,8,10,6,390,450,60].map(x=>x*1e6),prior=[...major.features,...medium.features];
 const remaining=budgets.map((b,j)=>b-prior.filter(f=>f.properties.continent===j+1).reduce((s,f)=>s+f.properties.population,0));
 function apportion(total,weights){const z=weights.map(w=>total*w/weights.reduce((s,x)=>s+x,0)),q=z.map(Math.floor);let left=total-q.reduce((s,x)=>s+x,0);const order=z.map((v,j)=>j).sort((a,b)=>(z[b]-q[b])-(z[a]-q[a])||a-b);for(let j=0;j<left;j++)q[order[j]]++;return q}
 const quotas=apportion(4000,remaining),targets=quotas.map(n=>n*50000);
 const lon=x=>-180+(x+.5)*360/W,lat=y=>90-(y+.5)*180/H,coord=k=>[lon(k%W),lat(Math.floor(k/W))];
 const cell=([x,y])=>Math.min(H-1,Math.max(0,Math.floor((90-y)*H/180)))*W+((Math.floor((x+180)*W/360)%W+W)%W);
 function inside(x,y,pts){let hit=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [a,b]=pts[i],[c,d]=pts[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
 function vec([x,y]){x*=rad;y*=rad;return [Math.cos(y)*Math.cos(x),Math.cos(y)*Math.sin(x),Math.sin(y)]}
 function chord(a,b){return (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2}
 function km(d){return 2*R*Math.asin(Math.min(1,Math.sqrt(d)/2))}
 const chordKm=d=>4*Math.sin(d/(2*R))**2;
 const polys=base.features.filter(f=>f.properties.category==="continent");
 const used=new Set(prior.map(f=>cell(f.geometry.coordinates)));
 const centres=prior.map(f=>({id:f.properties.id,n:f.properties.continent,v:vec(f.geometry.coordinates),population:f.properties.population}));
 const local=budgets.map((_,j)=>centres.filter(c=>c.n===j+1));
 const candidates=Array.from({length:8},()=>[]);
 for(let k=0;k<N;k++){if(!u[k]||ag[k]===5||water[k]===6||used.has(k))continue;const xy=coord(k);for(const f of polys){if(inside(...xy,f.geometry.coordinates[0])){let n=f.properties.number,v=vec(xy),nearest=Infinity,anchor=null;for(const c of local[n-1]){let d=chord(c.v,v);if(d<nearest){nearest=d;anchor=c.id}}
 if(nearest<chordKm(25))break;
 const options=[.48*u[k]+.32*t[k]+.12*i[k]+.08*a[k],.55*a[k]+.20*t[k]+.20*u[k]+.05*i[k],.50*i[k]+.25*t[k]+.22*u[k]+.03*a[k],.55*t[k]+.22*u[k]+.18*i[k]+.05*a[k]];
 candidates[n-1].push({k,xy,v,nearest,anchor,spacing:nearest,options});break}}}
 const results=[],diagnostics=[];
 const mix=[[.27,.04,.39,.30],[.25,0,.40,.35],[.25,0,.40,.35],[.25,0,.40,.35],[.25,0,.40,.35],[.30,.38,.20,.12],[.30,.38,.20,.12],[.32,.18,.30,.20]];
 const types=["local_service","agrarian","industrial","transport"];
 for(let n=1;n<=8;n++){
 const pool=candidates[n-1],q=apportion(quotas[n-1],mix[n-1]),chosen=[],counts=[0,0,0,0];
 while(chosen.length<quotas[n-1]){
 let ti=-1;for(let j=0;j<4;j++)if(counts[j]<q[j]&&(ti<0||counts[j]/q[j]<counts[ti]/q[ti]))ti=j;
 const role=types[ti];let best=null,bestScore=-Infinity;
 for(const c of pool){if(used.has(c.k)||c.spacing<chordKm(25))continue;if(role==="agrarian"&&(ag[c.k]>2||a[c.k]<30))continue;
 const d=km(c.nearest),spread=km(c.spacing);const access=.45+.55*Math.exp(-d/350),diversity=.65+.35*Math.min(1,spread/95);let score=c.options[ti]*access*diversity;
 if(score>bestScore){bestScore=score;best=c}}
 if(!best)throw Error("No suitable small city "+n+" "+role+" "+chosen.length+" quota "+q);
 used.add(best.k);counts[ti]++;
 const f={id:"S"+String(results.length+1).padStart(4,"0"),continent:n,kind:"small",role,coordinates:best.xy,v:best.v,linked_centre:best.anchor,distance_to_centre_km:Math.round(km(best.nearest)),indices:{urban:u[best.k],agrarian:a[best.k],industrial:i[best.k],transport:t[best.k]},score:best.options[ti],population:0};chosen.push(f);results.push(f);
 for(const c of pool){const d=chord(c.v,best.v);if(d<c.spacing)c.spacing=d}
 }
 const weights=chosen.map((f,j)=>(.6+.8*f.score/100)*(1+.22*Math.sin((j+1)*2.399963+n)));
 let lo=0,hi=1e6;for(let j=0;j<60;j++){let m=(lo+hi)/2,ss=weights.reduce((s,w)=>s+Math.max(20000,Math.min(99999,w*m)),0);if(ss>targets[n-1])hi=m;else lo=m}
 chosen.forEach((f,j)=>f.population=Math.floor(Math.max(20000,Math.min(99999,weights[j]*lo))));
 let delta=targets[n-1]-chosen.reduce((s,f)=>s+f.population,0);for(let j=0;delta>0;j=(j+1)%chosen.length)if(chosen[j].population<99999){chosen[j].population++;delta--}
 const pop=chosen.reduce((s,f)=>s+f.population,0),left=remaining[n-1]-pop;
 if(pop!==targets[n-1]||left<0||counts.some((v,j)=>v!==q[j]))throw Error("budget "+n);
 diagnostics.push({continent:n,count:chosen.length,role_counts:Object.fromEntries(types.map((x,j)=>[x,counts[j]])),population:pop,remaining_population:left,max_distance_to_centre_km:Math.max(...chosen.map(f=>f.distance_to_centre_km)),mean_score:+(chosen.reduce((s,f)=>s+f.score,0)/chosen.length).toFixed(1)});
 }
 let min=Infinity,priorMin=Infinity;for(let j=0;j<results.length;j++){for(let k=0;k<j;k++)min=Math.min(min,chord(results[j].v,results[k].v));for(const c of local[results[j].continent-1])priorMin=Math.min(priorMin,chord(results[j].v,c.v))}
 if(results.length!==4000||results.reduce((s,f)=>s+f.population,0)!==200e6||diagnostics.reduce((s,f)=>s+f.remaining_population,0)!==175e6||used.size!==prior.length+4000)throw Error("totals");
 return {geo:{type:"FeatureCollection",name:"Borea_small_centres_3290",properties:{status:"screened_draft_not_final_siting",year:3290,count:4000,population:200e6,notes:"Independent population accounting units. Linked centre is nearest same-continent higher-tier site, not a proven road. Coarse screened candidate coordinates. S0001 etc are settlement IDs, distinct from historical macroregions S01–S07."},features:results.map(({coordinates,v,...p})=>({type:"Feature",properties:p,geometry:{type:"Point",coordinates}}))},diagnostics:{status:"coarse_screened_draft",count:4000,population:200e6,cumulative_count:5187,cumulative_population:825e6,remaining_population:175e6,summary:diagnostics,minimum_small_spacing_km:+km(min).toFixed(1),minimum_same_continent_prior_spacing_km:+km(priorMin).toFixed(1),excluded_ice_cells:0,limitations:["Existing categorical masks only; no independent DEM/slope verification.","Role shares, 25 km spacing and 350 km accessibility decay are provisional parameters.","Nearest links are not validated transport corridors. Macroregional budgets not spatially enforced.","No local heat/water capacities or agglomeration boundaries established."]}};
}
const fs=require('fs'),path=require('path');
const names=["regional_draft.json","settlement_suitability_draft.json","continents_draft.geojson","major_centres_3290.geojson","medium_centres_3290.geojson"];
const data=names.map(n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8')));
const out=generate(...data);
fs.writeFileSync(path.join(__dirname,'small_centres_3290.geojson'),JSON.stringify(out.geo)+'\n');
fs.writeFileSync(path.join(__dirname,'small_centres_validation.json'),JSON.stringify(out.diagnostics,null,2)+'\n');
console.log(JSON.stringify(out.diagnostics,null,2));
