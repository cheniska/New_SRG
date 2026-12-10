import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';

const require = createRequire(import.meta.url);

export function writeBorea3290(mapDir, out, base) {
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
  fs.writeFileSync(path.join(out, 'borea-3290.json.gz'), gzipSync(JSON.stringify(data)));
}
