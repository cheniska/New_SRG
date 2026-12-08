/* Settlement, density and transport layers from the 3290 working model. */
'use strict';
globalThis.BoreaSettlement = (() => {
  const format = new Intl.NumberFormat('ru-RU');
  const kinds = {
    village: 'Деревня', town: 'Посёлок', small: 'Малый город', medium: 'Средний город',
    large: 'Крупный город', largest: 'Крупнейший город', mega: 'Мегаполис'
  };
  const types = Object.keys(kinds);
  const cityColors = ['#495e55', '#758145', '#65566e', '#805831', '#a04731', '#a92c3f', '#711f37'];
  const cityRadii = [.42, .62, .8, 1.12, 1.7, 2.4, 3.2];
  const roadStyles = {
    rural: ['#626745', .55], local: ['#75585a', .8], regional: ['#a05a2a', 1.25],
    trunk: ['#193f5b', 1.8], sea: ['#72e2ed', 1.85], air: ['#ffcc6d', 1.55], ice: ['#be85ed', 1.85]
  };
  const densityColors = ['#deddd3', '#c6cead', '#9bbd91', '#6da779', '#408b75', '#27717a', '#31588a', '#66458b', '#b72c68', '#60163c'];
  const bounds = [0, .1, .5, 2, 5, 15, 50, 150, 500];
  const densityLabels = ['0', '< 0,1', '0,1–0,5', '0,5–2', '2–5', '5–15', '15–50', '50–150', '150–500', '500+'];
  const colors = Object.fromEntries([
    ...types.map((kind, i) => [kind, cityColors[i]]),
    ...Object.entries(roadStyles).map(([kind, [color]]) => [kind + 'Road', color]),
    ...densityColors.map((color, i) => ['density' + i, color])
  ]);
  const legends = {
    cities: types.map(kind => [kind, kinds[kind]]),
    population: densityLabels.map((label, i) => ['density' + i, label]),
    transport: [
      ['trunkRoad', 'Магистрали'], ['regionalRoad', 'Региональные дороги'], ['localRoad', 'Местные дороги'],
      ['ruralRoad', 'Сельские подъезды'], ['small', 'Города'], ['airRoad', 'Авиация · кандидаты'],
      ['seaRoad', 'Сезонное судоходство · кандидаты'], ['iceRoad', 'Ледовые оси · потребность']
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
          const [color, width] = roadStyles[kind];
          if (map) stroke(path, color, width);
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
          } else stroke(candidatePaths[kind], color, width, kind === 'air' ? [6, 3] : [2, 3]);
        }
        if (selected?.city) {
          const path = new Path2D();
          trace(path, accessRoute(selected));
          stroke(path, '#242c30', 4.5);
          stroke(path, '#fff3ac', 2.5);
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
          const color = isLand[k] || category ? palette[category] : isNorth[k] ? [169, 197, 208] : [50, 80, 102];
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
        air: links.air.length, sea: links.sea.length, ice: links.ice.length
      }
    };
  }
  return {create, load, colors, legends, format};
})();
