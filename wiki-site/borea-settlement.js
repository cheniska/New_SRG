/* Settlement, density and transport layers from the 3290 working model. */
'use strict';
globalThis.BoreaSettlement = (() => {
  const format = new Intl.NumberFormat('ru-RU');
  const kinds = {
    village: 'Деревня', town: 'Посёлок', small: 'Малый город', medium: 'Средний город',
    large: 'Крупный город', largest: 'Крупнейший город', mega: 'Мегаполис'
  };
  const types = Object.keys(kinds);
  const cityColors = ['#75716a', '#5b5853', '#454440', '#373634', '#302e2c', '#262422', '#201f1d'];
  const cityRadii = [.42, .62, .8, 1.12, 1.7, 2.4, 3.2];
  const roadStyles = {
    rural: ['#7b716a', .50, .40], local: ['#9a735c', .65, .63], regional: ['#d17d22', 1.12, .9],
    trunk: ['#ab2f2c', 1.65, 1], sea: ['#0477a8', 1.8, 1], air: ['#7148a0', 1.5, 1], ice: ['#387982', 1.75, 1]
  };
  const densityColors = AtlasScales.density.legend.map(([color]) => color);
  const colors = Object.fromEntries([
    ...types.map((kind, i) => [kind, cityColors[i]]),
    ...Object.entries(roadStyles).map(([kind, [color]]) => [kind + 'Road', color]),
    ...densityColors.map((color, i) => ['density' + i, color]),
    ['selectedRoad', '#f4c643'], ['dayRoad', '#403f3c'],
    ['nightRoad', '#86654b'], ['nightTown', '#ffda94']
  ]);
  const legends = {
    cities: types.map((kind, i) => [kind, kinds[kind], 'dot', 4 + i * 1.6]),
    population: AtlasScales.density.legend.map(([, label], i) => ['density' + i, label]),
    transport: [
      ['trunkRoad', 'Магистраль', 'line', 3], ['regionalRoad', 'Региональная дорога', 'line', 2],
      ['localRoad', 'Местная дорога', 'line'], ['ruralRoad', 'Сельский подъезд', 'line'],
      ['small', 'Город', 'dot', 5], ['airRoad', 'Воздушная связь · кандидат', 'dash'],
      ['seaRoad', 'Сезонный морской маршрут · кандидат', 'dash'],
      ['iceRoad', 'Ледовая ось · потребность', 'dotted'], ['selectedRoad', 'Выбранный подъезд', 'line', 3]
    ]
  };
  async function load(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Borea 3290 data: HTTP ' + response.status);
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  }

  function create(data,valid) {
    const [cols, rows] = data.population.grid;
    const city = data.cities.map(([id, lon, lat, population, kind]) => ({id, lon, lat, population, kind}));
    const rural = data.villages.map(([id, lon, lat, population, cityIndex, km],index) => ({
      id, lon, lat, population, index, kind: id.startsWith('T') ? 'town' : 'village', city: city[cityIndex], km
    }));
    const byId = new Map([...city, ...rural].map(point => [point.id, point]));
    for(const p of byId.values()){
 const [x,y]=dryPosition(p.lon,p.lat,valid);
 if(x!==p.lon||y!==p.lat){p.baseCell=Math.floor((90-p.lat)*rows/180)*cols+Math.floor((p.lon+180)*cols/360);p.lon=x;p.lat=y}
 }
 const pointGroups=types.map(kind=>[...byId.values()].filter(point=>point.kind===kind));
    const ruralPaths = new Map(data.ruralRoads);
    const centre = k => [-180 + (k % cols + .5) * 360 / cols, 90 - (Math.floor(k / cols) + .5) * 180 / rows];
    const cell = ({lon, lat}) => Math.min(rows - 1, Math.floor((90 - lat) * rows / 180)) * cols + Math.floor((lon + 180) * cols / 360);
    const coordinates = point => [point.lon, point.lat];

    const roads=data.roadGeometry;
    function decode(id){
      return roads.segments[id].map(section=>{
        const points=[];
        for(let i=0;i<section.length;i+=2){
          const x=section[i]/1e5,y=section[i+1]/1e5;
          points.push(i===0||i===section.length-2?dryPosition(x,y,valid):[x,y]);
        }
        return points;
      });
    }
    const segments=roads.segments.map((_,id)=>decode(id));
    const landRoads=Object.fromEntries(['rural','local','regional','trunk'].map(kind=>[kind,[]]));
    const ruralIds=new Set([...Object.values(roads.rural),...roads.village.flat()]);
    for(const id of ruralIds)landRoads.rural.push(...segments[id]);
    const approaches=city.map(()=>[]);
    for(let i=0;i<data.cityRoads.length;i++){
      const [a,b,kind]=data.cityRoads[i];
      for(const id of roads.city[i]){
        landRoads[kind].push(...segments[id]);
        approaches[a].push(...segments[id]);
        approaches[b].push(...segments[id]);
      }
    }
    function accessRoute(point){
      const path=ruralPaths.get(point.baseCell??cell(point));
      const route=[...roads.village[point.index]];
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i];
        route.push(roads.rural[Math.min(a,b)+'|'+Math.max(a,b)]);
      }
      return route.flatMap(id=>segments[id]);
    }

    function arc(a, b) {
      const rad = Math.PI / 180;
      const toVector = ({lon, lat}) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
      const u = toVector(a), v = toVector(b);
      const angle = Math.acos(Math.max(-1, Math.min(1, u.reduce((sum, x, i) => sum + x * v[i], 0))));
      const segments = Math.max(1, Math.ceil(angle / (2 * rad)));
      if (segments === 1) return [coordinates(a), coordinates(b)];
      return Array.from({length: segments + 1}, (_, i) => {
        const t = i / segments;
        const [x, y, z] = u.map((value, j) => value * Math.sin((1 - t) * angle) + v[j] * Math.sin(t * angle));
        return [Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad];
      });
    }

    const links = data.intercontinental;
    const seaPaths = {};
    for (const link of links.sea) {
      const paths=seaPaths[link.season]??=[];
      paths.push([centre(link.from_land_cell),...link.water_path.map(centre),centre(link.to_land_cell)]);
    }
    const candidatePaths=Object.fromEntries(['air','ice'].map(kind=>
      [kind,links[kind].map(({from,to})=>arc(byId.get(from),byId.get(to)))]
    ));
    function drawRoads(ctx,view,ratio,scale,mode,season,filter,selected,radius) {
      const night=mode==='night', map=mode==='transport',cover=mode==='cover';
      const pixelsPerKm=(view.radius??view.width/(2*Math.PI))/radius;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      function stroke(paths,color,width,dash=[]){
        AtlasGeography.strokeBatch(ctx,paths,view,{color,width:width*scale,dash:dash.map(d=>d*scale)},ratio);
      }
      if (!map || filter === 'all' || filter === 'land' || filter === 'local') {
        for (const [kind, path] of Object.entries(landRoads)) {
          if(map&&filter==='local'&&kind!=='local'&&kind!=='rural')continue;
          const [color, width, opacity] = roadStyles[kind];
          if (map) {
            ctx.globalAlpha = filter==='local'?.9:opacity;
            stroke(path, color, width);
            ctx.globalAlpha = 1;
          }
          else {
            const style=cover?AtlasGeography.coverRoad(pixelsPerKm,kind):AtlasGeography.opticalRoad(pixelsPerKm,kind,night);
            if(style)AtlasGeography.strokeBatch(ctx,path,view,style,ratio);
          }
        }
      }
      if (map) {
        for (const kind of ['air', 'sea', 'ice']) {
          if (filter !== 'all' && filter !== kind) continue;
          const [color, width] = roadStyles[kind];
          if (kind === 'sea') {
            for (const [phase, path] of Object.entries(seaPaths)) {
              if (season === 'overview' || season === phase) stroke(path, color, width, [4, 2]);
            }
          } else stroke(candidatePaths[kind], color, width, kind === 'air' ? [6, 3] : [1, 3]);
        }
        if (selected?.city) {
          const paths=accessRoute(selected);
          stroke(paths,'#242c30',4.5);
          stroke(paths,globalThis.supplyClosed?"#ff6745":colors.selectedRoad,2.5);
        }
      }
      ctx.restore();
    }

    function drawPoints(ctx,view,scale,mode) {
      ctx.save();
      for (let i = mode === 'transport' ? 2 : 0; i < types.length; i++) {
        ctx.fillStyle=mode==='transport'?colors.small:cityColors[i];
        ctx.beginPath();
        const radius=cityRadii[i]*scale,bounds=view.bounds;
        for(const {lon,lat} of pointGroups[i]){
          if(!AtlasGeography.visible(view,lon,lon,lat,lat))continue;
          const [x,y,z]=view.project(lon,lat);
          if(z<0||bounds&&(x<bounds[0]||x>bounds[1]||y<bounds[2]||y>bounds[3]))continue;
          ctx.moveTo(x+radius,y);
          ctx.arc(x,y,radius,0,2*Math.PI);
        }
        ctx.fill();
      }
      ctx.restore();
    }

    function makeUrban(radius,heightAt){
      const sites=[...city,...rural].map((site,i)=>{
        const {lon,lat,population}=site;
        const sections=approaches[i]??roads.village[site.index].flatMap(id=>segments[id]);
        const headings=AtlasGeography.roadHeadings(radius,lon,lat,sections);
        return {lon,lat,population,headings,height:heightAt(lon,lat)};
      });
      return AtlasGeography.urbanFabric(radius,sites);
    }

    const density = {};
    const populationTotals = {};
    function densitySampler(filter) {
      if (!density[filter]) {
        const pop = new Uint32Array(cols * rows);
        const urban = new Uint32Array(pop.length);
        let offset = 0;
        for (const [value, count] of data.population.runs) {
          pop.fill(value, offset, offset + count);
          offset += count;
        }
        for(const p of byId.values())if(p.baseCell!=null&&cell(p)!==p.baseCell){pop[p.baseCell]-=p.population;pop[cell(p)]+=p.population}
        for (const point of city) urban[cell(point)] += point.population;
        const grid = filter === 'urban' ? urban : filter === 'rural' ? pop.map((v, k) => v - urban[k]) : pop;
        populationTotals[filter] = grid.reduce((sum, value) => sum + value, 0);
        density[filter] = AtlasGeography.densityAreas(Float32Array.from(grid,(v,k)=>
          v/data.population.area_km2_by_latitude_row[Math.floor(k/cols)]),cols,rows);
      }
      const palette = densityColors.map(hex => hex.match(/\w{2}/g).map(pair => parseInt(pair, 16)));
      const grid = density[filter];
      return (lon,lat,land,north)=>{
        return land?palette[grid(lon,lat)]:north?[222,237,247]:[186,218,237];
      };
    }

    function describe(point) {
      const {id, kind, population, city, km} = point;
      return id + ' · ' + kinds[kind] + ' · ' + format.format(population) + ' жителей' +
        (city ? ' · Подъезд к ' + city.id + ' · ' + format.format(km) + ' км по модели' : '');
    }

    return {
      city,rural,approaches,landRoads,byId, wetRoadVertices:()=>segments.reduce((n,group)=>n+group.reduce((v,path)=>v+path.filter(p=>!valid(...p)).length,0),0), accessRoute, drawRoads, densitySampler, drawPoints, makeUrban, describe, populationTotals,
      counts: {
        cities: city.length, rural: rural.length, roads: data.cityRoads.length,
        air: links.air.length, sea: links.sea.length, ice: links.ice.length,
        seaBySeason: Object.fromEntries(Object.keys(seaPaths).map(season => [
          season, links.sea.filter(link => link.season === season).length
        ]))
      }
    };
  }
  return {create, load, colors, legends, format};
})();
