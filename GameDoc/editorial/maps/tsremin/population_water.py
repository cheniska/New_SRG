"""Model coarse population density, household withdrawals and port dependence."""

from collections import defaultdict

import numpy as np
from scipy.spatial import cKDTree

from major_cities import RADIUS_KM, globe_positions, separation
from regional_model import REGIONS

HOUSEHOLD_LITRES_PER_PERSON_DAY = 120
OUTAGE_DAYS = 3
EARTH_DAYS_PER_TSREMIN_YEAR = (152 + 1 / 6) * 30 / 24


def population_water(model, regions, suitability, budgets, agglomerations, other_sites, local_sites, cells=None):
    site_cells = cells
    width, height = model['width'], model['height']
    step = width / 100
    area = 4 * np.pi * RADIUS_KM**2 / (width * height)
    positions = globe_positions(model)
    region = regions.ravel()
    dry = (model['land'] & (model['lake_classes'] == 0)).ravel()
    outlets = model['outlet'].ravel()
    suitability = np.maximum.reduce(list(suitability.values())).ravel()
    people = np.zeros(width * height, dtype='<u4')
    tree = cKDTree(positions)

    def xy(cell):
        row, col = divmod(int(cell), width)
        return [(col + .5) / step, (row + .5) / step]

    def index(site):
        return site_cells[site['id']] if site_cells is not None else (
            int(site['y'] * step) * width + int(site['x'] * step))

    other_cells = {index(site) for site in other_sites}
    agglomeration_cells = {index(site) for site in agglomerations}
    occupied = agglomeration_cells | other_cells
    assert len(occupied) == len(agglomerations) + len(other_sites)
    for site in other_sites:
        cell = index(site)
        assert dry[cell]
        people[cell] = site['population']

    for site in agglomerations:
        center = index(site)
        # Approximate the wider urban area within the same region and basin.
        # Other settlement centers remain separate budget entries.
        radius = 200 + 14 * np.sqrt(site['population'] / 1e6)
        nearby = sorted(tree.query_ball_point(positions[center], 2 * np.sin(radius / (2 * RADIUS_KM))))
        cells = np.array([cell for cell in nearby if dry[cell] and region[cell] == region[center]
                          and outlets[cell] == outlets[center]
                          and (cell == center or cell not in occupied)])
        assert center in cells
        distance = separation(np.linalg.norm(positions[cells] - positions[center], axis=1))
        weights = np.exp(-3 * (distance / radius)**2) * np.maximum(.25, suitability[cells] / 100)
        raw = site['population'] * weights / weights.sum()
        residents = np.floor(raw).astype(int)
        order = np.argsort(residents-raw, kind='stable')
        residents[order[:site['population']-residents.sum()]] += 1
        assert residents.sum() == site['population']
        people[cells] += residents.astype('<u4')

    assert not people[~dry].any()
    assert int(people.sum()) == 1_500_000_000
    for code, (name, _, _) in REGIONS.items():
        assert int(people[region == code].sum()) == budgets[name]['people']

    on_land = model['land'].ravel()
    coast_cells, inverse, catchment_cells = np.unique(
        outlets[on_land], return_inverse=True, return_counts=True)
    by_basin = np.zeros(len(coast_cells), dtype=np.int64)
    np.add.at(by_basin, inverse, people[on_land])
    assert np.all(coast_cells >= 0) and len(coast_cells) < 65535
    assert int(by_basin.sum()) == int(people.sum())
    basin_grid = np.zeros(people.shape, dtype='<u2')
    basin_grid[on_land] = inverse + 1
    ledgers = [None]
    mouths = {int(y * step) * width + int(x * step): name
              for name, (x, y) in model['estuaries'].items()}
    daily = HOUSEHOLD_LITRES_PER_PERSON_DAY
    for coast, cells, residents in zip(coast_cells, catchment_cells, by_basin):
        gross_ml = int(residents) * daily / 1e6
        annual_flow = model['annual_flow'][coast]
        ledgers.append({
            'name': mouths.get(int(coast)), 'outlet': xy(coast), 'people': int(residents),
            'areaKm2': round(cells * area),
            'dailyMl': round(gross_ml, 3),
            'requiredMmYear': round(gross_ml * EARTH_DAYS_PER_TSREMIN_YEAR / (cells * area), 3),
            'dryLowPercent': round(100 * model['dry_low_flow'][coast] / annual_flow),
            'dryHighPercent': round(100 * model['dry_high_flow'][coast] / annual_flow),
            'outageMl': round(gross_ml * OUTAGE_DAYS, 3),
        })

    ports = defaultdict(list)
    for site in local_sites:
        if site['access'] == 'sea':
            ports[tuple(site['port'])].append(site)
    port_outages = [{
        'port': point, 'people': sum(site['population'] for site in sites),
        'sites': [site['id'] for site in sites],
    } for point, sites in ports.items()]
    port_outages.sort(key=lambda port: (-port['people'], port['port']))

    return people, area, basin_grid, {
        'litresPerPersonDay': daily, 'outageDays': OUTAGE_DAYS,
        'dayHours': 24, 'daysPerLocalYear': EARTH_DAYS_PER_TSREMIN_YEAR, 'basins': ledgers,
        'portOutages': port_outages,
    }
