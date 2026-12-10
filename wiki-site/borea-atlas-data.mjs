import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync,inflateSync} from 'node:zlib';
import './atlas-geography.js';
import './atlas-rivers.js';

const require = createRequire(import.meta.url);

function roadGeometry(data,terrain,continents,planet){
  const rings=continents.features.filter(feature=>['continent','island'].includes(feature.properties.category))
    .map(feature=>feature.geometry.coordinates[0]);
  const geography=AtlasGeography.create(planet,{rings});
  const onLand=AtlasGeography.polygonClassifier(geography.rings);
  const bytes=inflateSync(Buffer.from(terrain.heights,'base64'));
  const [cols,rows]=terrain.grid;
  const grid=Float32Array.from({length:cols*rows},(_,i)=>Math.max(0,bytes.readInt16LE(i*2)));
  const elevation=AtlasGeography.elevationField(grid,cols,rows);
  const heightAt=(lon,lat)=>onLand(lon,lat)?geography.localRelief(lon,lat,elevation(lon,lat)):-1;
  const centre=k=>[-180+(k%cols+.5)*360/cols,90-(Math.floor(k/cols)+.5)*180/rows];
  const cell=(lon,lat)=>Math.min(rows-1,Math.floor((90-lat)*rows/180))*cols+Math.floor((lon+180)*cols/360);
  const position=row=>row.slice(1,3);
  const segments=[], ids=new Map();
  function register(a,b){
    const key=[a.join(','),b.join(',')].sort().join('|');
    if(!ids.has(key)){
      ids.set(key,segments.length);
      segments.push(AtlasRivers.road([a,b],heightAt,planet).map(section=>
        section.flatMap(point=>point.map(value=>Math.round(value*1e5)))));
    }
    return ids.get(key);
  }
  const route=points=>points.slice(1).map((point,i)=>register(points[i],point));
  const city=data.cityRoads.map(([from,to,,path])=>
    route([position(data.cities[from]),...path.map(centre),position(data.cities[to])]));
  const rural={}, paths=new Map(data.ruralRoads);
  for(const path of paths.values()){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],key=Math.min(a,b)+'|'+Math.max(a,b);
      rural[key]??=register(centre(a),centre(b));
    }
  }
  const village=data.villages.map(row=>{
    const point=position(row),k=cell(...point),path=paths.get(k);
    return [register(point,centre(k)),register(centre(path.at(-1)),position(data.cities[row[4]]))];
  });
  return {segments,city,rural,village};
}

export function writeBorea3290(mapDir, out, base, planet) {
  const read = name => JSON.parse(fs.readFileSync(path.join(mapDir, name), 'utf8'));
  const loadGenerator = name => require(path.resolve(mapDir, name + '_3290.cjs'));
  const inputs = [
    base.regional,
    read('settlement_suitability_draft.json'),
    base.continents,
    ...['major', 'medium', 'small'].map(tier => read(tier + '_centres_3290.geojson'))
  ];
  const rural = loadGenerator('rural_centres')(...inputs);
  const terrain = read('road_terrain_3290.json');
  const cityRoads = loadGenerator('transport_network')(...inputs, base.hydrology, terrain);
  const access = loadGenerator('multimodal_transport')(...inputs, base.climate, rural.rows, terrain);
  const cityIndex = new Map(cityRoads.result.nodes.map((city, index) => [city.id, index]));
  const assignments = new Map(access.assign.map(([id, city, km]) => [id, [cityIndex.get(city), km]]));
  const cities = cityRoads.result.nodes.map(city => [
    city.id, ...city.coordinates, city.p, city.t
  ]);
  const villages = rural.rows.map(([id, , , , lon, lat, population]) => [
    id, lon, lat, population, ...(assignments.get(id) ?? [null, null])
  ]);

  const data = {
    cities,
    villages,
    population: rural.grid,
    cityRoads: cityRoads.result.links.map(({from, to, kind, path}) => [
      cityIndex.get(from), cityIndex.get(to), kind, path
    ]),
    ruralRoads: access.ruralResult.cells.map(({cell, path}) => [cell, path]),
    intercontinental: access.intercontinental
  };
  if (new Set([...cities, ...villages].map(row => row[0])).size !== 75187 ||
      assignments.size !== villages.length ||
      cityRoads.diagnostics.unresolved.length !== 0 ||
      data.cityRoads.some(([from, to]) => from === undefined || to === undefined) ||
      villages.some(([, , , , city]) => !Number.isInteger(city))) {
    throw new Error('Borea 3290 atlas requires a complete settlement and transport network');
  }
  data.roadGeometry=roadGeometry(data,terrain,base.continents,planet);
  fs.writeFileSync(path.join(out, 'borea-3290.json.gz'), gzipSync(JSON.stringify(data)));
}
