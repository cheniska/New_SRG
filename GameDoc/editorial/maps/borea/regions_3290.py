"""Generate working political layers and a reproducible regional supply scenario."""
from collections import defaultdict
from itertools import groupby
import json
from pathlib import Path

ROOT = Path(__file__).parent
TARGETS = [0, 100, 250, 140, 230, 160, 60, 60]
NAMES = ['Океан', 'Север', 'Запад материка 6', 'Восток материка 6',
         'Запад материка 7', 'Дерадан', 'Центр и юг материка 7', 'Материк 8']
NON_FIELD_FOOD_MT = [28, 5, 10, 26, 6, 2, 12]
COLORS = ['#35546a', '#8db7ce', '#bb764e', '#81ad78', '#a88fca',
          '#e1b45e', '#bb7986', '#76b4ae']
ADMIN = ['Северная автономия', 'Западная промышленная автономия',
         'Восточная наследственная автономия', 'Автономия западных долин',
         'Дераданский центральный округ', 'Центрально-южная автономия',
         'Южная наследственная автономия']
HISTORY = [
    'Северное государство. Ядро на материке 1 и отдельные земли материков 2–5.',
    'Западное государство материка 6. Рифтовые долины, тепло и промышленность.',
    'Восточное государство материка 6. Низменности, переработка и прибрежные связи.',
    'Западное государство материка 7. Прибрежная дуга и горные долины.',
    'Дераданская диктатура. Северные низменности материка 7 и административное ядро U12.',
    'Государство внутренних предгорий и южных тепловых районов материка 7.',
    'Государство материка 8. Северное ядро и южные добывающие районы.',
]
CONTINUITY = [
    'Единая северная хартия с хозяйственными округами материков 1–5. Местное управление промыслом, складами и коммунальными сетями.',
    'Региональная дирекция. Сохраняет управление местными тепловыми сетями и промышленной инфраструктурой.',
    'Наследственная монархия. Сохраняет региональное управление водопользованием и общинными землями.',
    'Региональная дирекция. Долины сохраняют местное управление водными сетями и ремонтными службами.',
    'Ядро планетарной администрации. Внешняя политика, флот, валюта и санкционирование применения силы остаются у единого правительства.',
    'Автономия с более узкой хартией. Местные службы сохраняются, межрегиональные транзитные узлы действуют по общепланетарным правилам.',
    'Наследственная монархия. Ведёт собственные местные коммунальные службы и договоры на снабжение.',
]


def read(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8'))


def inside(x, y, ring):
    return sum((ay > y) != (by > y) and
               x < ax + (bx - ax) * (y - ay) / (by - ay)
               for (ax, ay), (bx, by) in zip(ring, ring[1:])) % 2 == 1


def decode(layer):
    return [value for value, count in layer['runs'] for _ in range(count)]


def encode(values):
    return [[value, sum(1 for _ in group)] for value, group in groupby(values)]


def western6(lon, lat):
    return lon + 0.18 * (lat + 12)


def western7(lon, lat):
    return lon + 0.28 * (lat + 12)


def south7(lon, lat):
    return lat - 0.12 * (lon - 35)


def population_cut(cells, target, score):
    weighted = defaultdict(int)
    for k, lon, lat in cells:
        weighted[score(lon, lat)] += population[k]
    scores = sorted(weighted)
    total = 0
    best = (abs(target), scores[0])
    for a, b in zip(scores, scores[1:]):
        total += weighted[a]
        candidate = (abs(target - total), (a + b) / 2)
        best = min(best, candidate)
    return best[1]


def region(n, lon, lat, cuts):
    split6, split7, north7 = cuts
    if n <= 5:
        return 1
    if n == 6:
        return 2 if western6(lon, lat) < split6 else 3
    if n == 7:
        if lon >= 8 and south7(lon, lat) < north7:
            return 6
        return 4 if western7(lon, lat) < split7 else 5
    return 7


def main():
    areas = population_data['area_km2_by_latitude_row']
    agriculture = decode(physical['layers']['agriculture'])
    water = decode(physical['layers']['waterResources'])
    rings = {}
    boxes = {}
    for feature in read('continents_draft.geojson')['features']:
        prop = feature['properties']
        if prop['category'] == 'continent':
            n = prop['number']
            ring = feature['geometry']['coordinates'][0]
            rings[n] = ring
            xs, ys = zip(*ring)
            boxes[n] = (min(xs), min(ys), max(xs), max(ys))
    cells = defaultdict(list)
    for k, ag in enumerate(agriculture):
        if not ag:
            if population[k]:
                raise ValueError(f'Population outside land mask at {k}')
            continue
        lon = -180 + (k % W + .5) * 360 / W
        lat = 90 - (k // W + .5) * 180 / H
        for n, (left, bottom, right, top) in boxes.items():
            if left <= lon <= right and bottom <= lat <= top and inside(lon, lat, rings[n]):
                cells[n].append((k, lon, lat))
                break
        else:
            if population[k]:
                raise ValueError(f'Populated cell outside mainland polygons at {k}')
    cut6 = population_cut(cells[6], TARGETS[2] * 1_000_000, western6)
    south_candidates = [(k, lon, lat) for k, lon, lat in cells[7] if lon >= 8]
    cut7_south = population_cut(south_candidates, TARGETS[6] * 1_000_000, south7)
    remainder7 = [(k, lon, lat) for k, lon, lat in cells[7]
                  if lon < 8 or south7(lon, lat) >= cut7_south]
    cut7 = population_cut(remainder7, TARGETS[4] * 1_000_000, western7)
    modern_cuts = (cut6, cut7, cut7_south)
    # Historical frontiers follow the editorial west/east and north/south divides.
    historical_cuts = (-108, 25, -16)
    totals = [dict(residents=0, open_best_km2=0., open_conditional_km2=0.,
                   water_class_residents=[0] * 7) for _ in range(7)]
    historical = [0] * (W * H)
    modern = historical.copy()
    for n, entries in cells.items():
        for k, lon, lat in entries:
            historical[k] = region(n, lon, lat, historical_cuts)
            r = region(n, lon, lat, modern_cuts)
            modern[k] = r
            row = totals[r - 1]
            row['residents'] += population[k]
            row['water_class_residents'][water[k]] += population[k]
            if agriculture[k] in (1, 2):
                key = 'open_best_km2' if agriculture[k] == 1 else 'open_conditional_km2'
                row[key] += areas[k // W]
    if sum(r['residents'] for r in totals) != 1_000_000_000:
        raise ValueError('Regional population must reconcile to one billion')
    for index, row in enumerate(totals, 1):
        p = row['residents']
        if abs(p - TARGETS[index] * 1_000_000) > 2_500_000:
            raise ValueError(f'Region S{index:02} outside spatial budget tolerance')
        row['id'] = f'S{index:02}'
        # Illustrative shares of suitable land put into production under each scenario.
        worked_ha = 100 * (.05 * row['open_best_km2'] + .01 * row['open_conditional_km2'])
        normal = worked_ha * 2.4
        stress = worked_ha * 1.8
        expanded = 180 * (.07 * row['open_best_km2'] + .015 * row['open_conditional_km2'])
        alternate_food = NON_FIELD_FOOD_MT[index - 1] * 1_000_000
        food_need = p * .30
        row.update(open_best_km2=round(row['open_best_km2']),
                   open_conditional_km2=round(row['open_conditional_km2']),
                   effective_open_area_km2=round(worked_ha / 100),
                   water_base_m3_day=round(p * .100),
                   water_stress_m3_day=round(p * .130),
                   water_72h_stress_m3=round(p * .130 * 3),
                   food_need_t_year=round(food_need),
                   open_food_base_t_year=round(normal),
                   open_food_stress_t_year=round(stress),
                   open_food_stress_expanded_t_year=round(expanded),
                   food_outside_open_fields_target_t_year=alternate_food,
                   food_balance_base_t_year=round(normal + alternate_food - food_need),
                   food_balance_stress_t_year=round(stress + alternate_food - food_need),
                   food_balance_stress_expanded_t_year=round(expanded + alternate_food - food_need),
                   food_45d_reserve_t=round(p * .30 * 45 / 365))
    data = {
        'status': 'working_stage1',
        'grid': [W, H],
        'layers': {
            'states2100': {'colors': COLORS, 'labels': [NAMES[0]] + [
                f'S{i:02} · {NAMES[i]}' for i in range(1, 8)], 'runs': encode(historical)},
            'regions3290': {'colors': COLORS, 'labels': [NAMES[0]] + ADMIN,
                            'runs': encode(modern)},
        },
        'summaries': {'states2100': HISTORY, 'regions3290': CONTINUITY},
        'supply_scenario': {
            'domestic_water_l_day': [100, 130], 'food_t_equivalent_person_year': .30,
            'effective_land_shares': [.05, .01], 'expanded_land_shares': [.07, .015],
            'net_yield_t_ha': [2.4, 1.8],
            'regions': totals,
        },
    }
    (ROOT / 'regions_3290.json').write_text(
        json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    for row in totals:
        print(row['id'], row['residents'], row['open_food_base_t_year'],
              row['open_food_stress_t_year'], row['food_need_t_year'],
              row['water_class_residents'])


physical = read('regional_draft.json')
population_data = read('population_grid_3290.json')
W, H = physical['grid']
population = decode(population_data)
if population_data['grid'] != [W, H] or len(population) != W * H:
    raise ValueError('Regional and population grids differ')

if __name__ == '__main__':
    main()
