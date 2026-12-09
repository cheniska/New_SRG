"""Place medium towns and screen dry-land access to the first three tiers."""

from collections import Counter

import numpy as np
from scipy.sparse.csgraph import dijkstra

from major_cities import PROFILE_NAMES, PROFILE_ORDER, globe_positions, land_graph, separation, trace
from regional_model import REGIONS

COST_UNIT_KM = 10
ACCESS_LIMITS = (250, 600)
NO_CONNECTION = 65535


def medium_cities(proposal, model, regions, suitability, hubs):
    tier, category = next((i, item) for i, item in enumerate(proposal['classes'])
                          if item['id'] == 'medium')
    width = model['width']
    positions = globe_positions(model)
    graph = land_graph(model, positions)
    outlets = model['outlet'].ravel()
    dry = (model['land'] & (model['lake_classes'] == 0)).ravel()
    region_grid = regions.ravel()
    scores = {key: values.ravel() for key, values in suitability.items()}
    elevations = model['elevation'].ravel()
    hub_cells = [int(site['y'] * 4) * width + int(site['x'] * 4) for site in hubs]
    old_access, predecessors, closest_hub = dijkstra(
        graph, indices=hub_cells, min_only=True, return_predecessors=True)
    by_cell = dict(zip(hub_cells, hubs))
    eligible = dry & (elevations >= 10) & np.isfinite(old_access)
    clearance = np.full(len(positions), np.inf)
    basin_points = Counter(outlets[cell] for cell in hub_cells)

    def exclude_near(cell):
        np.minimum(clearance, separation(np.linalg.norm(positions - positions[cell], axis=1)),
                   out=clearance)

    def xy(cell):
        row, col = divmod(int(cell), width)
        return [(col + .5) / 4, (row + .5) / 4]

    for cell in hub_cells:
        exclude_near(cell)
    cities, city_cells = [], []
    for code, (region, _, _) in REGIONS.items():
        budget = proposal['regions'][region]
        count, people = budget['units'][tier], budget['population'][tier]
        regional, regional_cells = [], []
        for number in range(1, count + 1):
            order = PROFILE_ORDER[region]
            profile = order[(number - 1) % len(order)]
            available = eligible & (region_grid == code) & (clearance >= 100)
            candidates = np.flatnonzero(available & (scores[profile] >= 60))
            if not candidates.size:
                profile = 'inland'
                candidates = np.flatnonzero(available & (scores[profile] >= 60))
            assert candidates.size, (region, number)
            basin_load = np.array([basin_points[outlets[cell]] for cell in candidates])
            rank = (scores[profile][candidates] + np.minimum(clearance[candidates], 650) / 13
                    - np.minimum(old_access[candidates], 2500) / 260 - 1.4 * np.sqrt(basin_load))
            cell = int(candidates[np.argmax(rank)])
            exclude_near(cell)
            basin_points[outlets[cell]] += 1
            hub_cell = int(closest_hub[cell])
            path = trace(predecessors, hub_cell, cell)[::-1]
            distance = separation(np.linalg.norm(np.diff(positions[path], axis=0), axis=1)).sum()
            x, y = xy(cell)
            regional.append({
                'id': f'Ср-{region}-{number:03}',
                'region': region, 'x': x, 'y': y, 'profile': profile,
                'name': PROFILE_NAMES[profile], 'score': int(scores[profile][cell]),
                'basinOutlet': xy(outlets[cell]),
                'primary': {'hub': by_cell[hub_cell]['id'], 'km': 10 * round(distance / 10),
                            'points': [xy(point) for point in path]},
            })
            regional_cells.append(cell)

        weights = np.array([1 + city['score'] / 100 - min(old_access[cell], 2500) / 10000
                            for city, cell in zip(regional, regional_cells)])
        raw = people // 1000 * weights / weights.sum()
        thousands = np.floor(raw).astype(int)
        order = np.argsort(thousands - raw, kind='stable')
        thousands[order[:people // 1000 - thousands.sum()]] += 1
        for city, residents in zip(regional, thousands * 1000):
            assert category['min'] <= residents < category['max']
            city['population'] = int(residents)
        assert sum(city['population'] for city in regional) == people
        cities.extend(regional)
        city_cells.extend(regional_cells)

    assert len(set(hub_cells + city_cells)) == len(hub_cells) + len(city_cells)
    access = dijkstra(graph, indices=hub_cells + city_cells, min_only=True)
    assert np.all(access <= old_access)
    reachable = np.isfinite(access) & dry
    encoded = np.full(dry.shape, NO_CONNECTION, dtype='<u2')
    encoded[reachable] = np.ceil(access[reachable] / COST_UNIT_KM).astype('<u2')

    def access_counts(mask, values):
        return {
            'dryCells': int(mask.sum()),
            'within250': int(np.count_nonzero(mask & (values <= ACCESS_LIMITS[0]))),
            'within600': int(np.count_nonzero(mask & (values <= ACCESS_LIMITS[1]))),
            'disconnected': int(np.count_nonzero(mask & ~np.isfinite(values))),
        }

    def compare(mask):
        return {'before': access_counts(mask, old_access), 'after': access_counts(mask, access)}

    diagnostics = {
        'planet': compare(dry),
        'regions': {region: compare(dry & (region_grid == code))
                    for code, (region, _, _) in REGIONS.items()},
    }
    return cities, encoded, diagnostics
