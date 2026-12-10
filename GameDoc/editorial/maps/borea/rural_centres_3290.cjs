// Reproducible rural settlement screening. Run node rural_centres_3290.cjs.
const {earthRadiusKm,planets}=require('../planet_profiles.json');
function generate(reg,suit,base,major,medium,small){
const [W,H]=reg.grid,N=W*H,R=planets.borea.radiusEarth*earthRadiusKm,rad=Math.PI/180;
const dec=l=>{let a=new Uint8Array(N),j=0;for(const [v,c] of l.runs){a.fill(v,j,j+c);j+=c}if(j!==N)throw Error("grid");return a};
const u=dec(suit.layers.urban),a=dec(suit.layers.agrarian),i=dec(suit.layers.industrial),t=dec(suit.layers.transport),water=dec(reg.layers.waterResources),ag=dec(reg.layers.agriculture);
const prior=[...major.features,...medium.features,...small.features],budgets=[70,6,8,10,6,390,450,60].map(x=>x*1e6),rem=budgets.map((b,j)=>b-prior.filter(f=>f.properties.continent===j+1).reduce((s,f)=>s+f.properties.population,0));
function ap(total,w){let sum=w.reduce((s,x)=>s+x,0),z=w.map(x=>total*x/sum),q=z.map(Math.floor),left=total-q.reduce((s,x)=>s+x,0),order=z.map((v,j)=>j).sort((a,b)=>(z[b]-q[b])-(z[a]-q[a])||a-b);for(let j=0;j<left;j++)q[order[j]]++;return q}
const tp=ap(120e6,rem),vp=rem.map((v,j)=>v-tp[j]),tc=ap(15000,tp),vc=ap(55000,vp);
const coord=k=>[-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H],cell=([x,y])=>Math.min(H-1,Math.max(0,Math.floor((90-y)*H/180)))*W+((Math.floor((x+180)*W/360)%W+W)%W);
function inside(x,y,pts){let hit=false;for(let j=pts.length-1,k=0;k<pts.length;j=k++){const [a,b]=pts[k],[c,d]=pts[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
function vec([x,y]){x*=rad;y*=rad;return [Math.cos(y)*Math.cos(x),Math.cos(y)*Math.sin(x),Math.sin(y)]}
const chord=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2,km=d=>2*R*Math.asin(Math.min(1,Math.sqrt(d)/2));
let seed=32901208;function random(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
const polys=base.features.filter(f=>f.properties.category==="continent"),local=budgets.map((_,j)=>prior.filter(c=>c.properties.continent===j+1).map(f=>({id:f.properties.id,v:vec(f.geometry.coordinates)}))),occupied=new Set(prior.map(f=>f.geometry.coordinates.map(x=>x.toFixed(5)).join(","))),candidates=budgets.map(()=>[]);
for(let k=0;k<N;k++){if(!u[k]||ag[k]===5||water[k]===6)continue;const xy=coord(k);for(const f of polys){let poly=f.geometry.coordinates[0];if(!inside(...xy,poly))continue;let n=f.properties.number,v=vec(xy),nearest=Infinity,anchor=null;for(const c of local[n-1]){let d=chord(c.v,v);if(d<nearest){nearest=d;anchor=c.id}}let d=km(nearest);if(d<=350)candidates[n-1].push({k,xy,anchor,d,poly,area:Math.cos(xy[1]*rad),scores:[(.4*u[k]+.35*t[k]+.25*i[k])/100,(.55*a[k]+.25*u[k]+.20*t[k])/100,(.55*i[k]+.25*t[k]+.2*u[k])/100,(.65*t[k]+.2*u[k]+.15*i[k])/100]});break}}
const roles=["service","agrarian","industrial","transport"],rows=[],summary=[],popGrid=new Uint32Array(N);for(const f of prior)popGrid[cell(f.geometry.coordinates)]+=f.properties.population;
const tm=[[.32,.04,.39,.25],[.30,0,.4,.30],[.30,0,.4,.30],[.30,0,.4,.30],[.30,0,.4,.30],[.34,.36,.19,.11],[.34,.36,.19,.11],[.32,.20,.30,.18]],vm=[[.35,.04,.35,.26],[.32,0,.38,.30],[.32,0,.38,.30],[.32,0,.38,.30],[.32,0,.38,.30],[.22,.60,.11,.07],[.22,.60,.11,.07],[.29,.35,.22,.14]];
for(let n=1;n<=8;n++){const stats={continent:n,town_count:tc[n-1],village_count:vc[n-1],town_population:tp[n-1],village_population:vp[n-1],total_population:budgets[n-1],role_counts:{},max_distance_to_linked_city_km:0};for(let tier=0;tier<2;tier++){const count=(tier?vc:tc)[n-1],target=(tier?vp:tp)[n-1],q=ap(count,(tier?vm:tm)[n-1]),chosen=[];
for(let role=0;role<4;role++){if(!q[role])continue;let limit=role===2?350:role===3?300:tier?180:250;let eligible=candidates[n-1].filter(c=>c.d<=limit-30&&(role!==1||(ag[c.k]<=2&&a[c.k]>=25))),cum=[],total=0;for(const c of eligible){total+=c.area*Math.exp(-c.d/100)*Math.pow(Math.max(.01,c.scores[role]),tier?3:4);cum.push(total)}if(!total)throw Error("no candidates "+n+" "+role);
for(let j=0;j<q[role];j++){let r=random()*total,lo=0,hi=cum.length-1;while(lo<hi){let m=(lo+hi)>>1;if(cum[m]>=r)hi=m;else lo=m+1}const c=eligible[lo];let xy=null,d;for(let attempt=0;attempt<100;attempt++){let pt=[+(c.xy[0]+(random()-.5)*360/W*.96).toFixed(5),+(c.xy[1]+(random()-.5)*180/H*.96).toFixed(5)],key=pt.map(x=>x.toFixed(5)).join(",");if(cell(pt)!==c.k||!inside(...pt,c.poly)||occupied.has(key))continue;d=km(chord(vec(pt),local[n-1].find(x=>x.id===c.anchor).v));if(d>limit)continue;occupied.add(key);xy=pt;break}if(!xy)throw Error("no point");chosen.push({id:(tier?"V":"T")+String(rows.length+chosen.length+1).padStart(6,"0"),n,tier,role:roles[role],xy,k:c.k,anchor:c.anchor,d:Math.round(d),weight:(.65+.7*c.scores[role])*(.65+.7*random()),pop:0});stats.max_distance_to_linked_city_km=Math.max(stats.max_distance_to_linked_city_km,Math.round(d));}}
const min=tier?200:2500,max=tier?2499:19999;let lo=0,hi=1e6;for(let j=0;j<60;j++){let m=(lo+hi)/2,ss=chosen.reduce((s,f)=>s+Math.max(min,Math.min(max,f.weight*m)),0);if(ss>target)hi=m;else lo=m}chosen.forEach(f=>f.pop=Math.floor(Math.max(min,Math.min(max,f.weight*lo))));let delta=target-chosen.reduce((s,f)=>s+f.pop,0);for(let j=0;delta>0;j=(j+1)%chosen.length)if(chosen[j].pop<max){chosen[j].pop++;delta--}if(chosen.length!==count||chosen.reduce((s,f)=>s+f.pop,0)!==target)throw Error("budget");for(const f of chosen){popGrid[f.k]+=f.pop;rows.push([f.id,f.n,tier?"village":"town",f.role,...f.xy,f.pop,f.anchor,f.d]);let key=(tier?"village_":"town_")+f.role;stats.role_counts[key]=(stats.role_counts[key]||0)+1}}summary.push(stats)}
if(rows.length!==70000||rows.reduce((s,r)=>s+r[6],0)!==175e6||popGrid.reduce((s,v)=>s+v,0)!==1e9)throw Error("totals");
const surface=base.properties.surface_area_million_km2*1e6,areas=Array.from({length:H},(_,y)=>surface*(Math.sin((90-y*180/H)*rad)-Math.sin((90-(y+1)*180/H)*rad))/(2*W));let peak=0,populated=0,runs=[],last=popGrid[0],count=0;for(let k=0;k<N;k++){let x=popGrid[k];if(x){populated++;peak=Math.max(peak,x/areas[Math.floor(k/W)])}if(x===last)count++;else{runs.push([last,count]);last=x;count=1}}runs.push([last,count]);
return {rows,grid:{year:3290,grid:[W,H],units:"residents_per_cell",runs,area_km2_by_latitude_row:areas,notes:"Density divides by full spherical cell area, including coastal water; not built-up density."},diagnostics:{status:"coarse_screened_draft",town_count:15000,village_count:55000,town_population:120e6,village_population:55e6,total_settlements:75187,total_population:1e9,summary,populated_cells:populated,peak_cell_density_per_km2:+peak.toFixed(2),excluded_ice_cells:0,limitations:["Coarse masks and deterministic subcell samples, no local DEM or minimum inter-village separation.","Distance to linked city is spherical straight-line, not route length. Role quotas are editorial parameters.","No verified water/energy capacity, island allocation or macroregional boundaries."]}}
}
module.exports = generate;

if (require.main === module) {
  const fs=require('fs'),path=require('path');
  const names=["regional_draft.json","settlement_suitability_draft.json","continents_draft.geojson","major_centres_3290.geojson","medium_centres_3290.geojson","small_centres_3290.geojson"];
  const data=names.map(n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8')));
  const out=generate(...data);
  const header='id,continent,kind,role,longitude,latitude,population,linked_city,distance_to_city_km';
  for(let n=1;n<=8;n++)fs.writeFileSync(path.join(__dirname,`rural_centres_${n}_3290.csv`),header+'\n'+out.rows.filter(r=>r[1]===n).map(r=>r.join(',')).join('\n')+'\n');
  fs.writeFileSync(path.join(__dirname,'population_grid_3290.json'),JSON.stringify(out.grid)+'\n');
  fs.writeFileSync(path.join(__dirname,'rural_centres_validation.json'),JSON.stringify(out.diagnostics,null,2)+'\n');
  console.log(JSON.stringify(out.diagnostics,null,2));
}
