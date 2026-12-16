// Borea medium-city screening. Run node medium_centres_3290.cjs.
const {earthRadiusKm,planets}=require('../planet_profiles.json');
function generate(reg,suit,base,major,hydro){
 const [W,H]=reg.grid,N=W*H,R=planets.borea.radiusEarth*earthRadiusKm,rad=Math.PI/180;
 const dec=l=>{const a=new Uint8Array(N);let i=0;for(const [v,c] of l.runs){a.fill(v,i,i+c);i+=c}if(i!==N)throw Error("bad grid");return a};
 const u=dec(suit.layers.urban),a=dec(suit.layers.agrarian),i=dec(suit.layers.industrial),t=dec(suit.layers.transport),water=dec(reg.layers.waterResources),ag=dec(reg.layers.agriculture);
 const quotas=[70,6,8,10,6,390,450,60],budgets=quotas.map(x=>x*1e6),targets=quotas.map(x=>x*250000);
 const lon=x=>-180+(x+.5)*360/W,lat=y=>90-(y+.5)*180/H,coord=k=>[lon(k%W),lat(Math.floor(k/W))];
 const cell=([x,y])=>Math.min(H-1,Math.max(0,Math.floor((90-y)*H/180)))*W+((Math.floor((x+180)*W/360)%W+W)%W);
 function inside(x,y,pts){let hit=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [a,b]=pts[i],[c,d]=pts[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
 function vec([x,y]){x*=rad;y*=rad;return [Math.cos(y)*Math.cos(x),Math.cos(y)*Math.sin(x),Math.sin(y)]}
 function chord(a,b){return (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2}
 function km(d){return 2*R*Math.asin(Math.min(1,Math.sqrt(d)/2))}
 const chordKm=d=>4*Math.sin(d/(2*R))**2;
 const polys=base.features.filter(f=>f.properties.category==="continent");
 const used=new Set(major.features.map(f=>cell(f.geometry.coordinates)));
 const centres=major.features.map(f=>({id:f.properties.id,n:f.properties.continent,v:vec(f.geometry.coordinates),population:f.properties.population}));
 const candidates=Array.from({length:8},()=>[]);
 for(let k=0;k<N;k++){if(!u[k]||ag[k]===5||water[k]===6||used.has(k))continue;const xy=coord(k);for(const f of polys){if(inside(...xy,f.geometry.coordinates[0])){let n=f.properties.number,v=vec(xy),nearest=Infinity,anchor=null;for(const c of centres){if(c.n!==n)continue;let d=chord(c.v,v);if(d<nearest){nearest=d;anchor=c.id}}
 if(nearest<chordKm(55))break;
 const options={regional:.48*u[k]+.32*t[k]+.12*i[k]+.08*a[k],agrarian:.55*a[k]+.20*t[k]+.20*u[k]+.05*i[k],industrial:.50*i[k]+.25*t[k]+.22*u[k]+.03*a[k],transport:.55*t[k]+.22*u[k]+.18*i[k]+.05*a[k]};
 candidates[n-1].push({k,xy,v,nearest,anchor,spacing:nearest,options});break}}}
 const results=[],diagnostics=[];
 // Type quotas vary with regional geography. They are editorial parameters, not canon.
 const mix=[[.24,.05,.40,.31],[.20,0,.40,.40],[.20,0,.40,.40],[.20,0,.40,.40],[.20,0,.40,.40],[.36,.32,.20,.12],[.36,.32,.20,.12],[.32,.16,.32,.20]];
 const types=["regional","agrarian","industrial","transport"];
 function integerQuotas(n,weights){let z=weights.map(w=>n*w),q=z.map(Math.floor),left=n-q.reduce((s,v)=>s+v,0);let ix=z.map((v,j)=>j).sort((a,b)=>(z[b]-q[b])-(z[a]-q[a])||a-b);for(let j=0;j<left;j++)q[ix[j]]++;return q}
 for(let n=1;n<=8;n++){
 const pool=candidates[n-1],q=integerQuotas(quotas[n-1],mix[n-1]),chosen=[],counts=[0,0,0,0];let minimum=55,nearestMajorMax=0;
 // Interleave types to avoid allowing the first role to claim all best sites.
 while(chosen.length<quotas[n-1]){
 let ti=-1;for(let j=0;j<4;j++)if(counts[j]<q[j]&&(ti<0||counts[j]/q[j]<counts[ti]/q[ti]))ti=j;
 const role=types[ti];let best=null,bestScore=-Infinity;
 for(const c of pool){if(used.has(c.k)||c.spacing<chordKm(minimum))continue;if(role==="agrarian"&&(ag[c.k]>2||a[c.k]<35))continue;
 const d=km(c.nearest),spread=km(c.spacing);const access=.56+.44*Math.exp(-d/650),diversity=.62+.38*Math.min(1,spread/180);let score=c.options[role]*access*diversity;
 if(score>bestScore){bestScore=score;best=c}}
 if(!best)throw Error("No suitable medium city "+n+" "+role+" "+chosen.length);
 used.add(best.k);counts[ti]++;nearestMajorMax=Math.max(nearestMajorMax,km(best.nearest));
 const f={id:"M"+String(results.length+1).padStart(4,"0"),continent:n,kind:"medium",role,coordinates:best.xy,v:best.v,linked_major:best.anchor,distance_to_major_km:Math.round(km(best.nearest)),indices:{urban:u[best.k],agrarian:a[best.k],industrial:i[best.k],transport:t[best.k]},score:best.options[role],population:0};chosen.push(f);results.push(f);
 for(const c of pool){const d=chord(c.v,best.v);if(d<c.spacing)c.spacing=d}
 }
 // Preserve regional demographic budget, use bounded non-uniform population sizes.
 const weights=chosen.map((f,j)=>(.6+.8*f.score/100)*(1+.17*Math.sin((j+1)*2.399963+n)));
 let lo=0,hi=1e6;for(let j=0;j<60;j++){let m=(lo+hi)/2,ss=weights.reduce((s,w)=>s+Math.max(100000,Math.min(499999,w*m)),0);if(ss>targets[n-1])hi=m;else lo=m}
 chosen.forEach((f,j)=>f.population=Math.floor(Math.max(100000,Math.min(499999,weights[j]*lo))));
 let delta=targets[n-1]-chosen.reduce((s,f)=>s+f.population,0);for(let j=0;delta>0;j=(j+1)%chosen.length)if(chosen[j].population<499999){chosen[j].population++;delta--}
 const majorPop=centres.filter(c=>c.n===n).reduce((s,c)=>s+c.population,0),pop=chosen.reduce((s,f)=>s+f.population,0),remaining=budgets[n-1]-majorPop-pop;
 if(pop!==targets[n-1]||remaining<0||counts.some((v,j)=>v!==q[j]))throw Error("budget "+n);
 diagnostics.push({continent:n,count:chosen.length,role_counts:Object.fromEntries(types.map((x,j)=>[x,counts[j]])),population:pop,major_population:majorPop,remaining_population:remaining,max_distance_to_major_km:Math.round(nearestMajorMax),mean_score:+(chosen.reduce((s,f)=>s+f.score,0)/chosen.length).toFixed(1)});
 }
 let min=Infinity,majorMin=Infinity;for(let j=0;j<results.length;j++){for(let k=0;k<j;k++)min=Math.min(min,chord(results[j].v,results[k].v));for(const c of centres)majorMin=Math.min(majorMin,chord(results[j].v,c.v))}
 if(results.length!==1000||results.reduce((s,f)=>s+f.population,0)!==250e6||diagnostics.reduce((s,f)=>s+f.remaining_population,0)!==375e6)throw Error("totals");
 return {geo:{type:"FeatureCollection",name:"Borea_medium_centres_3290",properties:{status:"screened_draft_not_final_siting",year:3290,count:1000,population:250e6,notes:"Independent population accounting units. Linked major is nearest same-continent anchor, not a proven road or administrative dependency. Coordinates are coarse screened candidates."},features:results.map(({coordinates,v,...p})=>({type:"Feature",properties:p,geometry:{type:"Point",coordinates}}))},diagnostics:{status:"coarse_screened_draft",count:1000,population:250e6,cumulative_count:1187,cumulative_population:625e6,remaining_population:375e6,summary:diagnostics,minimum_medium_spacing_km:+km(min).toFixed(1),minimum_major_spacing_km:+km(majorMin).toFixed(1),excluded_ice_cells:0,limitations:["Existing categorical masks only; no independent DEM/slope verification.","Role shares, 55 km spacing and 650 km accessibility decay are provisional parameters.","Nearest major link is not a validated transport corridor. Macroregional budgets not spatially enforced.","No local heat/water capacities or agglomeration boundaries established."]}};
}
const fs=require('fs'),path=require('path');
const names=["regional_draft.json","settlement_suitability_draft.json","continents_draft.geojson","major_centres_3290.geojson","hydrology_transport_draft.geojson"];
const data=names.map(n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8')));
const out=generate(...data);
fs.writeFileSync(path.join(__dirname,'medium_centres_3290.geojson'),JSON.stringify(out.geo)+'\n');
fs.writeFileSync(path.join(__dirname,'medium_centres_validation.json'),JSON.stringify(out.diagnostics,null,2)+'\n');
console.log(JSON.stringify(out.diagnostics,null,2));
