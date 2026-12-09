"""Planar working climate and source-to-economy anchors for the 3290 atlas."""

import numpy as np
from scipy.ndimage import distance_transform_edt

from major_cities import globe_positions, separation


def climate_resources(model, sites):
    land = model['land']
    height = model['elevation']
    sin_latitude = model['Y'] / 25 - 1
    scale = model['width'] / 400
    distance_to_sea = distance_transform_edt(land) / scale
    continentality = np.minimum(distance_to_sea / 28, 1)
    # A weak latitudinal gradient reflects the stated temperate climate.
    # Work in mean annual values. The ocean gets no elevation penalty.
    temperature = (-17 * sin_latitude**2
                   - np.where(land, height * .0045 + 2.0 * continentality, 0))
    temperature += 20 - temperature.mean()
    assert abs(float(temperature.mean()) - 20) < .001

    dy, dx = np.gradient(height)
    lowlands = land & (height <= 120) & (np.hypot(dx, dy) * scale <= 35) & (model['lake_classes'] == 0)
    by_id = {site['id']: site for site in sites}
    anchors = []
    for identifier, kind, description in (
        ('A2', 'food', 'Переработка продуктов восточной равнины и распределение по речной долине.'),
        ('A6', 'materials', 'Кандидат центра обработки биометаллургического сырья у района A-G1.'),
        ('A4', 'exchange', 'Связь хозяйства южной долины и района A-G3 с каботажем.'),
        ('B5', 'materials', 'Материаловедение и переработка у геотермального района B-G1.'),
        ('B4', 'exchange', 'Перевалка с восточного уступа B к Северному проходу.'),
        ('C3', 'food', 'Переработка и вывоз продукции самостоятельного южного бассейна C.'),
        ('C4', 'exchange', 'Сбор продукции коротких восточных водосборов и каботажная связь.'),
    ):
        site = by_id[identifier]
        anchors.append({**{key: site[key] for key in ('id', 'name', 'x', 'y')},
                        'kind': kind, 'description': description})
    return np.rint(temperature * 10).astype('<i2'), lowlands.astype('u1'), anchors


def natural_cover(model, temperature):
    """Classify potential habitat by model climate, terrain, and hot springs."""
    land = model['land']
    height = model['elevation']
    rain = model['precipitation']
    warm_lowland = land & (height <= 650) & (temperature >= 180)
    wet_lowland = land & (height <= 450) & (rain >= 1.10) & (temperature >= 165)
    cover = np.zeros(land.shape, dtype='u1')
    cover[land] = 4
    cover[warm_lowland & (rain >= .85)] = 1
    cover[wet_lowland] = 2
    positions = globe_positions(model)
    for _, point in model['fields'].values():
        row, col = model['raster_cell'](point)
        origin = positions[row * model['width'] + col]
        near = separation(np.linalg.norm(positions - origin, axis=1)).reshape(land.shape) <= 100
        cover[land & near] = 3
    cover[land & (model['lake_classes'] > 0)] = 5
    assert np.array_equal(cover > 0, land)
    assert np.isin(cover, [1, 2])[warm_lowland].mean() > .5
    return cover
