"""Place the major cities and screen overland corridors on the physical grid."""

from collections import Counter

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

from planet_profile import RADIUS_KM
from regional_model import REGIONS

PROFILE_NAMES = {
    'inland': 'Речной и внутренний город',
    'coastal': 'Прибрежный город',
    'thermal': 'Геотермальный производственный город',
}
PROFILE_ORDER = {
    'A-В': ('inland', 'coastal', 'inland', 'thermal'),
    'A-П': ('coastal', 'inland', 'coastal'),
    'B-З': ('inland', 'coastal', 'inland', 'thermal'),
    'B-У': ('inland', 'inland', 'coastal'),
    'C-С': ('coastal', 'inland', 'inland', 'thermal'),
}


def globe_positions(model):
    lat = np.arcsin(model['Y'].ravel() / 25 - 1)
    lon = (model['X'].ravel() / 100 - .5) * 2 * np.pi
    return np.column_stack((np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)))


def separation(chord):
    return 2 * RADIUS_KM * np.arcsin(np.minimum(1, chord / 2))


def land_graph(model, positions):
    passable = model['land'] & (model['lake_classes'] == 0)
    width = model['width']
    elevation = model['elevation'].ravel()
    ids = np.arange(passable.size).reshape(passable.shape)
    pairs = []
    for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
        other = np.roll(passable, (-dr, -dc), axis=(0, 1))
        allowed = passable & other
        if dr and dc:
            # At diagonal corners both adjoining cells must allow dry passage.
            allowed &= np.roll(passable, -dr, axis=0) & np.roll(passable, -dc, axis=1)
        if dr:
            allowed[-1:] = False
        if dc == 1:
            allowed[:, -1:] = False
        if dc == -1:
            allowed[:, :1] = False
        pairs.append((ids[allowed], ids[allowed] + dr * width + dc))
    start, end = (np.concatenate(columns) for columns in zip(*pairs))
    distance = separation(np.linalg.norm(positions[start] - positions[end], axis=1))
    difference = np.abs(elevation[start] - elevation[end])
    if model.get('metric_road_cost'):
        grade = difference / (1000 * distance)
        cost = distance * (1 + grade/.035 + (grade/.10)**2)
    else:
        # Keep the original coarse placement calculation and settlement IDs.
        cost = distance * (1 + difference * (width / 400) / 180)
    return coo_matrix((np.tile(cost, 2), (np.r_[start, end], np.r_[end, start])),
                      shape=(passable.size, passable.size)).tocsr()


def trace(previous, start, end):
    cells = [int(end)]
    while cells[-1] != start:
        cells.append(int(previous[cells[-1]]))
        assert cells[-1] >= 0
    return cells[::-1]


def major_cities(proposal, model, regions, suitability, hubs):
    class_index, category = next((i, item) for i, item in enumerate(proposal['classes'])
                                 if item['id'] == 'major')
    width = model['width']
    positions = globe_positions(model)
    graph = land_graph(model, positions)
    outlets = model['outlet'].ravel()
    flat_regions = regions.ravel()
    scores = {key: values.ravel() for key, values in suitability.items()}
    elevations = model['elevation'].ravel()
    lake_classes = model['lake_classes'].ravel()
    hub_cells = np.array([int(site['y'] * 4) * width + int(site['x'] * 4) for site in hubs])
    hub_costs, predecessors = dijkstra(graph, indices=hub_cells, return_predecessors=True)
    closest_hubs = np.argmin(hub_costs, axis=0)
    closest_costs = hub_costs.min(axis=0)
    eligible = (lake_classes == 0) & (elevations >= 10) & np.isfinite(closest_costs)
    clearance = np.full(len(positions), np.inf)
    for cell in hub_cells:
        clearance = np.minimum(clearance, separation(np.linalg.norm(positions - positions[cell], axis=1)))
    cities = []
    basin_counts = Counter(outlets[cell] for cell in hub_cells)

    def xy(cell):
        row, col = divmod(int(cell), width)
        return [(col + .5) / 4, (row + .5) / 4]

    # Reserve the named port before placing any other cities.
    b4 = 141 * width + 243
    assert flat_regions[b4] == 4 and eligible[b4] and scores['inland'][b4] >= 65
    clearance = np.minimum(clearance, separation(np.linalg.norm(positions - positions[b4], axis=1)))

    for code, (region, _, _) in REGIONS.items():
        budget = proposal['regions'][region]
        count, people = budget['units'][class_index], budget['population'][class_index]
        regional = []
        for number in range(1, count + 1):
            port = region == 'B-У' and number == 1
            if port:
                profile, cell = 'inland', b4
            else:
                order = PROFILE_ORDER[region]
                profile = order[(number - 1) % len(order)]
                candidates = np.flatnonzero(eligible & (flat_regions == code) & (clearance >= 180)
                                           & (scores[profile] >= 65))
                if not candidates.size:
                    profile = 'inland'
                    candidates = np.flatnonzero(eligible & (flat_regions == code) & (clearance >= 180)
                                               & (scores[profile] >= 65))
                assert candidates.size, (region, number, profile)
                balance = np.array([basin_counts[outlets[c]] for c in candidates])
                rank = (scores[profile][candidates] + np.minimum(clearance[candidates], 650) / 48
                        - np.minimum(closest_costs[candidates], 3500) / 160 - 5 * balance)
                cell = int(candidates[np.argmax(rank)])
            clearance = np.minimum(clearance, separation(np.linalg.norm(positions - positions[cell], axis=1)))
            basin_counts[outlets[cell]] += 1
            hub = int(closest_hubs[cell])
            primary = trace(predecessors[hub], hub_cells[hub], cell)[::-1]
            x, y = xy(cell)
            regional.append({
                'id': 'B4' if port else f'{region}-{number:02}',
                'region': region, 'x': x, 'y': y, 'profile': profile,
                'name': 'Перевалка Северного прохода' if port else PROFILE_NAMES[profile],
                'height': round(elevations[cell]), 'score': int(scores[profile][cell]),
                'basinOutlet': xy(outlets[cell]),
                'cell': cell, 'hub': hub, 'primary': primary,
            })
        # Allocate in whole thousands, with a modest spread by placement score and access.
        weights = np.array([1 + city['score'] / 100 - min(closest_costs[city['cell']], 2500) / 10000
                            for city in regional])
        raw = people // 1000 * weights / weights.sum()
        thousands = np.floor(raw).astype(int)
        order = np.argsort(thousands - raw, kind='stable')
        thousands[order[:people // 1000 - thousands.sum()]] += 1
        for city, residents in zip(regional, thousands * 1000):
            assert category['min'] <= residents < category['max']
            city['population'] = int(residents)
        assert sum(city['population'] for city in regional) == people
        cities.extend(regional)

    def route(hub, path):
        length = separation(np.linalg.norm(np.diff(positions[path], axis=0), axis=1)).sum()
        return {'hub': hubs[hub]['id'], 'km': 10 * round(length / 10),
                'points': [xy(cell) for cell in path]}

    for city in cities:
        primary = city.pop('primary')
        hub, cell = city.pop('hub'), city.pop('cell')
        city['primary'] = route(hub, primary)
        # Close the entire primary corridor between the city and the hub.
        # The backup must leave via a different raster edge and reach another hub.
        excluded = set(primary[1:])
        backup_graph = graph.copy()
        for blocked in excluded:
            backup_graph.data[backup_graph.indptr[blocked]:backup_graph.indptr[blocked + 1]] = 0
        backup_graph.data[np.isin(backup_graph.indices, list(excluded))] = 0
        backup_graph.eliminate_zeros()
        costs, previous = dijkstra(backup_graph, indices=cell, return_predecessors=True)
        other = int(np.argmin(costs[hub_cells]))
        path = trace(previous, cell, int(hub_cells[other])) if np.isfinite(costs[hub_cells[other]]) else []
        assert not excluded.intersection(path)
        city['backup'] = route(other, path) if path else None
    return cities
