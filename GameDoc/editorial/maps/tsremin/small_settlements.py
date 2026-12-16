"""Close the 3290 settlement budget and screen local supply by land, sea, or air."""

from collections import Counter

import numpy as np
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

from major_cities import globe_positions, land_graph, separation, trace
from regional_model import REGIONS

SAMPLE_SETTLEMENT = "МГ-C-С-383"
SEA_LIMIT_KM = 1500
AIR_LIMIT_KM = 1500
PORT_ACCESS_LIMIT = 430
# Limit independently provisioned sites to a small share of each regional class.
SEA_SMALL_LIMIT = (0, 0, 2, 3, 8)
REMOTE_RURAL_LIMIT = (5, 0, 8, 12, 32)


def local_settlements(proposal, model, regions, suitability, senior):
    width = model['width']
    positions = globe_positions(model)
    graph = land_graph(model, positions)
    dry = (model['land'] & (model['lake_classes'] == 0)).ravel()
    coastal = suitability['coastal'].ravel()
    inland = suitability['inland'].ravel()
    thermal = suitability['thermal'].ravel()
    quality = np.maximum.reduce([inland, coastal, thermal])
    flat_regions = regions.ravel()
    rng = np.random.default_rng(3290)
    by_cell = {int(s['y'] * 4) * width + int(s['x'] * 4): s['id'] for s in senior}
    senior_cells = list(by_cell)
    senior_cost = dijkstra(graph, indices=senior_cells, min_only=True)
    ocean = ~model['land']
    ocean_graph = land_graph({
        **model, 'land': ocean, 'lake_classes': np.zeros_like(ocean),
        'elevation': np.zeros_like(model['elevation']),
    }, positions)

    def xy(cell):
        row, col = divmod(int(cell), width)
        return [(col + .5) / 4, (row + .5) / 4]

    # Attach proposed terminals only to immediate sea neighbours. Terminals
    # at the receiving end must already have a plausible dry-land supply leg.
    sea_neighbours = {}
    height = model['height']
    ocean_flat = ocean.ravel()
    for cell in np.flatnonzero(dry & (coastal >= 55)):
        row, col = divmod(int(cell), width)
        adjacent = [r * width + c for r, c in ((row-1,col), (row+1,col), (row,col-1), (row,col+1))
                    if 0 <= r < height and 0 <= c < width and ocean_flat[r * width + c]]
        if adjacent:
            sea_neighbours[int(cell)] = adjacent
    seed_ports = {}
    for port, adjacent in sea_neighbours.items():
        if senior_cost[port] <= PORT_ACCESS_LIMIT and coastal[port] >= 60:
            for sea in adjacent:
                seed_ports.setdefault(sea, int(port))

    sea_cost, sea_previous, sea_source = dijkstra(
        ocean_graph, indices=list(seed_ports), min_only=True, return_predecessors=True)
    ferries = {}
    for site, adjacent in sea_neighbours.items():
        if not np.isfinite(senior_cost[site]):
            sea = min(adjacent, key=lambda cell: sea_cost[cell])
            if sea_cost[sea] <= SEA_LIMIT_KM:
                origin = int(sea_source[sea])
                port = seed_ports[origin]
                path = [site, *trace(sea_previous, origin, sea)[::-1], port]
                distance = separation(np.linalg.norm(np.diff(positions[path], axis=0), axis=1)).sum()
                if distance <= SEA_LIMIT_KM:
                    ferries[site] = (port, distance, path)

    occupied = np.zeros(dry.size, dtype=bool)
    occupied[senior_cells] = True
    settlements = []
    supply_example = None
    cells_by_tier = {}
    for tier in ('small', 'rural'):
        index, category = next((i, item) for i, item in enumerate(proposal['classes'])
                               if item['id'] == tier)
        # Rural sites can connect to small towns on the continuous network.
        feeders = senior_cells + cells_by_tier.get('small', [])
        costs, previous, sources = dijkstra(graph, indices=feeders, min_only=True,
                                             return_predecessors=True)
        picked = []
        for code, (region, _, _) in REGIONS.items():
            budget = proposal['regions'][region]
            count, residents = budget['units'][index], budget['population'][index]
            available = dry & (flat_regions == code) & (quality >= 56) & ~occupied
            sea = [cell for cell in ferries if available[cell] and not np.isfinite(costs[cell])]
            remote_limit = (SEA_SMALL_LIMIT if tier == 'small' else REMOTE_RURAL_LIMIT)[code-1]
            sea = sorted(sea, key=lambda cell: (ferries[cell][1], -int(coastal[cell]), cell))[:remote_limit]
            air = []
            if tier == 'rural' and remote_limit > len(sea):
                has_ferry = np.zeros(dry.size, dtype=bool)
                has_ferry[list(ferries)] = True
                candidates = np.flatnonzero(available & ~np.isfinite(costs) & ~has_ferry
                                            & (inland >= 60))
                tree = cKDTree(positions[senior_cells])
                if candidates.size:
                    chord, near = tree.query(positions[candidates])
                    distance = separation(chord)
                    rank = np.argsort(distance, kind='stable')[:min(4, remote_limit-len(sea))]
                    air = [(int(candidates[i]), senior_cells[near[i]], distance[i])
                           for i in rank if distance[i] <= AIR_LIMIT_KM]

            land = np.flatnonzero(available & np.isfinite(costs))
            weights = ((quality[land] / 100) ** 2 / (1 + costs[land] / 500)) ** 2
            land = rng.choice(land, size=count-len(sea)-len(air), replace=False,
                              p=weights / weights.sum()).tolist()
            selected = land + sea + [cell for cell, _, _ in air]
            assert len(set(selected)) == count and not occupied[selected].any()
            occupied[selected] = True
            air_by_cell = {cell:(target, distance) for cell, target, distance in air}

            # A bounded spread in inhabitants keeps every site within its class.
            step = 1000 if tier == 'small' else 100
            assert residents % step == 0
            weights = rng.uniform(.72, 1.28, count)
            raw = residents // step * weights / weights.sum()
            units = np.floor(raw).astype(int)
            units[np.argsort(units-raw, kind='stable')[:residents//step-units.sum()]] += 1
            assert int(units.sum()) * step == residents

            for number, (cell, amount) in enumerate(zip(selected, units * step), 1):
                assert category['min'] <= amount < category['max']
                prefix = 'МГ' if tier == 'small' else 'П'
                identifier = f'{prefix}-{region}-{number:03}'
                access = 'land'
                port = None
                sailing = None
                if cell in air_by_cell:
                    access = 'air'
                    target, distance = air_by_cell[cell]
                elif cell in ferries and not np.isfinite(costs[cell]):
                    access = 'sea'
                    port, distance, sea_path = ferries[cell]
                    target = int(sources[port])
                    path = trace(previous, target, port)
                    land_distance = separation(np.linalg.norm(np.diff(positions[path], axis=0), axis=1)).sum()
                    sailing = [xy(p) for p in sea_path[::-1]]
                    if identifier == SAMPLE_SETTLEMENT:
                        assert all(ocean_flat[p] for p in sea_path[1:-1])
                        assert dry[path].all()
                        supply_example = {
                            'site': identifier, 'hub': by_cell[target], 'port': xy(port),
                            'land': [xy(p) for p in path],
                            'sea': sailing,
                            'landKm': 10 * round(land_distance / 10),
                            'seaKm': 10 * round(distance / 10),
                            'minSeaDepthM': round(float(min(model['depth'].ravel()[sea_path[1:-1]]))),
                        }
                    distance += land_distance
                else:
                    target = int(sources[cell])
                    path = trace(previous, target, cell)
                    distance = separation(np.linalg.norm(np.diff(positions[path], axis=0), axis=1)).sum()
                x, y = xy(cell)
                settlements.append(dict(id=identifier, tier=tier, region=region, x=x, y=y,
                                        population=int(amount), access=access, hub=by_cell[target],
                                        km=10*round(distance/10), port=xy(port) if port is not None else None))
                if sailing:
                    settlements[-1]['sailing'] = sailing
                by_cell[cell] = identifier
                # A disconnected town is not a continuous road-network feeder.
                if access == 'land':
                    picked.append(cell)
        cells_by_tier[tier] = picked

    diagnostics = {tier: dict(Counter(site['access'] for site in settlements if site['tier'] == tier))
                   for tier in ('small', 'rural')}
    assert supply_example is not None, 'Selected sea example must remain provisioned by sea'
    return settlements, diagnostics, supply_example
