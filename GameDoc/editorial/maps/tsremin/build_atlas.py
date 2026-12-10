"""Build the standalone atlas from Tsremin's physical model."""

import base64
import contextlib
import gzip
import io
import json
from pathlib import Path
import runpy
import subprocess

import numpy as np

from coastal_model import refined_coasts
from planet_profile import CATALOGUE, PROFILE
from climate_resources import climate_resources, natural_cover
from food_suitability import food_suitability
from thematic_grid import detail_model, detailed_access, fixed_site_cells
from route_refinement import update_routes
from trunk_routes import trunk_routes
from major_cities import major_cities
from medium_cities import ACCESS_LIMITS, COST_UNIT_KM, NO_CONNECTION, medium_cities
from small_settlements import local_settlements
from population_water import population_water
from regional_model import REGIONS, regional_layers


directory = Path(__file__).resolve().parent
with contextlib.redirect_stdout(io.StringIO()):
    model = runpy.run_path(str(directory / 'physical_model.py'))

land = model['land']
lakes = model["lake_classes"]
width, height = model['width'], model['height']
assert (width, height) == (400, 200)


def pack(grid):
    return base64.b64encode(grid.tobytes()).decode('ascii')


def cell_xy(index, columns):
    row, col = divmod(int(index), columns)
    step = columns / 100
    return [(col + .5) / step, (row + .5) / step]


fields = [
    {'name': name, 'x': p[0], 'y': p[1],
     'height': round(model['elevation'][model['raster_cell'](p)])}
    for name, (_, p) in model['fields'].items()
]



def population_budgets(proposal):
    classes = proposal['classes']
    entries = proposal['regions']
    assert proposal['year'] == 3290 and proposal['status'] == 'working_proposal'
    assert set(entries) == {values[0] for values in REGIONS.values()}
    assert len({category['id'] for category in classes}) == len(classes)
    budgets = {}
    for code, entry in entries.items():
        people, units = entry['population'], entry['units']
        assert len(people) == len(units) == len(classes)
        for count, population, category in zip(units, people, classes):
            assert isinstance(count, int) and count >= 0
            assert isinstance(population, int) and population >= 0
            if count:
                assert count*category['min'] <= population < count*category['max']
            else:
                assert population == 0
        budgets[code] = {'people': sum(people), 'units': sum(units)}
    assert sum(entry['people'] for entry in budgets.values()) == proposal['population'] == 1_500_000_000
    return budgets


def agglomerations(proposal, region_grid, suitability):
    class_index, category = next((index, item) for index, item in enumerate(proposal['classes'])
                                 if item['id'] == 'agglomeration')
    sites = json.loads((directory / 'agglomerations_3290.json').read_text(encoding='utf-8'))
    assert len({site['id'] for site in sites}) == len(sites)
    cells = set()
    for site in sites:
        point = site['x'], site['y']
        assert 0 <= point[0] < 100 and 0 <= point[1] < 50
        cell = model['raster_cell'](point)
        assert cell not in cells and land[cell] and lakes[cell] == 0, site['id']
        cells.add(cell)
        assert REGIONS[region_grid[cell]][0] == site['region'], site['id']
        assert category['min'] <= site['population'] < category['max'], site['id']
        site['height'] = int(round(model['elevation'][cell]))
        site['score'] = int(suitability[site['profile']][cell])
        assert site['score'] >= 65, site['id']

    for code, budget in proposal['regions'].items():
        regional_sites = [site for site in sites if site['region'] == code]
        assert len(regional_sites) == budget['units'][class_index], code
        assert sum(site['population'] for site in regional_sites) == budget['population'][class_index], code
    return sites


def historical_geography(fields, urban, region_grid):
    source = json.loads((directory / 'historical_geography.json').read_text(encoding='utf-8'))
    assert set(source['regions']) == {values[0] for values in REGIONS.values()}
    points = {site['id']: (site['name'], site['x'], site['y']) for site in urban}
    points.update({field['name']: (field['name'], field['x'], field['y']) for field in fields})
    for era in source['eras'].values():
        sites = {}
        for ref, kind, description in era['sites']:
            name, x, y = points[ref]
            cell = model['raster_cell']((x, y))
            assert land[cell] and ref not in sites and kind in ('port', 'valley', 'school', 'industry'), ref
            sites[ref] = dict(id=ref, name=name, x=x, y=y, kind=kind, description=description,
                              positionNote='Рабочая привязка по современному ориентиру.',
                              region=REGIONS[region_grid[cell]][0])
        era['sites'] = list(sites.values())
        era['links'] = [[[sites[ref]['x'], sites[ref]['y']] for ref in pair] for pair in era['links']]
    return source


proposal = json.loads((directory / 'population_budget_3290.json').read_text(encoding='utf-8'))
budgets = population_budgets(proposal)
region_grid, suitability, counts = regional_layers(model)
diagnostics = {
    'year': 3290, 'grid': [width, height], 'scoreThreshold': 65,
    'regions': {REGIONS[code][0]: {**entry, **budgets[REGIONS[code][0]]} for code, entry in counts.items()},
}
(directory / 'regional_suitability_diagnostics.json').write_text(
    json.dumps(diagnostics, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
hubs = agglomerations(proposal, region_grid, suitability)
cities = major_cities(proposal, model, region_grid, suitability, hubs)
medium, _, _ = medium_cities(proposal, model, region_grid, suitability, hubs + cities)
other = cities + medium
settlements, local_supply, supply_example = local_settlements(
    proposal, model, region_grid, suitability, hubs + other)
coasts = refined_coasts(model, hubs + other + settlements)
fine, regions, fine_suitability = detail_model(model, region_grid, coasts)
site_cells = fixed_site_cells(fine, regions, hubs + other + settlements)
update_routes(fine, hubs + other + settlements, site_cells, hubs, cities, medium, settlements, supply_example)
people, cell_area, water_grid, water = population_water(
    fine, regions, fine_suitability, budgets, hubs, other + settlements, settlements, cells=site_cells)
local_access, coverage = detailed_access(fine, regions, site_cells, hubs + cities, medium)
temperature, lowlands, economy = climate_resources(fine, hubs + cities)
columns, rows = fine['width'], fine['height']
elev, depth = fine['elevation'], fine['depth']
passages = [
    {'name': name, 'path': [cell_xy(row*columns + col,columns) for row,col in cells],
     'x': cell_xy(y*columns + x,columns)[0], 'y': cell_xy(y*columns + x,columns)[1],
     'depth': round(level / 10) * 10}
    for name, (cells, (y, x), level) in fine['passages'].items()
]
surface = np.rint(np.where(fine['land'], elev, -depth)).astype('<i2')
assert np.all(surface[fine['land']] > 0) and np.all(surface[~fine['land']] < 0)
parents, annual_flow = fine['parent'], fine['annual_flow']
streams = [
    [*cell_xy(idx,columns), *cell_xy(parents[idx],columns), int(round(fine['dry_high_percent'][idx])),
     int(annual_flow[idx] >= 90), int(round(fine['dry_low_percent'][idx]))]
    for idx in np.flatnonzero((annual_flow >= 33) & (parents >= 0))
]
def coast_contact(point, coasts):
    # The equirectangular planning coordinates are locally scaled in both
    # directions so nearest segments are compared in approximately km.
    latitude = np.arcsin(point[1] / 25 - 1)
    scale = np.array([2*np.pi*np.cos(latitude)/100, 1/(25*np.cos(latitude))])
    forms = [np.column_stack((p, np.roll(p,-1,axis=0))) for p in coasts]
    segments = np.concatenate(forms)
    start, stop = segments[:,:2], segments[:,2:]
    delta = (stop-start)*scale
    offset = (np.array(point)-start)*scale
    lengths = (delta*delta).sum(axis=1)
    fraction = np.zeros_like(lengths)
    np.divide((offset*delta).sum(axis=1),lengths,out=fraction,where=lengths>0)
    fraction = np.clip(fraction,0,1)
    where = np.argmin(((offset-fraction[:,None]*delta)**2).sum(axis=1))
    return (start[where]+fraction[where]*(stop[where]-start[where])).tolist()


coastlines = fine['lands']+fine['islands']
river_ends = []
for idx in fine['exits']:
    if annual_flow[idx] < 33:
        continue
    land_point = cell_xy(idx,columns)
    end = coast_contact(land_point,coastlines)
    river_ends.append([*land_point,*end,int(round(fine['dry_high_percent'][idx])),
                       int(annual_flow[idx]>=90),int(round(fine['dry_low_percent'][idx]))])

mouths = []
for name, point in fine['estuaries'].items():
    row, col = fine['raster_cell'](point)
    idx = row * columns + col
    flow = annual_flow[idx]
    mouths.append({
        'name':name, 'x':point[0], 'y':point[1],
        'shore':coast_contact(point,coastlines),
        'mouthType':'estuary_candidate' if name=='A-В' else 'unclassified',
        'index':round(flow),
        'weak':round(100*fine['dry_low_flow'][idx]/flow),
        'buffered':round(100*fine['dry_high_flow'][idx]/flow),
    })
outlets = [cell_xy(i,columns) for i in fine['large_outlets']]
payload = {
    'planetProfile': {'planets':{'tsremin':PROFILE}, 'earthRadiusKm':CATALOGUE['earthRadiusKm'],
                      'minKmPerPixel':CATALOGUE['minKmPerPixel']},
    'width':columns, 'height':rows, 'surface':pack(surface), 'basins':pack(fine['basin_num']),
    'regions': pack(regions),
    'regionNames': {code: list(region) for code, region in REGIONS.items()},
    'populationBudgets': budgets,
    'agglomerations': hubs,
    'majorCities': cities,
    'mediumCities': medium,
    'smallSettlements': settlements,
    'localSupply': local_supply,
    'supplyExample': supply_example,
    'temperature': pack(temperature),
    'cover': pack(natural_cover(fine, temperature)),
    'food': pack(food_suitability(fine, temperature)),
    'trunkRoutes': trunk_routes(fine, hubs, cities, site_cells),
    'resources': {'lowlands': pack(lowlands), 'anchors': economy},
    'history': historical_geography(fields, hubs + cities, region_grid),
    'density': {'people': pack(people), 'cellAreaKm2': cell_area},
    'basinWater': {**water, 'index': pack(water_grid)},
    'localAccess': {
        'cost': pack(local_access), 'unitKm': COST_UNIT_KM, 'limits': ACCESS_LIMITS,
        'noConnection': NO_CONNECTION, 'coverage': coverage,
    },
    'suitability': {key: pack(grid) for key, grid in fine_suitability.items()},
    'rain':pack(np.rint(100*fine['precipitation']).astype('u1')),
    'lowFlow':pack(np.rint(fine['dry_high_percent']).astype('u1')),
    'weakFlow':pack(np.rint(fine['dry_low_percent']).astype('u1')),
    'lakeClasses':pack(fine['lake_classes']),
    'coasts': [p.tolist() for p in fine['lands'] + fine['islands']],
    'continents': model['labels'], 'ridges': model['ridges'],
    'structures': list(model['field_structures'].values()), 'fields': fields,
    'streams': streams, 'riverEnds':river_ends, 'outlets': outlets, 'mouths': mouths, 'passages': passages,
    'lakes': [{'name': name, 'x': x, 'y': y, 'kind': kind}
              for name, x, y, kind in model['lake_tags']],
}
wiki_source = directory.parents[3] / 'wiki-site'
road_targets = [*payload['trunkRoutes']['roads']]
for crossing in payload['trunkRoutes']['crossings']:
    road_targets.extend(crossing['approaches'])
for city in [*payload['majorCities'], *payload['mediumCities']]:
    road_targets.extend(route for mode in ('primary', 'backup') if (route := city.get(mode)))
example_roads = [{'points': supply_example[key]} for key in ('land', 'arrival')]
road_targets.extend(example_roads)
local_roads = []
for site in settlements:
    if site['access'] == 'land':
        site['localRoad'] = len(local_roads)
        local_roads.append(site.pop('road'))
road_request = {key: payload[key] for key in ('planetProfile', 'width', 'height', 'surface', 'coasts')}
road_request['roads'] = [route['points'] for route in road_targets]
road_request['localRoads'] = local_roads
vectors = subprocess.run(
    ['node', str(wiki_source / 'tsremin-roads.mjs')],
    input=json.dumps(road_request), encoding='utf-8', stdout=subprocess.PIPE, check=True,
)
compiled = json.loads(vectors.stdout)
for route, vector in zip(road_targets, compiled['roads'], strict=True):
    route['vector'] = vector
for key, route in zip(('land', 'arrival'), example_roads, strict=True):
    supply_example[key + 'Vector'] = route['vector']
payload['localRoads'] = {key: compiled[key] for key in ('segments', 'local')}
serialized = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
embedded = base64.b64encode(gzip.compress(serialized, mtime=0)).decode('ascii')
template = (wiki_source / 'tsremin-atlas.template.html').read_text(encoding='utf-8')
scales = (wiki_source / 'atlas-scales.js').read_text(encoding='utf-8')
rivers = (wiki_source / 'atlas-rivers.js').read_text(encoding='utf-8')
assert template.count('__ATLAS_PAYLOAD__') == template.count('__ATLAS_SCALES__') == template.count('__ATLAS_RIVERS__') == 1
template = template.replace('__ATLAS_RIVERS__', rivers)
planet = (wiki_source / 'atlas-planet.js').read_text(encoding='utf-8')
assert template.count('__ATLAS_PLANET__') == 1
template = template.replace('__ATLAS_PLANET__', planet)
geography = (wiki_source / 'atlas-geography.js').read_text(encoding='utf-8')
assert template.count('__ATLAS_GEOGRAPHY__') == 1
template = template.replace('__ATLAS_GEOGRAPHY__', geography)
template = template.replace('__ATLAS_SCALES__', scales)
output = directory / 'tsremin-atlas.html'
output.write_text(template.replace('__ATLAS_PAYLOAD__', embedded), encoding='utf-8')
print(f'{output.name}: {output.stat().st_size:,} bytes')
