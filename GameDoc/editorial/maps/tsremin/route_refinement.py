"""Route fixed settlements over the same physical grid used by the atlas."""

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

from major_cities import globe_positions, land_graph, separation, trace
from trunk_routes import water_graph


def local_connectors(graph, positions, paths, settlements, cells):
    """Close regional gaps between nearby towns that feed into different roads."""
    towns = [site for site in settlements if site['tier']=='small' and site['access']=='land']
    roots = np.array([cells[site['id']] for site in towns])
    used = {tuple(sorted(edge)) for path in paths for edge in zip(path, path[1:])}
    pairs = cKDTree(positions[roots]).query_pairs(.028, output_type='ndarray')
    if not used or not len(pairs):
        return []
    start, end = np.array(sorted(used)).T
    lengths = np.asarray(graph[start, end]).ravel()
    existing = coo_matrix((np.tile(lengths,2),(np.r_[start,end],np.r_[end,start])),
                          shape=graph.shape).tocsr()
    initial = separation(np.linalg.norm(positions[roots[pairs[:,0]]] - positions[roots[pairs[:,1]]], axis=1))
    rank = np.argsort(initial, kind='stable')
    result, connected = [], set()
    for place in rank:
        i, j = pairs[place]
        if i in connected or j in connected or initial[place]<25:
            continue
        a, b = int(roots[i]), int(roots[j])
        other = dijkstra(existing, indices=a, limit=float(initial[place]*2.05))[b]
        if np.isfinite(other):
            continue
        cost, past = dijkstra(graph, indices=a, limit=float(initial[place]*1.45), return_predecessors=True)
        if not np.isfinite(cost[b]):
            continue
        path = trace(past, a, b)
        edges = {tuple(sorted(edge)) for edge in zip(path, path[1:])}
        if len(edges-used)<max(2, .48*len(edges)):
            continue
        used.update(edges)
        connected.update((i,j))
        result.append((towns[i], towns[j], path))
        if len(result)==96:
            break
    return result


def update_routes(model, sites, cells, hubs, cities, medium, settlements, example):
    positions = globe_positions(model)
    graph = land_graph(model, positions)
    width = model['width']
    dry = (model['land'] & (model['lake_classes'] == 0)).ravel()
    step = width / 100

    def xy(cell):
        row, col = divmod(int(cell), width)
        return [(col+.5)/step, (row+.5)/step]

    def distance(path):
        legs = separation(np.linalg.norm(np.diff(positions[path], axis=0), axis=1))
        return 10 * round(float(legs.sum()) / 10)

    def geometry(path, target):
        assert dry[path].all()
        return {'hub':target, 'km':distance(path), 'points':[xy(cell) for cell in path]}

    def retie(group, centers):
        roots = [cells[s['id']] for s in centers]
        costs, previous = dijkstra(graph, indices=roots, return_predecessors=True)
        index = {s['id']:i for i,s in enumerate(centers)}
        for site in group:
            cell = cells[site['id']]
            base = index[site['primary']['hub']]
            selected = base if np.isfinite(costs[base,cell]) else int(np.argmin(costs[:,cell]))
            assert np.isfinite(costs[selected,cell]), site['id']
            path = trace(previous[selected], roots[selected], cell)[::-1]
            site['primary'] = geometry(path, centers[selected]['id'])
            if 'backup' not in site:
                continue
            # Disable the entire primary corridor on a copy of the network.
            blocked = np.zeros(dry.size, dtype=bool)
            blocked[path[1:]] = True
            spare = graph.copy()
            spare.data[blocked[spare.indices]] = 0
            for node in path[1:]:
                spare.data[spare.indptr[node]:spare.indptr[node+1]] = 0
            spare.eliminate_zeros()
            alternate, predecessors = dijkstra(spare, indices=cell, return_predecessors=True)
            index_other = int(np.argmin(alternate[roots]))
            site['backup'] = geometry(trace(predecessors, cell, roots[index_other]),
                                      centers[index_other]['id']) if np.isfinite(alternate[roots[index_other]]) else None

    retie(cities, hubs)
    retie(medium, hubs+cities)
    by_cell = {cells[s['id']]:s['id'] for s in sites}
    by_id = {site['id']:site for site in sites}
    feeder_paths = []
    # Reconnect fixed land sites to an eligible feeder. Rural sites can
    # transfer through a small town, so rebuild the feeder set by tier.
    for tier in ('small', 'rural'):
        feeder = hubs+cities+medium
        if tier=='rural':
            feeder += [s for s in settlements if s['tier']=='small' and s['access']=='land']
        roots = [cells[s['id']] for s in feeder]
        cost, previous, source = dijkstra(graph, indices=roots, min_only=True, return_predecessors=True)
        for site in settlements:
            if site['tier']!=tier or site['access']!='land':
                continue
            current = cells[site['id']]
            assert np.isfinite(cost[current]), site['id']
            root = int(source[current])
            target = by_cell[root]
            path = trace(previous, root, current)
            feeder_paths.append(path)
            route = geometry(path, target)
            hub = by_id[target]
            route['points'] = [[hub['x'], hub['y']], *route['points'], [site['x'], site['y']]]
            site.update(hub=target, km=route['km'], road=route['points'])

    # Reroute the cross-shore example using separate roads, water and
    # explicit terminal cells. The coastal city and destination stay fixed.
    receiving = cells[example['site']]
    feeding = cells[example['hub']]
    ocean = ~model['land'].ravel()
    depth = model['depth'].ravel()
    rows = model['height']
    port_cost, port_previous = dijkstra(graph, indices=feeding, return_predecessors=True)
    site_cost, site_previous = dijkstra(graph, indices=receiving, return_predecessors=True)

    def approaches(cost):
        ports = {}
        for coast in np.flatnonzero(dry & (cost <= 500)):
            row,col = divmod(int(coast),width)
            for y,x in ((row-1,col),(row+1,col),(row,col-1),(row,col+1)):
                if 0<=y<rows and 0<=x<width and ocean[y*width+x]:
                    water = y*width+x
                    if water not in ports or cost[coast]<cost[ports[water]]:
                        ports[water] = int(coast)
        return ports

    landward, seaward = approaches(port_cost), approaches(site_cost)
    assert landward and seaward, example['site']
    channel = water_graph(model, positions)
    cost, previous, source = dijkstra(channel, indices=list(landward), min_only=True, return_predecessors=True)
    finish = min(seaward, key=lambda cell: cost[cell] + site_cost[seaward[cell]])
    assert np.isfinite(cost[finish])
    origin = int(source[finish])
    port, landing = landward[origin], seaward[finish]
    corridor = trace(previous, origin, finish)
    assert ocean[corridor].all()
    ship = [port,*corridor,landing]
    departures = geometry(trace(port_previous, feeding, port), example['hub'])
    arrival = geometry(trace(site_previous, receiving, landing)[::-1], example['site'])
    example.update(port=xy(port), land=departures['points'], sea=[xy(p) for p in ship],
                   landKm=departures['km'], seaKm=distance(ship),
                   arrival=arrival['points'], arrivalKm=arrival['km'],
                   minSeaDepthM=max(1,round(float(depth[corridor].min()))))
    destination = next(site for site in settlements if site['id']==example['site'])
    destination['port'] = xy(port)
    destination['km'] = example['landKm'] + example['seaKm'] + example['arrivalKm']
    destination['sailing'] = example['sea']
    regional = []
    for start, finish, path in local_connectors(graph, positions, feeder_paths, settlements, cells):
        points = [[start['x'], start['y']], *[xy(cell) for cell in path], [finish['x'], finish['y']]]
        regional.append({'ends':[start['id'], finish['id']], 'km':distance(path), 'points':points})
    return regional
