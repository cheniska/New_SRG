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
  const densityColors = ['#e9e9e6', '#ffffcc', '#ffeda0', '#fed976', '#feb24c', '#fd8d3c', '#fc4e2a', '#e31a1c', '#bd0026', '#800026'];
  const bounds = [0, .1, .5, 2, 5, 15, 50, 150, 500];
  const densityLabels = ['0', '0–<0,1', '0,1–<0,5', '0,5–<2', '2–<5', '5–<15', '15–<50', '50–<150', '150–<500', '≥500'];
  const colors = Object.fromEntries([
    ...types.map((kind, i) => [kind, cityColors[i]]),
    ...Object.entries(roadStyles).map(([kind, [color]]) => [kind + 'Road', color]),
    ...densityColors.map((color, i) => ['density' + i, color]),
    ['selectedRoad', '#f4c643'], ['dayRoad', '#403f3c'], ['dayTown', '#55535c'],
    ['nightRoad', '#b2824b'], ['nightTown', '#ffda94']
  ]);
  const legends = {
    cities: types.map((kind, i) => [kind, kinds[kind], 'dot', 4 + i * 1.6]),
    population: densityLabels.map((label, i) => ['density' + i, label]),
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

  function create(data, {W, H, xy, isLand, isNorth}) {
    const [cols, rows] = data.population.grid;
    const scale = W / 1536;
    const city = data.cities.map(([id, lon, lat, population, kind]) => ({id, lon, lat, population, kind}));
    const rural = data.villages.map(([id, lon, lat, population, cityIndex, km]) => ({
      id, lon, lat, population, kind: id.startsWith('T') ? 'town' : 'village', city: city[cityIndex], km
    }));
    const byId = new Map([...city, ...rural].map(point => [point.id, point]));
    const pointPaths = types.map((kind, i) => {
      const points = new Path2D();
      const radius = cityRadii[i] * scale;
      for (const {kind: type, lon, lat} of byId.values()) {
        if (type !== kind) continue;
        const [x, y] = xy(lon, lat);
        points.moveTo(x + radius, y);
        points.arc(x, y, radius, 0, 2 * Math.PI);
      }
      return points;
    });
    const ruralPaths = new Map(data.ruralRoads);
    const centre = k => [-180 + (k % cols + .5) * 360 / cols, 90 - (Math.floor(k / cols) + .5) * 180 / rows];
    const cell = ({lon, lat}) => Math.min(rows - 1, Math.floor((90 - lat) * rows / 180)) * cols + Math.floor((lon + 180) * cols / 360);
    const coordinates = point => [point.lon, point.lat];

    function trace(target, points) {
      // Split seam crossings and draw the missing edge on each side.
      let previous;
      for (const [lon, lat] of points) {
        const [x, y] = xy(lon, lat);
        if (!previous) target.moveTo(x, y);
        else if (Math.abs(x - previous[0]) > W / 2) {
          const [px, py] = previous;
          const shift = x > px ? -W : W;
          target.lineTo(x + shift, y);
          target.moveTo(px - shift, py);
          target.lineTo(x, y);
        } else target.lineTo(x, y);
        previous = [x, y];
      }
    }

    const landRoads = Object.fromEntries(['rural', 'local', 'regional', 'trunk'].map(kind => [kind, new Path2D()]));
    const ruralEdges = new Set();
    for (const [, path] of data.ruralRoads) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        const key = Math.min(a, b) * cols * rows + Math.max(a, b);
        if (ruralEdges.has(key)) continue;
        ruralEdges.add(key);
        trace(landRoads.rural, [centre(a), centre(b)]);
      }
    }
    for (const point of rural) {
      trace(landRoads.rural, [coordinates(point), centre(cell(point))]);
    }
    for (const [from, to, kind, path] of data.cityRoads) {
      trace(landRoads[kind], [coordinates(city[from]), ...path.map(centre), coordinates(city[to])]);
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
      const path = seaPaths[link.season] ??= new Path2D();
      trace(path, [centre(link.from_land_cell), ...link.water_path.map(centre), centre(link.to_land_cell)]);
    }
    const candidatePaths = Object.fromEntries(['air', 'ice'].map(kind => {
      const path = new Path2D();
      for (const {from, to} of links[kind]) trace(path, arc(byId.get(from), byId.get(to)));
      return [kind, path];
    }));

    function accessRoute(point) {
      return [coordinates(point), ...ruralPaths.get(cell(point)).map(centre), coordinates(point.city)];
    }

    function drawRoads(ctx, mode, season, filter, selected) {
      const day = mode === 'day', map = mode === 'transport';
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      function stroke(path, color, width, dash = []) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * scale;
        ctx.setLineDash(dash.map(value => value * scale));
        ctx.stroke(path);
      }
      if (!map || filter === 'all' || filter === 'land') {
        for (const [kind, path] of Object.entries(landRoads)) {
          const [color, width, opacity] = roadStyles[kind];
          if (map) {
            ctx.globalAlpha = opacity;
            stroke(path, color, width);
            ctx.globalAlpha = 1;
          }
          else if (day) stroke(path, kind === 'trunk' ? '#33383cab' : '#3a393764', width * .7);
          else stroke(path, kind === 'trunk' ? '#dba66b55' : '#ae8a5633', width * .55);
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
          const path = new Path2D();
          trace(path, accessRoute(selected));
          stroke(path, '#242c30', 4.5);
          stroke(path, colors.selectedRoad, 2.5);
        }
      }
      ctx.restore();
    }

    function drawPoints(ctx, mode) {
      ctx.save();
      for (let i = mode === 'transport' ? 2 : 0; i < types.length; i++) {
        ctx.fillStyle = mode === 'night' ? (i < 2 ? '#f2bd6d9c' : '#ffda94') :
          mode === 'day' ? (i < 2 ? '#49474695' : '#55535c') : mode === 'transport' ? colors.small : cityColors[i];
        if (mode === 'night' && i >= 4) {
          ctx.shadowColor = '#eeb35b';
          ctx.shadowBlur = 3 * scale;
        }
        ctx.fill(pointPaths[i]);
      }
      ctx.restore();
    }

    const density = {};
    const populationTotals = {};
    function drawDensity(buf, filter) {
      if (!density[filter]) {
        const pop = new Uint32Array(cols * rows);
        const urban = new Uint32Array(pop.length);
        let offset = 0;
        for (const [value, count] of data.population.runs) {
          pop.fill(value, offset, offset + count);
          offset += count;
        }
        for (const point of city) urban[cell(point)] += point.population;
        const grid = filter === 'urban' ? urban : filter === 'rural' ? pop.map((v, k) => v - urban[k]) : pop;
        populationTotals[filter] = grid.reduce((sum, value) => sum + value, 0);
        density[filter] = grid.map((v, k) => v === 0 ? 0 :
          bounds.filter(limit => v / data.population.area_km2_by_latitude_row[Math.floor(k / cols)] >= limit).length);
      }
      const palette = densityColors.map(hex => hex.match(/\w{2}/g).map(pair => parseInt(pair, 16)));
      const grid = density[filter];
      for (let y = 0; y < H; y++) {
        const row = Math.floor(y * rows / H) * cols;
        for (let x = 0; x < W; x++) {
          const k = y * W + x;
          const category = grid[row + Math.floor(x * cols / W)];
          const color = isLand[k] || category ? palette[category] : isNorth[k] ? [222, 237, 247] : [186, 218, 237];
          buf.set(color, k * 4);
          buf[k * 4 + 3] = 255;
        }
      }
    }

    function describe(point) {
      const {id, kind, population, city, km} = point;
      return id + ' · ' + kinds[kind] + ' · ' + format.format(population) + ' жителей' +
        (city ? ' · Подъезд к ' + city.id + ' · ' + format.format(km) + ' км по модели' : '');
    }

    return {
      byId, accessRoute, drawRoads, drawDensity, drawPoints, describe, populationTotals,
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
