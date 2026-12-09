"""Screen potential food-producing habitat using the common physical grid."""

import numpy as np
from scipy.spatial import cKDTree

from major_cities import globe_positions, separation


def food_suitability(model, temperature):
    """Distinguish coastal hydrophytes from historic culture sites on land."""
    land = model['land']
    wet = model['lake_classes'] != 0
    dry = land & ~wet
    depth = model['depth']
    temp = temperature / 10
    positions = globe_positions(model)
    hot = [np.ravel_multi_index(model['raster_cell'](point), land.shape)
           for _, point in model['fields'].values()]
    chord, _ = cKDTree(positions[hot]).query(positions)
    field_distance = separation(chord).reshape(land.shape)

    # Depth stands in for access to light. No salinity, nutrients, or yield
    # are inferred from the depth screen.
    shallow = ~land & (depth >= 2) & (depth <= 80) & (temp >= 14)
    preferred = shallow & (depth <= 35) & (temp >= 18)
    dry_grade = model['dry_high_percent'].reshape(land.shape)
    river = model['annual_flow'].reshape(land.shape)
    near_water = dry & (dry_grade >= 35) & (river >= 8)
    chord, _ = cKDTree(positions[near_water.ravel()]).query(positions)
    water_distance = separation(chord).reshape(land.shape)
    dy, dx = np.gradient(model['elevation'])
    regular = dry & (np.hypot(dx, dy) * (model['width'] / 400) <= 65) & (temp >= 16) & (model['precipitation'] >= .85)
    historic = dry & (field_distance <= 150) & (water_distance <= 225)

    result = np.zeros(land.shape, dtype='u1')
    result[dry] = 3
    result[shallow] = 1
    result[preferred] = 2
    result[regular] = 4
    result[historic] = 5
    result[wet] = 6
    assert np.all(land[np.isin(result, [3, 4, 5, 6])])
    assert np.all(~land[np.isin(result, [1, 2])])
    assert set(np.unique(result)) == set(range(7)), np.bincount(result.ravel())
    return result
