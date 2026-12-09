"""Planar macroregions and first-pass functional suitability for Tsremin."""

import numpy as np
from scipy.ndimage import distance_transform_edt


REGIONS = {
    1: ('A-В', 'Восточная речная равнина A', '#4b9986'),
    2: ('A-П', 'Западные и южные берега A', '#c19b63'),
    3: ('B-З', 'Западные долины B', '#738ec0'),
    4: ('B-У', 'Плато и восточный уступ B', '#a97eb6'),
    5: ('C-С', 'Бассейны и берега C', '#cf816a'),
}


def regional_layers(model):
    land = model['land']
    mainland = model['masks'][:3]
    x_grid, y_grid = model['X'], model['Y']
    width, height = model['width'], model['height']
    step = width / 100
    outlet = model['outlet']
    outlet_x = (outlet % width + .5) / step
    outlet_y = (outlet // width + .5) / step
    region = np.zeros(land.shape, dtype=np.uint8)
    east_a = (outlet_x >= 24) & (outlet_y >= 19)
    west_b = outlet_x < 50
    region[mainland[0]] = np.where(east_a[mainland[0]], 1, 2)
    region[mainland[1]] = np.where(west_b[mainland[1]], 3, 4)
    region[mainland[2]] = 5
    main_land = np.logical_or.reduce(mainland)
    _, (nearest_y, nearest_x) = distance_transform_edt(~main_land, return_indices=True)
    islands = land & ~main_land
    region[islands] = region[nearest_y[islands], nearest_x[islands]]

    terrain = model['elevation']
    coast = model['coast_distance']
    dy, dx = np.gradient(terrain)
    terrain_access = np.exp(-np.hypot(dx, dy) * (step / 4) / 85)
    low_ground = 1 - np.clip(terrain / 2400, 0, 1)
    dry_flow = model['dry_low_flow'].reshape(land.shape)
    main_water = land & (dry_flow >= 12)
    to_water = distance_transform_edt(~main_water) / step
    nearest_water = np.exp(-to_water / 1.65)
    coast_access = np.exp(-coast / 1.2)
    heat_distance = np.minimum.reduce([
        np.hypot(x_grid - point[0], y_grid - point[1])
        for _, point in model['fields'].values()
    ])
    heat_access = np.exp(-heat_distance / 1.85)

    scores = {
        'inland': (land, .55 * nearest_water + .30 * terrain_access + .15 * low_ground),
        'coastal': (land & (coast <= 2.5),
                    .45 * coast_access + .35 * nearest_water + .20 * terrain_access),
        'thermal': (land & (heat_distance <= 3.75),
                    .50 * heat_access + .30 * nearest_water + .20 * terrain_access),
    }
    rasters = {
        key: np.where(mask, np.maximum(1, np.rint(100 * score)), 0).astype(np.uint8)
        for key, (mask, score) in scores.items()
    }

    assert np.array_equal(region > 0, land)
    assert set(np.unique(region[land])) == set(REGIONS)
    assert region.shape == (height, width)
    for key, (mask, _) in scores.items():
        assert np.array_equal(rasters[key] > 0, mask)
        assert np.all(rasters[key][~land] == 0) and rasters[key].max() <= 100
    assert np.all(rasters['coastal'][coast > 2.5] == 0)
    assert np.all(rasters['thermal'][heat_distance > 3.75] == 0)

    counts = {
        code: {
            'landCells': int((region == code).sum()),
            'landSharePercent': round(100 * (region == code).sum() / land.sum(), 2),
            'scoreAtLeast65': {
                key: int(((region == code) & (raster >= 65)).sum())
                for key, raster in rasters.items()
            },
        }
        for code in REGIONS
    }
    assert sum(entry['landCells'] for entry in counts.values()) == land.sum()
    return region, rasters, counts
