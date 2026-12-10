import fs from 'node:fs';
import './atlas-planet.js';
import './atlas-geography.js';
import './atlas-rivers.js';

const model=JSON.parse(fs.readFileSync(0,'utf8'));
const planet=AtlasPlanet.from(model.planetProfile,'tsremin');
const geographic=([x,y])=>[x*3.6-180,Math.asin(Math.max(-1,Math.min(1,y/25-1)))*180/Math.PI];
const geography=AtlasGeography.create(planet,{rings:model.coasts.map(ring=>ring.map(geographic))});
const onLand=AtlasGeography.polygonClassifier(geography.rings);
const raw=Buffer.from(model.surface,'base64');
const values=Int16Array.from({length:raw.length/2},(_,i)=>raw.readInt16LE(i*2));
const elevation=AtlasGeography.equalAreaElevation(values,model.width,model.height);
const lakes=Buffer.from(model.lakeClasses,'base64');
const radians=Math.PI/180, kmPerDegree=planet.radiusKm*radians;
function heightAt(lon,lat){
  const column=Math.max(0,Math.min(model.width-1,Math.floor((lon+180)*model.width/360)));
  const row=Math.min(model.height-1,Math.floor((1+Math.sin(lat*radians))*model.height/2));
  if(!onLand(lon,lat)||lakes[row*model.width+column])return -1;
  return geography.localRelief(lon,lat,Math.max(0,elevation(lon,lat)));
}

function between(a,b,t){
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
}
function distance(a,b){
  return kmPerDegree*Math.hypot((a[0]-b[0])*Math.cos((a[1]+b[1])*radians/2),a[1]-b[1]);
}
function clearChord(a,b){
  const length=distance(a,b),steps=Math.ceil(length/.9);
  let last=heightAt(...a);
  for(let i=1;i<=steps;i++){
    const height=heightAt(...between(a,b,i/steps));
    if(height<0||Math.abs(height-last)>125*length/steps)return false;
    last=height;
  }
  return last>=0;
}
function collapseStraightRuns(points){
  const result=[points[0]];
  let anchor=0;
  for(let i=2;i<points.length;i++){
    const a=points[anchor],b=points[i],span=distance(a,b);
    // Consolidate nearly collinear grid steps before placing a turn radius.
    // Every replacement stays inside the original corridor and on dry ground.
    const metric=Math.cos((a[1]+b[1])*radians/2)*kmPerDegree;
    const dx=(b[0]-a[0])*metric,dy=(b[1]-a[1])*kmPerDegree;
    let straight=span<=36&&span>0;
    for(let k=anchor+1;straight&&k<i;k++){
      const x=(points[k][0]-a[0])*metric,y=(points[k][1]-a[1])*kmPerDegree;
      straight=Math.abs(dx*y-dy*x)/span<=.46&&x*dx+y*dy>=0&&x*dx+y*dy<=span*span;
    }
    if(!straight||!clearChord(a,b)){result.push(points[i-1]);anchor=i-1;}
  }
  result.push(points.at(-1));
  return result;
}
function roundCorners(section){
  const points=collapseStraightRuns(section);
  const result=[points[0]];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1];
    const left=distance(a,b),right=distance(b,c);
    const bend=(left+right-distance(a,c))/Math.min(left,right);
    if(!(bend>.025)){result.push(b);continue;}
    const size=Math.min(6.5,left*.36,right*.36);
    const from=between(b,a,size/left),to=between(b,c,size/right);
    const steps=Math.max(4,Math.ceil(2*size/.8));
    const corner=Array.from({length:steps+1},(_,j)=>{
      const t=j/steps;
      return between(between(from,b,t),between(b,to,t),t);
    });
    const terrain=corner.map(point=>heightAt(...point));
    const center=heightAt(...b);
    const valid=terrain.every((h,j)=>h>=0&&Math.abs(h-center)<=36&&
      (!j||Math.abs(h-terrain[j-1])<=125*distance(corner[j-1],corner[j])));
    result.push(...(valid?corner:[b]));
  }
  result.push(points.at(-1));
  return result;
}

const nodes=new Map();
const all=[...model.roads,...model.localRoads].map(road=>{
  const keys=[];
  for(const point of road){
    const key=point.join(',');
    if(keys.at(-1)===key)continue;
    if(!nodes.has(key))nodes.set(key,{point:geographic(point),neighbors:new Set()});
    if(keys.length){
      nodes.get(key).neighbors.add(keys.at(-1));
      nodes.get(keys.at(-1)).neighbors.add(key);
    }
    keys.push(key);
  }
  if(keys.length){
    nodes.get(keys[0]).terminus=true;
    nodes.get(keys.at(-1)).terminus=true;
  }
  return keys;
});
const route=AtlasRivers.roadRouter(heightAt,planet);
const segments=[], references=new Map();
const edge=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const junction=key=>nodes.get(key).terminus||nodes.get(key).neighbors.size!==2;
function compile(start,next){
  const chain=[start,next];
  const id=segments.length;
  const visit=(a,b)=>references.set(edge(a,b),id);
  visit(start,next);
  while(!junction(next)){
    const after=[...nodes.get(next).neighbors].find(key=>key!==start);
    if(references.has(edge(next,after)))break;
    visit(next,after);
    chain.push(after);
    start=next;
    next=after;
  }
  segments.push(route(chain.map(key=>nodes.get(key).point)).map(section=>roundCorners(section)
    .map(point=>point.map(value=>Math.round(value*1e5)/1e5))));
}
for(const [key,node] of nodes){
  if(!junction(key))continue;
  for(const next of node.neighbors){
    if(!references.has(edge(key,next)))compile(key,next);
  }
}
function findSegments(road){
  const found=[];
  for(let i=1;i<road.length;i++){
    const reference=references.get(edge(road[i-1],road[i]));
    if(found.at(-1)!==reference)found.push(reference);
  }
  return found;
}
const indexed=all.map(findSegments);
const roads=indexed.slice(0,model.roads.length);
const local=indexed.slice(model.roads.length);
const packed=segments.map(segment=>segment.map(section=>{
  let x=0,y=0;
  return section.flatMap(([lon,lat])=>{
    const east=Math.round(lon*1e5),north=Math.round(lat*1e5);
    const point=[east-x,north-y];
    x=east;y=north;
    return point;
  });
}));
process.stdout.write(JSON.stringify({roads,segments:packed,local}));
