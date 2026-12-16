"""Recompute atlas themes at 800 × 400 while retaining the settlement register."""

import numpy as np
from matplotlib.path import Path
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

from major_cities import globe_positions, land_graph
from medium_cities import ACCESS_LIMITS, COST_UNIT_KM, NO_CONNECTION
from regional_model import REGIONS, regional_layers
from planet_profile import PROFILE


def detail_model(base, base_regions, coasts=None, width=800):
    height = width // 2
    step = width / 100
    x, y = np.meshgrid((np.arange(width) + .5) / step, (np.arange(height) + .5) / step)
    points = np.column_stack((x.ravel(), y.ravel()))
    lands, islands = coasts or (base['lands'], base['islands'])
    masks = [Path(np.vstack((p, p[0]))).contains_points(points).reshape(x.shape)
             for p in lands + islands]
    land = np.logical_or.reduce(masks)
    assert sum(mask.sum() for mask in masks) == land.sum()
    surface = PROFILE['surface']
    assert abs(land.mean()-surface['landFraction']) < .0012
    uv = [y * base['height'] / 50 - .5, x * base['width'] / 100 - .5]
    coarse_land = base['land']
    nearest = distance_transform_edt(~coarse_land, return_distances=False, return_indices=True)

    def category(values):
        inland = values[tuple(nearest)]
        return np.where(land, map_coordinates(inland, uv, order=0, mode='nearest'), 0)

    def interpolate(values, mask):
        weighted = map_coordinates(values * mask, uv, order=1, mode='nearest')
        weight = map_coordinates(mask.astype(float), uv, order=1, mode='nearest')
        return np.divide(weighted, weight, out=np.zeros_like(weighted), where=weight > 0)

    coast = distance_transform_edt(land) / step
    fine_taper = np.minimum(coast / 4.5, 1) ** .7
    base_taper = np.minimum(base['coast_distance'] / 4.5, 1) ** .7
    inland = np.divide(base['elevation'], base_taper, out=np.zeros_like(base_taper),
                       where=coarse_land)
    elev = np.where(land, np.maximum(1, interpolate(inland, coarse_land) * fine_taper), 0)
    sea = ~land
    tiled_sea = np.tile(sea, (1, 3))
    sea_distance, nearest_shore = distance_transform_edt(tiled_sea, return_indices=True)
    coast_rows = nearest_shore[0, :, width:2*width]
    coast_cols = nearest_shore[1, :, width:2*width] % width
    sea_distance = sea_distance[:, width:2*width] / step
    # The adjacent elevation field gives a broad shelf near lowlands and
    # a shorter shelf alongside the steeper face of an old massif.
    inland_relief = gaussian_filter(elev, sigma=(step, step), mode=('nearest', 'wrap'))
    shelf_width = 12 * np.clip(1.14-inland_relief[coast_rows, coast_cols]/1600, .76, 1.14)
    shelf_width = gaussian_filter(shelf_width, sigma=(step/2, step/2), mode=('nearest', 'wrap'))
    shape = np.clip(sea_distance / shelf_width, 0, 1.8)**1.35
    depth_limit = surface['oceanMaximumDepthM']
    depth_mean = surface['oceanMeanDepthM']
    lo, hi = 0., 1.5*depth_limit
    for _ in range(32):
        scale = (lo + hi) / 2
        if np.minimum(depth_limit, scale * shape[sea]).mean() < depth_mean:
            lo = scale
        else:
            hi = scale
    depth = np.where(sea, np.minimum(depth_limit, ((lo + hi) / 2) * shape), 0)
    assert abs(depth[sea].mean() - depth_mean) < .01
    parent, outlet, runoff, exits, order, filled = base['route_drainage'](elev, land)
    uplift = np.clip(elev / 2000, 0, 1)
    maritime = np.exp(-coast / 4.5)
    rain = (.72 + .48*maritime + .36*uplift) * (1 - .15*np.abs(2*y/50-1)**2)
    # Illustrative easterly (low latitude) and westerly (temperate)
    # circulation. The uplift term samples both sides of the smoothed relief.
    lee = max(1, round(.7*step))
    wind = np.tanh((np.abs(2*y/50-1)-.50)/.13)
    exposure = wind * (np.roll(inland_relief,-lee,axis=1)-np.roll(inland_relief,lee,axis=1))
    rain *= 1 + .14*np.tanh(exposure/300)
    rain /= rain[land].mean()
    rain[sea] = 0
    slope = np.hypot(*np.gradient(elev)) * (width / base['width'])
    shallow = .16 + .22*np.exp(-slope/78)
    surplus = rain*(1-np.clip(.55 + .16*(1-maritime) - .20*uplift, .35, .72))
    quick = surplus*(1-shallow)
    delayed = surplus*shallow
    dry_quick = .22 + .18*maritime + .08*uplift

    def accumulate(source):
        # Flow indices retain the old area unit so thresholds stay comparable.
        result = source.ravel().copy() * (base['width'] / width)**2
        for index in reversed(order):
            downstream = parent[index]
            if downstream >= 0:
                result[downstream] += result[index]
        assert np.isclose(result[exits].sum(), source.sum()*(base['width'] / width)**2)
        return result

    annual = accumulate(surplus)
    dry_low = accumulate(quick*dry_quick + delayed*.32)
    dry_high = accumulate(quick*dry_quick + delayed*.82)
    dry_pct = np.divide(100*dry_high, annual, out=np.zeros_like(annual), where=annual>0)
    weak_pct = np.divide(100*dry_low, annual, out=np.zeros_like(annual), where=annual>0)
    assert np.all(dry_low <= dry_high) and np.all(dry_high <= annual)
    lakes = category(base['lake_classes']).astype('u1')
    regions = category(base_regions).astype('u1')
    assert np.array_equal(regions > 0, land)
    largest = exits[np.lexsort((-exits, runoff[exits]))[-15:]]
    lookup = np.zeros(land.size, dtype='u1')
    lookup[largest] = np.arange(1, 16)

    fine_mouths = {}
    deltas = np.column_stack((x.ravel()[exits],y.ravel()[exits]))
    tree = cKDTree(deltas)
    for name, point in base['estuaries'].items():
        _, nearby = tree.query(point, k=8)
        winners = exits[nearby]
        k = winners[np.argmax(annual[winners])]
        fine_mouths[name] = (x.flat[k], y.flat[k])

    detailed = {**base, 'metric_road_cost':True, 'width':width, 'height':height, 'X':x, 'Y':y,
                'lands':lands, 'islands':islands, 'masks':masks, 'land':land, 'elevation':elev, 'depth':depth,
                'coast_distance':coast, 'precipitation':rain, 'parent':parent,
                'outlet':outlet, 'exits':exits, 'annual_flow':annual, 'dry_low_flow':dry_low,
                'dry_high_flow':dry_high, 'dry_high_percent':dry_pct, 'dry_low_percent':weak_pct,
                'lake_classes':lakes, 'large_outlets':largest,
                'basin_num':np.where(land, lookup[outlet], 0), 'estuaries':fine_mouths,
                'raster_cell':lambda point:(int(point[1]*step),int(point[0]*step))}
    detailed['passages'] = {
        name:base['exchange_passage'](*spec, grid=detailed)
        for name,spec in base['passage_specs'].items()
    }
    _, suitability, _ = regional_layers(detailed)
    return detailed, regions, suitability


def fixed_site_cells(model, regions, sites):
    """Anchor accounting cells to the existing coordinates and macroregions."""
    points = np.column_stack((model['X'].ravel(), model['Y'].ravel()))
    dry = model['land'] & (model['lake_classes'] == 0)
    cells = {}
    taken = set()
    for code, (region, _, _) in REGIONS.items():
        valid = np.flatnonzero(dry & (regions == code))
        tree = cKDTree(points[valid])
        for site in sites:
            if site['region'] != region:
                continue
            distances, indices = tree.query([site['x'], site['y']], k=12)
            candidates = [(dist, int(valid[i])) for dist,i in zip(distances,indices)
                          if valid[i] not in taken]
            distance, cell = min(candidates)
            # Original site coordinates and routes stay fixed; check that
            # detailed accounting remains in the immediate neighborhood.
            assert distance <= .375, (site['id'], distance)
            taken.add(cell)
            cells[site['id']] = cell
    assert len(cells) == len(sites)
    return cells


def detailed_access(model, regions, cells, primary, medium):
    graph = land_graph(model, globe_positions(model))
    roots = [cells[site['id']] for site in primary]
    before = dijkstra(graph, indices=roots, min_only=True)
    after = dijkstra(graph, indices=roots + [cells[site['id']] for site in medium], min_only=True)
    dry = (model['land'] & (model['lake_classes'] == 0)).ravel()
    encoded = np.full(dry.shape, NO_CONNECTION, dtype='<u2')
    reachable = dry & np.isfinite(after)
    encoded[reachable] = np.ceil(after[reachable] / COST_UNIT_KM).astype('<u2')

    def report(mask, values):
        return {'dryCells':int(mask.sum()),
                'within250':int((mask & (values <= ACCESS_LIMITS[0])).sum()),
                'within600':int((mask & (values <= ACCESS_LIMITS[1])).sum()),
                'disconnected':int((mask & ~np.isfinite(values)).sum())}

    def compare(mask):
        return {'before':report(mask, before), 'after':report(mask, after)}

    return encoded, {'planet':compare(dry), 'regions':{
        region:compare(dry & (regions.ravel() == code))
        for code, (region, _, _) in REGIONS.items()
    }}
