"""Render the Tsremin relief, drainage and first depth scenarios.
Run with Python, NumPy, SciPy and Matplotlib. The map uses schematic
equal-area coordinates and provisional height and runoff inputs.
"""

from heapq import heappop, heappush
from pathlib import Path as FilePath

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.path import Path
from matplotlib.patches import Polygon
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label as label_regions

lands = [
[(4,14),(7,10),(12,11),(16,7),(21,10),(24,9),(28,13),(31,16),(29,21),(32,24),(27,27),(25,31),(28,36),(24,40),(20,44),(15,42),(11,45),(8,40),(4,39),(3,34),(5,30),(2,25),(4,21)],
[(36,23),(38,18),(41,17),(39,13),(43,7),(48,4),(51,6),(55,5),(59,10),(61,15),(59,19),(64,22),(61,27),(64,33),(61,39),(57,40),(55,44),(51,46),(47,43),(48,39),(43,36),(44,32),(39,31),(41,26)],
[(69,15),(72,11),(77,10),(80,13),(85,11),(93,13),(97,18),(95,22),(98,25),(96,30),(98,34),(93,38),(91,42),(85,40),(83,36),(79,40),(74,38),(72,34),(74,30),(70,28),(68,23),(71,20)]
]
islands = [
[(63,14),(65,10),(66.5,12),(67,15),(65,17)],
[(63.5,28),(65.5,25),(67.5,27),(66.5,30)],
[(67,34),(69,32),(70.5,34),(69,37)],
[(31,34),(33,33),(34,35),(32,37)],
[(35,11),(36,8.5),(38,9),(37,12)],
[(76,7),(79,5),(82,6),(80,8)],
[(89,7),(92,5.5),(94,7.5),(91,9)]
]


def area(points):
    p = np.asarray(points)
    return abs(np.dot(p[:,0], np.roll(p[:,1], -1)) - np.dot(p[:,1], np.roll(p[:,0], -1)))/2
def adjust(points, target, center=None):
    p = np.asarray(points, dtype=float)
    c = p.mean(axis=0) if center is None else np.asarray(center)
    return c + (p-c)*np.sqrt(target/area(p))
def soften(points):
    p = np.asarray(points)
    q = np.roll(p,-1,axis=0)
    return np.stack((.83*p+.17*q,.17*p+.83*q),axis=1).reshape(-1,2)
lands = [adjust(soften(p), a) for p,a in zip(lands,[805,748,632])]
islands = [adjust(soften(p), a) for p,a in zip(islands,[14,10,9,7,5,11,9])]

# These ridges are inherited relief. They do not designate active plate boundaries.
ridges = [
    [(9,20),(10,25),(8.6,29),(10,35),(12,42)],
    [(51,9),(53,15),(54,20),(55,25),(54,29),(55,34),(54,42)],
    [(80,20),(82,25),(85,31),(87,35),(90,39)],
]
# Dips in the inherited relief guide drainage without fixing river channels.
valleys = [
    [(11,29),(14,30),(18,28),(22,26),(25,25),(32,23.2)],
    [(10,34.4),(7,32),(4,31)],
    [(22,20),(25,16),(28.8,13.3)],
    [(53,30),(50,29),(47,26),(42,25),(36.5,23)],
    [(53,18),(49,19),(46,16),(43,14.4),(39.2,13)],
    [(55.7,34),(58,35),(63,35.6)],
    [(82,26),(78,25),(72,23),(69,23)],
    [(86,30),(86,26),(88,22),(87,17),(88,12.4)],
    [(88,28),(93,23),(95,23)],
]
# Regional locations stay on the same features. The second point describes
# a modeled surface outlet on a slope, which can differ from the district center.
fields = {
    'A-G1': ((15.5,27),(15.5,27)),
    'A-G2': ((10,36),(8,36)),
    'A-G3': ((21,15),(21,15)),
    'B-G1': ((51.5,27),(48.5,26.5)),
    'B-G2': ((55,16),(57.5,16)),
    'C-G1': ((76,17),(76,17)),
    'C-G2': ((84,29),(85.5,28)),
    'C-G3': ((91,34),(91,34)),
}
METERS_PER_HEIGHT_UNIT = 2000
labels = [('A',(17.6,39)), ('B',(49,37)), ('C',(87,37))]
height, width = 200, 400
X,Y = np.meshgrid((np.arange(width)+.5)/4, (np.arange(height)+.5)/4)
points = np.column_stack((X.ravel(),Y.ravel()))
masks = [Path(np.vstack((p,p[0]))).contains_points(points).reshape(X.shape) for p in lands+islands]
land = np.logical_or.reduce(masks)
assert sum(mask.sum() for mask in masks) == land.sum()
assert 44.8 < 100*land.mean() < 45.2
coast_distance = distance_transform_edt(land)/4


def distance_to_line(line):
    best = np.full(X.shape, np.inf)
    for (ax,ay),(bx,by) in zip(line,line[1:]):
        dx,dy = bx-ax,by-ay
        t = np.clip(((X-ax)*dx+(Y-ay)*dy)/(dx*dx+dy*dy),0,1)
        best = np.minimum(best, (X-ax-t*dx)**2+(Y-ay-t*dy)**2)
    return np.sqrt(best)


ridge_height = np.maximum.reduce([
    strength * np.exp(-.5*(distance_to_line(line)/breadth)**2)
    for line,strength,breadth in zip(ridges,[.82,1,.71],[2.5,3.8,3.1])
])
valley_depth = np.maximum.reduce([
    .24*np.exp(-.5*(distance_to_line(line)/.58)**2) for line in valleys
])
noise = gaussian_filter(np.random.default_rng(42).standard_normal(X.shape), 4.5)
noise /= noise.std()
envelope = np.minimum(coast_distance/4.5,1)**.7
relief = envelope * np.maximum(.016, .11+ridge_height+.035*noise-valley_depth)
relief[~land] = 0
elevation = METERS_PER_HEIGHT_UNIT * relief


def route_drainage(terrain, mask):
    """Fill depressions to their spillpoints, then route from each land cell."""
    rows, cols = terrain.shape
    offsets = [(dy,dx) for dy in (-1,0,1) for dx in (-1,0,1) if dx or dy]
    flooded = terrain.copy().ravel()
    parent = np.full(rows*cols,-1,dtype=int)
    drainage = np.zeros(rows*cols,dtype=int)
    visited = ~mask.copy()
    sea = ~mask
    coastline = mask & (np.roll(sea,1,axis=0)|np.roll(sea,-1,axis=0)|
                        np.roll(sea,1,axis=1)|np.roll(sea,-1,axis=1))
    queue = []
    for row,col in np.argwhere(coastline):
        k = row*cols+col
        heappush(queue,(flooded[k],k))
        visited[row,col] = True
    priority_order = []
    while queue:
        level,k = heappop(queue)
        priority_order.append(k)
        row,col = divmod(k,cols)
        for dy,dx in offsets:
            ry,rx = row+dy,(col+dx)%cols
            if ry < 0 or ry >= rows or visited[ry,rx]:
                continue
            idx = ry*cols+rx
            visited[ry,rx] = True
            flooded[idx] = max(flooded[idx],level)
            parent[idx] = k
            heappush(queue,(flooded[idx],idx))
    assert len(priority_order) == int(mask.sum())
    position = np.full(rows*cols,-1,dtype=int)
    position[priority_order] = np.arange(len(priority_order))
    # Where possible, follow the steepest neighboring cell; on flats maintain
    # a strictly descending flood order to avoid cycles.
    for k in priority_order:
        if parent[k] < 0:
            continue
        row,col = divmod(k,cols)
        best_rate = 0.
        for dy,dx in offsets:
            ry,rx = row+dy,(col+dx)%cols
            if ry < 0 or ry >= rows or not mask[ry,rx]:
                continue
            idx = ry*cols+rx
            rate = (flooded[k]-flooded[idx])/(2**.5 if dx and dy else 1)
            if position[idx] < position[k] and rate > best_rate:
                parent[k],best_rate = idx,rate
    outlet = np.full_like(parent,-1)
    for k in priority_order:
        outlet[k] = k if parent[k] < 0 else outlet[parent[k]]
    drainage[priority_order] = 1
    for k in reversed(priority_order):
        if parent[k] >= 0:
            drainage[parent[k]] += drainage[k]
    exits = np.flatnonzero(coastline.ravel())
    assert drainage[exits].sum() == mask.sum()
    assert np.all(position[parent[parent>=0]] < position[np.flatnonzero(parent>=0)])
    assert coastline.ravel()[outlet[mask.ravel()]].all()
    return parent, outlet.reshape(mask.shape), drainage, exits, priority_order, flooded.reshape(mask.shape)


parent, outlet, runoff, exits, flow_order, filled_elevation = route_drainage(elevation,land)
large_outlets = exits[np.lexsort((-exits, runoff[exits]))[-15:]]
basin_num = np.zeros(X.shape,dtype=int)
for number, idx in enumerate(large_outlets,1):
    basin_num[outlet==idx] = number
for mask in masks:
    assert np.all(mask.ravel()[outlet[mask]])
def raster_cell(point):
    x,y = point
    return int(y*4),int(x*4)


for center, emergence in fields.values():
    assert land[raster_cell(center)] and land[raster_cell(emergence)]

# Reuse the flow order to compare equal input with a wetter coastal scenario.
# Input multipliers are dimensionless and do not estimate actual precipitation.
effective_input = np.where(land,.65+.8*np.exp(-coast_distance/4.5),0)
coastal_runoff = effective_input.ravel().copy()
for index in reversed(flow_order):
    if parent[index] >= 0:
        coastal_runoff[parent[index]] += coastal_runoff[index]
assert np.isclose(coastal_runoff[exits].sum(),effective_input.sum())

# A smooth depth proxy increases away from land. Compute distance on a tiled
# raster so the longitudinal seam has no effect on the continental shelf.
sea_mask = ~land
sea_distance = distance_transform_edt(np.tile(sea_mask,(1,3)))[:,width:2*width]/4
shape = np.clip(sea_distance/12,0,1.8)**1.35
lo,hi = 0.,3000.
for _ in range(45):
    scale = (lo+hi)/2
    depth = np.where(sea_mask,np.minimum(2000.,scale*shape),0.)
    if depth[sea_mask].mean() < 500.:
        lo = scale
    else:
        hi = scale
assert np.isclose(depth[sea_mask].mean(),500.,atol=.01)
assert depth[sea_mask].max() <= 2000.
assert not np.any(depth[land])


paper, sea, ink = '#f6f1e9', '#233d50', '#263846'
fig,(left,right) = plt.subplots(1,2,figsize=(15,7.3),facecolor=paper)
fig.subplots_adjust(left=.04,right=.96,top=.75,bottom=.18,wspace=.065)
extent = (0,100,0,50)
for ax in (left,right):
    ax.set_facecolor(sea)
    ax.set(xlim=(0,100),ylim=(0,50),aspect='equal')
    ax.set_xticks([])
    ax.set_yticks([])
    for spine in ax.spines.values():
        spine.set_visible(False)
    for p in lands+islands:
        ax.add_patch(Polygon(p,facecolor='#e7e1d7',edgecolor='#5e8590',linewidth=3.0,zorder=1))

relief_colors = matplotlib.colors.LinearSegmentedColormap.from_list(
    'relative_elevation',['#c4d2b5','#9aaf89','#b1ae83','#a28a70','#765b4c'])
left.imshow(np.ma.masked_where(~land,elevation),extent=extent,origin='lower',
            cmap=relief_colors,vmin=30,vmax=2350,interpolation='nearest',zorder=2)
for line in ridges:
    left.plot(*np.array(line).T,ls='--',lw=1.5,c='#584253',zorder=3)
for code,(center,emergence) in fields.items():
    if center != emergence:
        left.plot(*np.array([center,emergence]).T,c='#a43e2d',lw=.8,zorder=4)
        left.scatter(*center,facecolor=paper,edgecolor='#a43e2d',s=11,zorder=4)
    left.scatter(*emergence,c='#a43e2d',marker='D',s=22,edgecolor=paper,linewidth=.7,zorder=4)
    left.annotate(code,xy=emergence,xytext=(4,-8),textcoords='offset points',
                  fontsize=5.8,color=ink,zorder=5)
colors=['#f0e2c8','#aac7bd','#c7c1dc','#c7d7ac','#efcbab','#bbd3e2','#ead8be',
        '#dac4d2','#adcfcb','#e2cbd5','#d0d5aa','#e5c4ad','#bfcedb','#d9ceaa','#c9d9c5','#cfbfda']
right.imshow(np.ma.masked_where(~land,basin_num),extent=extent,origin='lower',
             cmap=matplotlib.colors.ListedColormap(colors),vmin=0,vmax=15,
             interpolation='nearest',zorder=2)
for k in np.flatnonzero((runoff>=75)&(parent>=0)):
    y,x=divmod(k,width)
    py,px=divmod(parent[k],width)
    right.plot([(x+.5)/4,(px+.5)/4],[(y+.5)/4,(py+.5)/4],
               c='#256680',lw=.8 if runoff[k]>=180 else .4,zorder=3)
for idx in large_outlets:
    y,x=divmod(idx,width)
    right.scatter((x+.5)/4,(y+.5)/4,s=13,facecolor=paper,edgecolor='#256680',lw=.8,zorder=4)
for label,(x,y) in labels:
    for ax in (left,right):
        ax.text(x,y,label,c=ink,fontsize=10,weight='bold',ha='center',va='center',
                bbox=dict(facecolor=paper,edgecolor='none',pad=1.2),zorder=5)

fig.text(.04,.925,'Физическая основа Црэмина',fontsize=31,fontweight='bold',color=ink)
fig.text(.04,.864,'Рабочая модель рельефа и стока на существующих контурах суши',fontsize=15,color='#4e545b')
left.set_title('Рельеф, геотермальные выходы',loc='left',fontsize=14,color=ink,pad=11)
right.set_title('Поверхностный сток',loc='left',fontsize=14,color=ink,pad=11)
fig.legend(handles=[
    Line2D([],[],c='#584253',ls='--',lw=1.5,label='Древняя возвышенность'),
    Line2D([],[],c='#a43e2d',marker='D',lw=0,label='Кандидат поверхностного выхода'),
    Line2D([],[],c='#256680',lw=1,label='Русловая сеть модели'),
    Line2D([],[],c='#256680',marker='o',markerfacecolor=paper,lw=0,label='Выход крупного водосбора к морю'),
], loc='lower center',bbox_to_anchor=(.5,.115),ncol=4,frameon=False,labelcolor=ink,fontsize=9)
fig.text(.04,.071,'Рабочие отметки суши: от зелёных низин до коричневых возвышенностей, верхняя отметка около 2,3 км.',
         fontsize=10,color='#4e545b')
fig.text(.04,.039,'Справа цветом выделены 15 крупнейших водосборов модели. Светлые участки — прочие прибрежные водосборы.',
         fontsize=10,color='#4e545b')
fig.savefig(FilePath(__file__).with_name('physical_base_draft.png'),dpi=155)
plt.close(fig)

fig,(left,right) = plt.subplots(1,2,figsize=(15,7.3),facecolor=paper)
fig.subplots_adjust(left=.04,right=.96,top=.75,bottom=.18,wspace=.065)
for ax in (left,right):
    ax.set(xlim=(0,100),ylim=(0,50),aspect='equal',facecolor=sea)
    ax.set_xticks([])
    ax.set_yticks([])
    for spine in ax.spines.values():
        spine.set_visible(False)
    for outline in lands+islands:
        ax.add_patch(Polygon(outline,facecolor='#e7e1d7',edgecolor='#6d929b',linewidth=1,zorder=2))
marine_colors = matplotlib.colors.LinearSegmentedColormap.from_list(
    'depth',['#b5dfd9','#73aab4','#386e92','#223651'])
marine = right.imshow(np.ma.masked_where(land,depth),extent=extent,origin='lower',
                     cmap=marine_colors,vmin=0,vmax=2000,interpolation='nearest',zorder=1)
weighted_areas = coastal_runoff[exits]
largest_coastal = exits[np.argsort(weighted_areas)[-15:]]
shown_basins = np.zeros(X.shape,dtype=int)
for number, idx in enumerate(largest_coastal,1):
    shown_basins[outlet==idx] = number
left.imshow(np.ma.masked_where(~land,shown_basins),extent=extent,origin='lower',
            cmap=matplotlib.colors.ListedColormap(colors),vmin=0,vmax=15,
            interpolation='nearest',zorder=3)
for index in np.flatnonzero((coastal_runoff>=75)&(parent>=0)):
    y,x=divmod(index,width)
    py,px=divmod(parent[index],width)
    left.plot([(x+.5)/4,(px+.5)/4],[(y+.5)/4,(py+.5)/4],
              c='#256680',lw=.8 if coastal_runoff[index]>=180 else .4,zorder=4)
for code,(_,emergence) in fields.items():
    row,col = raster_cell(emergence)
    outlet_y,outlet_x = divmod(outlet[row,col],width)
    left.scatter((outlet_x+.5)/4,(outlet_y+.5)/4,marker='D',s=16,
                 facecolor='#b44d34',edgecolor=paper,linewidth=.55,zorder=5)
for label,(x,y) in labels:
    for ax in (left,right):
        ax.text(x,y,label,c=ink,fontsize=10,weight='bold',ha='center',va='center',
                bbox=dict(facecolor=paper,edgecolor='none',pad=1.2),zorder=6)
scale = fig.colorbar(marine,ax=right,orientation='horizontal',fraction=.05,pad=.055,
                     ticks=[0,500,1000,1500,2000])
scale.set_label('Глубина, м',color=ink)
scale.outline.set_visible(False)
fig.text(.04,.925,'Гидрография Црэмина',fontsize=31,fontweight='bold',color=ink)
fig.text(.04,.864,'Поверхностный сток и первое приближение глубин морей',fontsize=15,color='#4e545b')
left.set_title('Сценарий более влажных побережий',loc='left',fontsize=14,color=ink,pad=11)
right.set_title('Рабочая батиметрия',loc='left',fontsize=14,color=ink,pad=11)
fig.text(.04,.085,'Цветом слева выделены 15 водосборов с наибольшим условным стоком. Ромбы отмечают приёмные устья горячих полей.',
         fontsize=9.5,color='#4e545b')
fig.text(.04,.051,'Справа глубина увеличивается по мере удаления от берега. Карта показывает допущение модели для шельфов и морских впадин.',
         fontsize=9.5,color='#4e545b')
fig.savefig(FilePath(__file__).with_name('hydrography_draft.png'),dpi=155)
plt.close(fig)

# Proposed permeable old structures at the scale of this sketch. They
# neither establish links at depth nor delimit modern tectonic plates.
field_structures = {
    'A-G1': [(14.1,22.4),(15.5,27),(15.2,32.8)],
    'A-G2': [(7.3,32),(8,36),(9.5,39.6)],
    'A-G3': [(17.2,13),(21,15),(24.5,16.9)],
    'B-G1': [(49.5,22),(48.5,26.5),(47.4,32.4)],
    'B-G2': [(55.5,11),(57.5,16),(58,19)],
    'C-G1': [(73.1,15),(76,17),(80,20.3)],
    'C-G2': [(84.8,24),(85.5,28),(87.6,32.1)],
    'C-G3': [(88.9,32.3),(91,34),(93.2,35.9)],
}
assert field_structures.keys() == fields.keys()
for code,line in field_structures.items():
    emergence = fields[code][1]
    assert emergence in line
    mainland = masks['ABC'.index(code[0])]
    for start,end in zip(line,line[1:]):
        segment = np.linspace(start,end,60)
        rows,cols = (segment[:,1]*4).astype(int),(segment[:,0]*4).astype(int)
        assert mainland[rows,cols].all(), code

fig,ax = plt.subplots(figsize=(13,7.9),facecolor=paper)
fig.subplots_adjust(left=.055,right=.945,top=.81,bottom=.15)
ax.set(xlim=(0,100),ylim=(0,50),aspect=.92,facecolor=sea)
for p in lands+islands:
    ax.add_patch(Polygon(p,facecolor='#e7e1d7',edgecolor='#5e8590',linewidth=2,zorder=1))
ax.imshow(np.ma.masked_where(~land,elevation),extent=extent,origin='lower',
          cmap=relief_colors,vmin=30,vmax=2350,interpolation='nearest',alpha=.68,zorder=2)
for line in ridges:
    ax.plot(*np.array(line).T,ls='--',lw=1.5,c='#584253',zorder=3)
for code,line in field_structures.items():
    ax.plot(*np.array(line).T,ls=(0,(3,1.8)),lw=2,c='#963e2f',zorder=4)
    x,y=fields[code][1]
    ax.scatter(x,y,c='#a43e2d',marker='D',s=30,edgecolor=paper,linewidth=.7,zorder=5)
    ax.annotate(code,(x,y),xytext=(5,4),textcoords='offset points',fontsize=8,color=ink,
                bbox=dict(facecolor=paper,edgecolor='none',pad=.85),zorder=6)
for label,(x,y) in labels:
    ax.text(x,y,label,c=ink,fontsize=15,weight='bold',ha='center',va='center',
            bbox=dict(facecolor=paper,edgecolor='none',pad=1.2),zorder=6)
ax.set_xticks([])
ax.set_yticks([])
for spine in ax.spines.values():
    spine.set_visible(False)
fig.text(.065,.929,'Тектоническая основа Црэмина',color=ink,fontsize=29,fontweight='bold')
fig.text(.067,.88,'Унаследованные структуры и геотермальные выходы',color='#4e545b',fontsize=15)
fig.text(.935,.88,'РАБОЧАЯ СХЕМА',ha='right',color='#4e545b',fontsize=9,fontweight='bold')
fig.legend(handles=[
    Line2D([],[],c='#584253',lw=1.5,ls='--',label='Ось древней возвышенности'),
    Line2D([],[],c='#963e2f',lw=2,ls='--',label='Предполагаемая проницаемая структура'),
    Line2D([],[],c='#a43e2d',marker='D',lw=0,label='Кандидат поверхностного выхода'),
],loc='lower center',bbox_to_anchor=(.5,.075),ncol=3,frameon=False,labelcolor=ink,fontsize=9)
fig.text(.065,.04,'Схема древних структур и возможных путей разгрузки воды. Активность литосферы к 3290 году слабая.',
         fontsize=9,color='#4e545b')
fig.savefig(FilePath(__file__).with_name('tectonic_framework_draft.png'),dpi=155)
plt.close(fig)

# Relative precipitation and two shallow-groundwater storage scenarios.
# The uplift term is a smooth sensitivity input, without fixed wind directions.
uplift = np.clip(elevation/2000,0,1)
maritime = np.exp(-coast_distance/4.5)
latitude = np.abs(2*Y/50-1)
precipitation = (.72+.48*maritime+.36*uplift) * (1-.15*latitude**2)
precipitation /= precipitation[land].mean()
precipitation[~land] = 0

# Long-term surplus after an assumed loss fraction, and dry-period modifiers
# for quick runoff and shallow storage. Neither calculates geothermal discharge.
loss_fraction = np.clip(.55+.16*(1-maritime)-.20*uplift,.35,.72)
annual_supply = precipitation*(1-loss_fraction)
grad_y,grad_x = np.gradient(elevation)
roughness = np.hypot(grad_x,grad_y)
shallow_share = .16+.22*np.exp(-roughness/78)
dry_ratio_quick = .22+.18*maritime+.08*uplift
quick = annual_supply*(1-shallow_share)
delayed = annual_supply*shallow_share
dry_low = quick*dry_ratio_quick+delayed*.32
dry_high = quick*dry_ratio_quick+delayed*.82


def accumulate_surface(cell_input):
    discharge = cell_input.ravel().copy()
    for index in reversed(flow_order):
        if parent[index] >= 0:
            discharge[parent[index]] += discharge[index]
    assert np.isclose(discharge[exits].sum(),cell_input[land].sum())
    return discharge


annual_flow = accumulate_surface(annual_supply)
dry_low_flow = accumulate_surface(dry_low)
dry_high_flow = accumulate_surface(dry_high)
largest_river_mouths = exits[np.argsort(annual_flow[exits])[-15:]]
assert np.all(dry_low_flow <= dry_high_flow)
assert np.all(dry_high_flow <= annual_flow)
dry_high_percent = np.divide(100*dry_high_flow,annual_flow,
                            out=np.zeros_like(annual_flow),where=annual_flow>0)

fig,(left,right) = plt.subplots(1,2,figsize=(15,7.3),facecolor=paper)
fig.subplots_adjust(left=.04,right=.96,top=.75,bottom=.18,wspace=.065)
for ax in (left,right):
    ax.set(xlim=(0,100),ylim=(0,50),aspect='equal',facecolor=sea)
    ax.set_xticks([])
    ax.set_yticks([])
    for spine in ax.spines.values():
        spine.set_visible(False)
    for outline in lands+islands:
        ax.add_patch(Polygon(outline,facecolor='#e7e1d7',edgecolor='#6d929b',linewidth=1,zorder=1))
rain_colors = matplotlib.colors.LinearSegmentedColormap.from_list(
    'relative_rain',['#d8bc8d','#e9dfbc','#a7c7b1','#528c88','#2e6577'])
rain_map = left.imshow(np.ma.masked_where(~land,precipitation),extent=extent,
                      origin='lower',cmap=rain_colors,vmin=.7,vmax=1.35,
                      interpolation='nearest',zorder=2)
flow_colors = matplotlib.colors.LinearSegmentedColormap.from_list(
    'dry_flow',['#bf603a','#e8bf72','#6ba3a0','#23667e'])
flow_scale = matplotlib.colors.Normalize(30,65)
for index in np.flatnonzero((annual_flow>=33)&(parent>=0)):
    y,x=divmod(index,width)
    py,px=divmod(parent[index],width)
    xy=([(x+.5)/4,(px+.5)/4],[(y+.5)/4,(py+.5)/4])
    left.plot(*xy,c='#2d5968',lw=.5 if annual_flow[index]<90 else .8,zorder=3)
    right.plot(*xy,c=flow_colors(flow_scale(dry_high_percent[index])),
               lw=.9 if annual_flow[index]<90 else 1.6,zorder=3)
for idx in largest_river_mouths:
    y,x=divmod(idx,width)
    right.scatter((x+.5)/4,(y+.5)/4,s=13,facecolor=paper,edgecolor='#426879',lw=.7,zorder=4)
for label,(x,y) in labels:
    for ax in (left,right):
        ax.text(x,y,label,c=ink,fontsize=10,weight='bold',ha='center',va='center',
                bbox=dict(facecolor=paper,edgecolor='none',pad=1.2),zorder=5)

rain_bar = fig.colorbar(rain_map,ax=left,orientation='horizontal',fraction=.05,pad=.06,
                      ticks=[.7,1.,1.35])
rain_bar.set_label('От среднего по суше',color=ink)
dry_bar = fig.colorbar(matplotlib.cm.ScalarMappable(norm=flow_scale,cmap=flow_colors),
                     ax=right,orientation='horizontal',fraction=.05,pad=.06,
                     ticks=[30,40,50,60])
dry_bar.set_label('Доля от типового стока, %',color=ink)
for bar in (rain_bar,dry_bar):
    bar.outline.set_visible(False)
fig.text(.04,.925,'Осадки и меженный сток Црэмина',fontsize=30,fontweight='bold',color=ink)
fig.text(.04,.864,'Рабочий сценарий сухого периода на существующих водосборах',fontsize=15,color='#4e545b')
left.set_title('Относительный годовой приток осадков',loc='left',fontsize=14,color=ink,pad=11)
right.set_title('Сухой период с накоплением воды в грунте',loc='left',fontsize=14,color=ink,pad=11)
fig.text(.04,.051,'Цвет рек справа показывает относительный сток в сценарии более устойчивого грунтового питания.',
         fontsize=9.5,color='#4e545b')
fig.savefig(FilePath(__file__).with_name('precipitation_low_flow_draft.png'),dpi=155)
plt.close(fig)

print('Доля типового речного стока в сухой период по материкам:')
for label, mask in zip('ABC',masks):
    mouth_cells = exits[mask.ravel()[exits]]
    flow = annual_flow[mouth_cells].sum()
    print(label, round(100*dry_low_flow[mouth_cells].sum()/flow),
          round(100*dry_high_flow[mouth_cells].sum()/flow))
print('Ранги устьев: типовой сток → сухой период, слабое / устойчивое грунтовое питание:',
      len(set(largest_river_mouths)&set(exits[np.argsort(dry_low_flow[exits])[-15:]])),
      len(set(largest_river_mouths)&set(exits[np.argsort(dry_high_flow[exits])[-15:]])))
print('Приёмные бассейны полей: условный типовой сток, % в сухой период, площадь в ячейках.')
for code,(_,emergence) in fields.items():
    idx = outlet[raster_cell(emergence)]
    flow = annual_flow[idx]
    print(code,round(flow,1),round(100*dry_low_flow[idx]/flow),
          round(100*dry_high_flow[idx]/flow),runoff[idx])

# Find potential lake footprints using the height of the routing spill surface.
# Compare the inflow from dry land with a net lake-surface loss (evaporation
# and seepage minus direct rainfall). All terms are in the same relative units.
filled_depth = filled_elevation-elevation
depressions, _ = label_regions(land & (filled_depth>1e-6),structure=np.ones((3,3)))
depression_sizes = np.bincount(depressions.ravel())
candidates = np.flatnonzero(depression_sizes[1:]>=10)+1
lake_classes = np.zeros(land.shape,dtype=int)
lake_tags = []
counts = {name:0 for name in 'ABC'}
net_loss = .65
print('Озёрные котловины: ячейки, глубина до перелива, приток на ячейку зеркала (три сценария).')
for group in sorted(candidates,key=lambda k: -depression_sizes[k]):
    inside = depressions==group
    size = int(depression_sizes[group])
    assert np.ptp(filled_elevation[inside]) < 1e-6
    representative = np.argmax(np.where(inside,filled_depth,-1))
    row,col = divmod(representative,width)
    continent = next(name for name,mask in zip('ABC',masks) if mask[row,col])
    counts[continent] += 1
    code = f'{continent}-L{counts[continent]}'
    feeding = inside.ravel().copy()
    for index in flow_order:
        if parent[index]>=0 and not feeding[index]:
            feeding[index] = feeding[parent[index]]
    upstream = feeding & ~inside.ravel()
    normal, dry_weak, dry_buffered = (
        values.ravel()[upstream].sum()/size for values in (annual_supply,dry_low,dry_high)
    )
    lake_class = 1 if normal < net_loss else 2 if dry_weak < net_loss else 3
    lake_classes[inside] = lake_class
    lake_tags.append((code,(col+.5)/4,(row+.5)/4,lake_class))
    print(code,size,round(filled_depth[inside].max()),round(normal,2),
          round(dry_weak,2),round(dry_buffered,2))

fig,ax = plt.subplots(figsize=(13,7.9),facecolor=paper)
fig.subplots_adjust(left=.055,right=.945,top=.81,bottom=.15)
ax.set(xlim=(0,100),ylim=(0,50),aspect=.92,facecolor=sea)
for shape_outline in lands+islands:
    ax.add_patch(Polygon(shape_outline,facecolor='#e7e1d7',edgecolor='#5e8590',linewidth=2,zorder=1))
for index in np.flatnonzero((runoff>=75)&(parent>=0)):
    row,col = divmod(index,width)
    downstream_row,downstream_col = divmod(parent[index],width)
    ax.plot([(col+.5)/4,(downstream_col+.5)/4],[(row+.5)/4,(downstream_row+.5)/4],
            c='#7e9da0',lw=.65,zorder=2)
lake_colors = ['#ac5637','#83659d','#277e8c']
ax.imshow(np.ma.masked_equal(lake_classes,0),extent=extent,origin='lower',
          cmap=matplotlib.colors.ListedColormap(lake_colors),vmin=1,vmax=3,
          interpolation='nearest',zorder=3)
offsets = {'A-L1':(5,-11),'A-L2':(4,8),'A-L3':(5,-10),'A-L4':(4,7),'A-L5':(6,-6)}
for code,x,y,lake_class in lake_tags:
    ax.scatter(x,y,c=lake_colors[lake_class-1],s=28,edgecolor=paper,linewidth=.7,zorder=4)
    ax.annotate(code,(x,y),xytext=offsets.get(code,(5,5)),textcoords='offset points',
                fontsize=8,color=ink,bbox=dict(facecolor=paper,edgecolor='none',pad=.85),zorder=5)
for name,(x,y) in [('A',(13,39)),('B',(49,37)),('C',(85,36))]:
    ax.text(x,y,name,c=ink,fontsize=14,weight='bold',ha='center',va='center',
            bbox=dict(facecolor=paper,edgecolor='none',pad=1.2),zorder=5)
ax.set_xticks([])
ax.set_yticks([])
for spine in ax.spines.values():
    spine.set_visible(False)
fig.text(.065,.929,'Озёрные котловины Црэмина',color=ink,fontsize=29,fontweight='bold')
fig.text(.067,.88,'Впадины и возможный перелив при трёх сценариях питания',color='#4e545b',fontsize=15)
fig.text(.935,.88,'РАБОЧАЯ СХЕМА',ha='right',color='#4e545b',fontsize=9,fontweight='bold')
fig.legend(handles=[
    Line2D([],[],c=lake_colors[0],marker='o',lw=0,label='Недобор до перелива в типовом сценарии'),
    Line2D([],[],c=lake_colors[1],marker='o',lw=0,label='Перелив зависит от питания'),
    Line2D([],[],c=lake_colors[2],marker='o',lw=0,label='Перелив во всех трёх сценариях'),
],loc='lower center',bbox_to_anchor=(.5,.075),ncol=3,frameon=False,labelcolor=ink,fontsize=9)
fig.text(.065,.04,'Цветом показана площадь впадины до порога перелива. Реальное зеркало может быть меньше.',
         fontsize=9,color='#4e545b')
fig.savefig(FilePath(__file__).with_name('lake_basins_draft.png'),dpi=155)
plt.close(fig)

# Compare exchange corridors on the existing bathymetry. Four-neighbor
# connectivity keeps corner contacts from becoming water passages.
def exchange_passage(start,end,bounds,grid=None):
    if grid is None:
        grid = globals()
    width, height = grid['width'], grid['height']
    X, Y, depth, raster_cell = (grid[key] for key in ('X', 'Y', 'depth', 'raster_cell'))
    sea_mask = ~grid['land']
    xmin,xmax,ymin,ymax = bounds
    sea_corridor = sea_mask & (X>=xmin) & (X<=xmax) & (Y>=ymin) & (Y<=ymax)
    origin,target = raster_cell(start),raster_cell(end)
    assert sea_corridor[origin] and sea_corridor[target]
    best = np.full(depth.shape,-1.)
    best[origin] = depth[origin]
    previous = {}
    queue = [(-best[origin],0,origin)]
    while queue:
        neg_level,distance,cell = heappop(queue)
        if cell == target:
            break
        if -neg_level < best[cell]:
            continue
        row,col = cell
        for neighbor in ((row-1,col),(row+1,col),(row,col-1),(row,col+1)):
            y,x = neighbor
            if not (0<=y<height and 0<=x<width and sea_corridor[neighbor]):
                continue
            capacity = min(-neg_level,depth[neighbor])
            if capacity > best[neighbor]:
                best[neighbor] = capacity
                previous[neighbor] = cell
                heappush(queue,(-capacity,distance+1,neighbor))
    bottleneck_depth = best[target]
    assert bottleneck_depth > 0
    cells = [target]
    while cells[-1] != origin:
        cells.append(previous[cells[-1]])
    controls = np.array([depth[cell] for cell in cells])
    assert np.isclose(controls.min(),bottleneck_depth)
    reachable,_ = label_regions(sea_corridor & (depth>=bottleneck_depth))
    deeper,_ = label_regions(sea_corridor & (depth>bottleneck_depth))
    assert reachable[origin] == reachable[target] != 0
    assert deeper[origin] == 0 or deeper[origin] != deeper[target]
    return np.array(cells), cells[int(controls.argmin())], bottleneck_depth


passage_specs = {
    'Море A–B': ((35,38),(33.75,16),(31,41,15,39)),
    'Северный проход': ((68,41),(65.5,20),(61.5,73,19,42)),
}
passages = {name:exchange_passage(*spec) for name,spec in passage_specs.items()}
estuaries = {
    'A-В': (31.375,24.125),
    'B-З': (38.875,24.625),
    'C-З': (69.375,22.375),
    'C-Ю': (88.125,12.625),
}
print('Расчётные глубины связи в заданных коридорах:')
for name,(_, (y,x), level) in passages.items():
    print(name,round(level),(round((x+.5)/4,2),round((y+.5)/4,2)))
print('Устья: типовой индекс притока и его доли в двух сухих сценариях, %.')
for name,point in estuaries.items():
    row,col = raster_cell(point)
    idx = row*width+col
    assert idx in exits
    amount = annual_flow[idx]
    print(name,round(amount),round(100*dry_low_flow[idx]/amount),
          round(100*dry_high_flow[idx]/amount))

fig, ax = plt.subplots(figsize=(13,7.8),facecolor=paper)
fig.subplots_adjust(left=.055,right=.945,top=.81,bottom=.18)
ax.set(xlim=(22,98),ylim=(6,46),aspect=.92,facecolor=sea)
for p in lands+islands:
    ax.add_patch(Polygon(p,facecolor='#e7e1d7',edgecolor='#5e8590',linewidth=2,zorder=2))
marine = ax.imshow(np.ma.masked_where(land,depth),extent=extent,origin='lower',
                   cmap=marine_colors,vmin=0,vmax=500,interpolation='nearest',zorder=1)
for name,(cells,(y,x),level) in passages.items():
    ax.plot((cells[:,1]+.5)/4,(cells[:,0]+.5)/4,color='#f4d082',lw=2,ls='--',zorder=3)
    point=((x+.5)/4,(y+.5)/4)
    ax.scatter(*point,c='#f4d082',edgecolor=ink,linewidth=.9,s=55,marker='D',zorder=4)
    ax.annotate(f'{name} · ~{round(level/10)*10} м',point,
                xytext=((-12,10) if name=='Море A–B' else (10,15)),
                textcoords='offset points',ha='right' if name=='Море A–B' else 'left',
                color=ink,fontsize=8.5,bbox=dict(facecolor=paper,edgecolor='none',pad=1.2),zorder=6)
for name,point in estuaries.items():
    ax.scatter(*point,c='#287888',edgecolor=paper,linewidth=.9,s=52,zorder=4)
    offset = {'A-В':(-14,-18),'B-З':(9,-15),'C-З':(9,-14),'C-Ю':(8,10)}[name]
    ax.annotate(name,point,xytext=offset,textcoords='offset points',
                color=ink,fontsize=8.5,bbox=dict(facecolor=paper,edgecolor='none',pad=1.2),zorder=6)
for name,(x,y) in [('A',(25,39)),('B',(51,37)),('C',(85,36))]:
    ax.text(x,y,name,c=ink,fontsize=14,weight='bold',ha='center',va='center',
            bbox=dict(facecolor=paper,edgecolor='none',pad=1.2),zorder=5)
ax.set_xticks([])
ax.set_yticks([])
for spine in ax.spines.values():
    spine.set_visible(False)
depth_bar = fig.colorbar(marine,ax=ax,orientation='horizontal',fraction=.05,pad=.06,
                      ticks=[0,100,200,300,400,500],extend='max')
depth_bar.set_label('Глубина, м',color=ink)
depth_bar.outline.set_visible(False)
fig.text(.065,.929,'Морские проходы и устья Црэмина',color=ink,fontsize=28,fontweight='bold')
fig.text(.067,.88,'Глубина связи между акваториями и точки сравнения речного притока',
         color='#4e545b',fontsize=14)
fig.text(.935,.88,'РАБОЧАЯ СХЕМА',ha='right',color='#4e545b',fontsize=9,fontweight='bold')
fig.legend(handles=[
    Line2D([],[],c='#b37b24',lw=2,ls='--',label='Расчётная связь в заданном коридоре'),
    Line2D([],[],c='#b37b24',marker='D',lw=0,label='Ограничивающая глубина'),
    Line2D([],[],c='#287888',marker='o',lw=0,label='Устье'),
],loc='lower center',bbox_to_anchor=(.5,.075),ncol=3,frameon=False,labelcolor=ink,fontsize=9)
fig.text(.065,.04,'Глубины получены из первой батиметрической модели. Осадка судов и засоление устьев не рассчитаны.',
         fontsize=9,color='#4e545b')
fig.savefig(FilePath(__file__).with_name('marine_passages_draft.png'),dpi=155)
plt.close(fig)

print(f'Суша: {land.mean():.2%}. Ячеек со стоком к берегу: {runoff[exits].sum():,}.')
for label, mask in zip('ABC',masks):
    outlets = exits[mask.ravel()[exits]]
    top = outlets[np.argsort(runoff[outlets])[-3:]][::-1]
    print(label, [(round((i%width+.5)/4,2),round((i//width+.5)/4,2),int(runoff[i])) for i in top])

print(f'Средняя и предельная глубины, м: {depth[sea_mask].mean():.2f}, {depth.max():.0f}')
print(f'Совпадение крупнейших устьев: {len(set(large_outlets)&set(largest_coastal))}/15')
for label, mask in zip('ABC',masks):
    print(label,'медиана, 90-й перцентиль, максимум высоты, м',
          np.round(np.percentile(elevation[mask],[50,90,100])).astype(int).tolist())
for code,(center,emergence) in fields.items():
    row,col = raster_cell(emergence)
    q = outlet[row,col]
    print(code, round(elevation[raster_cell(center)]),round(elevation[row,col]),
          (round((q%width+.5)/4,2),round((q//width+.5)/4,2)),int(runoff[q]),round(coastal_runoff[q]))
