// Borea screened terrestrial city corridor graph. Run node transport_network_3290.cjs.
const {earthRadiusKm,planets}=require('../planet_profiles.json');
const {terrainSampler,gradeCost}=require('./road_grade.cjs');
function generate(reg,suit,base,major,medium,small,hydro,roadTerrain){
const [W,H]=reg.grid,N=W*H,R=planets.borea.radiusEarth*earthRadiusKm,rad=Math.PI/180;
const elevation=terrainSampler(roadTerrain,reg.grid);
function dec(l){let a=new Uint8Array(N),j=0;for(const [v,c] of l.runs){a.fill(v,j,j+c);j+=c}if(j!==N)throw Error("grid");return a}
const ag=dec(reg.layers.agriculture),water=dec(reg.layers.waterResources),urban=dec(suit.layers.urban),transport=dec(suit.layers.transport);
const xy=k=>[-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H],cell=([x,y])=>Math.min(H-1,Math.max(0,Math.floor((90-y)*H/180)))*W+((Math.floor((x+180)*W/360)%W+W)%W);
function inside(x,y,pts){let hit=false;for(let j=pts.length-1,k=0;k<pts.length;j=k++){const [a,b]=pts[k],[c,d]=pts[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
function dist(a,b){let y=(b[1]-a[1])*rad,x=(b[0]-a[0])*rad;return 2*R*Math.asin(Math.min(1,Math.sqrt(Math.sin(y/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(x/2)**2)))}
const polys=base.features.filter(f=>f.properties.category==="continent"),cont=new Uint8Array(N),eligible=new Uint8Array(N);
for(let k=0;k<N;k++){if(!ag[k])continue;let q=xy(k);for(const f of polys)if(inside(...q,f.geometry.coordinates[0])){cont[k]=f.properties.number;eligible[k]=urban[k]>0&&ag[k]!==5&&water[k]!==6;break}}
const all=[...major.features,...medium.features,...small.features].map(f=>({id:f.properties.id,n:f.properties.continent,t:f.properties.kind,p:f.properties.population,q:f.geometry.coordinates,k:cell(f.geometry.coordinates),parent:f.properties.linked_centre||f.properties.linked_major||null}));
const by=new Map(all.map(f=>[f.id,f]));if(by.size!==5187)throw Error("ids");
const cost=new Float32Array(N);for(let k=0;k<N;k++)if(eligible[k])cost[k]=1+.9*(1-transport[k]/100)+.45*(1-urban[k]/100);
function neighbors(k,n){let y=Math.floor(k/W),x=k%W,out=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;let yy=y+dy,xx=(x+dx+W)%W;if(yy<0||yy>=H)continue;let j=yy*W+xx;if(cont[j]!==n||!eligible[j])continue;if(dx&&dy&&(!eligible[y*W+xx]||!eligible[yy*W+x]||cont[y*W+xx]!==n||cont[yy*W+x]!==n))continue;out.push([j,dist(xy(k),xy(j))])}return out}
class Heap{constructor(){this.a=[]}push(x){let a=this.a,j=a.length;a.push(x);while(j){let p=(j-1)>>1;if(a[p][0]<=x[0])break;a[j]=a[p];j=p}a[j]=x}pop(){let a=this.a,r=a[0],x=a.pop();if(a.length){let j=0;while(j*2+1<a.length){let k=j*2+1;if(k+1<a.length&&a[k+1][0]<a[k][0])k++;if(a[k][0]>=x[0])break;a[j]=a[k];j=k}a[j]=x}return r}get length(){return this.a.length}}
const components=new Int32Array(N);components.fill(-1);let cn=0;for(let k=0;k<N;k++){if(!eligible[k]||components[k]>=0)continue;components[k]=cn;let queue=[k];for(let z=0;z<queue.length;z++)for(const [j] of neighbors(queue[z],cont[k]))if(components[j]<0){components[j]=cn;queue.push(j)}cn++}
function route(a,b){if(components[a.k]<0||components[a.k]!==components[b.k])return null;if(a.k===b.k)return [a.k];const g=new Map([[a.k,0]]),prev=new Map(),heap=new Heap();heap.push([dist(xy(a.k),xy(b.k)),a.k,0]);while(heap.length){const [_,k,v]=heap.pop();if(v!==g.get(k))continue;if(k===b.k){let r=[k],cursor=k;while(cursor!==a.k){cursor=prev.get(cursor);r.push(cursor)}return r.reverse()}for(const [j,l] of neighbors(k,a.n)){let w=v+l*((cost[k]+cost[j])/2+gradeCost(elevation[k],elevation[j],l)-1);if(w<(g.get(j)??Infinity)){g.set(j,w);prev.set(j,k);heap.push([w+dist(xy(j),xy(b.k)),j,w])}}}return null}
const links=[],seen=new Set(),unresolved=[],roadSegments=new Map(),parent=new Map(all.map(f=>[f.id,f.id]));
function root(x){while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x)}return x}
const rank={local:0,regional:1,trunk:2};
function add(a,b,kind){let key=[a.id,b.id].sort().join("|");if(seen.has(key))return false;let path=route(a,b);if(!path){unresolved.push({from:a.id,to:b.id,continent:a.n,kind,reason:"separate_screened_land_components_or_excluded_cell"});return false}seen.add(key);
let length=0;for(let j=1;j<path.length;j++){let k=path[j-1],l=path[j],len=dist(xy(k),xy(l));length+=len;let s=k<l?k+"|"+l:l+"|"+k;let e=roadSegments.get(s);if(!e)roadSegments.set(s,{a:Math.min(k,l),b:Math.max(k,l),km:len,kind,uses:1});else{e.uses++;if(rank[kind]>rank[e.kind])e.kind=kind}}
length+=dist(a.q,xy(path[0]))+dist(b.q,xy(path[path.length-1]));links.push({from:a.id,to:b.id,continent:a.n,kind,length_km:+length.toFixed(1),direct_km:+dist(a.q,b.q).toFixed(1),path});parent.set(root(a.id),root(b.id));return true}
const stats=[];
for(let n=1;n<=8;n++){const loc=all.filter(f=>f.n===n),maj=loc.filter(f=>["mega","largest","large"].includes(f.t)),med=loc.filter(f=>f.t==="medium"),sm=loc.filter(f=>f.t==="small");
let pairs=[];for(let j=0;j<maj.length;j++)for(let k=0;k<j;k++)if(components[maj[j].k]>=0&&components[maj[j].k]===components[maj[k].k])pairs.push([dist(maj[j].q,maj[k].q),maj[j],maj[k]]);pairs.sort((a,b)=>a[0]-b[0]);for(const [_,a,b] of pairs)if(root(a.id)!==root(b.id))add(a,b,"trunk");
for(const a of maj){let near=maj.filter(b=>b!==a&&components[a.k]>=0&&components[a.k]===components[b.k]).map(b=>[dist(a.q,b.q),b]).sort((a,b)=>a[0]-b[0]).slice(0,2);for(const [distance,b] of near)if(distance<=800)add(a,b,"trunk")}
for(const [list,upper,kind] of [[med,maj,"regional"],[sm,[...maj,...med],"local"]])for(const a of list){let choices=upper.filter(b=>components[a.k]>=0&&components[a.k]===components[b.k]).map(b=>[dist(a.q,b.q),b]).sort((a,b)=>a[0]-b[0]);if(!choices.length){unresolved.push({from:a.id,continent:n,kind,reason:"no_upper_tier_in_screened_component"});continue}add(a,choices[0][1],kind)}
const groups=new Map();for(const a of loc){let k=components[a.k];if(k<0)continue;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a)}
for(const group of groups.values()){let reps=new Map();for(const a of group)if(!reps.has(root(a.id)))reps.set(root(a.id),a);let r=[...reps.values()];while(r.length>1){let best=[Infinity,0,1];for(let j=1;j<r.length;j++)for(let k=0;k<j;k++){let d=dist(r[j].q,r[k].q);if(d<best[0])best=[d,j,k]}if(!add(r[best[1]],r[best[2]],"local"))throw Error("component repair");r.splice(best[1],1)}}
const groupsAfter=new Map();for(const a of loc){let k=root(a.id);groupsAfter.set(k,(groupsAfter.get(k)||0)+1)}
stats.push({continent:n,cities:loc.length,links:links.filter(e=>e.continent===n).length,components:groupsAfter.size,largest_component:Math.max(...groupsAfter.values()),unconnected_singletons:[...groupsAfter.values()].filter(v=>v===1).length});
}
// Validate route endpoints, every traversed cell and edge, independent of graph counts.
let invalid=0;for(const e of links){const a=by.get(e.from),b=by.get(e.to);if(e.path[0]!==a.k||e.path.at(-1)!==b.k)invalid++;for(let j=0;j<e.path.length;j++){let k=e.path[j];if(!eligible[k]||cont[k]!==e.continent)invalid++;if(j&&!neighbors(e.path[j-1],e.continent).some(([x])=>x===k))invalid++}}
if(invalid)throw Error("invalid path "+invalid);
const uniqueKm=[...roadSegments.values()].reduce((s,e)=>s+e.km,0);const byKind={};for(const e of roadSegments.values())byKind[e.kind]=(byKind[e.kind]||0)+e.km;
const nodes=all.map(({q,k,...f})=>({...f,coordinates:q,cell:k,screened_component:components[k],network_component:root(f.id)}));
const notes=["Paths follow screened land cells, with diagonal corner cutting disallowed. Cost adds grade from the shared DEM in metres per actual edge length; these are corridors, not engineering alignments.","Existing 25 corridors retained in source layer; not counted or guaranteed integrated in new graph.","No maritime, air or ice routes; separate components require later multimodal connections.","Lengths are model corridor centreline estimates, not actual road mileage; shared segments counted once in unique grid length."];
return {result:{status:"screened_terrestrial_corridor_draft",year:3290,grid:[W,H],nodes,links,notes},diagnostics:{city_count:all.length,link_count:links.length,unique_grid_corridor_km:Math.round(uniqueKm),unique_km_by_highest_class:Object.fromEntries(Object.entries(byKind).map(([k,v])=>[k,Math.round(v)])),logical_link_km:Math.round(links.reduce((s,e)=>s+e.length_km,0)),stats,unresolved,existing_corridors:hydro.features.filter(f=>f.properties.category==="transport_corridor").length,invalid_path_checks:invalid,limitations:notes}};
}
module.exports = generate;

if (require.main === module) {
  const fs=require('fs'),path=require('path');
  const names=["regional_draft.json","settlement_suitability_draft.json","continents_draft.geojson","major_centres_3290.geojson","medium_centres_3290.geojson","small_centres_3290.geojson","hydrology_transport_draft.geojson","road_terrain_3290.json"];
  const data=names.map(n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8')));
  const out=generate(...data);
  fs.writeFileSync(path.join(__dirname,'transport_network_3290.json'),JSON.stringify(out.result)+'\n');
  fs.writeFileSync(path.join(__dirname,'transport_network_validation.json'),JSON.stringify(out.diagnostics,null,2)+'\n');
  console.log(JSON.stringify(out.diagnostics,null,2));
}
