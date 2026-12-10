"""Refine eastern A from the inherited coast and existing drainage valley."""

import numpy as np
from contourpy import contour_generator
from matplotlib.path import Path
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

from major_cities import RADIUS_KM


# The pilot joins the inherited world at a 180 km coastal band. Resolution
# here controls the extracted vector, independently of the thematic grid.
ORIGIN = np.array([29.4, 19.5])
LATITUDE = np.arcsin(ORIGIN[1] / 25 - 1)
COAST_BAND_KM = 180
DOMAIN_KM = (-880, 1460, -690, 1450)
STEP_KM = 2


def local(points):
    points = np.asarray(points)
    x = RADIUS_KM * np.cos(LATITUDE) * (points[..., 0] - ORIGIN[0]) * (2 * np.pi / 100)
    y = RADIUS_KM * (np.arcsin(points[..., 1] / 25 - 1) - LATITUDE)
    return np.stack((x, y), axis=-1)


def world(points):
    x, y = np.asarray(points).T
    return np.column_stack((
        ORIGIN[0] + x * 100 / (2 * np.pi * RADIUS_KM * np.cos(LATITUDE)),
        25 * (1 + np.sin(y / RADIUS_KM + LATITUDE)),
    ))


def smoothstep(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def detail_noise(xx, yy):
    west, east, south, north = DOMAIN_KM
    detail = np.zeros_like(xx, dtype=float)
    for octave in range(6):
        length = 240 / 2**octave
        u, v = (xx - west) / length, (yy - south) / length
        i, j = u.astype(int), v.astype(int)
        fx, fy = smoothstep(u-i), smoothstep(v-j)
        rng = np.random.default_rng(3290 + octave)
        lattice = rng.uniform(-1, 1, (int((north-south)/length)+2, int((east-west)/length)+2))
        low = lattice[j, i] * (1-fx) + lattice[j, i+1] * fx
        high = lattice[j+1, i] * (1-fx) + lattice[j+1, i+1] * fx
        detail += .44**octave * (low*(1-fy) + high*fy)
    return detail


def refined_coasts(base, sites):
    original = base['lands'][0]
    shape = local(original)
    west, east, south, north = DOMAIN_KM
    xs = np.arange(west, east+STEP_KM, STEP_KM)
    ys = np.arange(south, north+STEP_KM, STEP_KM)
    xx, yy = np.meshgrid(xs, ys)
    sample_points = np.column_stack((xx.ravel(), yy.ravel()))
    inside = Path(np.vstack((shape, shape[0]))).contains_points(sample_points).reshape(xx.shape)

    vectors = np.roll(shape, -1, axis=0) - shape
    distance_sq = np.full(xx.shape, np.inf)
    for (ax, ay), (dx, dy) in zip(shape, vectors):
        t = np.clip(((xx-ax)*dx+(yy-ay)*dy)/(dx*dx+dy*dy), 0, 1)
        np.minimum(distance_sq, (xx-ax-t*dx)**2 + (yy-ay-t*dy)**2, out=distance_sq)
    distance = np.where(inside, 1, -1) * np.sqrt(distance_sq)
    plane = .9 * distance
    shore = smoothstep(1 - np.abs(distance)/COAST_BAND_KM)
    edge = np.minimum.reduce([xx-west, east-xx, yy-south, north-yy])
    shore *= smoothstep(edge/90)

    protected = [point for site in sites
                 for point in [(site['x'], site['y'])] if 25 < point[0] < 35 and 15 < point[1] < 28]
    # The original candidate transport endpoints and both sides of established
    # crossings are checked against the new graph, while places stay fixed.
    if protected:
        minimum, _ = cKDTree(local(protected)).query(sample_points, workers=1)
        shore *= smoothstep((minimum.reshape(xx.shape)-18)/36)

    mouth = local(base['estuaries']['A-В'])
    offsets = mouth - shape
    fraction = np.clip((offsets*vectors).sum(axis=1)/(vectors*vectors).sum(axis=1), 0, 1)
    nearest = shape+fraction[:, None]*vectors
    anchor = nearest[np.argmin(((nearest-mouth)**2).sum(axis=1))]
    valley = local(base['valleys'][0][-2:])
    axis = valley[0] - valley[1]
    axis /= np.linalg.norm(axis)
    along = (xx-anchor[0])*axis[0] + (yy-anchor[1])*axis[1]
    across = (xx-anchor[0])*axis[1] - (yy-anchor[1])*axis[0]
    channel = np.exp(-.5*((across/33)**2 + (along/120)**2))
    plains = np.exp(-.5*((across/155)**2 + (along/240)**2))
    smooth = gaussian_filter(plane, 33/STEP_KM)
    field = plane + shore*(smooth - plane + (41-22*plains)*detail_noise(xx,yy) - 20*channel)
    line, = contour_generator(x=xs,y=ys,z=field).lines(0)
    assert np.all(np.isfinite(line))
    assert np.allclose(line[[0,-1],1].min(),south) and np.allclose(line[[0,-1],1].max(),north)
    if line[0,1] > line[-1,1]:
        line = line[::-1]
    # The eastern outline of A runs south to north in the source polygon.
    y0, y1 = world(line[[0,-1]])[:,1]
    south_edge = next(i for i, (a,b) in enumerate(zip(original,np.roll(original,-1,axis=0)))
                      if a[1] <= y0 < b[1] and min(a[0],b[0]) > 25)
    north_edge = next(i for i,(a,b) in enumerate(zip(original,np.roll(original,-1,axis=0)))
                      if a[1] <= y1 < b[1] and min(a[0],b[0]) > 25)
    detail = world(line)
    # Use exact intersections at the seam. The level set already converges
    # toward the unmodified contour over the outer 90 km of the pilot.
    for index, edge_index in ((0,south_edge),(-1,north_edge)):
        a,b = original[edge_index:edge_index+2]
        detail[index,0] = a[0]+(b[0]-a[0])*(detail[index,1]-a[1])/(b[1]-a[1])
    refined = np.concatenate((original[:south_edge+1],detail,original[north_edge+1:]))
    assert Path(np.vstack((refined, refined[0]))).contains_points(protected).all()
    return [refined, *base['lands'][1:]], base['islands']
