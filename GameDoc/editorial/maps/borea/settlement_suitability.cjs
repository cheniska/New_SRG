// Preliminary Borea settlement screening, no external dependencies. Run node settlement_suitability.cjs.
const {earthRadiusKm,planets}=require('../planet_profiles.json');
function calculate(reg,base,tect,hydro,nodes){
 const [W,H]=reg.grid,N=W*H,step=2*Math.PI*planets.borea.radiusEarth*earthRadiusKm/W,clamp=x=>Math.max(0,Math.min(1,x));
 const decode=k=>{let a=new Uint8Array(N),i=0;for(const [v,n] of reg.layers[k].runs){a.fill(v,i,i+n);i+=n}if(i!==N)throw Error(k);return a};
 const ag=decode("agriculture"),water=decode("waterResources"),res=decode("mineralResources");
 const cont=new Uint8Array(N),polys=base.features.filter(f=>f.properties.category==="continent");
 const lat=y=>90-(y+.5)*180/H,lon=x=>-180+(x+.5)*360/W,rad=Math.PI/180;
 function inside(x,y,pts){let hit=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [a,b]=pts[i],[c,d]=pts[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let k=y*W+x;if(!ag[k])continue;for(const f of polys)if(inside(lon(x),lat(y),f.geometry.coordinates[0])){cont[k]=f.properties.number;break}}
 function cell(lo,la){return Math.max(0,Math.min(H-1,Math.floor((90-la)*H/180)))*W+((Math.floor((lo+180)*W/360)%W+W)%W)}
 function dist(fs){let d=new Float32Array(N);d.fill(1e6);for(const f of fs){let pts=f.geometry.type==="Point"?[f.geometry.coordinates]:f.geometry.coordinates;if(f.geometry.type==="Polygon")pts=pts[0];for(let i=0;i<pts.length;i++){let [a,b]=pts[i];d[cell(a,b)]=0;if(i){let [c,e]=pts[i-1],dx=((a-c+540)%360)-180,dy=b-e,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*W/90));for(let j=1;j<n;j++)d[cell(c+dx*j/n,e+dy*j/n)]=0}}}
 for(let pass=0;pass<2;pass++){for(let y=0;y<H;y++){let s=Math.max(.08,Math.cos(lat(y)*rad)),diag=Math.hypot(1,s);for(let x=0;x<W;x++){let k=y*W+x,l=y*W+(x+W-1)%W,r=y*W+(x+1)%W;d[k]=Math.min(d[k],d[l]+s,y?d[k-W]+1:1e6,y?d[l-W]+diag:1e6,y?d[r-W]+diag:1e6)}}for(let y=H-1;y>=0;y--){let s=Math.max(.08,Math.cos(lat(y)*rad)),diag=Math.hypot(1,s);for(let x=W-1;x>=0;x--){let k=y*W+x,l=y*W+(x+W-1)%W,r=y*W+(x+1)%W;d[k]=Math.min(d[k],d[r]+s,y<H-1?d[k+W]+1:1e6,y<H-1?d[l+W]+diag:1e6,y<H-1?d[r+W]+diag:1e6)}}}return d}
 const tf=tect.features,cat=(...c)=>tf.filter(f=>c.includes(f.properties.category));
 const heat=dist(cat("geothermal")),road=dist(hydro.features.filter(f=>f.properties.category==="transport_corridor")),centre=dist(nodes.features);
 const risks=[["continental_rift",.92,2.7],["volcanic_arc",.96,2.8],["convergence",.85,3.7],["mountain_belt",.72,4],["transform",.78,3]].map(([c,a,b])=>[dist(cat(c)),a,b*W/1152]);
 const weights={urban:[25,20,15,10,5,15,10],agrarian:[10,25,20,30,0,10,5],industrial:[25,15,5,0,30,15,10],transport:[15,10,10,0,5,40,20]};
 const layers=Object.fromEntries(Object.keys(weights).map(k=>[k,new Uint8Array(N)]));const summary=Object.fromEntries(Array.from({length:8},(_,i)=>[i+1,{area:0,eligible:0,scores:Object.fromEntries(Object.keys(weights).map(k=>[k,0])),high:Object.fromEntries(Object.keys(weights).map(k=>[k,0]))}]));
 const totalWeight=Array.from({length:H},(_,y)=>Math.cos(lat(y)*rad)).reduce((a,b)=>a+b,0)*W;
 const areaScale=base.properties.surface_area_million_km2*1e6/totalWeight;
 for(let y=0;y<H;y++){let area=Math.cos(lat(y)*rad)*areaScale;for(let x=0;x<W;x++){let k=y*W+x,n=cont[k];if(!n)continue;let s=summary[n];s.area+=area;
 // Class 5 combines ice and difficult relief; intentionally conservatively exclude in screening.
 if(ag[k]===5||water[k]===6)continue;
 let risk=0;for(const [d,a,b] of risks)risk=Math.max(risk,a*Math.exp(-d[k]/b));if(risk>=.65)continue;
 s.eligible+=area;
 let factors=[.25+.75*Math.exp(-heat[k]*step/350),[0,.08,.18,.32,.5,.8,0][water[k]],clamp(1-Math.abs(lat(y))/85),[0,1,.65,.25,.07,0][ag[k]],[0,.25,.7,.85,.85,.75][res[k]]??.1,.1+.9*Math.max(Math.exp(-road[k]*step/350),Math.exp(-centre[k]*step/250)),[0,.95,.8,.55,.3,0][ag[k]]];
 for(const [name,w] of Object.entries(weights)){let v=w.reduce((a,b,i)=>a+b*factors[i],0)*(1-risk)**2;
 // broad prospect class, not observed ore deposit or actual farm
 if(name==="agrarian"&&ag[k]>2)v*=.35;
 let val=Math.max(1,Math.min(100,Math.round(v)));layers[name][k]=val;s.scores[name]+=val*area;if(val>=50)s.high[name]+=area;}
 }}
 const rle=a=>{let r=[],v=a[0],n=0;for(const x of a){if(x===v)n++;else{r.push([v,n]);v=x;n=1}}r.push([v,n]);return r};
 const out={status:"preliminary_screening_not_final_siting",year:3290,grid:[W,H],weights,notes:["Existing categorical regional layers; class 5 and water class 6 excluded. Independent DEM and glacier checks required before city placement.","0 means excluded or outside mainland model, 1–100 relative screening. No actual energy capacity, deposits or carrying capacity inferred.","Transport based on existing corridors and anchors; not future network. Islands not allocated at this step."],layers:Object.fromEntries(Object.entries(layers).map(([k,a])=>[k,{runs:rle(a)}])),summary:{}};
 for(const [n,s] of Object.entries(summary)){out.summary[n]={land_million_km2:+(s.area/1e6).toFixed(2),screened_million_km2:+(s.eligible/1e6).toFixed(2),mean_score:Object.fromEntries(Object.keys(weights).map(k=>[k,+(s.scores[k]/Math.max(s.eligible,1)).toFixed(1)])),area_score_ge_50_million_km2:Object.fromEntries(Object.keys(weights).map(k=>[k,+(s.high[k]/1e6).toFixed(2)]))}}
 for(const a of Object.values(out.layers))if(a.runs.reduce((s,r)=>s+r[1],0)!==N)throw Error("bad RLE");
 out.anchor_checks=nodes.features.map(f=>{let k=cell(...f.geometry.coordinates);return {id:f.properties.id,continent:cont[k],scores:Object.fromEntries(Object.entries(layers).map(([n,a])=>[n,a[k]]))}});
 return out;
}
const fs=require('fs'),path=require('path');
const names=["regional_draft.json","continents_draft.geojson","tectonics_draft.geojson","hydrology_transport_draft.geojson","settlements_draft.geojson"];
const data=names.map(n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8')));
const out=calculate(...data);
fs.writeFileSync(path.join(__dirname,'settlement_suitability_draft.json'),JSON.stringify(out)+'\n');
console.log(JSON.stringify(out.summary,null,2));
