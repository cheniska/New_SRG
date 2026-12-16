"""Screen connections between the metropolitan centers and two sea passages."""

import numpy as np
from scipy.sparse.csgraph import dijkstra, minimum_spanning_tree, shortest_path

from major_cities import globe_positions, land_graph, separation, trace


def water_graph(model, positions):
    land = model['land']
    # The wet graph is limited to neighboring water cells. A shallow-water
    # penalty prefers deeper approaches without assuming a vessel draft.
    ocean = ~land
    depth = model['depth'].ravel()
    wet = land_graph({**model, 'land': ocean, 'lake_classes': np.zeros_like(land),
                      'elevation': np.zeros_like(model['elevation'])}, positions)
    starts = np.repeat(np.arange(wet.shape[0]), np.diff(wet.indptr))
    edge_depth = np.minimum(depth[starts], depth[wet.indices])
    wet.data *= 1 + 35 / np.maximum(5, edge_depth)

    return wet


def trunk_routes(model, hubs, cities, site_cells):
    positions = globe_positions(model)
    width = model['width']
    sites = hubs + [next(site for site in cities if site['id'] == 'B4')]
    names = [site['id'] for site in sites]
    terminals = [site_cells[site['id']] for site in sites]
    land = model['land']
    dry = land & (model['lake_classes'] == 0)
    land_network = land_graph(model, positions)
    costs, previous = dijkstra(land_network, indices=terminals, return_predecessors=True)
    costs_at_nodes = costs[:, terminals]
    marked_roads = {tuple(sorted((names[i], names[j])))
                    for i, j in zip(*minimum_spanning_tree(
                        np.where(np.isfinite(costs_at_nodes), costs_at_nodes, 0)
                    ).nonzero())}
    marked_roads.update(tuple(sorted(pair)) for pair in (
        ('A1', 'A2'), ('A2', 'A8'), ('A8', 'A3'), ('A2', 'A6'),
        ('B1', 'B4'), ('C1', 'C2'),
    ))
    # Keep the continental backbone and close useful loops where it otherwise
    # forces long detours. A second name for the same corridor adds no route.
    endpoints = {name: i for i, name in enumerate(names)}
    used = set()

    def segments(path):
        return {tuple(sorted(edge)) for edge in zip(path, path[1:])}

    network = np.zeros_like(costs_at_nodes)
    for first, last in marked_roads:
        i, j = endpoints[first], endpoints[last]
        network[i,j] = network[j,i] = costs_at_nodes[i,j]
        used.update(segments(trace(previous[i], terminals[i], terminals[j])))
    limits = separation(np.linalg.norm(positions[terminals, None] - positions[terminals], axis=2))
    for _ in range(len(sites)//2):
        current = shortest_path(network, directed=False)
        candidates = []
        for i in range(len(sites)):
            for j in range(i+1, len(sites)):
                direct = costs_at_nodes[i,j]
                if network[i,j] or not np.isfinite(direct) or limits[i,j] > 2600:
                    continue
                saving = current[i,j] - direct
                if saving < max(85, .18*direct):
                    continue
                path = trace(previous[i], terminals[i], terminals[j])
                cells = segments(path)
                if len(cells-used) < max(2, .22*len(cells)):
                    continue
                population = min(sites[i]['population'], sites[j]['population'])
                candidates.append((saving*np.sqrt(population)/direct, i, j, cells))
        if not candidates:
            break
        _, i, j, cells = max(candidates, key=lambda candidate: candidate[:3])
        network[i,j] = network[j,i] = costs_at_nodes[i,j]
        marked_roads.add(tuple(sorted((names[i], names[j]))))
        used.update(cells)

    def xy(cell):
        row, col = divmod(int(cell), width)
        return [(col + .5) / (width / 100), (row + .5) / (width / 100)]

    def distance(path):
        legs = separation(np.linalg.norm(np.diff(positions[path], axis=0), axis=1))
        return 10 * round(float(legs.sum()) / 10)

    roads = []
    for first, last in sorted(marked_roads):
        i, j = names.index(first), names.index(last)
        assert np.isfinite(costs_at_nodes[i, j]), (first, last)
        path = trace(previous[i], terminals[i], terminals[j])
        assert dry.ravel()[path].all()
        roads.append({'ends': [first, last], 'km': distance(path), 'points': [xy(cell) for cell in path]})

    ocean = ~land
    depth = model['depth'].ravel()
    wet = water_graph(model, positions)

    def approach(name, sea_costs, sea_previous, gate):
        i = names.index(name)
        shores = np.flatnonzero(dry.ravel() & (costs[i] <= 900))
        options = []
        for coast in shores:
            row, col = divmod(int(coast), width)
            for y, x in ((row - 1, col), (row + 1, col), (row, col - 1), (row, col + 1)):
                if 0 <= y < model['height'] and 0 <= x < width:
                    cell = y * width + x
                    if np.isfinite(sea_costs[cell]) and ocean.ravel()[cell]:
                        shore_gap = separation(np.linalg.norm(positions[coast] - positions[cell]))
                        score = 4 * costs[i, coast] + shore_gap + sea_costs[cell]
                        options.append((score, int(coast), cell))
        assert options, name
        _, coast, water = min(options)
        leg = trace(previous[i], terminals[i], coast)
        return leg, [coast, *trace(sea_previous, gate, water)[::-1]]

    crossings = []
    for first, last, passage in (('A3', 'B1', 'Море A–B'), ('B4', 'C1', 'Северный проход')):
        _, (row, col), _ = model['passages'][passage]
        gate = row * width + col
        sea_costs, sea_previous = dijkstra(wet, indices=gate, return_predecessors=True)
        left_land, left_sea = approach(first, sea_costs, sea_previous, gate)
        right_land, right_sea = approach(last, sea_costs, sea_previous, gate)
        sea = left_sea + right_sea[-2::-1]
        assert dry.ravel()[left_land + right_land].all()
        assert ocean.ravel()[sea[1:-1]].all()
        assert len(set(sea)) == len(sea), passage
        crossings.append({
            'ends': [first, last], 'passage': passage, 'km': distance(sea),
            'minCellDepth': max(1, round(float(depth[sea[1:-1]].min()))),
            'points': [xy(cell) for cell in sea],
            'approaches': [{'km': distance(leg), 'points': [xy(cell) for cell in leg]}
                           for leg in (left_land, right_land)],
        })

    connected = {names[0]}
    links = roads + crossings
    while True:
        reached = connected | {node for link in links if connected.intersection(link['ends'])
                               for node in link['ends']}
        if reached == connected:
            break
        connected = reached
    assert connected == set(names)
    return {'roads': roads, 'crossings': crossings, 'ports': sorted({node for route in crossings
             for node in route['ends']})}
