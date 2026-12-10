// Rural access and candidate multimodal connections. Run after rural_centres_3290.cjs.
const {earthRadiusKm,planets}=require('../planet_profiles.json');
const {terrainSampler,gradeCost}=require('./road_grade.cjs');
function generate(reg,suit,base,major,medium,small,climate,rural,roadTerrain){
 const [W,H]=reg.grid,N=W*H,R=planets.borea.radiusEarth*earthRadiusKm,rad=Math.PI/180;
 const elevation=terrainSampler(roadTerrain,reg.grid);
 const dec=l=>{let a=new Uint8Array(N),j=0;for(const [v,c] of l.runs){a.fill(v,j,j+c);j+=c}if(j!==N)throw Error("grid");return a};
 const ag=dec(reg.layers.agriculture),water=dec(reg.layers.waterResources),u=dec(suit.layers.urban),t=dec(suit.layers.transport);
 const xy=k=>[-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H],cell=([x,y])=>Math.min(H-1,Math.max(0,Math.floor((90-y)*H/180)))*W+((Math.floor((x+180)*W/360)%W+W)%W);
 function inside(x,y,pts){let hit=false;for(let j=pts.length-1,k=0;k<pts.length;j=k++){const [a,b]=pts[k],[c,d]=pts[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
 function dist(a,b){let y=(b[1]-a[1])*rad,x=(b[0]-a[0])*rad;return 2*R*Math.asin(Math.min(1,Math.sqrt(Math.sin(y/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(x/2)**2)))}
 const polys=base.features.filter(f=>f.properties.category==="continent"),cont=new Uint8Array(N),eligible=new Uint8Array(N),land=new Uint8Array(N);
 for(let k=0;k<N;k++){if(!ag[k])continue;land[k]=1;let q=xy(k);for(const f of polys)if(inside(...q,f.geometry.coordinates[0])){cont[k]=f.properties.number;eligible[k]=u[k]>0&&ag[k]!==5&&water[k]!==6;break}}
 const cities=[...major.features,...medium.features,...small.features].map(f=>({id:f.properties.id,n:f.properties.continent,q:f.geometry.coordinates,p:f.properties.population,k:cell(f.geometry.coordinates),kind:f.properties.kind})),by=new Map(cities.map(x=>[x.id,x]));
 class Heap{constructor(){this.a=[]}push(x){let a=this.a,j=a.length;a.push(x);while(j){let p=(j-1)>>1;if(a[p][0]<=x[0])break;a[j]=a[p];j=p}a[j]=x}pop(){let a=this.a,r=a[0],x=a.pop();if(a.length){let j=0;while(j*2+1<a.length){let k=j*2+1;if(k+1<a.length&&a[k+1][0]<a[k][0])k++;if(a[k][0]>=x[0])break;a[j]=a[k];j=k}a[j]=x}return r}get length(){return this.a.length}}
 function nb(k,mask,region=0){let y=Math.floor(k/W),x=k%W,out=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;let yy=y+dy,xx=(x+dx+W)%W;if(yy<0||yy>=H)continue;let j=yy*W+xx,ok=z=>mask[z]&&(!region||cont[z]===region);if(!ok(j)||dx&&dy&&(!ok(y*W+xx)||!ok(yy*W+x)))continue;out.push(j)}return out}
 const g=new Float64Array(N);g.fill(Infinity);const len=new Float64Array(N),next=new Int32Array(N),owner=new Int32Array(N);next.fill(-1);owner.fill(-1);let heap=new Heap();
 cities.forEach((f,j)=>{if(!eligible[f.k]||cont[f.k]!==f.n)throw Error("city mask "+f.id);g[f.k]=0;owner[f.k]=j;heap.push([0,f.k])});
 const penalty=k=>1+.9*(1-t[k]/100)+.45*(1-u[k]/100);
 while(heap.length){let [v,k]=heap.pop();if(v!==g[k])continue;for(const j of nb(k,eligible,cont[k])){let l=dist(xy(k),xy(j)),w=v+l*((penalty(k)+penalty(j))/2+gradeCost(elevation[k],elevation[j],l)-1);if(w<g[j]){g[j]=w;len[j]=len[k]+l;next[j]=k;owner[j]=owner[k];heap.push([w,j])}}}
 const used=new Set(),ruralCells=new Map(),assign=[],unresolved=[],stats=Array.from({length:8},(_,j)=>({continent:j+1,settlements:0,population:0,connected:0,reassigned:0,longest_corridor_km:0,unresolved_population:0}));
 for(const row of rural){let [id,n,kind,role,x,y,p,original]=row,k=cell([x,y]),s=stats[n-1];s.settlements++;s.population+=p;if(!eligible[k]||cont[k]!==n||owner[k]<0){unresolved.push({id,n,p,reason:"no screened land path"});s.unresolved_population+=p;continue}let c=cities[owner[k]],length=len[k]+dist([x,y],xy(k))+dist(xy(c.k),c.q);s.connected++;if(c.id!==original)s.reassigned++;s.longest_corridor_km=Math.max(s.longest_corridor_km,Math.round(length));assign.push([id,c.id,+length.toFixed(1)]);let r=ruralCells.get(k)||{cell:k,continent:n,city:c.id,count:0,population:0};r.count++;r.population+=p;ruralCells.set(k,r);let j=k;while(next[j]>=0){let l=next[j];if(!nb(j,eligible,n).includes(l)||g[l]>=g[j])throw Error("invalid rural segment");let e=Math.min(j,l)+"|"+Math.max(j,l);if(used.has(e))break;used.add(e);j=l}}
 let uniqueKm=0;for(const e of used){let [a,b]=e.split("|").map(Number);uniqueKm+=dist(xy(a),xy(b))}
 const ruralResult={status:"screened_rural_access_draft",year:3290,grid:[W,H],cells:[...ruralCells.values()].map(x=>{let path=[x.cell],j=x.cell;while(next[j]>=0){j=next[j];path.push(j)}return {...x,path}}),notes:"Multi-source grade-aware cost-distance to city network. Local subcell stubs schematic; shared segments counted once within rural network, not deduplicated against urban network."};
 // Air corridors are direct great-circle demand candidates, not flight paths or airport construction.
 const upper=cities.filter(c=>["mega","largest","large"].includes(c.kind)),pairs=[];
 for(let a=1;a<=8;a++)for(let b=a+1;b<=8;b++){let best=null;for(const x of upper.filter(c=>c.n===a))for(const y of upper.filter(c=>c.n===b)){let l=dist(x.q,y.q),score=l/(1+.08*Math.log1p(Math.min(x.p,y.p)/1e6));if(!best||score<best.score)best={from:x.id,to:y.id,continents:[a,b],length_km:Math.round(l),score}}pairs.push(best)}
 pairs.sort((a,b)=>a.score-b.score);const roots=Array.from({length:9},(_,j)=>j),root=x=>roots[x]===x?x:(roots[x]=root(roots[x])),air=[];
 for(const a of pairs){let [x,y]=a.continents;if(root(x)!==root(y)){roots[root(x)]=root(y);air.push({...a,mode:"air",kind:"backbone"})}}
 for(const a of pairs){if(air.length>=12)break;if(!air.some(e=>e.from===a.from&&e.to===a.to))air.push({...a,mode:"air",kind:"additional"})}
 // Seasonal basin screening: sample actual open-water cells and coastal mainland neighbors.
 const north=base.features.find(f=>f.properties.category==="schematic_northern_perennial_ice_extent");
 const northern=new Uint8Array(N);
 if(north)for(let k=0;k<N;k++){if(!land[k]&&inside(...xy(k),north.geometry.coordinates[0]))northern[k]=1}
 const seaCandidates=[],portMap=new Map();
 function nearestCity(k,n){let q=xy(k),best=null;for(const c of cities){if(c.n!==n)continue;let d=dist(q,c.q);if(!best||d<best.d)best={id:c.id,d}}return best}
 for(const [season,phase] of Object.entries(climate.seasonal_preview_parameters)){
 let mask=new Uint8Array(N);for(let k=0;k<N;k++){if(land[k]||northern[k])continue;let [lo,la]=xy(k),score=99;for(const b of climate.potential_seasonal_opening_basins){let a=((lo-b.center[0]+540)%360-180)/b.axes[0],v=(la-b.center[1])/b.axes[1],theta=Math.atan2(v,a),ir=1+.085*Math.sin(3*theta+b.phase)+.045*Math.sin(5*theta-b.phase);score=Math.min(score,(a*a+v*v)/(ir*ir))}let limit=Math.max(.18,Math.min(1,phase.bias+phase.hem*Math.max(-1,Math.min(1,la/20))));mask[k]=score<=limit}
 let seen=new Uint8Array(N);for(let k=0;k<N;k++){if(!mask[k]||seen[k])continue;let queue=[k],shore=new Map();seen[k]=1;for(let j=0;j<queue.length;j++){let v=queue[j],y=Math.floor(v/W),x=v%W;for(const [dy,dx] of [[-1,0],[1,0],[0,-1],[0,1]]){let yy=y+dy;if(yy<0||yy>=H)continue;let w=yy*W+(x+dx+W)%W;if(!eligible[w])continue;let n=cont[w];if(!shore.has(n))shore.set(n,[]);shore.get(n).push([v,w])}for(const w of nb(v,mask))if(!seen[w]){seen[w]=1;queue.push(w)}}
 if(shore.size<2)continue;let ports=[];for(const [n,list] of shore){let best=null;for(const [o,l] of list){let c=nearestCity(l,n);if(c&&(!best||c.d<best.distance_to_city_km))best={continent:n,water_cell:o,land_cell:l,city:c.id,distance_to_city_km:c.d}}if(best&&best.distance_to_city_km<=250)ports.push(best)}
 for(let i=0;i<ports.length;i++)for(let j=0;j<i;j++){let a=ports[j],b=ports[i],back=new Map([[a.water_cell,-1]]),q=[a.water_cell];for(let z=0;z<q.length&&!back.has(b.water_cell);z++)for(const w of nb(q[z],mask))if(!back.has(w)){back.set(w,q[z]);q.push(w)}if(!back.has(b.water_cell))continue;let path=[b.water_cell],cur=b.water_cell;while(cur!==a.water_cell){cur=back.get(cur);path.push(cur)}path.reverse();let l=0;for(let z=1;z<path.length;z++)l+=dist(xy(path[z-1]),xy(path[z]));seaCandidates.push({season,from:a.city,to:b.city,continents:[a.continent,b.continent],from_land_cell:a.land_cell,to_land_cell:b.land_cell,water_path:path,length_km:Math.round(l),status:"seasonal_open_water_candidate"});}
 }}
 // Ice transport: candidate demand axes only; perennial sea ice does not establish bearing capacity or continuous roads.
 const ice=[];for(let n=1;n<5;n++){let a=pairs.find(x=>x.continents[0]===n&&x.continents[1]===n+1);ice.push({...a,mode:"ice_transport",status:"demand_axis_only_unverified",notes:"Requires ice thickness, drift, ridges, shore terminals and safe seasonal operation; no road claimed."})}
 if(assign.length+unresolved.length!==70000||stats.reduce((s,x)=>s+x.population,0)!==175e6)throw Error("rural totals");
 return {ruralResult,assign,intercontinental:{status:"candidate_multimodal_network",year:3290,grid:[W,H],air,sea:seaCandidates,ice,notes:"Air connections link all eight continents as demand candidates; sea routes follow modeled seasonal open water, not navigational surveys. Ice axes are not validated routes."},diagnostics:{rural_count:rural.length,connected:assign.length,unresolved_count:unresolved.length,unresolved_population:stats.reduce((s,x)=>s+x.unresolved_population,0),rural_cells:ruralCells.size,unique_rural_grid_km:Math.round(uniqueKm),stats,unresolved:unresolved.slice(0,100),air_links:air.length,air_backbone_links:air.filter(x=>x.kind==="backbone").length,seasonal_sea_links:seaCandidates.length,sea_pairs:[...new Set(seaCandidates.map(x=>x.continents.join("-")))],ice_demand_axes:ice.length,limitations:["No independently calculated grades, actual road capacity or rural subcell geometry.","Rural unique segment length not deduplicated against urban network; not actual road mileage.","Seasonal sea masks are preliminary, no bathymetric navigation clearance or port capacity.","Air links and ice axes are demand candidates, not built infrastructure."]}};
}
module.exports = generate;

if (require.main === module) {
  const fs=require('fs'),path=require('path');
  const names=["regional_draft.json","settlement_suitability_draft.json","continents_draft.geojson","major_centres_3290.geojson","medium_centres_3290.geojson","small_centres_3290.geojson","climate_draft.json"];
  const data=names.map(n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8')));
  const rows=[];for(let n=1;n<=8;n++){const lines=fs.readFileSync(path.join(__dirname,`rural_centres_${n}_3290.csv`),'utf8').trim().split('\n').slice(1);for(const line of lines){let r=line.split(',');for(const j of [1,4,5,6,8])r[j]=Number(r[j]);rows.push(r)}}
  const terrain=JSON.parse(fs.readFileSync(path.join(__dirname,'road_terrain_3290.json'),'utf8'));
  const out=generate(...data,rows,terrain);
  fs.writeFileSync(path.join(__dirname,'rural_access_3290.json'),JSON.stringify(out.ruralResult)+'\n');
  fs.writeFileSync(path.join(__dirname,'rural_access_assignments.csv'),'id,city,length_km\n'+out.assign.map(r=>r.join(',')).join('\n')+'\n');
  fs.writeFileSync(path.join(__dirname,'intercontinental_transport_3290.json'),JSON.stringify(out.intercontinental)+'\n');
  fs.writeFileSync(path.join(__dirname,'multimodal_transport_validation.json'),JSON.stringify(out.diagnostics,null,2)+'\n');
  console.log(JSON.stringify(out.diagnostics,null,2));
}
