"""Run from this directory. Python 3, numpy, scipy, Pillow."""
import json, base64, io, math, gzip
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import minimum_spanning_tree, connected_components
from scipy.sparse import coo_matrix
from PIL import Image
cfg=json.load(open('../planet_profiles.json'))
profile=cfg['planets']['tarvak']
R=cfg['earthRadiusKm']*profile['radiusEarth']
w=profile['geography']['modelWidth']
h=w//2
rng=np.random.default_rng(3290)
lat=(.5-(np.arange(h,dtype='f')[:,None]+.5)/h)*np.pi
lon=(np.arange(w,dtype='f')+.5)*2*np.pi/w
x,y,z=np.broadcast_arrays(np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat))
def noise(k):
    grid=rng.standard_normal((83,83,83),dtype='f')
    a=nd.map_coordinates(grid,[40+x*k,40+y*k,40+z*k],order=1,mode='grid-wrap')
    return (a-a.mean())/a.std()
def clip(a):return a.clip(0,1)
a,b,c,d,e,f,g,i,j=[noise(k) for k in (2,4,8,16,32,64,128,256,512)]
rock=a*.57+b*.36+c*.23+d*.14+e*.076+f*.044+g*.025+i*.015+j*.009
seam=np.abs(b+.45*c+.23*d+.11*e+.055*f+.025*g)
ridge=np.exp(-seam*2.35)
height=np.clip(840+970*rock+ridge*(1250+360*d+180*e+85*f+45*g+26*i+14*j),-1200,5800)
height=np.rint((height+1200)/28)*28-1200
dist=lat*R
belt=clip((310-abs(dist))/105)
fog=clip(.52+.14*c+.1*d+.06*f+.08*e-.00008*height)*np.exp(-abs(dist)/490)
wet=clip(.38+.34*ridge+.25*c+.16*d+.09*e+.06*f+.04*g-.00016*height+.35*fog)*belt
food=wet*clip(1.07-abs(dist-35)/430-height.clip(0)/5400)
salt=clip(.78-height/3100+.15*d+.06*f)*clip((dist-165)/620)
ore=salt*clip(.32+.45*ridge+.22*e+.15*g)*clip((dist-900)/1100)
storm=clip(.42+.15*d+.11*e+.12*f+.06*i+.05*j+.1*c-.095*b)
def png(*fields):
    out=io.BytesIO()
    Image.fromarray(np.stack(fields,-1).round().clip(0,255).astype('uint8')).save(out,format='PNG',compress_level=3)
    return base64.b64encode(out.getvalue()).decode()
base=png((height+1200)/28,255*ridge,255*storm)
water=png(wet*255,salt*255,ore*255)
# Local drainage on the temperate strip, D8 with strict descent to closed sinks.
lo=h//2-28
v=height[lo:lo+56]
idx=np.arange(v.size).reshape(v.shape)
dest=idx.copy()
best=np.zeros_like(v)
for dy,dx in [(0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)]:
    nb=np.roll(idx,(dy,dx),(0,1))
    if dy:nb[0 if dy==1 else -1]=idx[0 if dy==1 else -1]
    slope=(v-v.flat[nb])/math.hypot(dx,dy)
    m=slope>best
    dest[m]=nb[m];best[m]=slope[m]
sink=dest.flatten()
for _ in range(12):sink=sink[sink]
assert np.all(dest.flat[sink]==sink)
flow=fog[lo:lo+56].flatten().copy()
for q in v.ravel().argsort()[::-1]:
    if dest.flat[q]!=q:flow[dest.flat[q]]+=flow[q]
pond=(dest==idx)&(flow.reshape(v.shape)>1.1)&(wet[lo:lo+56]>.62)
pool=np.zeros_like(wet,bool);pool[lo:lo+56]=pond
drain=png((sink.reshape(v.shape)*137)%251,flow.reshape(v.shape)*28,pond*255)
channels=[[int(q),int(dest.flat[q])] for q in np.where((flow>1.3)&(dest.ravel()!=idx.ravel()))[0]]
# One unit per site, anchored to productive ground, industrial terraces or clan fields.
names=['Западные колодцы','Двойная долина','Ветровая гряда','Солёные террасы','Восточные чаши','Дальний изгиб','Ближний анклав','Горный анклав','Клановые пути']
budgets=[162,175,118,123,155,102,72,58,55]
assert sum(budgets)==1020
reg=np.broadcast_to(np.arange(w)//(w//6),height.shape).copy()
reg[abs(dist[:,0])>=310]=8
for num,col in enumerate([710,2210]):
    reg[((np.arange(w)-col)/69)**2+((dist-880)/455)**2<1]=6+num
score=np.where(reg<6,food,np.where(reg<8,clip(1-abs(height-600)/2000),ore))
score[pool]=0
sites=[];edges=[];centres=[];summary=[];rows=[]
unit=2*np.pi*R/w
def xyz(q):
    return np.stack([t.flat[q] for t in (x,y,z)],-1)
def add(a,b,t):
    edges.append([int(a),int(b),t])
for n,budget in enumerate(budgets):
    mask=(reg==n)&(score>(.24 if n<6 else .31))
    options=np.where(mask.ravel())[0]
    count=[1740,1810,1230,1310,1640,1120,650,510,990][n]
    weight=score.flat[options]**3
    if n==8:
        # 44 itinerant kin groups, positions denote service points.
        origins=rng.choice(options,44,replace=False,p=weight/weight.sum())
        delta,group=cKDTree(xyz(origins)).query(xyz(options))
        weight*=np.exp(-delta*R/180)
    pts=rng.choice(options,count,replace=False,p=weight/weight.sum())
    pts=pts[np.argsort(-score.flat[pts]*rng.uniform(.68,1,count))]
    ids=np.arange(len(sites),len(sites)+count)
    m=44 if n==8 else count//19
    if n==8:
        pts[:]=np.concatenate([origins, [p for p in pts if p not in origins]])[:count]
    else:
        chosen=[0];ds=np.full(count,np.inf)
        for _ in range(m-1):
            ds=np.minimum(ds,np.linalg.norm(xyz(pts)-xyz(pts[chosen[-1]]),axis=1))
            chosen.append(np.argmax(ds**.7*score.flat[pts]**2))
        pts=pts[chosen+[t for t in range(count) if t not in chosen]]
    pop=rng.lognormal(0,.92,count)
    pop[:m]*=8 if n==8 else 32
    pop=np.floor(pop*budget*1e6/pop.sum()).astype(int)
    pop[pop.argmax()]+=budget*1000000-pop.sum()
    hubs=ids[:m];centres.extend(hubs)
    tree=cKDTree(xyz(pts[:m]))
    gap,parent=tree.query(xyz(pts))
    for k,p in enumerate(pts):
        role=(0 if food.flat[p]>.52 else 1) if n<6 else (2 if n<8 else 3)
        if k<m and k%4==0 and n<8:role=4
        sites.append([int(p%w),int(p//w),int(pop[k]),n,role,int(ids[parent[k]])])
        if k>=m:add(ids[k],ids[parent[k]],0)
    if n<6:
        rows.extend(hubs)
    else:
        mat=np.linalg.norm(xyz(pts[:m])[:,None]-xyz(pts[:m]),axis=2)
        for aa,bb in zip(*minimum_spanning_tree(mat).nonzero()):add(hubs[aa],hubs[bb],2 if n==8 else 1)
        refs=np.array(rows)
        if n==8:refs=np.array([k for k in centres if sites[k][3] in [6,7]])
        coords=lambda L:xyz(np.array([sites[k][0]+w*sites[k][1] for k in L]))
        distance,near=cKDTree(coords(refs)).query(coords(hubs))
        for t in distance.argsort()[:(6 if n==8 else 3)]:add(hubs[t],refs[near[t]],2 if n==8 else 1)
    summary.append([names[n],budget,count,int(ids[pop.argmax()]),round(float(gap.max()*R))])
rows.sort(key=lambda t:sites[t][0])
for aa,bb in zip(rows,rows[1:]+rows[:1]):add(aa,bb,1)
# Refine corridors by testing transverse offsets, with the same seam as terrain.
def path(edge):
    u,vv,kind=edge
    a,b=sites[u][:2];c,d=sites[vv][:2]
    dx=(c-a+w/2)%w-w/2;dy=d-b
    L=max(1,math.hypot(dx,dy))
    pts=[[a,b]]
    for t in np.arange(4,L-1,4):
        X=a+dx*t/L;Y=b+dy*t/L
        def cost(j):
            x0=round(X+j*dy/L)%w;y0=round(Y-j*dx/L)
            return height[y0,x0]*.0007+pool[y0,x0]*10+.23*j*j+.18*abs(height[y0,x0]-height[pts[-1][1],pts[-1][0]%w])/200
        j=min(range(-2,3),key=cost)
        pts.append([round(X+j*dy/L),round(Y-j*dx/L)])
    pts.append([int(a+dx),d])
    length=sum(math.hypot((s[0]-t[0])*math.cos(lat[s[1],0]),s[1]-t[1])*unit for s,t in zip(pts,pts[1:]))
    return [*edge,round(length),pts[1:-1]]
edges=list(map(path,edges))
A,B,K,distances,_=zip(*edges)
network=coo_matrix((distances,(A,B)),shape=(len(sites),)*2).tocsr()
assert connected_components(network,directed=False)[0]==1
assert len(set(tuple(p[:2]) for p in sites))==len(sites)
assert sum(p[2] for p in sites)==1020000000
assert all(not pool[p[1],p[0]] and (wet[p[1],p[0]]>.2 if p[3]<6 else True) for p in sites)
assert all(sites[p[5]][5]==p[5] for p in sites)
supply=max((e for e in edges if e[2]==0 and 2800<=sites[e[0]][2]<=5000 and sites[e[1]][4]==0 and sites[e[0]][3]==2),key=lambda e:e[3])
history=[]
for n in range(6):
    candidates=[k for k in rows if sites[k][3]==n]
    history.extend(sorted(candidates,key=lambda k:-wet[sites[k][1],sites[k][0]])[:4])
# Density in equal angular cells, exact area on sphere.
den=np.zeros((h//8,w//8),dtype='int64')
for X,Y,p,*_ in sites:den[Y//8,X//8]+=p
area=R**2*(2*np.pi/den.shape[1])*(-np.diff(np.sin(np.linspace(np.pi/2,-np.pi/2,len(den)+1))))[:,None]
assert den.sum()==1020000000 and abs(area.sum()*den.shape[1]-4*np.pi*R**2)<1
classes=[(0,10000),(10000,100000),(100000,1000000),(1000000,10**10)]
def record(k):
    X,Y,N,G,work,hub=sites[k]
    return dict(id=k,region=names[G],population=N,center=hub,altitudeM=int(height[Y,X]),distanceKm=round(float(dist[Y,0])),water=round(float(wet[Y,X]),3),food=round(float(food[Y,X]),3),ore=round(float(ore[Y,X]),3),links=[e[:4] for e in edges if e[0]==k or (e[2] and e[1]==k)])
for n in range(9):
    assert sum(s[2] for s in sites if s[3]==n)==budgets[n]*1000000
assert all(sites[a][5]==b for a,b,k,*_ in edges if not k)
assert sum(1 for a,b,*_ in edges if supply[0] in (a,b))==1
assert all(not(abs(dist[s[1],0])>=310) for s in sites if s[3]<6)
audit=dict(profiles=[record(k) for k in (1743,8854,4855,3572,4640,10042)],regions=summary,classes=[[l,len(q:=[s for s in sites if l<=s[2]<r]),sum(s[2] for s in q)] for l,r in classes],
            supply=[supply,sites[supply[0]],sites[supply[1]]],ponds=int(pool.sum()),channels=len(channels),
            routes=[[k,K.count(k),max(e[3] for e in edges if e[2]==k)] for k in range(3)],
            examples=[[k,sites[k]] for k in [summary[1][3],summary[6][3],supply[1],supply[0],summary[8][3]]],
            waterRange=[float(min(wet[p[1],p[0]] for p in sites if p[3]<6)),1],components=1)
print(json.dumps(audit,ensure_ascii=False))
Path('audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2))
data=dict(R=R,w=w,scale=cfg['minKmPerPixel'],sites=sites,edges=edges,regions=summary,history=history,supply=supply,den=(den/area).round(3).tolist(),base=base,water=water,fog=png(fog*255,fog*255,fog*255),drain=drain,channels=channels)
blob=json.dumps(data,ensure_ascii=False,separators=(',',':'),default=int).encode()
Path('model.json.gz').write_bytes(gzip.compress(blob,compresslevel=5,mtime=0))
