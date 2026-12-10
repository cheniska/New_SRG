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
function heightAt(lon,lat){
  const h=elevation(lon,lat);
  return onLand(lon,lat)?geography.localRelief(lon,lat,Math.max(0,h)):Math.min(-.01,h);
}
const route=AtlasRivers.roadRouter(heightAt,planet);
const pack=sections=>sections
  .map(section=>section.map(point=>point.map(value=>Math.round(value*1e5)/1e5)));
const roads=model.roads.map(road=>pack(route(road.map(geographic))));
const segments=[], index=new Map();
const local=model.localRoads.map(road=>{
  const ids=[];
  for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i],key=[a.join(','),b.join(',')].sort().join('|');
    if(!index.has(key)){
      index.set(key,segments.length);
      segments.push(pack(route([geographic(a),geographic(b)])));
    }
    ids.push(index.get(key));
  }
  return ids;
});
process.stdout.write(JSON.stringify({roads,segments,local}));
