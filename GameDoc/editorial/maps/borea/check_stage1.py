"""Cross-check selected Borea sites and corridors against the exported optical DEM.

Run export_model_grid.cjs, export the wiki, then run this script from any directory.
"""
from array import array
from collections import defaultdict
import gzip
from heapq import heappop, heappush
import json
from math import asin, cos, radians, sin, sqrt
from pathlib import Path

ROOT = Path(__file__).parent
PLANET_RADIUS_KM = 1.3 * 6371
SITES = {'U12': 5, 'U02': 2, 'S0800': 3, 'V008767': 1}
CORRIDORS = [
    ('U12', 'C152'), ('U12', 'U11'), ('U02', 'C108'), ('U02', 'U23'),
    ('S0800', 'U08'), ('S0503', 'U21'), ('U24', 'U07'),
]


def read(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8'))


def cell(lon, lat, w, h):
    return min(h - 1, int((90 - lat) * h / 180)) * w + int((lon + 180) * w / 360)


def km(a, b):
    x, y = map(radians, a)
    u, v = map(radians, b)
    chord = sin((y - v) / 2)**2 + cos(y) * cos(v) * sin((x - u) / 2)**2
    return 2 * PLANET_RADIUS_KM * asin(min(1, sqrt(chord)))


def shortest(graph, start, target):
    queue = [(0., start, [])]
    seen = set()
    while queue:
        distance, node, path = heappop(queue)
        if node in seen:
            continue
        if node == target:
            return distance, path
        seen.add(node)
        for length, neighbor, points in graph[node]:
            if neighbor not in seen:
                heappush(queue, (distance + length, neighbor, path + points))
    raise ValueError(f'No connected route from {start} to {target}')


def main():
    modern = read('regions_3290.json')
    w, h = modern['grid']
    assert sum(r['residents'] for r in modern['supply_scenario']['regions']) == 1_000_000_000
    for layer in modern['layers'].values():
        assert sum(count for _, count in layer['runs']) == w * h
        assert {value for value, _ in layer['runs']} == set(range(8))
    regions = [v for v, count in modern['layers']['regions3290']['runs'] for _ in range(count)]
    with gzip.open(ROOT.parents[3] / 'wiki/borea-3290.json.gz', 'rt', encoding='utf-8') as f:
        model = json.load(f)
    cities = {row[0]: row for row in model['cities']}
    villages = {row[0]: row for row in model['villages']}

    dem = read('model_grid.json')
    dw, dh = dem['W'], dem['H']
    height = array('f')
    height.frombytes((ROOT / 'model_height.bin').read_bytes())
    glaciers = (ROOT / 'model_glacier.bin').read_bytes()
    assert len(glaciers) == len(height) == dw * dh

    def centre(k):
        return ((k % w + .5) * 360 / w - 180, 90 - (k // w + .5) * 180 / h)

    def verify_terrain(points):
        ix = [cell(*point, dw, dh) for point in points]
        elevations = [height[k] for k in ix]
        assert min(elevations) > 0 and not any(glaciers[k] for k in ix)
        grades = []
        for i, (a, b) in enumerate(zip(points, points[1:])):
            distance = km(a, b)
            if distance >= 20:
                grades.append(abs(elevations[i + 1] - elevations[i]) / (10 * distance))
        return round(min(elevations)), round(max(elevations)), round(max(grades, default=0), 2)

    for name, region in SITES.items():
        row = cities.get(name) or villages[name]
        point = row[1:3]
        assert regions[cell(*point, w, h)] == region
        print(name, row[3], verify_terrain([point]))

    graph = defaultdict(list)
    for a, b, _, path in model['cityRoads']:
        left, right = model['cities'][a], model['cities'][b]
        points = [tuple(left[1:3]), *map(centre, path), tuple(right[1:3])]
        distance = sum(km(x, y) for x, y in zip(points, points[1:]))
        graph[left[0]].append((distance, right[0], points))
        graph[right[0]].append((distance, left[0], points[::-1]))
    for left, right in CORRIDORS:
        length, points = shortest(graph, left, right)
        print(left, right, round(length), verify_terrain(points))

    name, lon, lat, _, city_index, length = villages['V008767']
    city = model['cities'][city_index]
    assert city[0] == 'S0503'
    route = dict(model['ruralRoads'])[cell(lon, lat, w, h)]
    print(name, city[0], length, verify_terrain([(lon, lat), *map(centre, route), tuple(city[1:3])]))


if __name__ == '__main__':
    main()
