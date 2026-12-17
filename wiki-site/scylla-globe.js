'use strict';
(()=>{
const planet=AtlasPlanet.from(ATLAS_PLANETS,'scylla'), radiusKm=planet.radiusKm;
let geography;
const $=x=>document.getElementById(x), R=Math.PI/180, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), wrap=x=>((x+180)%360+360)%360-180, mix=(a,b,t)=>a+(b-a)*t;
const modes={geography:'География',relief:'Высоты и глубины',tectonics:'Тектоника и геотермальные поля',climate:'Температура поверхности',currents:'Океанические течения (схема)',tides:'Приливная зона (индекс)',biomes:'Биомы',resources:'Минеральные ресурсы (потенциал)',origins:'Исторические ареалы видов',cities:'Поселения (кандидаты)',population:'Пригодность для расселения',transport:'Морские связи (кандидаты)',surface:'Поверхность без атмосферы',space:'Вид с атмосферой',day:'Дневной вид из космоса',night:'Ночной вид из космоса',hydrology:'Гидрография и прибрежные зоны',precipitation:'Осадки (потенциал)',agriculture:'Аквакультура и сельское хозяйство',heat:'Геотермальные поля',storms:'Штормовые пояса',historyRegions:'Исторические региональные ядра (кандидаты)',development:'Хозяйственное освоение шельфа',residence:'Среда постоянного проживания',basins:'Водосборы и реки',salinity:'Солёность океана',waterSupply:'Питьевое водоснабжение',freshwater:'Пресноводные ресурсы',aquaculture:'Морская аквакультура',regions:'Макрорегионы 3290',species:'Видовой состав · смешение',tassarites:'Тассариты · доля населения',shelahs:'Шелахи · доля населения',nirhs:'Нирхи · доля населения',settlements:'Иерархия поселений',rural:'Сельские и хозяйственные узлы',residences:'Закрытые клановые резиденции',kinematics:'Кинематика плит',seismic:'Сейсмический потенциал',crust:'Типы коры',hydrothermal:'Гидротермальный потенциал',geologicalHeritage:'Геологическое наследие',orePotential:'Рудный потенциал',seafloor:'Морфология океанического дна',seafloorGenesis:'Генезис структур дна (гипотеза)',marineBasins:'Океанические бассейны',marineCoasts:'Моря, заливы и проливы (кандидаты)',coastalExposure:'Защищённость побережий',tidalLoad:'Приливная нагрузка (индекс)',landTransport:'Наземные магистрали',seaTransport:'Морские маршруты',underTransport:'Подводные связи',airTransport:'Авиация и космопорты',siteAudit:'Сверка поселений',localAccess:'Местная транспортная доступность',censusHierarchy:'Реестр поселений · классы',censusDensity:'Население и города',clanRoots:'Исторические ядра кланов',clanEarly:'Ранняя оседлость',clanCopper:'Медный век и обмен',clanCouncil:'Становление Совета',clanIndustrial:'Индустриализация',clanPresence:'Современное клановое присутствие'};
// Grouped menu is populated after layer metadata is defined.
const centers=[[-112,36,43,29,0],[-45,40,22,14,0],[53,37,40,24,1],[110,22,29,15,1],[147,42,20,15,1],[-100,-12,27,12,2],[-53,-17,22,10,2],[3,-6,18,9,2],[40,-54,22,9,3],[88,-62,20,8,3],[130,-49,17,9,3],[-155,-34,12,8,4],[165,-20,14,9,4],[-16,62,16,9,4]];
const radiansCosine=new Map(centers.map(c=>[c,Math.cos(c[1]*R)/c[2]]));
const rad=(lo,la,c)=>Math.hypot(wrap(lo-c[0])*radiansCosine.get(c),(la-c[1])/c[3]);
// Seam-free three-dimensional coherent noise, evaluated on the unit sphere.
function hash(x,y,z){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295*2-1}
function noise(x,y,z){let a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),u=x-a,v=y-b,w=z-c;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);return mix(mix(mix(hash(a,b,c),hash(a+1,b,c),u),mix(hash(a,b+1,c),hash(a+1,b+1,c),u),v),mix(mix(hash(a,b,c+1),hash(a+1,b,c+1),u),mix(hash(a,b+1,c+1),hash(a+1,b+1,c+1),u),v),w)}
function sphere(lo,la){return [Math.cos(la*R)*Math.cos(lo*R),Math.cos(la*R)*Math.sin(lo*R),Math.sin(la*R)]}
function fb(x,y,z,f=5){let v=0,a=.52;for(let i=0;i<5;i++,f*=2.07,a*=.49)v+=a*noise(x*f+11,y*f-7,z*f+3);return v}
function field(lo,la,x,y,z){let n=fb(x,y,z,8),warp=fb(x+1,y-2,z,3),warp2=fb(x-3,y,z+1,4);let best=-9,zone=0;
for(const c of centers){let d=rad(lo+warp*19,la+warp2*13,c),q=1-d+n*(c[4]===0?.44:.9);if(c[4]!==0)q+=.16*noise(x*24+3,y*24,z*24);if(q>best){best=q;zone=c[4]}}
return [best,zone,n]}
const plates=[[-120,45,0],[-35,58,1],[65,40,2],[155,25,3],[-100,-35,4],[-5,-12,5],[75,-65,6],[165,-48,7],[-170,75,8]];
function plate(lo,la){
 const r=sphere(lo,la);
 let a=-2,b=-2,id=0;
 for(let i=0;i<centers3.length;i++){
  const d=dot(r,centers3[i]);
  if(d>a){b=a;a=d;id=i}else if(d>b)b=d;
 }
 return [id,(Math.acos(clamp(b,-1,1))-Math.acos(clamp(a,-1,1)))/R];
}
function heat(lo,la){let v=0;for(const c of centers.slice(8,11)){let d=rad(lo,la,c);v=Math.max(v,Math.exp(-d*d*3))}return v}
function climate(lo,la,z,n){let ab=Math.abs(la),t=27-18*Math.pow(ab/90,1.25);return t-Math.max(0,z)*.0055+2.2*n+1.3*Math.sin(lo*R*2)*Math.sin(la*R*2)}
// Retain the shape of the bathymetric distribution when the depth limit changes.
const depthEdges=[0,200,1000,2000,4000,6000,7000,8000]
  .map(depth=>-depth*(planet.surface.oceanMaximumDepthM/8000));
function oceanElevation(fieldValue, cuts) {
 const last=depthEdges.length-2;
 let band=0;
 while(band<last&&fieldValue<cuts[band+1])band++;
 const high=cuts[band];
 const low=band===last?Math.min(cuts[band+1],high-.01):cuts[band+1];
 return mix(depthEdges[band],depthEdges[band+1],clamp((high-fieldValue)/(high-low),0,1));
}
const W=1536,H=W/2,N=W*H;
const modelWidth=planet.geography.modelWidth;
const Z=new Float32Array(N), A=new Uint8Array(N), NF=new Float32Array(N);
const PF=new Uint8Array(N), EF=new Float32Array(N), HF=new Float32Array(N);
const TF=new Float32Array(N), UF=new Float32Array(N), DF=new Uint8Array(N);
const RF=new Uint8Array(N), POP=new Float32Array(N), cities=[];
let channels,terrain,HY,REG,regionalTotals,SITES,TECT,GEO,MORPH,MAR,COAST,NET,CENSUS,ACCESS,WATER;
function prepareWater(){
 terrain.water??=waterConnectivity(terrain.z,terrain.w,terrain.h);
 if(HY)return;
 const {w,h}=terrain,z=terrain.z.slice(),step=360/w;
 for(let k=0;k<z.length;k++)if(z[k]>=0){
   const lon=(k%w+.5)*step-180,lat=90-(Math.floor(k/w)+.5)*step;
   z[k]=deformation(lon,lat,z[k]);
 }
 HY=drainage({...terrain,z});
 // Interpolate the 8 m inundation contour, instead of drawing entire cells.
 const margins=new Int8Array(z.length);
 for(let k=0;k<z.length;k++)margins[k]=HY.lake[k]?clamp(Math.ceil(HY.filled[k]-z[k]-8),1,12):
   -clamp(Math.ceil(8-HY.filled[k]+z[k]),1,12);
 const margin=AtlasGeography.gridField(margins,w,h);
 HY.lakeAt=(x,y)=>margin(x,y)>0;
 channels=AtlasGeography.valleys(riverLines(HY),radiusKm);
 // The fitted paths now carry the water levels for all mapped reaches.
 delete HY.filled;
}
function prepareMarine(){
 MAR??=marineModel();
 COAST??=coastalModel();
}
// Test the same displaced shoreline and lake mask as the globe. Preserve every census quota.
const centerOf=k=>[-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H];
function alignCensus(c,levels=at,lakes=HY.lake){
 const byId=new Map(SITES.map(s=>[s.id,s])),taken=new Set(),fixed=new Map();
 const report={shore:0,lake:0,depth:0,overlap:0,moved:0,people:0,maxKm:0,remaining:0};
 function problem(k,g){
   const [x,y]=centerOf(k),z=levels(x,y);
   if((z>=0)!==(g<2))return 'shore';
   if(g<2&&(lakes===HY.lake?HY.lakeAt(x,y):lakes[terrain.cell(x,y,Z[k])]))return 'lake';
   if(REG[k]!==7&&g>=2&&z< -200)return 'depth';
 }
 c.popCell.fill(0);c.unitCell.fill(0);c.levelCell.fill(0);
 let hash=2166136261;
 for(let i=0;i<c.cell.length;i++){
   let k=c.cell[i],g=c.env[i],r=c.reg[i],major=c.cls[i]<=2,p=c.people[i];
   const issue=problem(k,g)||(major&&taken.has(k)?'overlap':null);
   if(issue){
    report[issue]++;
    let dest=major?undefined:fixed.get(k),best=Infinity;
    const [x,y]=centerOf(k);
    if(dest===undefined){
     for(let ring=1;ring<Math.max(W,H);ring++){
       for(let dy=-ring;dy<=ring;dy++){
        const row=Math.floor(k/W)+dy;if(row<0||row>=H)continue;
        for(let dx=-ring;dx<=ring;dx+=Math.abs(dy)===ring?1:2*ring){
         let j=row*W+(k%W+dx+W)%W;
         if(REG[j]!==r||RF[j]!==g||!POP[j]||major&&taken.has(j)||problem(j,g))continue;
         const cost=distance(x,y,...centerOf(j));
         if(cost<best){best=cost;dest=j}
        }
       }
       if(dest!==undefined&&ring*Math.max(.1,Math.cos(y*R))*360/W>best)break;
     }
     if(dest===undefined&&issue==="overlap")dest=k; if(dest===undefined)throw Error('Нет подходящей ячейки "+issue+" "+r+" "+g+" для SC'+(i+1));
     if(!major)fixed.set(k,dest);
    }
    report.maxKm=Math.max(report.maxKm,planet.arcKm(distance(x,y,...centerOf(dest))));
    report.moved++;report.people+=p;c.cell[i]=k=dest;
    const site=byId.get(c.anchorByRow[i]);if(site){[site.lo,site.la]=centerOf(k);site.z=Z[k]}
   }
   if(major&&taken.has(k))report.shared=(report.shared||0)+1; if(major)taken.add(k);
   c.popCell[k]+=p;c.unitCell[k]++;c.levelCell[k]=Math.max(c.levelCell[k],7-c.cls[i]);
   if(problem(k,g)||RF[k]!==g||REG[k]!==r)report.remaining++;
   for(let v of [k,p,c.cls[i]+7*g+28*r])hash=Math.imul(hash^v,16777619);
 }
 if(report.remaining||c.popCell.reduce((a,b)=>a+b,0)!==1500000000)throw Error('Ошибка сверки переписи');
 Object.assign(c.stats,{majorOverlap:report.shared||0,checksum:(hash>>>0).toString(16),alignment:report});
}
let nightCentres=[],supplyPath,routeAudit;
function corridor(a,b,mode){
 const dx=wrap(b[0]-a[0]),dy=b[1]-a[1],metric=Math.max(.18,Math.cos((a[1]+b[1])*R/2));
 const h=Math.max(.038,Math.hypot(dx*metric,dy)/200),pad=28;
 const w=Math.ceil(Math.abs(dx*metric)/h)+pad*2+1,rows=Math.ceil(Math.abs(dy)/h)+pad*2+1;
 const start=pad*w+pad,end=(rows-pad-1)*w+w-pad-1;
 const points=new Array(w*rows);
 function pos(k){return points[k]??=(k===start?a:k===end?b:[wrap(a[0]+(k%w-pad)*h*(dx<0?-1:1)/metric),a[1]+(Math.floor(k/w)-pad)*h*(dy<0?-1:1)])}
 function fits(x,y){
  if(Math.abs(y)>=90)return false;
  const z=at(x,y);
  return mode==='land'?z>=0:z<0&&(mode!=='under'||z>=-200);
 }
 const parents=new Int32Array(w*rows).fill(-1),q=[start];parents[start]=start;
 for(let i=0;i<q.length;i++){
  const k=q[i],p=pos(k);
  if(k===end){
   const path=[];for(let j=k;j!==start;j=parents[j])path.push(pos(j));
   return [...path,a].reverse();
  }
  for(const off of [w+1,w,1,w-1,1-w,-1,-w,-w-1]){
   const j=k+off;if(j<0||j>=parents.length||parents[j]!==-1||Math.abs(j%w-k%w)>1)continue;
   const v=pos(j);if(!fits(...v))continue;
   let ok=true;const steps=Math.max(2,Math.ceil(planet.arcKm(distance(...p,...v))/1.4));
   for(let z=1;z<steps;z++)if(!fits(wrap(p[0]+wrap(v[0]-p[0])*z/steps),p[1]+(v[1]-p[1])*z/steps)){ok=false;break}
   if(ok){q.push(j);parents[j]=k}
  }
 }
}
function inspectRoutes(){
 const result={};
 const site=new Map(SITES.map(p=>[p.id,[p.lo,p.la]]));
 for(const e of NET.edges){
  if(e.mode==='air')continue;
  const stats=result[e.mode]??={total:0,rerouted:0,transfers:0,broken:0};
  stats.total++;
  if(e.mode!=='land'){
   const clearance=e.mode==='under'?(x,y)=>{const h=at(x,y);return Math.min(-h-.01,h+200)}:(x,y)=>-at(x,y)-.01;
   const points=e.path.map(NET.coord);
   for(const [where,id] of [[0,e.a],[1,e.b]]){
    const p=site.get(id);if(clearance(...p)>=0)where?points.push(p):points.unshift(p);
   }
   e.sections=AtlasRivers.road(points,clearance,planet);
   if(!e.sections.length&&points.length===1)e.sections=[points];
  }
  if(e.sections.length>1){
   const merged=[e.sections[0]];
   for(const next of e.sections.slice(1)){
    const last=merged.at(-1),a=last.at(-1),b=next[0];
    const via=distance(...a,...b)<1e-6?[a]:corridor(a,b,e.mode);
    if(via){last.push(...via.slice(1,-1),...next);stats.rerouted++}
    else{(e.transfer??=[]).push([a,b]);merged.push(next);stats.transfers++}
   }
   e.sections=merged;
  }
  if(!e.sections.length)stats.broken++;
 }
 return result;
}
function supplyExample(){
 if(supplyPath)return supplyPath;
 ACCESS??=accessModel();
 const profile=supplyDetails().profiles.industrialUnder;
 const edges=profile.trunkToCapital.map(l=>NET.edges[l.id]);
 const cut=edges[0],origin=SITES.find(s=>s.id===profile.trunkAnchor);
 const seen=new Set([origin.id]);
 for(let id of seen)for(let e of NET.edges)if(e!==cut&&(e.a===id||e.b===id))seen.add(e.a===id?e.b:e.a);
 const detour=seen.has(SITES.find(s=>s.type==='capital').id);
 return supplyPath={profile,edges,cut,origin,detour};
}

let interrupted=false,returnCamera;
function focusSupply(block){
 if(!terrain)return;
 returnCamera??=[lon,lat,zoom];
 interrupted=block;
 supplyNote.previousElementSibling.textContent=block?'Восстановить подвоз':'Перекрыть первое плечо';
 setView('transport');prepareSociety();
 const {origin}=supplyExample();lon=origin.lo;lat=origin.la;zoom=1.35;
 syncView();paint();
}
function leaveSupply(){
 if(returnCamera){[lon,lat,zoom]=returnCamera;returnCamera=null}
 interrupted=false;supplyNote.textContent='';
 supplyNote.previousElementSibling.textContent='Перекрыть первое плечо';
}
const supplyNote=AtlasTools.panel({
 'Подвоз к шельфовому городу':()=>focusSupply(false),
 'Перекрыть первое плечо':()=>focusSupply(!interrupted)
});
function preparePhysicalGrid(){
 if(WATER)return;
 prepareWater();
 const labels=new Int32Array(N);
 for(let j=0;j<H;j++){
  const lat=90-(j+.5)*180/H;
  for(let i=0;i<W;i++){
   const lon=-180+(i+.5)*360/W,k=j*W+i,z=geography.baseHeight(lon,lat);
   const p=terrain.cell(lon,lat,z),[id,edge]=plate(lon,lat);
   Z[k]=z;A[k]=terrain.zone[p];NF[k]=terrain.noiseField[p];
   PF[k]=id;EF[k]=edge;HF[k]=heat(lon,lat);TF[k]=climate(lon,lat,z,NF[k]);
   if(z<0)labels[k]=terrain.water.labels[p];
  }
 }
 WATER={labels,main:terrain.water.main};
}
function prepareSociety(){
 if(CENSUS)return;
 preparePhysicalGrid();
// Candidate sites, ranked within each geological region. A shore site requires nearby sea and positive elevation.
function choose(c,type){let best=-Infinity,p=null;for(let d=-1;d<=1.001;d+=.10)for(let e=-1;e<=1.001;e+=.10){let lo=wrap(c[0]+d*c[2]),la=c[1]+e*c[3],z=censusHeight(lo,la),k=index(lo,la);let near=Infinity;for(let dx of [-1,0,1])for(let dy of [-1,0,1]){if(!dx&&!dy)continue;let v=censusHeight(lo+dx*1.3/Math.max(.35,Math.cos(la*R)),la+dy*1.3);if((v>=0)!==(z>=0))near=1}
if(type==='coast'&&!(z>2&&z<280&&near<2))continue;if(type==='inland'&&!(z>80&&z<1000&&near===Infinity))continue;if(type==='under'&&!(z<-12&&z>-170))continue;
let score=TF[k]*.07-Math.abs(z-(type==='inland'?260:type==='under'?-45:45))/220-Math.hypot(d,e)*.38+NF[k]*.2;if(score>best){best=score;p=[lo,la,c[4],type]}}return p}
for(const c of centers){for(let type of ['coast','inland','under']){let p=choose(c,type);if(p)cities.push(p)}}
let groups=[[],[],[],[]],shelfCells=[],pweights=[0,0,0,0],target=[675e6,225e6,525e6,75e6];
for(let j=0;j<H;j++){let la=90-(j+.5)*180/H,w=Math.cos(la*R);for(let i=0;i<W;i++){let k=j*W+i,z=Z[k],lo=-180+(i+.5)*360/W;if(z< -200||z>1600)continue;let u=0;
for(const p of cities){let dx=wrap(lo-p[0])*Math.cos(la*R),dy=la-p[1],d=dx*dx+dy*dy;if(d>196)continue;let r=p[3]==='coast'?28:p[3]==='under'?18:16;u=Math.max(u,Math.exp(-d/r))}
let suitability=clamp((TF[k]-5)/22,.12,1)*clamp(1-Math.max(0,z)/1800,.1,1);
u=clamp((u*.86+.14*clamp(NF[k]+.5,0,1))*suitability,0,1);UF[k]=u;
let coast=false;if(z>=0){for(let dx of [-2,0,2])for(let dy of [-2,0,2])if(registrationHeight(lo+dx/Math.max(.35,Math.cos(la*R)),la+dy)<0)coast=true;RF[k]=coast?0:1;groups[RF[k]].push(k)}
else{shelfCells.push([k,u,w]);RF[k]=2;groups[2].push(k)}
}}
shelfCells.sort((a,b)=>b[1]-a[1]);let sw=shelfCells.reduce((v,c)=>v+c[2],0),acc=0;
for(const [k,u,w] of shelfCells){let q=acc/sw;DF[k]=q<.05?1:q<.15?2:q<.30?3:q<.45?4:5;acc+=w;if(DF[k]===1&&Z[k]>-18&&NF[k]>.05){RF[k]=3;groups[3].push(k)}}
for(let k of groups[2])if(RF[k]===3)continue;else if(DF[k]>2)UF[k]*=.08;
for(let g=0;g<4;g++)for(const k of groups[g]){if(RF[k]!==g)continue;let w=Math.cos((90-(Math.floor(k/W)+.5)*180/H)*R);let q=Math.pow(UF[k],2.4);if(g===2&&DF[k]!==1)q*=.035;pweights[g]+=q*w;POP[k]=q}
let cellArea=4*Math.PI*radiusKm*radiusKm/(W*H*2/Math.PI);
for(let g=0;g<4;g++)for(const k of groups[g])if(RF[k]===g)POP[k]=pweights[g]>0?POP[k]*target[g]/pweights[g]/cellArea:0;
 regionalize();
 const censusLakes=settlementNetwork();
 TECT??=tectonicModel();
 GEO=geologicalAudit();
 MORPH=seafloorModel();
 prepareMarine();
 CENSUS=censusModel();
 alignCensus(CENSUS,registrationHeight,censusLakes);
 CENSUS.stats.referenceChecksum=CENSUS.stats.checksum;
 CENSUS.referenceCell=CENSUS.cell.slice();
 alignCensus(CENSUS);
 NET=transportModel();routeAudit=inspectRoutes();
 for(let i=0;i<CENSUS.cell.length;i++)if(CENSUS.people[i]>=12000){
 const [lon,lat]=centerOf(CENSUS.cell[i]);nightCentres.push({lon,lat,population:CENSUS.people[i],factor:CENSUS.env[i]===2?.32:1})}
 
}
const referenceRiverViews=new Set(['geography','regions','historyRegions','clanRoots','transport','landTransport','localAccess','settlements','rural']);
const urbanViews=new Set(['day','night','biomes','cities','settlements','transport','landTransport','regions','agriculture','aquaculture','development']);
let urbanLand,urbanShallows;
function prepareUrban(){
 if(urbanLand)return;
 const anchors=new Map(SITES.map(site=>[site.id,site]));
 const approaches=new Map();
 for(const edge of NET.edges){
  if(edge.mode!=='land'&&edge.mode!=='under')continue;
  for(const id of [edge.a,edge.b]){
   if(!approaches.has(id))approaches.set(id,[]);
   approaches.get(id).push(...edge.sections);
  }
 }
 const sites=[];
 for(let i=0;i<CENSUS.stats.count;i++){
  const id=CENSUS.anchorByRow[i],site=anchors.get(id);
  if(!site&&CENSUS.cls[i]>2)continue;
  const cell=CENSUS.cell[i];
  const lon=site?.lo??(-180+(cell%W+.5)*360/W);
  const lat=site?.la??(90-(Math.floor(cell/W)+.5)*180/H);
  const height=at(lon,lat);
  const headings=AtlasGeography.roadHeadings(radiusKm,lon,lat,approaches.get(id)??[]);
  sites.push({lon,lat,height,population:CENSUS.people[i],headings});
 }
 urbanLand=AtlasGeography.urbanFabric(radiusKm,sites.filter(site=>site.height>=0));
 urbanShallows=AtlasGeography.urbanFabric(radiusKm,sites.filter(site=>site.height<0));
}
function urbanCoverage(lon,lat,height,landUse=false,cell){
 if(height>=0){
  if(HY.lakeAt(lon,lat))return 0;
  return landUse?urbanLand.landUse(lon,lat,height):urbanLand(lon,lat,height);
 }
 return height>=-200?urbanShallows(lon,lat,height):0;
}
const hydrologyViews=new Set(['hydrology','basins','salinity','waterSupply','freshwater']);
function prepareMode(mode){
 if(['tectonics','seismic','kinematics','crust','hydrothermal'].includes(mode)){
  preparePhysicalGrid();TECT??=tectonicModel();return;
 }
 if(['climate','precipitation','heat'].includes(mode)){preparePhysicalGrid();return;}
 if(mode==='geography'){prepareWater();return;}
 if(mode==='relief'){prepareWater();return;}
 if(hydrologyViews.has(mode)){prepareWater();prepareMarine();return;}
 prepareSociety();
 if(urbanViews.has(mode))prepareUrban();
 if(['localAccess','transport','landTransport'].includes(mode))ACCESS??=accessModel();
}

const regionNames=['Северные шельфовые архипелаги','Побережья полуконтинента','Внутренние районы полуконтинента','Экваториальные лагуны','Южные геотермальные архипелаги','Транспортные узлы','Периферийные архипелаги','Океаническая периферия'];
const regionColors=[[98,157,191],[184,158,104],[128,175,104],[70,182,163],[172,125,179],[223,153,95],[155,169,123],[64,100,140]];
const regionTarget=[[160,17.5,215,17.5],[225,20,90,10],[0,170,0,0],[145,7.5,115,20],[45,2.5,35,2.5],[70,2.5,42.5,12.5],[30,5,20,7.5],[0,0,7.5,5]];
const speciesShares=[[70,20,10],[63,27,10],[72,18,10],[35,55,10],[25,15,60],[50,35,15],[50,25,25],[45,20,35]];
function regionalize(){
 const N=W*H,weights=Array.from({length:8},()=>[0,0,0,0]),cellArea=2*Math.PI*Math.PI*radiusKm*radiusKm/N;
 REG=new Uint8Array(N);
 // R06 is a set of candidate transport nodes, not a continuous territory.
 const ports=cities.filter(p=>p[3]==='coast'&&p[2]!==3).filter((p,i)=>i%3===1);
 const offshore=[[ -170,5],[32,-22],[ -12,-48],[172,5],[ -95,-65],[98,1]];
 for(let j=0;j<H;j++){let la=90-(j+.5)*180/H,w=Math.cos(la*R)*cellArea;
 for(let i=0;i<W;i++){let k=j*W+i,z=Z[k],lo=-180+(i+.5)*360/W,g=RF[k],a=A[k],r=a===0?(z>=0&&g===1?2:1):a===1?0:a===2?3:a===3?4:6;
 if(z< -200){r=7;POP[k]=0;let d=Infinity;for(let p of offshore)d=Math.min(d,Math.hypot(wrap(lo-p[0])*Math.cos(la*R),la-p[1]));if(d<4){g=NF[k]>.04?3:2;RF[k]=g;POP[k]=Math.exp(-d*d/2)*.1;} }
 else if(z<=1600){let d=Infinity;for(let p of ports)d=Math.min(d,Math.hypot(wrap(lo-p[0])*Math.cos(la*R),la-p[1]));if(d<3.8)r=5;
 // Surface installations are a distinct residence category; include sparse suitable shallow cells.
 if(z<0&&DF[k]<=2&&DF[k]>0&&z>-45&&NF[k]>.015){g=3;RF[k]=3;}
 if(r===2&&g!==1)r=1;
 if(z>=0&&g===1&&a===0&&r!==5){r=2;}
 }
 REG[k]=r;
 let q=0;if(z>=0&&z<=1600)q=Math.pow(UF[k],2.4);else if(z<0&&z>=-200&&DF[k]>0&&DF[k]<=2)q=Math.pow(UF[k],2.4)*(DF[k]===1?1:.035);else if(r===7)q=POP[k];
 if(!regionTarget[r][g])q=0;
 POP[k]=q;weights[r][g]+=q*w;
 }}
 // R02 inland is the near-coastal inland belt, distinct from R03 deep interior.
 for(let j=0;j<H;j++){let la=90-(j+.5)*180/H,w=Math.cos(la*R)*cellArea;for(let i=0;i<W;i++){let k=j*W+i;if(REG[k]!==2||RF[k]!==1||POP[k]<=0)continue;let lo=-180+(i+.5)*360/W,near=false;for(let dx of [-5,0,5])for(let dy of [-5,0,5])if(registrationHeight(lo+dx/Math.max(.35,Math.cos(la*R)),la+dy)<0)near=true;if(near){weights[2][1]-=POP[k]*w;weights[1][1]+=POP[k]*w;REG[k]=1;}}}
 // All positive matrix cells must have geographical support. Never silently lose population.
 for(let r=0;r<8;r++)for(let g=0;g<4;g++)if(regionTarget[r][g]&&! (weights[r][g]>0))throw Error('Missing regional support R'+(r+1)+'/'+g);
 regionalTotals=Array.from({length:8},()=>[0,0,0,0]);
 for(let j=0;j<H;j++){let w=Math.cos((90-(j+.5)*180/H)*R)*cellArea;for(let i=0;i<W;i++){let k=j*W+i,r=REG[k],g=RF[k];POP[k]=weights[r][g]>0?POP[k]*regionTarget[r][g]*1e6/weights[r][g]:0;regionalTotals[r][g]+=POP[k]*w;}}
}


const siteTypes={capital:['Столица (кандидат)','#ffe176',5.5],metro:['Крупная агломерация','#f1b665',4],regional:['Региональный город','#e4dfb8',2.8],inland:['Внутренний город','#aacd86',2.8],under:['Подводный город','#65c6e8',2.8],farm:['Наземное хозяйство','#8fc26b',1.8],aqua:['Морское хозяйство','#4fd6bb',1.8],industry:['Промышленный комплекс','#d49b7b',2.2],offshore:['Океанический комплекс','#87a3e3',2.2],residence:['Закрытая резиденция','#d7a2eb',2.5]};
function settlementNetwork(){
 // Historical settlement ranking uses reference runoff. The placement check,
 // displayed lakes, catchments and salinity all use the revised drainage.
 const reference=drainage(terrain,true);
 SITES=[];let serial=0;
 const candidates=Array.from({length:8},()=>[]);
 // Sample the common raster at approximately one degree; coordinates are actual cell centres.
 const stride=Math.max(1,Math.floor(W/360));
 for(let j=0;j<H;j+=stride){let la=90-(j+.5)*180/H;
 for(let i=0;i<W;i+=stride){let k=j*W+i,z=Z[k],lo=-180+(i+.5)*360/W,r=REG[k],g=RF[k];
 if(z>1600||z< -200&&POP[k]<=0)continue;
 let hy=HY.index(lo,la),slope=Math.max(Math.abs(censusHeight(lo+.6,la)-z),Math.abs(censusHeight(lo,la+.6)-z));
 let shore=0,landAround=0,shallow=0,water=0;
 for(let dy of [-1,0,1])for(let dx of [-1,0,1]){if(!dx&&!dy)continue;let v=censusHeight(lo+dx*.9/Math.max(.4,Math.cos(la*R)),la+dy*.9);if(v>=0)landAround++;else{water++;if(v>=-200)shallow++;}}
 shore=water>0&&landAround>0?1:0;
 candidates[r].push({lo,la,k,z,g,r,shore,landAround,shallow,slope,flow:reference.flow[hy],wet:reference.wet[hy],pop:POP[k],u:UF[k],df:DF[k],heat:HF[k]});
 }}
 const add=(c,type,clan=null)=>{let p={id:'S'+String(++serial).padStart(3,'0'),lo:c.lo,la:c.la,r:c.r,g:c.g,z:c.z,type,clan};SITES.push(p);return p};
 const rank=(r,type,count,minDist,filter,score,clan=null)=>{
 let list=candidates[r].filter(filter).map(c=>[c,score(c)]).sort((a,b)=>b[1]-a[1]);
 for(let [c] of list){if(count<=0)break;if(SITES.some(p=>distance(c.lo,c.la,p.lo,p.la)<(p.type==='residence'?Math.min(minDist,1):minDist)))continue;add(c,type,clan);count--;}
 };
 const coast=c=>c.z>=2&&c.z<=300&&c.g===0&&c.shore&&c.shallow>=1;
 const urban=c=>Math.log1p(c.pop)+c.u*2-c.slope/400;
 // Capital: R04 coast, prefer sheltered nearshore water and moderate elevation, not the warmest pixel alone.
 let cp=candidates[3].filter(c=>coast(c)&&c.landAround>=3&&c.shallow>=2).sort((a,b)=>(urban(b)+b.landAround*.3+b.shallow*.2-Math.abs(b.z-65)/150)-(urban(a)+a.landAround*.3+a.shallow*.2-Math.abs(a.z-65)/150))[0];
 if(!cp)cp=candidates[3].filter(coast).sort((a,b)=>urban(b)-urban(a))[0];
 if(!cp)throw Error('No coastal capital candidate');
 add(cp,'capital');
 const metro=[3,3,0,2,1,2,1,0], regional=[5,5,4,5,3,4,4,0], rural=[5,8,12,5,2,2,6,0], aqua=[7,5,0,8,3,3,5,0];
 for(let r=0;r<8;r++){
 rank(r,'metro',metro[r],5,coast,urban);
 rank(r,'regional',regional[r],3,c=>coast(c)||c.z>40&&c.z<800&&c.g===1&&c.pop>0,urban);
 rank(r,'inland',r===2?6:r===1?2:1,3,c=>c.g===1&&c.z>30&&c.z<900&&c.pop>0, c=>urban(c)+Math.log1p(c.flow)*.3);
 rank(r,'under',r===0?8:r===3?5:r===7?3:3,2.4,c=>c.z< -12&&c.g===2&&c.pop>0&&(r===7||c.z>=-200),urban);
 rank(r,'farm',rural[r],1.7,c=>c.z>=0&&c.z<550&&c.pop>0,c=>c.wet*3+Math.log1p(c.flow)*.4-c.slope/250-c.u);
 rank(r,'aqua',aqua[r],1.7,c=>c.z<0&&c.z>=-200&&c.df===3,c=>c.wet+c.shallow*.12-c.slope/600);
 rank(r,'industry',r===4?5:r===0?4:r===7?2:2,2,c=>c.z>=-200&&c.z<550&&(c.df===2||c.z>=0&&c.pop>0)||r===7&&c.pop>0,c=>c.heat*3+urban(c));
 }
 rank(7,'offshore',6,2,c=>c.z< -200&&c.pop>0,urban);
 // One provisional residence per ruling clan; closed sites, not territorial polygons.
 for(const [clan,r] of [['K01',0],['K02',1],['K03',3],['K04',4],['K05',5],['K06',3],['K07',0]])rank(r,'residence',1,1.3,c=>coast(c)&&c.landAround>=2,c=>c.landAround*.4+c.shallow*.3-c.u*.4-Math.abs(c.z-90)/150,clan);
 return reference.lake;
}
function nearbySite(lo,la){let best=null,d=Infinity;for(let p of SITES){let q=distance(lo,la,p.lo,p.la);if(q<d){best=p;d=q}}return d<2?best:null}


/* Existing plate centres and terrain are immutable inputs to this scenario.
   Angular velocities use a common arbitrary reference frame, mm/yr at surface.
   They are not independent per-boundary arrows. */
const plateMotion=[
 [0,0.8,-0.5], [1,-0.3,0.9], [2,0.6,0.3], [3,-0.5,-0.6],
 [4,-0.2,0.5], [5,0.2,1.1], [6,0.1,-1.7], [7,0.7,0.7], [8,-0.4,0.2]
];
const {dot,subtract,scaledRotation,boundaryRates}=AtlasPlanet;
const plateOmega=plates.map((p,i)=>{
 const lo=p[0]*R,la=p[1]*R,r=sphere(p[0],p[1]),m=plateMotion[i];
 const east=[-Math.sin(lo),Math.cos(lo),0];
 const north=[-Math.sin(la)*Math.cos(lo),-Math.sin(la)*Math.sin(lo),Math.cos(la)];
 return scaledRotation(r,east,north,m[1],m[2],planet.tectonics.referenceSpinMmPerYear);
});
 const centers3=plates.map(p=>sphere(p[0],p[1]));
 function classify(a,b,lo,la){
  const r=sphere(lo,la),axis=subtract(centers3[b],centers3[a]);
  const projection=dot(axis,r), tangent=subtract(axis,r.map(v=>v*projection));
  const length=Math.max(1e-12,Math.hypot(...tangent));
  return boundaryRates(plateOmega[a],plateOmega[b],r,tangent.map(v=>v/length),planet.tectonics);
 }
// Same spherical Voronoi boundaries and Euler rotations as G03.
// Store displacement separately so the census keeps its reference grid.
let deformation;
function plateRelief(){
 const w=1536,h=w/2,land=new Float32Array(w*h),sea=new Float32Array(w*h);
 const bell=(d,width)=>Math.exp(-d*d/(width*width));
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const lo=(i+.5)*360/w-180,la=90-(j+.5)*180/h,r=sphere(lo,la),k=j*w+i;
  let a=-1,b=-1,first=-2,second=-2;
  for(let p=0;p<centers3.length;p++){
   const score=dot(r,centers3[p]);
   if(score>first){second=first;b=a;first=score;a=p}
   else if(score>second){second=score;b=p}
  }
  const span=Math.sqrt(2-2*dot(centers3[a],centers3[b]));
  const d=radiusKm*Math.asin(clamp((first-second)/span,0,1));
  if(d>520)continue;
  const q=classify(a,b,lo,la);
  const amplitude=clamp(q.speed/1.65,0,1)*(.88+.34*noise(r[0]*22,r[1]*22,r[2]*22));
  if(q.type===2){
   land[k]=amplitude*(860*bell(d,108)+255*bell(d-198,85)-156*bell(d-137,42));
   sea[k]=amplitude*(-1390*bell(d,62)+345*bell(d-151,79));
  }else if(q.type===1){
   land[k]=amplitude*(275*bell(d-92,63)-365*bell(d,46));
   sea[k]=amplitude*(735*bell(d,211)+472*bell(d-66,52)-364*bell(d,39));
  }else if(q.type===3){
   land[k]=-145*amplitude*bell(d,48);sea[k]=-210*amplitude*bell(d,60);
  }
 }
 // Smooth junctions of three plates and wrap across the date line.
 function sample(values){
  const filtered=new Float32Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=j*w+i;
   filtered[k]=(4*values[k]+values[j*w+(i+w-1)%w]+values[j*w+(i+1)%w]
     +values[j?k-w:k]+values[j<h-1?k+w:k])/8;
  }
  return AtlasGeography.gridField(filtered,w,h);
 }
 const lift=sample(land),floor=sample(sea);
 return (lo,la,z)=>{
  if(z>0)return clamp(z+lift(lo,la)*Math.min(1,z/400),.01,3600);
  if(z>=-200)return z;
  return clamp(z+floor(lo,la)*Math.min(1,(-z-200)/1250),-planet.surface.oceanMaximumDepthM,-200.01);
 };
}
function physicalHeight(lo,la){return deformation(lo,la,geography.height(lo,la))}
function tectonicModel(){
 const N=W*H,boundary=new Uint8Array(N),seis=new Float32Array(N),crust=new Uint8Array(N),hydro=new Float32Array(N),edges=[],pairs={};
 const areaByType=[0,0,0,0,0];let maxSpeed=0;
 for(let j=0;j<H;j++){let la=90-(j+.5)*180/H;
 for(let i=0;i<W;i++){let k=j*W+i,z=Z[k],lo=-180+(i+.5)*360/W,a=PF[k],b=-1,best=Infinity;
 // The second-nearest plate at this location defines the existing Voronoi boundary.
 let r=sphere(lo,la);for(let p=0;p<9;p++)if(p!==a){let d=1-dot(r,centers3[p]);if(d<best){best=d;b=p}}
 let q=classify(a,b,lo,la),near=Math.exp(-Math.pow(EF[k]/2.5,2));
 if(EF[k]<1.4)boundary[k]=q.type;
 // Sedimented continental platforms are inferred from the existing geography, not generated anew.
 crust[k]=z>=0?0:z>=-200?1:2;
 if(z<0&&q.type===1&&near>.65&&z<-200)crust[k]=3;
 seis[k]=clamp(near*q.speed/3*(q.type===2?1:q.type===3?.9:.65)+HF[k]*.18,0,1);
 // Retain original geothermal centres; add plausible spreading-related potential.
 hydro[k]=z<0?clamp(HF[k]*.72+(q.type===1?near*.28*q.speed/2:0),0,1):HF[k]*.6;
 for(let [ni,nj] of [[(i+1)%W,j],[i,j+1]]){if(nj>=H)continue;let kk=nj*W+ni,bb=PF[kk];if(bb===a)continue;let blo=wrap(lo+(ni!==i?180/W:0)),bla=la-(nj!==j?90/H:0),e=classify(a,bb,blo,bla),key=[a,bb].sort((x,y)=>x-y).join('-');edges.push({k,kk,type:e.type});let p=pairs[key]??={a:Math.min(a,bb),b:Math.max(a,bb),counts:[0,0,0,0,0],n:0,normal:0,speed:0};p.counts[e.type]++;p.n++;p.normal+=e.normal;p.speed+=e.speed;areaByType[e.type]++;maxSpeed=Math.max(maxSpeed,e.speed);}
 }}
 return {boundary,seis,crust,hydro,edges,pairs,areaByType,maxSpeed};
}


function geologicalAudit(){
 const n=W*H,heritage=new Uint8Array(n),sulfide=new Float32Array(n),nodules=new Float32Array(n),rift=new Float32Array(n);
 const stats={deep:[0,0,0,0,0],shelf:[0,0,0,0,0],deepTotal:0,shelfTotal:0};
 for(let j=0;j<H;j++){let la=90-(j+.5)*180/H,w=Math.cos(la*R);
 for(let i=0;i<W;i++){let k=j*W+i,z=Z[k],lo=-180+(i+.5)*360/W,bt=TECT.boundary[k];
 if(z<-7000){stats.deep[bt]+=w;stats.deepTotal+=w}
 if(z<0&&z>=-200){stats.shelf[bt]+=w;stats.shelfTotal+=w}
 // Hypothetical inherited southern fractured belt, retaining original centres.
 let d=Infinity;for(let t=0;t<2;t++){let a=centers[8+t],b=centers[9+t];for(let q=0;q<=1.001;q+=.1){let x=mix(a[0],b[0],q),y=mix(a[1],b[1],q);d=Math.min(d,Math.hypot(wrap(lo-x)*Math.cos(la*R),la-y))}}
 rift[k]=Math.exp(-d*d/36);
 heritage[k]=HF[k]>.35?4:rift[k]>.55?3:z>=0?1:z>=-200?2:0;
 // Distinguish hydrothermal sulphides from slowly accumulating abyssal nodules.
 let spreading=bt===1?TECT.hydro[k]:0;
 sulfide[k]=z<0?clamp(Math.max(HF[k]*.85,spreading*.85,rift[k]*HF[k]*.55),0,1):clamp(HF[k]*.25,0,1);
 let flat=1-clamp(Math.abs(at(lo+1,la)-z)/1200+Math.abs(at(lo,la+1)-z)/1200,0,1);
 nodules[k]=z<-4000?clamp(flat*(1-TECT.hydro[k])*(1-Math.exp(-Math.max(0,-z-4000)/1200)),0,1):0;
 }}
 return {heritage,sulfide,nodules,rift,stats};
}


const floorNames=['Суша','Шельф','Континентальный склон / переход','Подводная возвышенность','Абиссальная равнина','Глубоководная котловина','Линейная впадина — кандидат','Расчленённое океаническое дно'];
const floorColors=[[147,153,111],[123,198,188],[77,151,177],[199,158,99],[73,105,143],[39,65,112],[143,101,167],[94,127,148]];
const genesisNames=['Суша','Платформа / мелководье','Пассивная или унаследованная окраина','Кандидат современной зоны спрединга','Кандидат активного желоба','Южный унаследованный пояс','Внутриплитная структура; возраст неизвестен','Океанический бассейн; генезис не определён'];
const genesisColors=[[147,153,111],[123,198,188],[131,167,151],[224,151,80],[207,98,111],[173,131,186],[107,149,174],[49,78,112]];
function seafloorModel(){
 // Common analytical grid. Angular sampling is approximate; no subgrid landforms are inferred.
 const w=360,h=180,n=w*h,kind=new Uint8Array(n),genesis=new Uint8Array(n),relief=new Float32Array(n),slope=new Float32Array(n),counts=Array(8).fill(0),genes=Array(8).fill(0),cross=Array.from({length:8},()=>Array(8).fill(0));
 let sea=0,deep=0,deepLinear=0,deepBasin=0;
 const indexAt=(lo,la)=>Math.min(h-1,Math.max(0,Math.floor(90-la)))*w+Math.floor(wrap(lo)+180);
 // Approximate great-circle destination; sample 200 and 500 km about each point.
 function dest(lo,la,bearing,km){let a=la*R,b=bearing*R,d=km/radiusKm,p=Math.asin(clamp(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(b),-1,1));let l=lo+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(p))/R;return [wrap(l),p/R]}
 for(let j=0;j<h;j++){let la=89.5-j,weight=Math.cos(la*R);for(let i=0;i<w;i++){let k=j*w+i,lo=i-179.5,z=at(lo,la),p=index(lo,la);
 if(z>=0)continue;sea+=weight;
 let far=[],near=[],axes=[];
 for(let a=0;a<8;a++){near.push(at(...dest(lo,la,a*45,200)));far.push(at(...dest(lo,la,a*45,500)))}
 let avg=far.reduce((a,b)=>a+b,0)/8,delta=z-avg,range=Math.max(...near,z)-Math.min(...near,z),grad=range/400000;
 for(let a=0;a<4;a++)axes.push((near[a]+near[a+4])/2-z);
 relief[k]=delta;slope[k]=grad;
 let low=Math.min(...axes),high=Math.max(...axes);
 // A linear depression requires positive cross-axis relief and much weaker along-axis relief.
 let linear=z<-3000&&high>300&&low<high*.35&&low> -400&&delta< -180;
 let c=z>=-200?1:z>=-2500&&(range>300||far.some(v=>v>=-200))?2:linear?6:delta>350&&z< -200?3:z<-5500&&delta< -150?5:z<-3000&&range<450&&Math.abs(delta)<350?4:z<-6500?5:7;
 kind[k]=c;
 let bt=TECT.boundary[p],south=GEO.rift[p]>.35||HF[p]>.35;
 let g=c===1?1:c===2?2:c===3&&bt===1?3:c===6&&bt===2?4:south?5:(c===3||c===6)?6:7;
 genesis[k]=g;counts[c]+=weight;genes[g]+=weight;cross[c][g]+=weight;
 if(z<-7000){deep+=weight;if(c===6)deepLinear+=weight;if(c===5)deepBasin+=weight;}
 }}
 return {w,h,kind,genesis,relief,slope,index:indexAt,counts,genes,cross,sea,deep,deepLinear,deepBasin};
}


function marineModel(){
 const w=360,h=180,n=w*h,z=new Float32Array(n),labels=new Int32Array(n),kind=new Uint8Array(n),dist=new Float32Array(n),seaComp=new Int32Array(n),seedComp=new Int32Array(n),seeds=[],heap=[],stats={},passages=[];
 const ix=(x,y)=>y*w+(x+w)%w, coord=k=>[k%w-179.5,89.5-Math.floor(k/w)];
 function neighbors(k,fn){let x=k%w,y=Math.floor(k/w);fn(ix(x-1,y));fn(ix(x+1,y));if(y>0)fn(k-w);if(y<h-1)fn(k+w)}
 for(let k=0;k<n;k++){z[k]=at(...coord(k));dist[k]=Infinity}
 // Connected surface water; isolated lakes are not confused with an ocean.
 let comp=0;const comps=[];
 for(let k=0;k<n;k++){if(z[k]>=0||seaComp[k])continue;comp++;let q=[k],a=0;seaComp[k]=comp;for(let i=0;i<q.length;i++){let p=q[i];a+=Math.cos(coord(p)[1]*R);neighbors(p,v=>{if(z[v]<0&&!seaComp[v]){seaComp[v]=comp;q.push(v)}})}comps.push({id:comp,area:a,cells:q})}
 const main=comps.reduce((a,b)=>a.area>b.area?a:b);
 // Deep connected cores below 5500 m provide basin seeds. Minor cores merge by water-path distance.
 let sc=0;const deep=[];
 for(let k=0;k<n;k++){if(seaComp[k]!==main.id||z[k]>-5500||seedComp[k])continue;sc++;let q=[k],a=0;seedComp[k]=sc;for(let i=0;i<q.length;i++){let p=q[i];a+=Math.cos(coord(p)[1]*R);neighbors(p,v=>{if(seaComp[v]===main.id&&z[v]<=-5500&&!seedComp[v]){seedComp[v]=sc;q.push(v)}})}deep.push({a,q})}
 deep.sort((a,b)=>b.a-a.a);let selected=deep.filter(v=>v.a>100).slice(0,12);if(!selected.length&&deep.length)selected=[deep[0]];
 function push(k,d){let i=heap.length;heap.push([k,d]);while(i){let p=(i-1)>>1;if(heap[p][1]<=d)break;heap[i]=heap[p];i=p}heap[i]=[k,d]}
 function pop(){let first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(last[1]<=heap[c][1])break;heap[i]=heap[c];i=c}heap[i]=last}return first}
 selected.forEach((v,i)=>{let id=i+1;seeds.push({id,core:v.a,center:coord(v.q.reduce((a,b)=>z[a]<z[b]?a:b))});for(let k of v.q){dist[k]=0;labels[k]=id;push(k,0)}});
 while(heap.length){let [k,d]=pop();if(d>dist[k]+.01)continue;let la=coord(k)[1];neighbors(k,q=>{if(seaComp[q]!==main.id)return;let step=Math.floor(k/w)===Math.floor(q/w)?Math.max(.01,Math.cos(la*R)):1;let cost=step*(1+2*Math.max(0,1+z[q]/2000)),nd=d+cost;if(nd+.0001<dist[q]){dist[q]=nd;labels[q]=labels[k];push(q,nd)}})}
 // Directional land enclosure, sampled at the grid scale. Candidate straits require opposing banks and open water along the other axis.
 function ray(k,dx,dy){let x=k%w,y=Math.floor(k/w);for(let t=1;t<=5;t++){let j=y+dy*t;if(j<0||j>=h)return 6;if(z[ix(x+dx*t,j)]>=0)return t}return 6}
 for(let k=0;k<n;k++){if(z[k]>=0)continue;let [lo,la]=coord(k),a=Math.cos(la*R);if(seaComp[k]!==main.id){kind[k]=5;continue}
 let rr=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]].map(([x,y])=>ray(k,x,y));
 let near=rr.filter(v=>v<=2).length,blocked=rr.filter(v=>v<=5).length,strait=false;
 for(let t=0;t<4;t++)if(rr[t]<=2&&rr[t+4]<=2&&rr[(t+2)%8]>=4&&rr[(t+6)%8]>=4)strait=true;
 kind[k]=strait?4:blocked>=6&&z[k]>=-200?3:z[k]>=-200?2:1;
 if(strait)passages.push({k,lo,la,z:z[k],widthCells:Math.min(...[0,1,2,3].filter(t=>rr[t]<=2&&rr[t+4]<=2&&rr[(t+2)%8]>=4&&rr[(t+6)%8]>=4).map(t=>rr[t]+rr[t+4]-1))});
 let id=labels[k],v=stats[id]??={area:0,depth:0,kinds:[0,0,0,0,0,0]};v.area+=a;v.depth-=z[k]*a;v.kinds[kind[k]]+=a;
 }
 return {w,h,z,labels,kind,seeds,stats,passages,components:comps.map(v=>({id:v.id,area:v.area,count:v.cells.length})),main:main.id,index:(lo,la)=>Math.min(h-1,Math.max(0,Math.floor(90-la)))*w+Math.floor(wrap(lo)+180)};
}
const marineColors=[[46,65,84],[66,133,173],[165,137,101],[94,165,144],[143,119,180],[181,153,111],[75,157,163],[119,147,189],[189,113,139],[117,167,108],[198,159,83],[103,126,171],[91,174,183]];
const coastColors=[[145,153,110],[39,77,117],[75,154,177],[105,199,167],[247,190,92],[151,111,178]];


function coastalModel(){
 const w=MAR.w,h=MAR.h,n=w*h,exposure=new Float32Array(n),load=new Float32Array(n),u=new Float32Array(n),v=new Float32Array(n),coastal=new Uint8Array(n);
 const ix=(x,y)=>y*w+(x+w)%w, coord=k=>[k%w-179.5,89.5-Math.floor(k/w)];
 const dirs=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
 function ray(k,dx,dy){let x=k%w,y=Math.floor(k/w);for(let t=1;t<=8;t++){let j=y+dy*t;if(j<0||j>=h)return 8;if(MAR.z[ix(x+dx*t,j)]>=0)return t-1}return 8}
 for(let k=0;k<n;k++){let [lo,la]=coord(k),z=MAR.z[k];if(z>=0||MAR.kind[k]===5)continue;
 let rs=dirs.map(([x,y])=>ray(k,x,y)),open=rs.reduce((a,b)=>a+b,0)/64;exposure[k]=open;coastal[k]=rs.some(x=>x<8)?1:0;
 // Persistent trade-wind / westerly bands; schematic deflection by latitude.
 let ab=Math.abs(la),east=ab<30?-1:ab<65?1:-.55,north=ab<30?-.24*Math.sign(la):.18*Math.sign(la);
 // Suppress arrows into land, preferentially follow an available nearby direction.
 let best=-Infinity,bd=null;for(let i=0;i<8;i++){if(rs[i]<2)continue;let [dx,dy]=dirs[i],mag=Math.hypot(dx,dy),score=(east*dx-north*dy)/mag+.12*rs[i]/8;if(score>best){best=score;bd=[dx/mag,-dy/mag]}}
 if(bd){let strength=.25+.75*open;u[k]=bd[0]*strength;v[k]=bd[1]*strength}
 // Relative tidal engineering burden, not physical amplitudes. Narrow passages and shelves weighted.
 load[k]=clamp((z>=-200?.4:.12)+(MAR.kind[k]===4?.42:0)+(MAR.kind[k]===3?.16:0)+.16*(1-open),0,1);
 }
 // Carry the index to the immediate coastal land cells without changing terrain.
 for(let k=0;k<n;k++){if(MAR.z[k]<0)continue;let x=k%w,y=Math.floor(k/w),q=[];for(let [dx,dy] of dirs){let j=y+dy;if(j<0||j>=h)continue;let p=ix(x+dx,j);if(MAR.z[p]<0&&MAR.kind[p]!==5)q.push(p)}if(q.length){coastal[k]=1;load[k]=Math.max(...q.map(p=>load[p]));exposure[k]=q.reduce((a,p)=>a+exposure[p],0)/q.length}}
 return {exposure,load,u,v,coastal};
}


function roadGradeCost(from,to,km){
 const grade=Math.abs(to-from)/(1000*km);
 return 1+grade/.035+(grade/.10)**2;
}
const routeColors={land:'#e3c18a',sea:'#57c9d6',under:'#a9a0f4',air:'#e8a7a4'};
function transportModel(){
 const w=MAR.w,h=MAR.h,n=w*h,edges=[],hubs=[],audit=[],spaceports=[];
 const coord=k=>[k%w-179.5,89.5-Math.floor(k/w)];
 const ix=(x,y)=>y*w+(x+w)%w;
 const ok=(k,mode)=>mode==='land'?MAR.z[k]>=0:MAR.z[k]<0&&MAR.kind[k]!==5&&(mode!=='under'||MAR.z[k]>=-200);
 function near(p,mode){let k=MAR.index(p.lo,p.la),x=k%w,y=Math.floor(k/w),best=-1,d=Infinity;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(y+dy<0||y+dy>=h)continue;let q=ix(x+dx,y+dy);if(!ok(q,mode))continue;let dd=distance(p.lo,p.la,...coord(q));if(dd<d){best=q;d=dd}}return best}
 function neighbors(k,mode,fn){
  const x=k%w,y=Math.floor(k/w);
  for(const dx of [-1,1])fn(ix(x+dx,y));
  for(const dy of [-1,1]){
   if(y+dy<0||y+dy>=h)continue;
   const across=ix(x,y+dy);
   fn(across);
   if(mode!=='land'||!ok(across,mode))continue;
   for(const dx of [-1,1]){
    if(ok(ix(x+dx,y),mode))fn(ix(x+dx,y+dy));
   }
  }
 }
 function search(start,goal,mode){
 if(start<0||goal<0||start===goal)return null;
 const d=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),heap=[];
 function push(k,f){let i=heap.length;heap.push([k,f]);while(i){let p=(i-1)>>1;if(heap[p][1]<=f)break;heap[i]=heap[p];i=p}heap[i]=[k,f]}
 function pop(){let first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(last[1]<=heap[c][1])break;heap[i]=heap[c];i=c}heap[i]=last}return first}
 const gc=coord(goal),heur=k=>distance(...coord(k),...gc);
 d[start]=0;push(start,heur(start));
 while(heap.length){let [k,f]=pop();if(f>d[k]+heur(k)+1e-7)continue;if(k===goal){let path=[];for(let q=k;q>=0;q=prev[q])path.push(q);return path.reverse()}
 neighbors(k,mode,q=>{if(!ok(q,mode))return;let step=distance(...coord(k),...coord(q)),cost=step*(mode==='land'?roadGradeCost(MAR.z[k],MAR.z[q],planet.arcKm(step)):mode==='under'?1+Math.abs(MAR.z[q]-MAR.z[k])/150:1+.2*COAST.exposure[q]+.3*COAST.load[q]);let nd=d[k]+cost;if(nd<d[q]){d[q]=nd;prev[q]=k;push(q,nd+heur(q))}})}
 return null;
 }
 const land=SITES.filter(p=>p.z>=0),water=SITES.filter(p=>p.z<0),ports=SITES.filter(p=>p.z>=0&&p.g===0&&['capital','metro','regional'].includes(p.type));
 for(let p of SITES){let k=MAR.index(p.lo,p.la),sea=near(p,'sea'),flags=[];
 if(p.z>=0&&MAR.z[k]<0||p.z<0&&MAR.z[k]>=0)flags.push('Несовпадение на грубой сетке');
 if(['capital','metro'].includes(p.type)&&p.z>=0&&(sea<0||COAST.exposure[sea]>.8))flags.push('Порт требует локальной защиты');
 if(p.type==='under'&&TECT.seis[index(p.lo,p.la)]>.65)flags.push('Сейсмическая проверка');
 if(p.type==='aqua'&&sea>=0&&COAST.exposure[sea]>.85)flags.push('Открытая акватория');
 if(flags.length)audit.push({id:p.id,flags,lo:p.lo,la:p.la});
 }
 const router=AtlasRivers.roadRouter(at,planet);
 function route(a,b,path){return router([[a.lo,a.la],...path.map(coord),[b.lo,b.la]]);}
 const trunk=p=>p.type==='capital'||p.type==='metro';
 const regional=p=>trunk(p)||p.type==='regional';
 function roadKind(a,b){
  return trunk(a)&&trunk(b)?'trunk':regional(a)&&regional(b)?'regional':'local';
 }
 function network(nodes,mode,limit=Infinity){
  const nearby=new Map(nodes.map(site=>[site.id,near(site,mode)]));
  for(let i=1;i<nodes.length;i++){
   const a=nodes[i];
   const candidates=nodes.slice(0,i).map(b=>[b,distance(a.lo,a.la,b.lo,b.la)])
    .filter(([,km])=>km<=limit).sort((a,b)=>a[1]-b[1]).slice(0,5);
   for(const [b] of candidates){
    const path=search(nearby.get(a.id),nearby.get(b.id),mode);
    if(!path)continue;
    edges.push({mode,a:a.id,b:b.id,path,kind:mode==='land'?roadKind(a,b):mode});
    break;
   }
  }
  return nearby;
 }
 const landCells=network(land,'land',25);
 const byId=new Map(SITES.map(site=>[site.id,site]));
 const graph=new Map(land.map(site=>[site.id,new Map()]));
 function length(points){
  let sum=0;
  for(let i=1;i<points.length;i++)sum+=distance(...points[i-1],...points[i]);
  return sum;
 }
 function connect(a,b,km){graph.get(a).set(b,km);graph.get(b).set(a,km);}
 function shortConnection(from,to,budget){
  const distances=new Map([[from,0]]),frontier=new Set([from]);
  while(frontier.size){
   let next,cost=Infinity;
   for(const id of frontier)if(distances.get(id)<cost){next=id;cost=distances.get(id);}
   if(next===to)return true;
   frontier.delete(next);
   for(const [id,length] of graph.get(next)){
    const total=cost+length;
    if(total>=budget||total>=(distances.get(id)??Infinity))continue;
    distances.set(id,total);frontier.add(id);
   }
  }
  return false;
 }
 for(const edge of edges){
  edge.sections=route(byId.get(edge.a),byId.get(edge.b),edge.path);
  if(edge.sections.length===1)connect(edge.a,edge.b,length(edge.sections[0]));
 }
 const alternatives=land.flatMap((a,i)=>land.slice(0,i).map(b=>[a,b,distance(a.lo,a.la,b.lo,b.la)]))
  .filter(([a,b,arc])=>arc<=8&&planet.arcKm(arc)>=15&&!graph.get(a.id).has(b.id))
  .sort((a,b)=>a[2]-b[2]);
 let added=0;
 for(const [a,b,arc] of alternatives){
  if(added>=Math.ceil(land.length*.24))break;
  if(shortConnection(a.id,b.id,arc*1.65))continue;
  const path=search(landCells.get(a.id),landCells.get(b.id),'land');
  if(!path)continue;
  const sections=route(a,b,path);
  if(sections.length!==1)continue;
  const km=length(sections[0]);
  if(km>arc*1.45||shortConnection(a.id,b.id,km*1.28))continue;
  edges.push({mode:'land',kind:roadKind(a,b),a:a.id,b:b.id,path,sections,alternate:true});
  connect(a.id,b.id,km);
  added++;
 }
 network([...ports,...water],'sea');
 // Short shelf corridors are candidates for tunnels or short submarine links.
 network(water.filter(p=>p.z>=-200&&p.type==='under'),'under',4);
 const majors=SITES.filter(p=>['capital','metro'].includes(p.type));
 for(let p of majors){if(p.type==='capital'||!spaceports.some(q=>q.r===p.r))spaceports.push(p)}
 for(let i=1;i<majors.length;i++){let p=majors[i],q=majors.slice(0,i).sort((a,b)=>distance(p.lo,p.la,a.lo,a.la)-distance(p.lo,p.la,b.lo,b.la))[0];edges.push({mode:'air',a:p.id,b:q.id,points:[[p.lo,p.la],[q.lo,q.la]]})}
 // Join disconnected land-containing components by schematic local air feeders.
 const root=new Map(SITES.map(p=>[p.id,p.id]));
 function find(a){while(root.get(a)!==a)a=root.get(a);return a}
 function join(a,b){root.set(find(a),find(b))}
 for(let e of edges)join(e.a,e.b);
 while(true){let best=null,d=Infinity;for(let p of land)for(let q of land){if(find(p.id)===find(q.id))continue;let v=distance(p.lo,p.la,q.lo,q.la);if(v<d){d=v;best=[p,q]}}if(!best)break;let [p,q]=best;edges.push({mode:'air',a:p.id,b:q.id,points:[[p.lo,p.la],[q.lo,q.la]],feeder:true});join(p.id,q.id)}
 const components=new Set(SITES.map(p=>find(p.id))).size;
 for(const edge of edges){
  if(edge.mode!=='land')edge.sections=[edge.points??edge.path.map(coord)];
 }
 return {edges,audit,spaceports,coord,ok,components};
}


/* Scenario census v1: seven size classes, four mutually exclusive residence environments.
   SITES are existing planning anchors, not additional population.
   The fixed geographic raster is unchanged. Several small units can share a cell. */
const censusClasses=[
 ['C1','Крупнейшие городские ядра',5000000,20000000,8000000,'#ffb868'],
 ['C2','Крупные города',1000000,4999999,2000000,'#f2d794'],
 ['C3','Региональные города',100000,999999,400000,'#d7e7a5'],
 ['C4','Средние города',20000,99999,60000,'#9cc88c'],
 ['C5','Малые города',5000,19999,12000,'#68b4b1'],
 ['C6','Посёлки и комплексы',1000,4999,2500,'#6795cd'],
 ['C7','Деревни и малые комплексы',100,999,700,'#b49bc8']
];
const censusEnvironments=['Прибрежная суша','Внутренняя суша','Подводное проживание','Надводное проживание'];
const censusShares=[[12,20,24,20,14,7,3],[0,10,20,25,25,15,5],[6,18,26,25,17,7,1],[0,0,10,20,35,25,10]];
const censusRemoteShares=[0,0,0,10,30,40,20];
function censusBudget(){
 const rows=[],classes=Array.from({length:7},()=>({population:0,count:0})),regions=Array.from({length:8},()=>({population:0,count:0})),environments=Array.from({length:4},()=>({population:0,count:0}));
 for(let r=0;r<8;r++)for(let g=0;g<4;g++){
 let total=regionTarget[r][g]*1000000,shares=r===7?censusRemoteShares:censusShares[g],carry=0;
 for(let c=0;c<7;c++){
 let [,name,min,max,avg]=censusClasses[c],p=Math.round(total*shares[c]/100)+carry;carry=0;
 if(p&&p<min){carry=p;p=0}
 let capital=r===3&&g===0&&c===0?6000000:0,rest=p-capital;
 if(rest<0)throw Error('Capital exceeds budget');
 let count=rest?Math.max(Math.ceil(rest/max),Math.min(Math.floor(rest/min),Math.round(rest/avg))):0;
 if(rest&&(rest<count*min||rest>count*max))throw Error('Infeasible class budget');
 count+=capital?1:0;
 if(count){rows.push({r,g,c,population:p,count,capital});for(let v of [classes[c],regions[r],environments[g]]){v.population+=p;v.count+=count}}
 }
 if(carry)throw Error('Unallocated residents');
 }
 return {rows,classes,regions,environments,count:classes.reduce((a,v)=>a+v.count,0),population:classes.reduce((a,v)=>a+v.population,0)};
}
function censusModel(){
 const budget=censusBudget(),N=W*H,n=budget.count;
 const cell=new Uint32Array(n),people=new Uint32Array(n),cls=new Uint8Array(n),reg=new Uint8Array(n),env=new Uint8Array(n),popCell=new Uint32Array(N),unitCell=new Uint32Array(N),levelCell=new Uint8Array(N);
 const anchorByRow={},anchorUse=new Set(),groups=Array.from({length:32},()=>[]),usedMajor=new Set(),actual=Array.from({length:32},()=>Array(7).fill(0)),actualCounts=Array.from({length:32},()=>Array(7).fill(0));
 let ptr=0,majorOverlap=0,invalid=0,seed=3290;
 function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
 for(let k=0;k<N;k++)if(POP[k]>0)groups[REG[k]*4+RF[k]].push(k);
 const anchors=Array.from({length:32},()=>[]);
 const preferred={capital:[0],metro:[0,1],regional:[2,3],inland:[2,3],under:[2,3],residence:[5,6],farm:[5,6],offshore:[5,6]};
 for(let p of SITES){
 let k=index(p.lo,p.la),r=REG[k],g=RF[k];if(!preferred[p.type]||!regionTarget[r][g]||((g<2)!==(Z[k]>=0)))continue;
 if(p.type!=='capital'&&POP[k]<=0)continue;
 anchors[r*4+g].push({p,k,preferred:preferred[p.type]});
 }
 // Preassign anchors to available compatible classes, never adding population beyond the budget.
 const assignments=new Map(),remaining=new Map(budget.rows.map(q=>[q.r*28+q.g*7+q.c,q.count]));
 for(let i=0;i<32;i++)for(let a of anchors[i]){
 let r=i>>2,g=i%4;
 for(let c of a.preferred){let key=r*28+g*7+c;if((remaining.get(key)||0)<=0)continue;
 let list=assignments.get(key)||[];list.push(a);assignments.set(key,list);remaining.set(key,remaining.get(key)-1);break}
 }
 function emit(k,p,q,anchor){
 if(ptr>=n||!Number.isInteger(p)||p<censusClasses[q.c][2]||p>censusClasses[q.c][3])throw Error('Invalid census size');
 if(REG[k]!==q.r||RF[k]!==q.g||((q.g<2)!==(Z[k]>=0)))invalid++;
 cell[ptr]=k;people[ptr]=p;cls[ptr]=q.c;reg[ptr]=q.r;env[ptr]=q.g;popCell[k]+=p;unitCell[k]++;levelCell[k]=Math.max(levelCell[k],7-q.c);
 if(q.c<=2){if(usedMajor.has(k))majorOverlap++;usedMajor.add(k)}
 if(anchor){if(anchorUse.has(anchor))throw Error('Duplicate anchor');anchorByRow[ptr]=anchor;anchorUse.add(anchor)}
 actual[q.r*4+q.g][q.c]+=p;actualCounts[q.r*4+q.g][q.c]++;ptr++;
 }
 let last=-1,arr=null,cdfUrban=null,cdfSmall=null;
 for(let q of budget.rows){
 let group=q.r*4+q.g;
 if(group!==last){last=group;arr=groups[group];if(!arr.length)throw Error('No geographic support for census group '+group);cdfUrban=new Float64Array(arr.length);cdfSmall=new Float64Array(arr.length);let u=0,v=0;
 for(let i=0;i<arr.length;i++){let k=arr[i],a=Math.cos((90-(Math.floor(k/W)+.5)*180/H)*R),d=Math.max(1e-12,POP[k]);u+=Math.pow(d,1.1)*a;v+=Math.pow(d,.72)*a;cdfUrban[i]=u;cdfSmall[i]=v}}
 let key=q.r*28+q.g*7+q.c,as=assignments.get(key)||[];
 let remainingPop=q.population,remainingCount=q.count;
 if(q.capital){let p=as.find(a=>a.p.type==='capital');if(!p)throw Error('Capital not available in agreed region and environment');emit(p.k,q.capital,q,p.p.id);remainingPop-=q.capital;remainingCount--;as=as.filter(a=>a!==p)}
 if(!remainingCount)continue;
 let [,name,min,max]=censusClasses[q.c],base=Math.floor(remainingPop/remainingCount),extra=remainingPop-base*remainingCount,slack=Math.max(0,Math.min(base-min,max-base-1,Math.floor(base*.28))),delta=0;
 function pick(cdf){let t=rand()*cdf[cdf.length-1],lo=0,hi=cdf.length-1;while(lo<hi){let m=(lo+hi)>>1;if(cdf[m]<t)lo=m+1;else hi=m}return arr[lo]}
 for(let i=0;i<remainingCount;i++){
 let paired=i%2===0&&i+1<remainingCount;if(paired)delta=Math.round((rand()*2-1)*slack);else if(i%2===0)delta=0;
 let p=base+(i<extra?1:0)+(i%2===0?delta:-delta),a=as[i],k=a?a.k:pick(q.c<=2?cdfUrban:cdfSmall);
 if(!a&&q.c<=2&&usedMajor.has(k)){for(let t=0;t<32&&usedMajor.has(k);t++)k=pick(cdfUrban);if(usedMajor.has(k)){let free=arr.find(v=>!usedMajor.has(v));if(free!==undefined)k=free}}
 emit(k,p,q,a?a.p.id:null)
 }
 }
 let discrepancies=0;
 for(let q of budget.rows){let i=q.r*4+q.g;if(actual[i][q.c]!==q.population||actualCounts[i][q.c]!==q.count)discrepancies++}
 if(ptr!==n||invalid||discrepancies||budget.population!==1500000000)throw Error('Census verification failed');
 let checksum=2166136261;for(let i=0;i<n;i++){checksum=Math.imul(checksum^cell[i],16777619);checksum=Math.imul(checksum^people[i],16777619);checksum=Math.imul(checksum^(cls[i]+7*env[i]+28*reg[i]),16777619)}
 return {budget,cell,people,cls,reg,env,popCell,unitCell,levelCell,anchorByRow,stats:{count:n,population:budget.population,invalid,discrepancies,anchors:anchorUse.size,majorOverlap,checksum:(checksum>>>0).toString(16).padStart(8,'0')}};
}
function censusCsv(){
 let lines=['id;region;environment;class;population;longitude_cell;latitude_cell;anchor'];
 for(let i=0;i<CENSUS.stats.count;i++){let k=CENSUS.cell[i];lines.push('SC'+String(i+1).padStart(6,'0')+';R0'+(CENSUS.reg[i]+1)+';E'+(CENSUS.env[i]+1)+';'+censusClasses[CENSUS.cls[i]][0]+';'+CENSUS.people[i]+';'+(-180+(k%W+.5)*360/W).toFixed(5)+';'+(90-(Math.floor(k/W)+.5)*180/H).toFixed(5)+';'+(CENSUS.anchorByRow[i]||''))}
 return lines.join('\n');
}


/* Multi-source access on the fixed census raster. Land and connected marine water
   are separate masks. Submerged settlements use vessels with local transfer,
   not fictitious transoceanic tunnels. Distances are physical corridor lengths. */
function accessModel(){
 const n=W*H,dist=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),owner=new Int32Array(n).fill(-1),length=new Float32Array(n),heap=[],mode=new Uint8Array(n),used=new Uint8Array(n),flow=new Float64Array(n),order=[],hubs=[],hubKeys=new Map();
 const adjacency=new Map(SITES.map(p=>[p.id,[]]));for(let e of NET.edges){adjacency.get(e.a).push(e.b);adjacency.get(e.b).push(e.a)}
 const capitalId=SITES.find(p=>p.type==='capital').id,connected=new Set([capitalId]),queue=[capitalId];for(let i=0;i<queue.length;i++)for(let q of adjacency.get(queue[i]))if(!connected.has(q)){connected.add(q);queue.push(q)}
 const transfers=new Uint8Array(n),transferCost=50,extraTerminals=[];
 function atCell(k){return [-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H]}
 function push(k,d){let i=heap.length;heap.push([k,d]);while(i){let p=(i-1)>>1;if(heap[p][1]<=d)break;heap[i]=heap[p];i=p}heap[i]=[k,d]}
 function pop(){let first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(last[1]<=heap[c][1])break;heap[i]=heap[c];i=c}heap[i]=last}return first}
 function eachNeighbor(k,fn){let x=k%W,y=Math.floor(k/W);fn(y*W+(x+W-1)%W,true);fn(y*W+(x+1)%W,true);if(y>0)fn(k-W,false);if(y<H-1)fn(k+W,false)}
 function seed(k,id,type){if(k<0)return;let key=k+':'+id;if(hubKeys.has(key))return;let i=hubs.length;hubs.push({k,id,type});hubKeys.set(key,i);if(dist[k]===0)return;dist[k]=0;owner[k]=i;push(k,0)}
 // Seeds are real existing planning anchors with network links. Coastal port
 // transfers must touch a water cell directly; no snapping across islands.
 for(let p of SITES){if(!connected.has(p.id))continue;let k=index(p.lo,p.la);seed(k,p.id,Z[k]>=0?'land':'sea');
 if(Z[k]>=0&&p.g===0&&['capital','metro','regional'].includes(p.type))eachNeighbor(k,q=>{if(Z[q]<0)seed(q,p.id,'port')});
 }
 const dy=radiusKm*Math.PI/H,dx=Array.from({length:H},(_,j)=>dy*Math.cos((90-(j+.5)*180/H)*R));
 // Candidate shore transfer at occupied coastal land cells, including small island villages.
 for(let k=0;k<n;k++)if(Z[k]>=0&&CENSUS.popCell[k]&&RF[k]===0)eachNeighbor(k,q=>{if(Z[q]<0)transfers[k]=1});
 for(let p of SITES)if(connected.has(p.id)&&p.z>=0&&p.g===0){let k=index(p.lo,p.la);eachNeighbor(k,q=>{if(Z[q]<0)transfers[k]=1})}
 // Ensure an occupied land component has a candidate shore terminal even if its occupied cells lie inland.
 const seenLand=new Uint8Array(n),walk=new Int32Array(n);
 for(let k=0;k<n;k++){if(Z[k]<0||seenLand[k])continue;let head=0,tail=1,hasPop=false,hasTerminal=false,hasSeed=false,best=-1,bestScore=Infinity;walk[0]=k;seenLand[k]=1;
 while(head<tail){let p=walk[head++];if(CENSUS.popCell[p])hasPop=true;if(transfers[p])hasTerminal=true;if(dist[p]===0)hasSeed=true;let coast=false;eachNeighbor(p,q=>{if(Z[q]<0){coast=true;return}if(!seenLand[q]){seenLand[q]=1;walk[tail++]=q}});if(coast){let score=Z[p]+(CENSUS.popCell[p]?0:100);if(score<bestScore){bestScore=score;best=p}}}
 if(hasPop&&!hasTerminal&&!hasSeed&&best>=0){transfers[best]=1;extraTerminals.push(best)}
 }
 function traversable(k,q){return (Z[k]>=0)===(Z[q]>=0)||!!transfers[Z[k]>=0?k:q]}
 function stepCost(k,q,horizontal,allowTransfer){let land=Z[k]>=0,j=Math.floor(k/W),step=horizontal?dx[j]:dy;
 if((Z[q]>=0)!==land)return allowTransfer&&traversable(k,q)?step+transferCost:Infinity;
 if(land)return step*roadGradeCost(Z[k],Z[q],step);
 let marine=MAR.index(...atCell(q));return step*(1+.2*COAST.exposure[marine]+.3*COAST.load[marine])}

 while(heap.length){let [k,d]=pop();if(d!==dist[k])continue;order.push(k);let land=Z[k]>=0,j=Math.floor(k/W);
 eachNeighbor(k,(q,horizontal)=>{let step=horizontal?dx[j]:dy,cost=stepCost(k,q,horizontal,true);if(!Number.isFinite(cost))return;
 let nd=d+cost;if(nd>=dist[q])return;dist[q]=nd;prev[q]=k;owner[q]=owner[k];length[q]=length[k]+step;push(q,nd)})
 }
 // Secondary forest: every reachable C1–C4 cell is an eligible service centre.
 // Pick the largest census unit per cell; preserve its census identity.
 const localDist=new Float64Array(n).fill(Infinity),localPrev=new Int32Array(n).fill(-1),localOwner=new Int32Array(n).fill(-1),localLength=new Float32Array(n),localOrder=[],localUsed=new Uint8Array(n),localFlow=new Float64Array(n),localHubs=[],bestRow=new Int32Array(n).fill(-1);
 for(let i=0;i<CENSUS.stats.count;i++){let k=CENSUS.cell[i];if(CENSUS.cls[i]>4||owner[k]<0)continue;let b=bestRow[k];if(b<0||CENSUS.people[i]>CENSUS.people[b])bestRow[k]=i}
 for(let k=0;k<n;k++){let i=bestRow[k];if(i<0)continue;localOwner[k]=localHubs.length;localHubs.push({k,id:'SC'+String(i+1).padStart(6,'0'),row:i,trunk:hubs[owner[k]].id,trunkKm:length[k]});localDist[k]=0;push(k,0)}
 while(heap.length){let [k,d]=pop();if(d!==localDist[k])continue;localOrder.push(k);let j=Math.floor(k/W);eachNeighbor(k,(q,horizontal)=>{if(owner[q]<0)return;let cost=stepCost(k,q,horizontal,true),nd=d+cost;if(nd>=localDist[q])return;localDist[q]=nd;localPrev[q]=k;localOwner[q]=localOwner[k];localLength[q]=localLength[k]+(horizontal?dx[j]:dy);push(q,nd)})}
 const stats={extraTerminals:extraTerminals.length,serviceCentres:localHubs.length,capitalComponent:connected.size,transferCandidates:transfers.reduce((a,b)=>a+b,0),transferEdges:0,localSegments:0,localLengthKm:0,uniqueCombinedSegments:0,uniqueCombinedKm:0,maxLocalKm:0,total:{count:0,population:0},within:{count:0,population:0},long:{count:0,population:0},unreachable:{count:0,population:0},remote:{count:0,population:0},byEnvironment:[],byRegion:[],invalidEdges:0,segments:0,lengthKm:0,maxKm:0};
 const empty=()=>({count:0,population:0,within:0,withinPopulation:0,long:0,longPopulation:0,unreachable:0,unreachablePopulation:0,remote:0,remotePopulation:0});
 stats.byEnvironment=Array.from({length:4},empty);stats.byRegion=Array.from({length:8},empty);
 const limits=[150,150,250,350],rowStatus=new Uint8Array(CENSUS.stats.count);
 for(let i=0;i<CENSUS.stats.count;i++){let k=CENSUS.cell[i],g=CENSUS.env[i],r=CENSUS.reg[i],p=CENSUS.people[i],reachable=owner[k]>=0;
 let status=!reachable||localOwner[k]<0?'unreachable':r===7?'remote':localLength[k]<=limits[g]?'within':'long';
 rowStatus[i]=({within:1,long:2,unreachable:3,remote:4})[status];mode[k]=rowStatus[i];
 stats.total.count++;stats.total.population+=p;stats[status].count++;stats[status].population+=p;
 for(let b of [stats.byEnvironment[g],stats.byRegion[r]]){b.count++;b.population+=p;b[status]++;b[status+'Population']+=p}
 if(reachable&&localOwner[k]>=0){localFlow[k]+=p;localUsed[k]=1;stats.maxLocalKm=Math.max(stats.maxLocalKm,localLength[k]);let hub=localHubs[localOwner[k]].k;flow[hub]+=p;used[hub]=1;stats.maxKm=Math.max(stats.maxKm,length[hub]+localLength[k])}
 }
 // Reverse Dijkstra order aggregates demand and deduplicates common paths.
 for(let i=order.length-1;i>=0;i--){let k=order[i],q=prev[k];if(!used[k]||q<0)continue;used[q]=1;flow[q]+=flow[k];stats.segments++;
 let x=k%W,y=Math.floor(k/W),xx=q%W,yy=Math.floor(q/W),horizontal=y===yy;
 if(!traversable(k,q)||!(horizontal&&(Math.abs(x-xx)===1||Math.abs(x-xx)===W-1)||x===xx&&Math.abs(y-yy)===1)||dist[q]>=dist[k])stats.invalidEdges++;
 stats.lengthKm+=horizontal?dx[y]:dy;
 }
 const edgeSet=new Set();
 function unique(k,q){let a=Math.min(k,q),b=Math.max(k,q),id=a*n+b;if(edgeSet.has(id))return;edgeSet.add(id);let y=Math.floor(k/W),yy=Math.floor(q/W);stats.uniqueCombinedKm+=y===yy?dx[y]:dy;if((Z[k]>=0)!==(Z[q]>=0))stats.transferEdges++}
 for(let k=0;k<n;k++)if(used[k]&&prev[k]>=0)unique(k,prev[k]);
 for(let i=localOrder.length-1;i>=0;i--){let k=localOrder[i],q=localPrev[k];if(!localUsed[k]||q<0)continue;localUsed[q]=1;localFlow[q]+=localFlow[k];stats.localSegments++;let y=Math.floor(k/W),yy=Math.floor(q/W),x=k%W,xx=q%W,horizontal=y===yy;if(!traversable(k,q)||!(horizontal&&(Math.abs(x-xx)===1||Math.abs(x-xx)===W-1)||x===xx&&Math.abs(y-yy)===1)||localDist[q]>=localDist[k])stats.invalidEdges++;stats.localLengthKm+=horizontal?dx[y]:dy;unique(k,q)}
 stats.uniqueCombinedSegments=edgeSet.size;
 if(stats.invalidEdges||stats.total.population!==1500000000||stats.total.count!==CENSUS.stats.count||['within','long','unreachable','remote'].reduce((a,k)=>a+stats[k].population,0)!==stats.total.population)throw Error('Access validation failed');
 return {dist,prev,owner,length,mode,used,flow,hubs,stats,rowStatus,limits,localOwner,localLength,localPrev,localUsed,localHubs,transfers,extraTerminals};
}

// Connectivity follows the edges of the triangles used for the zero contour.
function waterConnectivity(z,w,h){
 const labels=new Int32Array(z.length),queue=new Int32Array(z.length),components=[];let main=0,largest=0;
 function add(k,id){if(z[k]>=0||labels[k])return;labels[k]=id;queue[tail++]=k}
 let tail=0;
 for(let k=0;k<z.length;k++){if(z[k]>=0||labels[k])continue;let id=components.length+1;tail=0;add(k,id);let area=0;
 for(let i=0;i<tail;i++){let p=queue[i],x=p%w,y=Math.floor(p/w);area+=Math.cos((90-(y+.5)*180/h)*Math.PI/180);add(y*w+(x+w-1)%w,id);add(y*w+(x+1)%w,id);if(y>0){add(p-w,id);add((y-1)*w+(x+1)%w,id)}if(y<h-1){add(p+w,id);add((y+1)*w+(x+w-1)%w,id)}}
 components.push({id,cells:tail,area});if(area>largest){largest=area;main=id}
 }return {labels,components,main};
}
function supplyAudit(){
 const water=WATER,counts={coarseIsolated:0,coarseLand:0,coarseIsolatedConnected:0,coarseIsolatedStillIsolated:0,fineIsolated:0,fineIsolatedPopulation:0},profiles={};
 const specs=[['capital',3,0,0,'capital'],['industrialUnder',0,2,2,'under'],['inlandSmall',2,1,6,'farm'],['remote',7,3,5,'offshore']];
 const sites=new Map(SITES.map(p=>[p.id,p]));
 function describe(i){let k=CENSUS.cell[i],hub=ACCESS.localHubs[ACCESS.localOwner[k]],anchor=CENSUS.anchorByRow[i]||null;return {id:'SC'+String(i+1).padStart(6,'0'),anchor,region:CENSUS.reg[i]+1,environment:CENSUS.env[i]+1,class:CENSUS.cls[i]+1,population:CENSUS.people[i],lon:-180+(k%W+.5)*360/W,lat:90-(Math.floor(k/W)+.5)*180/H,elevation:Z[k],waterComponent:water.labels[k],openOcean:Z[k]<0?water.labels[k]===water.main:null,accessStatus:ACCESS.rowStatus[i],serviceCentre:hub?.id??null,trunkAnchor:hub?.trunk??null,localKm:hub?ACCESS.localLength[k]:null,trunkKm:hub?.trunkKm??null}}
 for(let i=0;i<CENSUS.stats.count;i++){let k=CENSUS.cell[i];if(CENSUS.env[i]<2)continue;let q=MAR.index(-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H),open=water.labels[k]===water.main;if(MAR.z[q]>=0)counts.coarseLand++;if(MAR.kind[q]===5){counts.coarseIsolated++;counts[open?'coarseIsolatedConnected':'coarseIsolatedStillIsolated']++}if(!open){counts.fineIsolated++;counts.fineIsolatedPopulation+=CENSUS.people[i]}}
 for(let [name,r,g,c,type] of specs){let best=-1,score=-Infinity;for(let i=0;i<CENSUS.stats.count;i++){if(CENSUS.reg[i]!==r||CENSUS.env[i]!==g||CENSUS.cls[i]!==c)continue;let p=sites.get(CENSUS.anchorByRow[i]);if(name==='capital'&&p?.type!=='capital')continue;let k=CENSUS.cell[i],v=(p?.type===type?1e12:0)+(ACCESS.rowStatus[i]===1?1e10:0)+(Z[k]<0&&water.labels[k]===water.main?1e9:0)+CENSUS.people[i];if(v>score){best=i;score=v}}profiles[name]=best<0?null:describe(best)}
 return {resolution:[W,H],checksum:CENSUS.stats.checksum,counts,profiles,limitations:'Functional candidates; distances and connectivity do not prove capacity, port depth or independent routes.'};
}

function supplyDetails(){
 const a=supplyAudit(),by=new Map(),regions=Array.from({length:8},(_,i)=>({region:i+1,count:0,population:0})),env=Array.from({length:4},(_,i)=>({environment:i+1,count:0,population:0}));
 const dx=2*Math.PI*radiusKm/W,dy=Math.PI*radiusKm/H;
 function neighbors(k,fn){let x=k%W,y=Math.floor(k/W);fn(y*W+(x+W-1)%W);fn(y*W+(x+1)%W);if(y>0)fn(k-W);if(y<H-1)fn(k+W)}
 function coord(k){return [-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H]}
 function crossing(k,prev){let n=0,steps=0;while(prev[k]>=0){let q=prev[k];if((Z[k]>=0)!==(Z[q]>=0))n++;k=q;if(++steps>W*H)throw Error('Cycle in transport path')}return n}
 for(let i=0;i<CENSUS.stats.count;i++){let k=CENSUS.cell[i],id=WATER.labels[k];if(!id||id===WATER.main||CENSUS.env[i]<2)continue;
 let v=by.get(id);if(!v){v={id,count:0,population:0,under:0,surface:0,access:[0,0,0,0,0],withRasterLandTransfer:0,withoutRasterLandTransfer:0,withoutRasterRoute:0,terminals:new Set(),waterAnchors:new Set(),occupied:new Set(),areaKm2:0,maxDepth:0,center:coord(k)};by.set(id,v)}
 let p=CENSUS.people[i],r=regions[CENSUS.reg[i]],e=env[CENSUS.env[i]];v.count++;v.population+=p;v[CENSUS.env[i]===2?'under':'surface']+=p;v.access[ACCESS.rowStatus[i]]++;v.occupied.add(k);r.count++;r.population+=p;e.count++;e.population+=p;
 let hub=ACCESS.localHubs[ACCESS.localOwner[k]];
 if(!hub){v.withoutRasterRoute++;continue}if(crossing(k,ACCESS.localPrev)+crossing(hub.k,ACCESS.prev))v.withRasterLandTransfer++;else v.withoutRasterLandTransfer++;
 }
 for(let k=0;k<Z.length;k++){let id=WATER.labels[k],v=by.get(id);if(v){v.areaKm2+=dx*dy*Math.cos(coord(k)[1]*Math.PI/180);v.maxDepth=Math.max(v.maxDepth,-Z[k]);}
 if(ACCESS.transfers[k]&&Z[k]>=0)neighbors(k,q=>{let b=by.get(WATER.labels[q]);if(b)b.terminals.add(k)})}
 for(let p of SITES){let k=index(p.lo,p.la),v=by.get(WATER.labels[k]);if(v)v.waterAnchors.add(p.id)}
 const components=[...by.values()].map(v=>({...v,terminals:v.terminals.size,waterAnchors:[...v.waterAnchors],occupied:v.occupied.size,areaKm2:Math.round(v.areaKm2),maxDepth:Math.round(v.maxDepth)})).sort((a,b)=>b.population-a.population);
 const cap=SITES.find(p=>p.type==='capital').id,adj=new Map(SITES.map(p=>[p.id,[]]));
 NET.edges.forEach((e,i)=>{adj.get(e.a).push([e.b,i]);adj.get(e.b).push([e.a,i])});
 function path(start,goal,excluded=new Set()){let q=[start],seen=new Map([[start,null]]);for(let i=0;i<q.length;i++){let u=q[i];if(u===goal)break;for(let [v,id] of adj.get(u)||[]){if(excluded.has(id)||seen.has(v))continue;seen.set(v,[u,id]);q.push(v)}}if(!seen.has(goal))return null;let out=[];for(let p=goal;p!==start;){let [prev,id]=seen.get(p);out.push(id);p=prev}return out.reverse()}
 function describePath(ids){return ids===null?null:ids.map(i=>{let e=NET.edges[i];return {id:i,a:e.a,b:e.b,mode:e.mode}})}
 function localAlternative(i){let start=CENSUS.cell[i],h=ACCESS.localHubs[ACCESS.localOwner[start]];if(!h)return null;let cut=ACCESS.localPrev[start]>=0?ACCESS.localPrev[start]:ACCESS.prev[start];let visited=new Uint8Array(Z.length),q=[start];visited[start]=1;let anchors=new Map();for(let x of ACCESS.hubs){let l=anchors.get(x.k)||[];l.push(x.id);anchors.set(x.k,l)}
 for(let j=0;j<q.length;j++){let k=q[j];let other=(anchors.get(k)||[]).find(id=>id!==h.trunk);if(other)return {cut:cut<0?null:[start,cut],alternativeAnchor:other,visited:j+1};neighbors(k,v=>{if(visited[v]||(k===start&&v===cut)||(v===start&&k===cut))return;let used=(ACCESS.used[k]&&ACCESS.prev[k]===v)||(ACCESS.used[v]&&ACCESS.prev[v]===k)||(ACCESS.localUsed[k]&&ACCESS.localPrev[k]===v)||(ACCESS.localUsed[v]&&ACCESS.localPrev[v]===k);if(used){visited[v]=1;q.push(v)}})}return {cut:cut<0?null:[start,cut],alternativeAnchor:null,visited:q.length}}
 for(let v of Object.values(a.profiles)){if(!v)continue;let i=Number(v.id.slice(2))-1,p=path(v.trunkAnchor,cap),alt=p&&p.length?path(v.trunkAnchor,cap,new Set(p)):null;v.trunkToCapital=describePath(p);v.edgeDisjointTrunk=describePath(alt);v.localAlternative=localAlternative(i);
 if(v.trunkAnchor===cap)v.capitalIncident={total:adj.get(cap).length,bridgeCount:adj.get(cap).filter(([u,id])=>!path(u,cap,new Set([id]))).length};
 let typ=v.environment===2?'farm':v.environment===3?'industry':null;if(typ){let n=SITES.filter(s=>s.type===typ&&s.r===v.region-1).map(s=>({id:s.id,km:distance(v.lon,v.lat,s.lo,s.la)})).sort((a,b)=>a.km-b.km)[0];v.nearestSectorCandidate=n||null}
 v.waterDemandM3Day=v.population*.06;v.foodReserve7Days=v.population*7;
 }
 return {...a,isolatedSummary:{occupiedComponents:components.length,withTwoOrMoreCandidateTerminals:components.filter(x=>x.terminals>=2).length,withOneCandidateTerminal:components.filter(x=>x.terminals===1).length,withoutCandidateTerminals:components.filter(x=>x.terminals===0).length,populationWithoutCandidateTerminals:components.filter(x=>x.terminals===0).reduce((a,b)=>a+b.population,0),withRasterLandTransfer:components.reduce((a,b)=>a+b.withRasterLandTransfer,0),withoutRasterLandTransfer:components.reduce((a,b)=>a+b.withoutRasterLandTransfer,0),withoutRasterRoute:components.reduce((a,b)=>a+b.withoutRasterRoute,0)},regions,environments:env,components};
}


function buildTerrain(w){
 const h=w/2,n=w*h,step=360/w,z=new Float32Array(n);
 const noiseField=new Float32Array(n),zone=new Uint8Array(n);
 const sin=new Float64Array(w),cos=new Float64Array(w);
 for(let x=0;x<w;x++){const lon=(-180+(x+.5)*step)*R;sin[x]=Math.sin(lon);cos[x]=Math.cos(lon);}
 const histogram=new Float64Array(16000);
 let total=0;
 for(let y=0;y<h;y++){
  if(y%96===0&&typeof document==='undefined')self.postMessage({progress:Math.round(y/h*100)});
  const lat=90-(y+.5)*step,weight=Math.cos(lat*R),north=Math.sin(lat*R);
  total+=w*weight;
  for(let x=0;x<w;x++){
   const lon=-180+(x+.5)*step,k=y*w+x,[value,group,noise]=field(lon,lat,weight*cos[x],weight*sin[x],north);
   z[k]=value;noiseField[k]=noise;zone[k]=group;
   histogram[clamp(Math.floor((z[k]+5)*1500),0,histogram.length-1)]+=weight;
  }
 }
 const target=planet.surface.landFraction;
 let weight=0,bin=histogram.length-1;
 const cuts=[0,.35,.375,.40,.45,.60,.95,1].map(fraction=>{
  const limit=total*(target+(1-target)*fraction);
  while(bin>0&&weight<limit)weight+=histogram[bin--];
  return (bin+1)/1500-5;
 });
 let land=0,sea=0,depth=0,shelf=0;
 for(let y=0;y<h;y++){
  const lat=90-(y+.5)*step,weight=Math.cos(lat*R);
  for(let x=0;x<w;x++){
   const k=y*w+x,up=z[k]-cuts[0];
   if(up>=0){z[k]=clamp(up*(2200*(.8+Math.abs(noiseField[k]))+1800*heat(-180+(x+.5)*step,lat)),0,3600);land+=weight;}
   else{z[k]=oceanElevation(z[k],cuts);sea+=weight;depth-=z[k]*weight;if(z[k]>=-200)shelf+=weight;}
  }
 }
 return {w,h,z,noiseField,zone,landFraction:land/(land+sea),shelfFraction:shelf/sea,meanDepth:depth/sea};
}

function startTerrain(){
 $('stats').textContent='Рассчитывается рельеф Сциллы…';
 function ready(model){
  terrain=model;
  deformation=plateRelief();
  terrain.cell=AtlasGeography.surfaceCell(terrain.z,terrain.w,terrain.h);
  geography=AtlasGeography.create(planet,{heights:terrain.z,width:terrain.w,height:terrain.h});
  paint();
 }
 function fallback(){setTimeout(()=>ready(buildTerrain(modelWidth)),0);}
 const source=[
  'const R=Math.PI/180;',
  'const clamp='+clamp+',wrap='+wrap+',mix='+mix+';',
  'const centers='+JSON.stringify(centers)+',planet='+JSON.stringify({surface:planet.surface})+';',
  'const depthEdges='+JSON.stringify(depthEdges)+';',
  'const radiansCosine=new Map(centers.map(c=>[c,Math.cos(c[1]*R)/c[2]]));',
  'const rad='+rad+';',
  hash,noise,fb,field,heat,oceanElevation,buildTerrain,
  'self.onmessage=({data})=>{const model=buildTerrain(data);self.postMessage(model,[model.z.buffer,model.noiseField.buffer,model.zone.buffer]);};',
 ].join('\n');
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
 let worker;
 try{worker=new Worker(url);}
 catch{URL.revokeObjectURL(url);fallback();return;}
 function close(){worker.terminate();URL.revokeObjectURL(url);}
 worker.onmessage=({data})=>{if('progress' in data){$('stats').textContent='Рельеф Сциллы · '+data.progress+' %';return;}close();$('stats').textContent='Расчёт берегов и водосборов…';setTimeout(()=>ready(data),35);};
 worker.onerror=event=>{event.preventDefault();close();fallback();};
 worker.postMessage(modelWidth);
}

// Priority flood on the vertices of the same mesh that defines the coast.
function drainage(d,rankingOnly=false){
 const {w,h,z,noiseField,water}=d,n=w*h,step=360/w,scale=(720/w)**2;
 const filled=new Float32Array(z),parent=new Int32Array(n).fill(-1),basin=new Int32Array(n).fill(-1),flow=new Float64Array(n),wet=new Float32Array(n),lake=new Uint8Array(n),seen=new Uint8Array(n);
 const order=new Int32Array(n),heap=new Int32Array(n);let size=0,used=0,landCells=0,sourceRunoff=0;
 const coord=k=>[-180+(k%w+.5)*step,90-(Math.floor(k/w)+.5)*step];
 const index=(lon,lat)=>d.cell(lon,lat,geography.baseHeight(lon,lat));
 function neighbors(k,fn){let x=k%w,y=Math.floor(k/w);fn(y*w+(x+w-1)%w);fn(y*w+(x+1)%w);if(y>0)fn(k-w);if(y<h-1)fn(k+w)}
 function less(a,b){return filled[a]<filled[b]||filled[a]===filled[b]&&a<b}
 function push(k){let i=size++;while(i){let p=(i-1)>>1;if(!less(k,heap[p]))break;heap[i]=heap[p];i=p}heap[i]=k}
 function pop(){let first=heap[0],last=heap[--size];if(size){let i=0;while(i*2+1<size){let c=i*2+1;if(c+1<size&&less(heap[c+1],heap[c]))c++;if(!less(heap[c],last))break;heap[i]=heap[c];i=c}heap[i]=last}return first}
 for(let y=0;y<h;y++){let la=90-(y+.5)*step,weight=Math.cos(la*R)*scale,base=.72-.30*Math.cos((Math.abs(la)-26)*R*5);
 for(let x=0;x<w;x++){let k=y*w+x;if(z[k]<0)continue;landCells++;wet[k]=clamp(base+noiseField[k]*.7+Math.max(0,z[k])/6000,.1,1);flow[k]=wet[k]*weight;sourceRunoff+=flow[k];
 let outlet=-1;neighbors(k,q=>{if(z[q]<0&&(outlet<0||z[q]<z[outlet]||z[q]===z[outlet]&&q<outlet))outlet=q});
 if(outlet>=0){seen[k]=1;parent[k]=outlet;basin[k]=outlet;push(k)}
 }}
 while(size){let k=pop();order[used++]=k;neighbors(k,q=>{if(seen[q]||z[q]<0)return;seen[q]=1;filled[q]=Math.max(z[q],filled[k]);parent[q]=k;basin[q]=basin[k];push(q)})}
 if(used!==landCells)throw Error('Drainage: land cells without outlet '+(landCells-used));
 let riverCount=0,lakeCount=0,lakeArea=0,maxFill=0,invalid=0,maxFlow=0;
 const outlets=new Map(),receiver=new Map();
 for(let i=used-1;i>=0;i--){let k=order[i],p=parent[k];if(p<0||filled[p]>filled[k]+1e-5||basin[k]<0){invalid++;continue}
 flow[p]+=flow[k];if(flow[k]>=14)riverCount++;maxFlow=Math.max(maxFlow,flow[k]);let depth=filled[k]-z[k];maxFill=Math.max(maxFill,depth);if(depth>8){lake[k]=1;lakeCount++;let y=Math.floor(k/w);lakeArea+=2*Math.PI*radiusKm**2/w*(Math.sin((90-y*step)*R)-Math.sin((90-(y+1)*step)*R))}
 if(z[p]<0){outlets.set(p,(outlets.get(p)||0)+flow[k]);let id=water.labels[p];receiver.set(id,(receiver.get(id)||0)+flow[k])}
 }
 const outletRunoff=[...outlets.values()].reduce((a,b)=>a+b,0),error=Math.abs(sourceRunoff-outletRunoff),oceanRunoff=receiver.get(water.main)||0,closedRunoff=outletRunoff-oceanRunoff;
 if(invalid||error>Math.max(1e-8,sourceRunoff*1e-10)||receiver.has(0)||[...receiver.values()].some(v=>!Number.isFinite(v)||v<0))throw Error('Drainage conservation or outlet failure');
 if(rankingOnly)return {flow,wet,lake};
 // Model salt dilution from the same outlets, restricted to the receiving water body.
 const dilution=new Float32Array(n),coastal=new Float32Array(n);
 const influence=Math.ceil(w/180), sigma=w/360;
 for(const [cell,runoff] of outlets){
  const y=Math.floor(cell/w),x=cell%w,id=water.labels[cell];
  const strength=Math.min(1,runoff/35);
  for(let dy=-influence;dy<=influence;dy++){
   if(y+dy<0||y+dy>=h)continue;
   for(let dx=-influence;dx<=influence;dx++){
    const q=(y+dy)*w+(x+dx+w)%w;
    if(water.labels[q]!==id)continue;
    const distance=Math.hypot(dx,dy)/sigma;
    dilution[q]+=strength*Math.exp(-distance/0.8);
    coastal[q]=Math.max(coastal[q],Math.exp(-distance));
   }
  }
 }
 function saltAt(lon,lat,k){
  if(z[k]>=0)return 0;
  const baseline=30+.65*Math.sin(lon*R*2)*Math.cos(lat*R)+(z[k]>-200?noiseField[k]*3:0);
  return clamp(baseline-Math.min(29.5,dilution[k]*9),.5,35);
 }
 return {w,h,z,filled,parent,basin,flow,wet,lake,coord,index,saltAt,coastal,stats:{resolution:[w,h],landCells,routedLandCells:used,sourceRunoff,outletRunoff,conservationError:error,invalid,riverSegments:riverCount,lakeCandidateCells:lakeCount,lakeCandidateAreaKm2:lakeArea,maxFillM:maxFill,maxFlow,outletCount:outlets.size,receivingComponents:receiver.size,oceanRunoff,closedRunoff,receivers:[...receiver].map(([id,runoff])=>({id,open:id===water.main,runoff})).sort((a,b)=>b.runoff-a.runoff),units:'Equivalent 0.5 degree equatorial cells weighted by relative precipitation'}};
}


function accessCsv(){let lines=['id;service_centre;trunk_anchor;access_status;local_km;trunk_km;mode'];for(let i=0;i<CENSUS.stats.count;i++){let k=CENSUS.cell[i],o=ACCESS.localOwner[k],g=CENSUS.env[i],hub=o>=0?ACCESS.localHubs[o]:null;lines.push('SC'+String(i+1).padStart(6,'0')+';'+(hub?hub.id:'')+';'+(hub?hub.trunk:'')+';'+['','within','long','unreachable','remote'][ACCESS.rowStatus[i]]+';'+(hub?ACCESS.localLength[k].toFixed(2):'')+';'+(hub?hub.trunkKm.toFixed(2):'')+';'+(g<2?'land_with_possible_shore_transfer':g===2?'marine_with_submerged_transfer':'marine'))}return lines.join('\n')}

// Keep the published 3290 site ranking independent of later terrain refinements.
function censusHeight(lo,la){return geography.localRelief(lo,la,geography.referenceHeight(lo,la))}
function registrationHeight(lo,la){return geography.localRelief(lo,la,deformation(lo,la,geography.referenceHeight(lo,la)))}
function at(lo,la){return geography.localRelief(lo,la,physicalHeight(lo,la))}function index(lo,la){return clamp(Math.floor((90-la)*H/180),0,H-1)*W+clamp(Math.floor((wrap(lo)+180)*W/360),0,W-1)}
function distance(a,b,c,d){return Math.acos(clamp(Math.sin(b*R)*Math.sin(d*R)+Math.cos(b*R)*Math.cos(d*R)*Math.cos((a-c)*R),-1,1))/R}
const pal={land:[142,153,100],shelf:[76,167,183],deep:[20,44,80],reef:[105,202,174],heat:[245,111,54],tass:[235,176,91],shel:[135,205,118],nir:[182,134,224]};
function blend(a,b,t){return a.map((v,i)=>mix(v,b[i],clamp(t,0,1)))}
function color(z){return z>=0?blend([130,167,102],[174,113,65],z/3200):z>=-200?blend([147,218,206],[62,153,177],-z/200):blend([49,130,173],[9,23,53],(-z-200)/7800)}
const keys={geography:['#8e9964 Суша','#4ca7b7 Шельф','#142c50 Океан'],relief:['#ae7141 Высоты до 3,6 км','#82d6ca 0–200 м','#317fa8 Склон','#091735 До 8 км'],tectonics:['#f56f36 Активные зоны (схема)','#8e9964 Устойчивая кора'],climate:['#425caa Холоднее','#df8050 Теплее'],currents:['#edaa67 Тёплое течение','#68b8e8 Холодное течение'],tides:['#eec86b Условно затопляемая полоса','#46adbf Мелководье'],biomes:['#69caad Рифы','#a74967 Багровые леса','#789963 Наземная растительность'],resources:['#f56f36 Сульфиды','#ba9b70 Конкреции'],origins:['#ebb05b Тассариты','#87cd76 Шелахи','#b686e0 Нирхи'],cities:['#ffe0a1 Кандидаты центров'],population:['#f9c76e Относительная концентрация'],transport:['#edc785 Схематические связи'],night:['#ffe0a1 Условные огни поверхности']};
Object.assign(keys,{hydrology:['#9d9e74 Суша','#77d4ce Приливное мелководье','#398aa9 Шельф','#193958 Открытые воды'],precipitation:['#bfa66c Меньше осадков','#447d9e Больше осадков'],agriculture:['#709e63 Наземное хозяйство','#4ac5ad Аквакультура','#253b50 Низкий потенциал'],heat:['#f56f36 Геотермальные кандидаты','#343b48 Фон'],storms:['#e48a46 Высокая штормовая экспозиция','#365a77 Низкая'],historyRegions:['#ebb05b Шельфовые ядра','#87cd76 Лагунные ядра','#b686e0 Геотермальные ядра']});
Object.assign(keys,{development:['#c6c8ca Городские зоны 5%','#bf9465 Промышленность 10%','#4cae93 Аквакультура 15%','#78a9ad Промысел 15%','#224867 Природные зоны 55%'],residence:['#a5c57d Прибрежная суша','#c8aa72 Внутренняя суша','#4d9fca Подводные города','#e2bc7b Надводные сооружения']});
Object.assign(keys,{basins:['#96b08c Водосборы','#46bde9 Русла','#254d93 Возможные озёра'],salinity:['#b8e4ce 0–10 г/кг','#4db6c0 10–25','#3973a8 25–30','#a784a7 30–35'],waterSupply:['#63b6ba Морской водозабор (потенциал)','#8bc69b Пресная вода (потенциал)','#273c50 Низкая доступность'],freshwater:['#3175a1 Низкий потенциал','#9ee4c4 Высокий потенциал'],aquaculture:['#4cae93 Выделенная хозяйственная зона','#224867 Прочие воды']});
const notes={tectonics:'Локальные активные дуги и спрединг, не полная кинематическая модель плит.',climate:'Широтная аппроксимация 8–28 °C; не климатическая симуляция.',currents:'Стрелки — гипотеза циркуляции, без расчёта ветра и океанической динамики.',tides:'Фаза меняет условную полосу ±12 м; реальная амплитуда зависит от бассейна. Не прогноз.',resources:'Потенциал по глубине и близости геотермальных зон, не разведанные запасы.',origins:'Природные области происхождения, не современные границы видов или кланов.',population:'Относительный сценарий вокруг кандидатов поселений; не распределение 1,5 млрд жителей.',transport:'Схема связности; линии не проверены как судоходные маршруты.',night:'Подводный свет затухает экспоненциально; яркость и размеры условны.',cities:'Положение узлов автоматически выбрано на мелководьях, названия и население не утверждены.'};
Object.assign(notes,{hydrology:'Глубинные зоны и прибрежная экспозиция; реки и солёность ещё не рассчитаны.',precipitation:'Индекс влажности по широте и рельефу, не мм осадков.',agriculture:'Пригодность мелководий и суши; не реальные хозяйства.',heat:'Кандидаты локальной активности в нирхском поясе.',storms:'Широтный индекс с защитой мелководий, без метеосимуляции.',historyRegions:'Природные ядра, не карта клановых владений.'});
Object.assign(notes,{development:'Сценарное распределение площади шельфа по согласованным долям; не сплошная застройка.',residence:'Среда проживания: 45% прибрежная суша, 15% внутренняя суша, 35% под водой, 5% над водой.',population:'Плотность постоянного населения, нормированная на 1,5 млрд по четырём средам; размещение предварительное.',cities:'Контуры смешанных агломераций; звезда — кандидат столицы на прибрежной суше, не утверждённое место.'});
Object.assign(notes,{hydrology:'Рельеф, водосборы и русла; депрессии — кандидаты озёр.',basins:'Маршрутизация стока методом заполнения депрессий. Сток нормирован по площади и рассчитан на общей поверхности. Потенциальные озёра, не утверждённые водоёмы.',salinity:'Сценарная солёность с разбавлением у устьев; океан около 30 г/кг. Изолированные гиперсолёные лагуны ещё не моделируются.',waterSupply:'Потенциал морского и пресного снабжения после очистки. Замкнутая вода — состав не установлен. Не карта действующих водозаборов.',freshwater:'Относительная доступность пресноводного стока и осадков, не объём запасов.',aquaculture:'Согласованная категория освоения шельфа, не плотность ферм.'});
Object.assign(keys,{regions:regionNames.map((n,i)=>'#'+regionColors[i].map(v=>v.toString(16).padStart(2,'0')).join('')+' R0'+(i+1)+' '+n),species:['#568fb6 Тассариты','#5da884 Шелахи','#b38a64 Нирхи'],tassarites:['#1a3245 0%','#568fb6 100%'],shelahs:['#1a3245 0%','#5da884 100%'],nirhs:['#1a3245 0%','#b38a64 100%']});Object.assign(notes,{regions:'Функционально-географические типы, не административные или клановые границы. R06 — выделенные транспортные узлы.',species:'Смешение цветов по утверждённым региональным долям; локальный видовой состав внутри региона пока не моделируется.',tassarites:'Доля тассаритов в населённом регионе.',shelahs:'Доля шелахов в населённом регионе.',nirhs:'Доля нирхов в населённом регионе.',population:'Нормировано на 1,5 млрд жителей по матрице восьми регионов и четырёх сред. Локальная плотность сценарная.'});
Object.assign(keys,{settlements:['capital','metro','regional','inland','under','offshore'].map(k=>siteTypes[k][1]+' '+siteTypes[k][0]),rural:['farm','aqua','industry','offshore'].map(k=>siteTypes[k][1]+' '+siteTypes[k][0]),residences:[siteTypes.residence[1]+' '+siteTypes.residence[0]]});Object.assign(notes,{settlements:'Представительные узлы, не полный перечень городов. Размер знака обозначает класс, не численность.',rural:'Кандидаты хозяйственных поселений на основании рельефа, стока и освоения шельфа.',residences:'По одному кандидату резиденции семи правящих кланов. Не границы владений и не полный перечень.'});
Object.assign(keys,{kinematics:['#eb9861 Расхождение','#d66a70 Схождение','#d3c47c Сдвиг','#b0bdc4 Слабая граница'],seismic:['#304b66 Низкий','#e59959 Повышенный относительный потенциал'],crust:['#baa77f Древняя суша','#83b4ad Затопленные платформы','#426483 Океаническая кора','#ca8a69 Кандидаты молодой коры'],hydrothermal:['#263e53 Фон','#f0a366 Повышенный потенциал']});Object.assign(notes,{tectonics:'Исходные девять плит сохранены; границы классифицированы по пробному полю движения. Рельеф и геотермальные ядра не изменены.',kinematics:'Векторы в центрах плит; относительная кинематика сценарная, не реконструкция геологического прошлого.',seismic:'Относительный индекс по скорости, типу и близости границы. Не карта вероятностей землетрясений.',crust:'Рабочая интерпретация по существующим высотам и глубинам; возраст коры не измерен.',hydrothermal:'Сохранённые южные ядра плюс потенциал у расходящихся границ. Не подтверждённые месторождения.'});
Object.assign(keys,{geologicalHeritage:['#b8a47a Древняя суша','#83b4ad Затопленные платформы','#b489b9 Предполагаемый древний рифт','#ed995b Геотермальные ядра','#344f69 Океаническая кора'],orePotential:['#e99a61 Потенциал сульфидов','#b8ae83 Потенциал конкреций','#293e53 Низкий потенциал']});Object.assign(notes,{geologicalHeritage:'Гипотеза наследованной южной зоны разломов, не реконструкция древних плит. Берега и батиметрия неизменны.',orePotential:'Отдельные относительные индексы сульфидов и конкреций. Не подтверждённые залежи или оценка запасов.'});
Object.assign(keys,{seafloor:floorNames.map((n,i)=>'#'+floorColors[i].map(v=>v.toString(16).padStart(2,'0')).join('')+' '+n),seafloorGenesis:genesisNames.map((n,i)=>'#'+genesisColors[i].map(v=>v.toString(16).padStart(2,'0')).join('')+' '+n)});Object.assign(notes,{seafloor:'Морфология по глубине и относительному рельефу на масштабах 200–500 км. Узкие желоба и небольшие горы не разрешаются; категории предварительные.',seafloorGenesis:'Гипотезы по совместному положению морфологических структур, границ плит и южного пояса. Возраст коры и механизм образования не доказаны.'});
Object.assign(keys,{marineCoasts:['#274d75 Открытые воды','#4b9ab1 Шельфовые моря (зоны)','#69c7a7 Защищённые мелководья','#f7be5c Кандидаты проливов','#976fb2 Изолированная вода (сетка рельефа)']});Object.assign(notes,{marineBasins:'Связанные глубинные ядра и разделение по путям в воде с учётом глубины. Границы условные, не водоразделы и не барьеры циркуляции. Изоляция по штатной сетке, принадлежность к бассейну по 1°; неразмеченная открытая вода выделена отдельно.',marineCoasts:'Геометрические кандидаты проливов и защищённых мелководий на сетке 1°. Изоляция по штатной сетке. Узкие проходы и точные заливы требуют локальной проверки.'});
Object.assign(keys,{coastalExposure:['#315c75 Защищённая акватория','#d1ac76 Открытая акватория'],tidalLoad:['#34556e Низкая относительная нагрузка','#e5b05c Повышенная нагрузка'],currents:['#e9b476 Основные направления тёплых широт','#78bce2 Основные направления холодных широт']});Object.assign(notes,{coastalExposure:'Индекс открытости по восьми направлениям. Не расчёт волн; используется для выбора портов и аквакультуры.',tidalLoad:'Относительная инженерная нагрузка на шельфах и в проливах; не амплитуда и не скорость прилива.',currents:'Условные ветровые направления с ограничением берегами. Не замкнутая гидродинамическая модель.',tides:'Условная визуализация приливной фазы, не физический прогноз; региональная инженерная нагрузка показана отдельно.'});
Object.assign(keys,{transport:Object.entries(routeColors).map(([k,c])=>c+' '+({land:'Наземные',sea:'Морские',under:'Подводные',air:'Воздушные'}[k])),landTransport:['#e3c18a Наземные коридоры'],seaTransport:['#57c9d6 Морские коридоры'],underTransport:['#a9a0f4 Кандидаты коротких шельфовых связей'],airTransport:['#e8a7a4 Авиационные связи','#ffe176 Кандидаты космопортов'],siteAudit:['#eea267 Узлы, требующие локальной проверки']});Object.assign(notes,{transport:'Кандидаты межрегиональных коридоров; сетка 1°, не инженерные трассы.',landTransport:'Наземные коридоры не пересекают водные ячейки; выбор дороги или железной дороги не установлен.',seaTransport:'Маршрутизация по связной воде с учётом защищённости и приливной нагрузки; не навигационные карты.',underTransport:'Короткие связи между подводными центрами на шельфе; тип сооружения требует локального проекта.',airTransport:'Схематические связи крупных агломераций и местные авиационные линии между изолированными группами; космопорты — кандидаты.',siteAudit:'Флаги предварительной проверки не означают непригодность; поселения не перемещены.'});
Object.assign(keys,{censusHierarchy:censusClasses.map(v=>v[5]+' '+v[1])});Object.assign(notes,{censusHierarchy:'Семь размерных классов; цвет — старший класс в ячейке. Мелкие поселения агрегированы. Числа являются рабочей гипотезой.',censusDensity:'Абсолютная численность реестра, делённая на площадь ячейки. Это средняя плотность площади, не плотность застройки.'});
const opticalModes=['day','night'];
const densityColors=AtlasScales.density.legend.map(([hex])=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
function cellAreaAt(j){return 2*Math.PI*radiusKm*radiusKm/W*(Math.sin((90-j*180/H)*R)-Math.sin((90-(j+1)*180/H)*R))}
const rootPoints=[['K01',53,37],['K02',-112,36],['K03',-53,-17],['K04',88,-62],['K05',-45,40],['K06',-100,-12],['K07',110,22]];
const clanHistory=[{"code":"clanEarly","year":"около −14 000","name":"Ранняя оседлость","points":[["H01",53,37],["H02",-112,36],["H03",-53,-17],["H04",88,-62]],"links":[],"note":"Природные очаги оседлости; протокланы не отождествляются с нынешними K01–K07."},{"code":"clanCopper","year":"около −5000","name":"Медный век и обмен","points":[["H01",53,37],["H02",-112,36],["H03",-53,-17],["H04",88,-62],["H06",-100,-12]],"links":[[0,2],[1,2],[2,3],[2,4],[1,4]],"note":"Условные направления межрегионального обмена, не реконструированные древние морские трассы."},{"code":"clanCouncil","year":"около −850","name":"Становление Совета","points":[["H01",53,37],["H02",-112,36],["H03",-53,-17],["H04",88,-62],["H05",-45,40],["H06",-100,-12]],"links":[[0,5],[1,5],[2,5],[3,5],[4,5]],"note":"Рабочий ориентир становления Совета; связи представительства и договоров, не границы."},{"code":"clanIndustrial","year":"1700–2150","name":"Индустриализация","points":[["H01",53,37],["H02",-112,36],["H03",-53,-17],["H04",88,-62],["H05",-45,40],["H06",-100,-12],["H07",110,22]],"links":[[0,3],[0,4],[1,4],[2,4],[2,5],[0,6],[4,6]],"note":"Рабочие направления промышленного обмена. H07 — поздний очаг, не дата вступления K07 в Совет."}], regionalClanRoles=[[0,6,3,4],[1,4,0,2],[1,5],[2,5,1,4],[3,0,4,6],[4,2,5,0],[4,1,3],[4,3,6]];
const rootColors=['#edb75d','#bdcc85','#64c7b1','#c4a0df','#f18e78','#94b9ee','#d7d1a5'];
const densityLegend=scaleKeys(AtlasScales.density.legend);
keys.censusDensity=[...densityLegend,'#b8d8e6 Ненаселённое море','#38292e Крупнейшее поселение','#38292e Крупное поселение'];
notes.censusDensity='3290 · цветовые области плотности по переписи. Значения рассчитаны на км² полной сферической ячейки. Включено население всех четырёх сред. Подводные поселения проецируются на поверхность. Размер знака показывает класс поселения.';
keys.historyRegions=rootPoints.slice(0,6).map((p,i)=>rootColors[i]+' '+p[0]+' · исторический ориентир');
keys.clanRoots=rootPoints.map((p,i)=>rootColors[i]+' '+p[0]+' · ориентир');
notes.historyRegions='Исторические очаги, без установленной даты и территориальных границ; рабочие ориентиры. Не ареалы биологических видов.';
notes.clanRoots='Исторические ориентиры семи нынешних правящих кланов; не современное владение. K07 — позднее индустриальное объединение.';
keys.climate=['#425caa 8 °C и ниже','#df8050 28 °C и выше'];keys.heat=['#343b48 0 · фон','#f56f36 1 · высокий потенциал'];keys.precipitation=['#bfa66c 0 · суше','#447d9e 1 · влажнее'];keys.storms=['#365a77 0 · низкий','#e48a46 1 · высокий'];
const groupsGuide={physical:['geography','relief','tectonics','kinematics','seismic','crust','seafloor','seafloorGenesis','geologicalHeritage'],water:['climate','currents','tides','hydrology','basins','salinity','precipitation','heat','hydrothermal','marineBasins','marineCoasts','coastalExposure','tidalLoad','storms','freshwater','waterSupply','biomes'],economy:['resources','orePotential','agriculture','aquaculture','development'],people:['cities','settlements','rural','residences','regions','species','tassarites','shelahs','nirhs','residence','censusHierarchy','censusDensity'],transport:['transport','landTransport','seaTransport','underTransport','airTransport','siteAudit','localAccess'],history:['origins','historyRegions','clanRoots','clanEarly','clanCopper','clanCouncil','clanIndustrial','clanPresence'],optical:opticalModes};
const groupTitles={physical:'Физическая география',water:'Климат и гидрография',economy:'Ресурсы и хозяйство',people:'Расселение',transport:'Транспорт',history:'История',optical:'Оптические виды'};
function layerMeta(m){let hist=clanHistory.find(v=>v.code===m);if(hist||m==='clanPresence')return {group:'history',time:hist?hist.year:'3290',unit:'точечные ориентиры / схематические связи',status:'Рабочая реконструкция, не границы',resolution:'точки макрорегионов; координаты кандидаты',source:'scylla_historical_geography_v021.md'};if(['hydrology','basins','freshwater','waterSupply'].includes(m))return {group:'water',time:'3290',unit:'Относительный сток / категории',status:'Сценарный сток, не измеренные расходы',resolution:modelWidth+'×'+modelWidth/2+' (узлы сетки)',source:'scylla_hydrology_v025.md'};if(m==='marineBasins'||m==='marineCoasts')return {group:'water',time:'3290',unit:'категории воды',status:'Связность на штатной сетке; геометрические категории предварительны',resolution:'Сетка поверхности (связность), 1° (морфология)',source:'scylla_resolution_v024.md'};if(m==='localAccess')return {group:'transport',time:'3290',unit:'км; категории доступа',status:'Рабочие коридоры и терминалы',resolution:'1536×768; морской индекс 1°',source:'scylla_local_access_v020.md'};let g=Object.keys(groupsGuide).find(k=>groupsGuide[k].includes(m)),time=m==='origins'?'Досапиентная эпоха':m==='historyRegions'||m==='clanRoots'?'Исторические ориентиры, без единого года':'3290';let unit=m==='censusDensity'?'жит./км²':m==='relief'?'м':m==='climate'?'°C':m==='salinity'?'г/кг':m==='kinematics'?'мм/год (векторы)':m==='population'?'индекс 0–1':m==='censusHierarchy'?'классы численности': 'категории / относительный индекс';return {group:g,time,unit,status:'Рабочая модель / кандидаты',resolution:['currents','marineBasins','marineCoasts','coastalExposure','tidalLoad','transport','landTransport','seaTransport','underTransport','airTransport','seafloor','seafloorGenesis'].includes(m)?'1°': ['geography','relief','climate','salinity',...opticalModes].includes(m)?modelWidth+'×'+modelWidth/2+' (узлы сетки)':'1536×768 (расчётные категории)',source:g==='people'?'scylla_population_census_3290.md':g==='transport'?'scylla_transport_v012.md':g==='history'?'scylla_ruling_clans_3290.md':g==='water'?'scylla_hydrography_completion_v011.md':g==='physical'?'scylla_seafloor_v09.md':'scylla_geography_stage1.md'}}
function oldLegendKind(m,i){if(m==='biomes'&&i===keys[m].length-1||['day','night'].includes(m)&&i===keys[m].length-1)return 'line';if(['transport','landTransport','seaTransport','underTransport'].includes(m)||m==='airTransport'&&i===0||['tectonics','kinematics'].includes(m)&&i<4||m==='currents')return 'line';if(['cities','settlements','rural','residences','siteAudit','historyRegions','clanRoots'].includes(m)||m==='airTransport'&&i===1)return 'dot';return 'area'}

const aliases={cities:'settlements',historyRegions:'clanRoots',resources:'orePotential',
  population:'censusDensity',censusLand:'censusDensity',censusInland:'censusDensity',
  censusUnder:'censusDensity',censusSurface:'censusDensity'};
const hiddenModes=new Set(Object.keys(aliases));
const mapFamilies={"tectonics":["tectonics","kinematics","seismic"],"crust":["crust","geologicalHeritage"],"seafloor":["seafloor","seafloorGenesis"],"hydrology":["hydrology","basins"],"waterSupply":["waterSupply","freshwater"],"heat":["heat","hydrothermal"],"agriculture":["agriculture","aquaculture"],"censusHierarchy":["censusHierarchy","settlements","rural"],"species":["species","tassarites","shelahs","nirhs"],"transport":["transport","landTransport","seaTransport","underTransport","airTransport","siteAudit","localAccess"],"coastalExposure":["coastalExposure","tidalLoad"],"marineCoasts":["marineCoasts","marineBasins"],"clanRoots":["clanRoots","clanEarly","clanCopper","clanCouncil","clanIndustrial","clanPresence"]};
const familyNames={"tectonics":"Тектоника и сейсмичность","crust":"Геология коры","seafloor":"Океаническое дно","hydrology":"Гидрография","waterSupply":"Водоснабжение","heat":"Геотермальные районы","agriculture":"Сельское хозяйство и аквакультура","censusHierarchy":"Расселение","censusDensity":"Плотность населения","species":"Видовой состав","transport":"Транспорт и доступность","coastalExposure":"Условия побережий","marineCoasts":"Моря и океанические бассейны","clanRoots":"История и присутствие кланов"};
const variantNames={"tectonics":"Границы плит","kinematics":"Векторы движения","seismic":"Сейсмический потенциал","crust":"Типы коры","geologicalHeritage":"Геологическое наследие","seafloor":"Морфология","seafloorGenesis":"Предполагаемый генезис","hydrology":"Реки и прибрежные зоны","basins":"Водосборы","waterSupply":"Питьевое водоснабжение","freshwater":"Пресноводные ресурсы","heat":"Геотермальные ядра","hydrothermal":"Гидротермальный потенциал","agriculture":"Аграрная пригодность","aquaculture":"Зоны аквакультуры","censusHierarchy":"Полный реестр · классы","settlements":"Опорные городские центры","rural":"Опорные хозяйственные центры","censusDensity":"Всё население","censusLand":"Прибрежная суша","censusInland":"Внутренняя суша","censusUnder":"Подводное","censusSurface":"Надводное","species":"Смешанный состав","tassarites":"Тассариты","shelahs":"Шелахи","nirhs":"Нирхи","transport":"Все дороги и связи","landTransport":"Наземные","seaTransport":"Морские","underTransport":"Подводные","airTransport":"Воздушные и космопорты","siteAudit":"Диагностика опорных узлов","localAccess":"Доступ всех поселений","coastalExposure":"Открытость и защищённость","tidalLoad":"Приливная нагрузка","marineCoasts":"Моря, заливы и проливы","marineBasins":"Океанические бассейны","clanRoots":"Корни нынешней семёрки","clanEarly":"Около −14 000 · оседлость","clanCopper":"Около −5000 · обмен","clanCouncil":"Около −850 · Совет","clanIndustrial":"1700–2150 · индустриализация","clanPresence":"3290 · присутствие и связи"};
const parentMode=Object.fromEntries(Object.entries(mapFamilies).flatMap(([k,vs])=>vs.map(v=>[v,k])));
const mainModes=Object.keys(modes).filter(k=>!hiddenModes.has(k)&&(!parentMode[k]||parentMode[k]===k));
const mainSet=new Set(mainModes);
for(let [group,codes] of Object.entries(groupsGuide)){
 let opt=document.createElement('optgroup');opt.label=groupTitles[group];let count=0;
 for(let k of codes){if(!mainSet.has(k))continue;opt.append(new Option(familyNames[k]||modes[k],k));count++}
 if(count)$('layer').append(opt);
}
function activeMode(){let k=$('layer').value,v=$('variant').value;return (mapFamilies[k]||[k]).includes(v)?v:k}
function updateVariants(requested){let k=$('layer').value,vs=mapFamilies[k]||[k];$('variant').replaceChildren();for(let v of vs)$('variant').add(new Option(variantNames[v]||modes[v],v));$('variant').value=vs.includes(requested)?requested:vs[0];$('variantControl').hidden=vs.length===1;}
function syncView(){try{let u=new URL(location.href);u.searchParams.set('view',$('layer').value);if($('resolution').value==='standard')u.searchParams.delete('resolution');else u.searchParams.set('resolution',$('resolution').value);if(activeMode()!==$('layer').value)u.searchParams.set('slice',activeMode());else u.searchParams.delete('slice');history.replaceState(null,'',u)}catch{}}
const rgb=v=>'#'+v.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
const indexLegend=(a,b,lo='0',hi='1')=>[a+' '+lo,b+' '+hi];
function scaleKeys(scale){return scale.map(([color,label])=>color+' '+label)}
keys.relief=scaleKeys(AtlasScales.reliefLegend);
keys.climate=scaleKeys(AtlasScales.temperature.legend);
keys.geography=['#c0c99b Суша','#70bec3 Шельф 0–200 м','#4080a9 Океан глубже 200 м'];
const coverUse=AtlasGeography.surfaceUse;
const coverColors=Object.fromEntries(['urban','managed','shelf'].map(kind=>{
 const hex=coverUse[kind][0];
 return [kind,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))];
}));
keys.biomes=['#789963 Наземная растительность','#69caad Рифы','#a64967 Багровые леса','#67746e Глубокий шельф','#142c50 Глубоководный фон',
 ...['urban','managed','shelf','corridor'].map(kind=>coverUse[kind].slice(0,2).join(' '))];
notes.biomes='Покров суши и шельфа с застройкой, освоенными окрестностями и сухопутными дорогами на ближних масштабах.';
keys.day=['#789963 Суша','#307f99 Океан',...['urban','managed','shelf'].map(kind=>coverUse[kind].slice(0,2).join(' ')),'#64584f Сухопутные дороги'];
keys.night=['#ffd598 Огни поселений','#86654b Слабые огни дорожных коридоров'];
notes.day='Поверхность суши и шельфа с застройкой по реестру 3290 года. Атмосфера включается отдельно.';
notes.night='Основной свет дают поселения. Тусклые межгородские коридоры и местные подъезды проявляются при приближении. Огни под водой ослабевают с глубиной.';
keys.hydrology=['#9d9e74 Суша','#77d4ce Мелководье','#398aa9 Шельф','#193958 Глубокая вода','#254d93 Кандидат озера','#45b9e8 Русло'];
keys.basins=['#96b08c Водосборы (разные оттенки)','#254d93 Кандидат озера','#45b9e8 Русло','#1b344f Океан'];
keys.salinity=['#b8e4ce 0,5 г/кг','#4db6c0 25 г/кг (снизу)','#3973a8 25 г/кг (сверху)','#a784a7 35 г/кг','#91957a Суша; не применимо'];
keys.freshwater=['#3175a1 0 · низкий индекс','#9ee4c4 1 · высокий индекс','#162a41 Вода; не применимо','#45b9e8 Русло'];
keys.waterSupply=['#273c50 0 · низкий потенциал','#8bc69b 1 · пресная вода','#63b6ba 1 · морская вода','#976fb2 Замкнутая вода: состав не установлен'];
const builtGroundKey=coverUse.urban.slice(0,2).join(' '),builtShelfKey=coverUse.shelf.slice(0,2).join(' ');
keys.agriculture=['#253b50 0 · низкий потенциал','#709e63 1 · суша','#4ac5ad 1 · шельф',builtGroundKey,builtShelfKey];
keys.aquaculture=['#4cae93 Выделенная зона аквакультуры','#224867 Прочие воды','#7b8b6d Суша',builtShelfKey];
keys.development[0]='#c6c8ca Резерв под города · 5% шельфа по сценарию';
keys.development.push(builtGroundKey,builtShelfKey);
notes.agriculture+=' Застроенные территории выделены по модели 3290 года.';
notes.aquaculture+=' Обитаемые застроенные участки шельфа выделены отдельно.';
notes.development='Фон показывает сценарное распределение шельфа. Застройка из реестра поселений нанесена отдельным классом.';
keys.orePotential=['#293e53 0 · низкий потенциал','#e99a61 1 · сульфиды','#b8ae83 1 · конкреции'];
keys.origins=['#ebb05b Тассариты','#87cd76 Шелахи','#b686e0 Нирхи','#718997 Периферия; происхождение не установлено'];
keys.coastalExposure=['#31566f 0 · защищено','#d1ac76 1 · открыто','#607060 Вне области оценки'];
keys.tidalLoad=['#31566f 0 · низкая','#e5b05c 1 · высокая','#607060 Вне области оценки'];
keys.seismic=indexLegend('#304b66','#e59959','0 · низкий','1 · высокий');
keys.hydrothermal=indexLegend('#263e53','#f0a366','0 · фон','1 · высокий');
keys.storms=indexLegend('#365a77','#e48a46','0 · низкий','1 · высокий');
keys.tides=['#eec86b Условно осушено','#43aabc Условно затоплено','#607060 Вне полосы ±12 м'];
keys.residence=['#a5c57d Прибрежная суша','#c8aa72 Внутренняя суша','#4d9fca Подводное проживание','#e2bc7b Надводное проживание','#354957 Нет жителей'];
keys.censusHierarchy=[...censusClasses.map(v=>v[5]+' '+v[1]+' · '+v[2].toLocaleString('ru-RU')+'–'+v[3].toLocaleString('ru-RU')),'#354957 Нет жителей'];
keys.species=['#568fb6 Тассариты','#5da884 Шелахи','#b38a64 Нирхи','#354957 Нет жителей']; 
for(let m of ['tassarites','shelahs','nirhs'])keys[m].push('#354957 Нет жителей');
keys.regions.push('#193148 Открытая океаническая акватория вне населённых зон','#827370 Застройка 3290 · затемнение');
keys.kinematics.push('#f8f2d9 Вектор движения');
keys.marineBasins=['#4291ad Разделение на связные бассейны (динамическая легенда)','#976fb2 Изолированная вода (сетка рельефа)','#274d75 Открытая вода, бассейн не определён','#91996e Суша'];
keys.marineCoasts.push('#91996e Суша');
keys.settlements=['capital','metro','regional','inland','under','offshore'].map(k=>siteTypes[k][1]+' '+siteTypes[k][0]);
const routeModes=['transport','landTransport','seaTransport','underTransport','airTransport'];
for(let m of routeModes)notes[m]+=' Все линии показывают рабочие коридоры.';
for(const m of ['transport','landTransport']){
 keys[m].push('#849e77 Расчётные местные подъезды');
 notes[m]+=' Зелёный пунктир показывает сухопутные подъезды из расчёта доступности.';
}
notes.origins='Рабочая реконструкция природных очагов происхождения, не карта современных видов. Периферия отдельно; границы условные.';
notes.clanRoots='Исторические ориентиры K01–K07, не владения. Даты и историческая геометрия не установлены; карта не является реконструкцией одной эпохи.';
notes.censusHierarchy+=' Верхние два класса дополнительно обозначены кругами разного размера.';
function legendKind(m,i){if(m==='censusDensity'&&i>densityLegend.length)return 'dot';if(referenceRiverViews.has(m)&&i===(keys[m]?.length??0))return 'line';if(clanHistory.some(h=>h.code===m))return i===0?'dot':'dash';if(m==='clanPresence')return 'dot';if(m==='localAccess')return 'area';if(m==='hydrology'&&i===5||m==='basins'&&i===2||m==='freshwater'&&i===3)return 'line';if(m==='transport')return i===3||i===keys[m].length-1?'dash':'line';if(m==='landTransport')return i===keys[m].length-1?'dash':'line';if(m==='airTransport')return i===0?'dash':'dot';if(m==='censusHierarchy')return i<2?'dot':'area';return oldLegendKind(m,i)}
function setView(m,slice){m=AtlasGeography.opticalView(aliases[m]||m);if(!Object.hasOwn(modes,m)||hiddenModes.has(m))m='geography';let main=parentMode[m]||m;$('layer').value=main;updateVariants((mapFamilies[main]||[main]).includes(slice)?slice:m)}

keys.localAccess=['#6abf91 В пределах рабочего радиуса','#e4b45c Дальний доступ','#d66a70 Нет маршрута на сетке','#91a3dd Океаническая периферия · автономность','#82b8c5 Морские подходы','#d9c4a0 Наземные подходы'];notes.localAccess='Два уровня: местный центр C1–C5 из реестра и опорная сеть столицы. Порог местного пути 150/150/250/350 км. Береговые переходы — кандидаты терминалов, подводный подход — судно и пересадка. Дальние и недоступные связи отмечены; мощности и фактические терминалы не подтверждены.';
for(let h of clanHistory){keys[h.code]=['#e3bf79 Очаг (кандидат)',...(h.links.length?['#8ebacb Условная связь']:[])];notes[h.code]=h.note}keys.clanPresence=[...rootPoints.map((p,i)=>rootColors[i]+' '+p[0]+' · историческая связь или хозяйственное присутствие'),'#dde3e8 Центр макрорегиона (ориентир)'];notes.clanPresence='Рабочая качественная модель присутствия K01–K07 в R01–R08. Кольцевые точки не доли населения, не собственность и не юрисдикция; отсутствие точки не означает отсутствие клана. Малые кланы не нанесены.';
const riverCache=new WeakMap(), deltaCache=new WeakMap();
let referenceRivers;
// A cell centre can lie just across the displaced shore. Move a conflicting
// anchor through the same reversible coastal transform on every incident edge.
function riverAnchor(hydro,k){
 const p=hydro.coord(k);
 return (geography.height(...p)<0)===(hydro.z[k]<0)?p:geography.coastPoint(...p);
}
function mappedMouth(a,b){
 if(geography.height(...a)>=0&&geography.height(...b)<0)return AtlasRivers.shoreBetween(a,b,geography.height);
 return geography.coastPoint(...AtlasRivers.shoreBetween(a,b,geography.baseHeight));
}
const atmosphere=AtlasGeography.atmosphere($('atmosphere'),activeMode,paint);
const tectonicColors=['','#eb9861','#d66a70','#d3c47c','#b0bdc4'];
let tectonicLines;
function physicalVectors(ctx,view,mode,hydro,ratio,scale=1){
 ctx.save();
 ctx.lineCap='round';ctx.lineJoin='round';
 if(!opticalModes.includes(mode)){
  ctx.strokeStyle='#41666fbb';ctx.lineWidth=.85*scale;
  ctx.stroke(geography.shore(view,ratio));
 }
 const line=(points,color,width,dash=[])=>AtlasGeography.stroke(ctx,points,view,
   {color,width:width*scale,dash:dash.map(n=>n*scale)},ratio);
 if(['hydrology','basins','freshwater'].includes(mode)){
  for(const {points,flow,candidate} of [...riverLines(hydro),...deltas(hydro)]){
   line(points,candidate?'#6a536b':'#45b9e8',Math.min(3.2,.65+Math.log1p(flow/14)*.45),candidate?[2,1.5]:[]);
  }
 }
 if(referenceRiverViews.has(mode)){
  const pixelsPerKm=(view.radius??view.width/(2*Math.PI))/radiusKm;
  referenceRivers??={
   major:riverLines(hydro).filter(course=>course.flow>=60).map(course=>course.points),
   minor:riverLines(hydro).filter(course=>course.flow<60).map(course=>course.points),
  };
  AtlasGeography.strokeBatch(ctx,referenceRivers.major,view,{color:'#5199b9',width:.75*scale},ratio);
  if(pixelsPerKm>=.12)AtlasGeography.strokeBatch(ctx,referenceRivers.minor,view,{color:'#5199b9ae',width:.52*scale},ratio);
 }
 if(mode==='tectonics'||mode==='kinematics'){
  tectonicLines??=TECT.edges.map(({k,kk,type})=>{
   const i=k%W,j=Math.floor(k/W),lon=-180+i*360/W,lat=90-j*180/H;
   const east=lon+360/W,south=lat-180/H;
   return {type,points:Math.floor(kk/W)===j?[[east,lat],[east,south]]:[[lon,south],[east,south]]};
  });
  for(const {points,type} of tectonicLines)line(points,tectonicColors[type],1.45);
  if(mode==='kinematics')for(const [lon,lat,id] of plates){
   const start=view.project(lon,lat);
   const v=plateMotion[id],end=view.project(lon+6*v[1],lat+6*v[2]);
   if(start[2]<0||end[2]<0)continue;
   const angle=Math.atan2(end[1]-start[1],end[0]-start[0]);
   ctx.strokeStyle='#f8f2d9';ctx.lineWidth=1.6*scale;ctx.setLineDash([]);
   ctx.beginPath();ctx.moveTo(start[0],start[1]);ctx.lineTo(end[0],end[1]);
   for(const wing of [-.5,.5]){
    ctx.moveTo(end[0],end[1]);
    ctx.lineTo(end[0]-8*scale*Math.cos(angle+wing),end[1]-8*scale*Math.sin(angle+wing));
   }
   ctx.stroke();
  }
 }
 ctx.restore();
}
function deltaCandidates(hydro){
 const {w,h,z,parent,flow,coord}=hydro;
 if(!hydro.stats)return [];
 const coastThreshold=Math.max(22,hydro.stats.maxFlow*.14), upstream=new Map(), mouths=[];
 for(let k=0;k<z.length;k++) {
  if(z[k]<0||flow[k]<coastThreshold*.5)continue;
  const next=parent[k];
  if(next<0)continue;
  if(z[next]>=0){
   if(!upstream.has(next)||flow[upstream.get(next)]<flow[k])upstream.set(next,k);
  }else if(flow[k]>=coastThreshold&&z[k]<=70&&z[next]>=-80&&terrain.water.labels[next]===terrain.water.main){
   const coast=MAR.index(...coord(next));
   if(COAST.exposure[coast]<.65&&COAST.load[coast]<.78)mouths.push(k);
  }
 }
 function neighbors(k){
  const x=k%w,y=Math.floor(k/w);
  const keys=[y*w+(x+w-1)%w,y*w+(x+1)%w];
  if(y>0)keys.push(k-w);
  if(y<h-1)keys.push(k+w);
  return keys;
 }
 const result=[];
 for(const last of mouths){
  const sea=parent[last], start=upstream.get(last);
  if(start===undefined||z[start]>100)continue;
  const acceptable=cell=>{
   if(terrain.water.labels[cell]!==terrain.water.main||z[cell]<-80)return false;
   if(distance(...coord(cell),...coord(sea))<360/w*1.35)return false;
   const coast=MAR.index(...coord(cell));
   return COAST.exposure[coast]<.65&&COAST.load[coast]<.78;
  };
  const branch=AtlasRivers.deltaRoute(start,new Set([last,sea]),neighbors,cell=>z[cell],acceptable);
  if(!branch.length)continue;
  if(!hydro.anchors.has(start))continue;
  const points=branch.map(k=>riverAnchor(hydro,k));
  points[0]=hydro.anchors.get(start);
  points[points.length-1]=mappedMouth(points.at(-2),points.at(-1));
  result.push({points,flow:flow[last],candidate:true});
 }
 return result;
}
function riverLines(hydro){
 if(riverCache.has(hydro))return riverCache.get(hydro);
 const edges=[];
 for(let k=0;k<hydro.z.length;k++){
  const target=hydro.parent[k], flow=hydro.flow[k];
  if(hydro.z[k]<0||target<0||flow<14)continue;
  const a=riverAnchor(hydro,k), b=riverAnchor(hydro,target);
  edges.push({cell:k,a,b:hydro.z[target]<0?mappedMouth(a,b):b,flow,from:hydro.filled[k],to:Math.max(0,hydro.filled[target])});
 }
 // Smooth only degree-two vertices. Sources, confluences and outlets are
 // fixed, and each incident segment receives exactly the same endpoint.
 for(let pass=0;pass<2;pass++){
  const arrivals=new Map(),updates=[];
  for(const edge of edges){
   const key=edge.b.join(',');
   arrivals.set(key,arrivals.has(key)?null:edge);
  }
  for(const right of edges){
   const left=arrivals.get(right.a.join(','));
   if(!left)continue;
   const [x,y]=right.a,[u,v]=left.a,[a,b]=right.b;
   const p=[wrap(x+.24*(wrap(u-x)+wrap(a-x))),y+.24*(v+b-2*y)];
   if(at(...p)>=0&&at(...p)<at(x,y)+35)updates.push([left,right,p]);
  }
  for(const [left,right,p] of updates)left.b=right.a=p;
 }
 const courses=AtlasRivers.curves(edges,at,.036);
 for(const course of courses){
  const pts=course.points=AtlasRivers.refine(course.points,at,planet);
  const levels=course.levels=new Float64Array(pts.length);
  let prev=at(...pts[0]);course.uphill=0;
  for(let i=1;i<pts.length;i++){
   const [x,y]=pts[i],[u,v]=pts[i-1],raw=at(x,y);
   if(raw>prev+1e-6)course.uphill++;
   prev=raw;
   levels[i]=levels[i-1]+Math.hypot(wrap(x-u)*Math.cos(y*R),y-v);
  }
  const span=levels.at(-1)||1;
  for(let i=0;i<pts.length;i++)levels[i]=mix(course.from,course.to,levels[i]/span);
 }
 hydro.anchors=new Map(courses.map(c=>[c.cell,c.points[0]]));
 riverCache.set(hydro,courses);
 return courses;
}
function deltas(hydro){
 if(!deltaCache.has(hydro)){
  const courses=deltaCandidates(hydro);
  for(const course of courses){
   let path=course.points;
   // Round bends without shifting the bifurcation or the shoreline outlet.
   for(let pass=0;pass<3;pass++){
    const next=[path[0]];
    for(let i=1;i<path.length-1;i++){
     const [x,y]=path[i];
     for(const [a,b] of [path[i-1],path[i+1]]){
      const p=[wrap(x+.29*wrap(a-x)),mix(y,b,.29)];
      if(at(...p)>=0)next.push(p);
      else if(next.at(-1)!==path[i])next.push(path[i]);
     }
    }
    next.push(path.at(-1));path=next;
   }
   course.points=AtlasRivers.refine(path,at,planet);
  }
  deltaCache.set(hydro,courses);
 }
 return deltaCache.get(hydro);
}
let densityLand,densityShelf,opticalMoisture,opticalReef,opticalElevation,opticalTexture;
const filterHabitat=document.createElement('select');
 filterHabitat.setAttribute('aria-label','Среда обитания');filterHabitat.id='habitat';filterHabitat.style.width='auto';
 for(const name of ['Все среды','Суша','Под водой','Над водой'])filterHabitat.add(new Option(name));
 filterHabitat.hidden=true;document.querySelector('.atlas-tools').prepend(filterHabitat);
 let densityCells;
 filterHabitat.onchange=()=>{densityLand=densityShelf=null;paint()};
 function habitatMatch(g){const i=filterHabitat.selectedIndex;return !i||(i===1?g<2:g===i)}
 function prepareDensity(){
 if(densityLand)return;
 densityCells=Uint32Array.from(CENSUS.popCell,(v,k)=>habitatMatch(RF[k])?v:0);
 const area=Float64Array.from({length:H},(_,j)=>cellAreaAt(j));
 const density=(value,k,land)=>(Z[k]>=0)===land?value/area[Math.floor(k/W)]:0;
 densityLand=AtlasGeography.densityAreas(Float32Array.from(densityCells,(v,k)=>density(v,k,true)),W,H);
 densityShelf=AtlasGeography.densityAreas(Float32Array.from(densityCells,(v,k)=>density(v,k,false)),W,H);
}

function fieldSampler(m,clouds,phase,globe){
 if(m==='relief'||m==='geography'){
  const relief=m==='relief',land=[192,201,155],shelf=[112,190,195],ocean=[64,128,169];
  return (lo,la,pixel,offset,depth,angularPixel)=>{
   const z=relief?at(lo,la):geography.height(lo,la);
   const surface=relief?geography.terrain(lo,la,z,angularPixel*radiusKm):null;
   const color=relief?AtlasScales.heightColor(channels.sample(lo,la,surface.height)).map(c=>c*(1+.28*surface.shade)):z>=0?land:z>=-200?shelf:ocean;
   for(let i=0;i<3;i++)pixel[offset+i]=color[i];
   return z>=0;
  };
 }
 const hydro=HY,water=terrain.water,step=360/modelWidth,optical=opticalModes.includes(m);
 if(m==='censusDensity')prepareDensity();
 if(optical){
  opticalMoisture??=AtlasGeography.gridField(terrain.noiseField,terrain.w,terrain.h);
  opticalReef??=AtlasGeography.gridField(Uint8Array.from(terrain.zone,z=>Number(z===2)),terrain.w,terrain.h);
  if(!opticalElevation){
   const reference=AtlasGeography.gridField(terrain.z,terrain.w,terrain.h);
   opticalElevation=(x,y)=>deformation(x,y,reference(x,y));
  }
  opticalTexture??=AtlasGeography.groundTexture(radiusKm);
 }
 return (lo,la,pixel,offset,depth,angularPixel)=>{
  const ab=Math.abs(la),k=index(lo,la),z=channels.sample(lo,la,physicalHeight(lo,la)),wk=terrain.cell(lo,la,geography.baseHeight(lo,la));
  const a=terrain.zone[wk],rawNoise=optical?opticalMoisture(lo,la):terrain.noiseField[wk],n=rawNoise*.24;
  let c=color(z);
  if(m==='development')c=z>=0?blend(color(z),[123,145,108],.5):z<-200?[18,36,58]:[[18,36,58],[198,200,202],[191,148,101],[76,174,147],[120,169,173],[34,72,103]][DF[k]];
  if(m==='residence')c=CENSUS.popCell[k]>0?[[165,197,125],[200,170,114],[77,159,202],[226,188,123]][RF[k]]:[53,73,87];

  if(['basins','salinity','waterSupply','freshwater','aquaculture','hydrology'].includes(m)){let q=wk,f=hydro.flow[q],v=m==='salinity'?hydro.saltAt(lo,la,q):0;if(m==='basins'){let id=hydro.basin[q];c=z<0?[27,52,79]:id<0?[120,130,110]:[100+((id*73)%110),125+((id*31)%85),90+((id*17)%90)];if(z>=0&&hydro.lakeAt(lo,la))c=[37,77,147]}if(m==='salinity')c=z>=0?[145,149,122]:v<25?blend([184,228,206],[77,182,192],v/25):blend([57,115,168],[167,132,167],(v-25)/10);if(m==='waterSupply'){let fresh=z>=0?clamp(Math.log1p(f)/5+hydro.wet[q]*.4,0,1):0,marine=z<0&&z>=-200&&water.labels[wk]===water.main?clamp(.4+hydro.coastal[q]*.6,0,1):0;c=blend([39,60,80],fresh>marine?[139,198,155]:[99,182,186],Math.max(fresh,marine))}if(m==='waterSupply'&&z<0&&water.labels[wk]!==water.main)c=[151,111,178];if(m==='freshwater')c=z<0?[22,42,65]:blend([49,117,161],[158,228,196],clamp(Math.log1p(f)/5+hydro.wet[q]*.25,0,1));if(m==='aquaculture')c=z>=0?[123,139,109]:DF[k]===3?[76,174,147]:[34,72,103]}
  if(m==='regions')c=z< -200&&POP[k]===0?[25,49,72]:regionColors[REG[k]];
  if(['species','tassarites','shelahs','nirhs'].includes(m)){let v=speciesShares[REG[k]],pals=[[86,143,182],[93,168,132],[179,138,100]],q=['tassarites','shelahs','nirhs'].indexOf(m);c=POP[k]<=0?blend(color(z),[25,49,69],.75):q<0?[0,1,2].map(t=>v.reduce((sum,p,i)=>sum+p*pals[i][t]/100,0)):blend([26,50,69],pals[q],v[q]/100)}
  if(['settlements','rural','residences'].includes(m))c=blend(color(z),[40,66,79],.48);
  if(m==='kinematics')c=blend(color(z),regionColors[PF[k]%8],.55);
  if(m==='seismic')c=blend([48,75,102],[229,153,89],TECT.seis[k]);
  if(m==='crust')c=[[186,167,127],[131,180,173],[66,100,131],[202,138,105]][TECT.crust[k]];
  if(m==='hydrothermal')c=blend([38,62,83],[240,163,102],TECT.hydro[k]);
  if(m==='geologicalHeritage')c=[[52,79,105],[184,164,122],[131,180,173],[180,137,185],[237,153,91]][GEO.heritage[k]];
  if(m==='orePotential')c=blend([41,62,83],GEO.sulfide[k]>=GEO.nodules[k]?[233,154,97]:[184,174,131],Math.max(GEO.sulfide[k],GEO.nodules[k]));
  if(m==='seafloor')c=z>=0?floorColors[0]:floorColors[MORPH.kind[MORPH.index(lo,la)]||7];
  if(m==='seafloorGenesis')c=z>=0?genesisColors[0]:genesisColors[MORPH.genesis[MORPH.index(lo,la)]||7];
  if(m==='marineBasins'){let q=MAR.index(lo,la);c=z>=0?coastColors[0]:water.labels[wk]!==water.main?coastColors[5]:marineColors[MAR.labels[q]]||coastColors[1]}
  if(m==='marineCoasts')c=z>=0?coastColors[0]:coastColors[water.labels[wk]!==water.main?5:([0,5].includes(MAR.kind[MAR.index(lo,la)])?1:MAR.kind[MAR.index(lo,la)])];
  if(m==='coastalExposure'||m==='tidalLoad'){let q=MAR.index(lo,la),valid=MAR.kind[q]!==5&&(z<0||COAST.coastal[q]);c=valid?blend([49,86,111],m==='coastalExposure'?[209,172,118]:[229,176,92],m==='coastalExposure'?COAST.exposure[q]:COAST.load[q]):[96,112,96]}
  if(m==='censusHierarchy'){let l=CENSUS.levelCell[k];c=l?[[180,155,200],[103,149,205],[104,180,177],[156,200,140],[215,231,165],[242,215,148],[255,184,104]][l-1]:[53,73,87]}
  if(m==='censusDensity'){
   const category=(z>=0?densityLand:densityShelf)(lo,la);
   c=z<0&&category===0?[184,216,230]:densityColors[category];
  }
  if(m==='localAccess'){c=blend(color(z),[39,57,70],.7);let v=ACCESS.mode[k];if(v)c=[[0,0,0],[106,191,145],[228,180,92],[214,106,112],[145,163,221]][v];else if(ACCESS.used[k]||ACCESS.localUsed[k])c=z>=0?[217,196,160]:[130,184,197]}
  if(m==='climate')c=AtlasScales.temperature.color(climate(lo,la,z,rawNoise));
  if(m==='tectonics'){const pc=[[132,155,130],[155,139,104],[105,152,161],[162,130,149],[122,135,170],[159,161,111],[122,161,144],[165,141,111],[139,137,164]];c=blend(color(z),pc[PF[k]],.72);if(EF[k]<1.15)c=[242,205,130];if(HF[k]>.68)c=blend(c,pal.heat,.85)}
  if(m==='currents')c=blend(c,[45,86,113],.45);
  if(m==='hydrology'){c=z>=0?[157,158,116]:z>=-30?[119,212,206]:z>=-200?[57,138,169]:blend([37,87,119],[16,35,65],-z/8000);if(z>=0&&hydro.lakeAt(lo,la))c=[37,77,147]}
  if(m==='precipitation'){let wet=clamp(.72-.30*Math.cos((ab-26)*R*5)+NF[k]*.7+Math.max(0,z)/6000,0,1);c=blend([191,166,108],[55,117,160],wet)}
  if(m==='agriculture'){const temp=climate(lo,la,z,rawNoise);let q=z>=0?clamp(1-z/1800,0,1)*clamp((temp-8)/16,0,1):z>=-200?clamp(1+z/210,0,1)*clamp((temp-5)/20,0,1):0;c=blend([37,59,80],z>=0?[112,158,99]:[74,197,173],q)}
  if(m==='heat')c=blend([52,59,72],pal.heat,HF[k]);
  if(m==='storms'){let q=Math.exp(-Math.pow((ab-24)/15,2))*(z< -200?1:.45);c=blend([54,90,119],[228,138,70],q)}
  if(m==='historyRegions'||m==='clanRoots'||m==='clanPresence'||clanHistory.some(h=>h.code===m))c=blend(color(z),[43,64,78],.65);
  if(m==='tides'){let h=12*Math.cos(phase+2*lo*R);c=z>=-12&&z<=12?(z<h?[67,170,188]:[238,200,107]):[96,112,96]}

  if(m==='resources'){c=blend(c,[63,78,92],.6);c=blend(c,GEO.sulfide[k]>=GEO.nodules[k]?pal.heat:[186,155,112],Math.max(GEO.sulfide[k],GEO.nodules[k])*.85)}
  if(m==='origins')c=z>=-200&&a!==4?(a===2?pal.shel:a===3?pal.nir:pal.tass):[113,137,151];
  const showSurface=m==='day';
  const use=urbanViews.has(m)&&!(m==="day"&&naturalView)?urbanCoverage(lo,la,z,showSurface||m==='biomes',wk):0;
  if(m==='biomes'){
   const kind=AtlasGeography.landUseClass(use);
   if(z>=0)c=hydro.lakeAt(lo,la)?[37,77,147]:kind?coverColors[kind]:[120,153,99];
   else if(kind==='urban')c=coverColors.shelf;
   else if(z>-70)c=a===2&&ab<35?pal.reef:[166,73,103];
   else if(z>=-200)c=[103,116,110];
  }
  if(m==='night')c=AtlasGeography.urbanNight(c,use*(z>=0?1:Math.exp(z/23)));
  const occupied=AtlasGeography.landUseClass(use)==='urban';
  if(occupied&&(m==='agriculture'||m==='development'||m==='aquaculture'&&z<0))
   c=coverColors[z>=0?'urban':'shelf'];
  if(use>0){
   if(m==='regions')c=blend(c,coverColors[z>=0?'urban':'shelf'],use*.46);
   else if(['cities','settlements','transport','landTransport'].includes(m))
    c=blend(c,z>=0?[115,92,75]:[126,187,190],use*.69);
  }
  if(showSurface){
   const [sx,sy,sz]=sphere(lo,la),fine=opticalTexture(lo,la),mid=noise(sx*57,sy*57,sz*57);
   const dx=opticalElevation(lo+step,la)-opticalElevation(lo-step,la);
   const dy=opticalElevation(lo,la-step)-opticalElevation(lo,la+step);
   const shade=clamp((-dx+dy)*modelWidth/1536/485,-.21,.21);
   if(z>=0){
    const vegetation=blend([69,91,61],[119,145,89],clamp(.55+rawNoise+mid*.22+fine*.27,0,1));
    c=blend(vegetation,[151,130,104],clamp((z-350)/1900,0,.85));
    if(z<22)c=blend(c,[192,178,135],.6);
    if(use>0)c=blend(c,[164+fine*28,149+fine*28,136+fine*28],AtlasGeography.urbanOpacity(use));
    else if(use<0)c=blend(c,[142+mid*20,129+mid*16,98+mid*15],-use*.67);
    c=c.map(v=>v*(1+shade+fine*.10));
   }else{
    const shallow=clamp(1+z/155,0,1);
    c=blend([12,39,69],[48,151,153],Math.pow(shallow,1.5));
    const reef=opticalReef(lo,la),forest=clamp(mid+.5+fine*.34,0,1);
    if(z>-65)c=blend(c,[89,184,159],.48*reef*clamp((z+65)/16,0,1));
    if(z>-45)c=blend(c,[116,65,92],.24*(1-reef)*forest*clamp((z+45)/12,0,1));
    c=blend(c,[137,155,157],AtlasGeography.urbanOpacity(use)*Math.exp(z/85)*.65);
    c=c.map(v=>v*(1+mid*.06+fine*.025));
   }
   if(z>=0&&hydro.lakeAt(lo,la))c=[27,79,106];
   const detail=geography.terrain(lo,la,z,angularPixel*radiusKm);
   c=c.map(v=>v*(1+(z<0?.12:.22)*detail.shade));
   if(clouds){
    const cloud=clamp((fb(sx+5,sy-2,sz+3,12)-.04)*2.6,0,.86);
    c=blend(c,[235,241,241],cloud);
   }
  }
  const light=globe&&optical?(clouds?.65+.35*depth:.75+.25*depth):1;
  const factor=optical?(1+n)*light:1;
  for(let t=0;t<3;t++)pixel[offset+t]=c[t]*factor;
  return z>=0;
 };
}

let accessRoads;
function accessRoadLines(){
 if(accessRoads)return accessRoads;
 const points=k=>[-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H];
 const unique=new Set();
 accessRoads=[];
 for(const [parents,used] of [[ACCESS.prev,ACCESS.used],[ACCESS.localPrev,ACCESS.localUsed]]){
  for(let k=0;k<used.length;k++){
   const next=parents[k];
   if(!used[k]||next<0||Z[k]<0||Z[next]<0)continue;
   const key=Math.min(k,next)*used.length+Math.max(k,next);
   if(unique.has(key))continue;
   unique.add(key);
   const a=points(k),b=points(next),delta=wrap(b[0]-a[0]);
   if([0,.25,.5,.75,1].some(t=>at(wrap(a[0]+delta*t),a[1]+(b[1]-a[1])*t)<0))continue;
   accessRoads.push([a,b]);
  }
 }
 return accessRoads;
}

const transportModes={landTransport:'land',seaTransport:'sea',underTransport:'under',airTransport:'air'};
const transportViews=new Set(['transport',...Object.keys(transportModes),'siteAudit','day','night','biomes']);
function otherVectors(ctx,view,m,ratio,scale){
 const line=(points,color,width,dash=[])=>AtlasGeography.stroke(ctx,points,view,
  {color,width:width*scale,dash:dash.map(d=>d*scale)},ratio);
 function point(lon,lat,r,color,outline,shiftX=0,shiftY=0){
  const [x,y,d]=view.project(lon,lat);
  if(d<0)return;
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.arc(x+shiftX*scale,y+shiftY*scale,r*scale,0,2*Math.PI);
  ctx.fill();
  if(outline){ctx.strokeStyle=outline;ctx.lineWidth=scale;ctx.stroke();}
 }
 ctx.save();
 ctx.setLineDash([]);
 const pixelsPerKm=(view.radius??view.width/(2*Math.PI))/radiusKm;
 if(transportViews.has(m)){
  const optical=opticalModes.includes(m),cover=m==='biomes';
  if(m==='transport'||m==='landTransport'){
   AtlasGeography.strokeBatch(ctx,accessRoadLines(),view,
    {color:'#849e7788',width:.63*scale,dash:[2*scale,2.2*scale]},ratio);
  }
  if(m!=='siteAudit')for(const e of NET.edges){
   if(transportModes[m]&&e.mode!==transportModes[m])continue;
   if(naturalView&&m==='day'||(optical||cover)&&e.mode!=='land')continue;
   const style=cover?AtlasGeography.coverRoad(pixelsPerKm,e.kind):
    optical?AtlasGeography.opticalRoad(pixelsPerKm,e.kind,m==='night'):
    {color:routeColors[e.mode],width:(e.kind==='trunk'?1.5:e.kind==='local'?.75:1.1)*scale,
     dash:e.mode==='air'?[3.84*scale,2.56*scale]:[]};
   if(e.transfer&&!optical&&!cover)AtlasGeography.strokeBatch(ctx,e.transfer,view,{color:'#9b4979',width:1.9*scale,dash:[3,3]},ratio);
   if(m==='night'&&['trunk','regional'].includes(e.kind))AtlasTools.road(ctx,view,e.sections,ratio);
   else if(style)AtlasGeography.strokeBatch(ctx,e.sections,view,style,ratio);
  }
  ctx.setLineDash([]);
  if(m==='airTransport')for(const p of NET.spaceports)point(p.lo,p.la,4.4,'#ffe176');
  if(m==='siteAudit')for(const p of NET.audit)point(p.lo,p.la,3.8,'#eea267');
 }
 if(['cities','settlements','rural','residences'].includes(m)){
  const land=['capital','metro','regional','inland','under','offshore'],rural=['farm','aqua','industry','offshore'];
  for(const p of SITES){
   if(m==='settlements'&&!land.includes(p.type)||m==='rural'&&!rural.includes(p.type)||m==='residences'&&p.type!=='residence')continue;
   const [,color,radius]=siteTypes[p.type];
   point(p.lo,p.la,radius,color,m==='cities'?null:'#142a39');
  }
 }
 if(m==='rural')for(const p of NET.spaceports)point(p.lo,p.la,4.7,'#ffe176','#142a39');
 if(m==='currents'){
  for(let lat=-72;lat<=72;lat+=12)for(let lon=-174;lon<180;lon+=12){
   const q=MAR.index(lon,lat),u=COAST.u[q],v=COAST.v[q];
   if(!u&&!v)continue;
   const dx=u*4/Math.max(.35,Math.cos(lat*R)),dy=v*4;
   if(Array.from({length:10},(_,i)=>(i+1)/10).some(t=>at(lon+dx*t,lat+dy*t)>=0))continue;
   const color=Math.abs(lat)<35?'#e9b476':'#78bce2',end=[lon+dx,lat+dy];
   line([[lon,lat],end],color,1.5);
   const [x,y,d]=view.project(...end),[bx,by]=view.project(lon,lat);
   if(d<0)continue;
   const angle=Math.atan2(y-by,x-bx);
   ctx.strokeStyle=color;ctx.lineWidth=1.5*scale;ctx.beginPath();
   for(const wing of [-.5,.5]){
    ctx.moveTo(x,y);ctx.lineTo(x-7*scale*Math.cos(angle+wing),y-7*scale*Math.sin(angle+wing));
   }
   ctx.stroke();
  }
 }
 if(m==='censusHierarchy'||m==='censusDensity'){
  for(let i=0;i<CENSUS.stats.count;i++){
   const cl=CENSUS.cls[i],k=CENSUS.cell[i];
   if(cl>1||m==='censusDensity'&&!habitatMatch(CENSUS.env[i]))continue;
   point(-180+(k%W+.5)*360/W,90-(Math.floor(k/W)+.5)*180/H,cl===0?4.5:2.8,m==='censusDensity'?'#38292e':censusClasses[cl][5],m==='censusDensity'?'#f8eedc':'#263e53');
  }
 }
 if(m==='historyRegions'||m==='clanRoots'){
  for(let i=0;i<rootPoints.length;i++){
   if(m==='historyRegions'&&i===6)continue;
   point(rootPoints[i][1],rootPoints[i][2],6.4,rootColors[i],'#263e53');
  }
 }
 const historic=clanHistory.find(h=>h.code===m);
 if(historic){
  for(const [a,b] of historic.links)line([historic.points[a].slice(1),historic.points[b].slice(1)],'#8ebacb',1.3,[7,4.4]);
  ctx.setLineDash([]);
  for(const [,lon,lat] of historic.points)point(lon,lat,6.7,'#e3bf79');
 }
 if(m==='clanPresence'){
  for(let r=0;r<8;r++){
   const p=SITES.find(p=>p.r===r&&['capital','metro','regional','inland','under','offshore'].includes(p.type))??SITES.find(p=>p.r===r);
   if(!p)continue;
   point(p.lo,p.la,3.7,'#dde3e8');
   const roles=regionalClanRoles[r];
   for(let j=0;j<roles.length;j++){
    const angle=2*Math.PI*j/roles.length;
    point(p.lo,p.la,5.1,rootColors[roles[j]],null,Math.cos(angle)*11.8,Math.sin(angle)*11.8);
   }
  }
 }
 ctx.restore();
}

function paint(){
 atmosphere.sync();
 const m=activeMode();
 if(!terrain)return;
 filterHabitat.hidden=m!=='censusDensity';prepareMode(m);
 supplyNote.textContent='';
 if(m==='transport'&&returnCamera){
 const {profile:v,cut,detour}=supplyExample();
 supplyNote.textContent='Жёлтым показан маршрут от '+v.trunkAnchor+' до столицы · '+v.population.toLocaleString('ru')+' жителей · расход воды '+Math.round(v.waterDemandM3Day).toLocaleString('ru')+' м³/сут. '+(interrupted?'Закрыт участок '+cut.a+' — '+cut.b+'. '+(detour?'В графе есть обход.':'В графе нет обхода.'):'Связь открыта.')+' Запас на 7 суток при 60 л/сут на жителя составит '+Math.ceil(v.waterDemandM3Day*7).toLocaleString('ru')+' м³. Линия показывает схему подвоза.';
 }
 if(m==='marineBasins')keys.marineBasins=[...MAR.seeds.map(v=>rgb(marineColors[v.id])+' O'+String(v.id).padStart(2,'0')+' · глубинное ядро'),'#976fb2 Изолированная вода','#274d75 Открытая вода, бассейн не определён','#91996e Суша'];
 let mapKeys=m==="day"&&naturalView?keys.day.slice(0,2):keys[m]||['#8e9964 Суша','#4ca7b7 Мелководье','#142c50 Океан'];if(opticalModes.includes(m)){
 mapKeys=mapKeys.filter(key=>!key.includes('Облачность'));
 if(atmosphere.enabled()&&m!=='night')mapKeys=[...mapKeys,'#ebf1f1 Облачность (иллюстрация)'];
 }
 if(['transport','landTransport','seaTransport','underTransport'].includes(m))mapKeys=[...mapKeys,'#9b4979 Пересадка между участками · кандидат'];
 if(m==='rural')mapKeys=[...mapKeys,'#ffe176 Космопорт · возможный узел обмена'];
 if(referenceRiverViews.has(m))mapKeys=[...mapKeys,'#5199b9 Реки'];
 let hasDelta=['hydrology','basins','freshwater'].includes(m)&&deltas(HY).length>0;if(hasDelta)mapKeys=[...mapKeys,'#6a536b Кандидат рукава дельты'];$('legend').replaceChildren(...mapKeys.map((s,i)=>{let e=document.createElement('span');e.className='key';let sw=document.createElement('i');sw.className='swatch swatch-'+(hasDelta&&i===mapKeys.length-1?'dash':legendKind(m,i));sw.style.setProperty('--swatch',s.slice(0,7));if(m==='censusDensity'&&i>densityLegend.length)sw.style.setProperty('--weight',i===densityLegend.length+1?'10px':'6px');e.append(sw,s.slice(8));return e}));
 if(m==='censusDensity'){
  const units=document.createElement('p');
  units.className='legend-unit';
  prepareDensity();units.textContent='Плотность · чел./км² · '+densityCells.reduce((a,b)=>a+b,0).toLocaleString('ru')+' жителей в выбранной среде';
  $('legend').prepend(units);
 }
 $('stats').textContent='Суша '+(100*terrain.landFraction).toFixed(2)+'% · шельф '+(100*terrain.shelfFraction).toFixed(2)+'% океана · средняя глубина '+(terrain.meanDepth/1000).toFixed(2)+' км';if(m==='censusHierarchy'||m==='censusDensity'){const v=CENSUS.stats;$('stats').textContent+=' · '+v.count.toLocaleString('ru-RU')+' учётных единиц · '+v.population.toLocaleString('ru-RU')+' жителей'}if(m==='localAccess'){let a=ACCESS.stats;$('stats').textContent=a.within.count.toLocaleString('ru-RU')+' в радиусе · '+a.long.count.toLocaleString('ru-RU')+' далеко · '+a.remote.count.toLocaleString('ru-RU')+' океанических · '+a.unreachable.count.toLocaleString('ru-RU')+' без пути · '+a.serviceCentres.toLocaleString('ru-RU')+' обслуживающих центров';}let meta=layerMeta(m);$('layerMeta').textContent=meta.time+' · '+meta.status+' · '+meta.unit+' · '+meta.resolution+' · '+meta.source;$('note').textContent=(['tectonics','kinematics'].includes(m)?planet.tectonicLabel+' · '+planet.tectonics.summary+' ':'')+(m==='day'&&naturalView?'Природная поверхность без городской застройки.':notes[m]||'Единая процедурная сетка; рабочая география.')+(hasDelta?' · Пунктир показывает сценарный рукав на мелководном берегу. Баланс наносов не рассчитан.':'')+' · Общая поверхность и сток: '+terrain.w+'×'+terrain.h+' узлов. Реестр: '+W+'×'+H+' расчётных ячеек. Масштаб в центре — в строке координат.';if(m==='relief')$('note').textContent+=' Мелкие формы поверхности и отмывка процедурные.';
 if(m==='rural'){
  const hubs=SITES.filter(p=>['farm','aqua','industry','offshore'].includes(p.type));
  $('stats').textContent='Хозяйственные узлы · 3290 · '+hubs.length+' площадок · '+NET.spaceports.length+' космопортов-кандидатов';
 }
 $('phase').disabled=m!=='tides';$('phaseControl').hidden=m!=='tides';draw()}
let lon=-75,lat=22,zoom=1,geom,drag=null;
const canvas=$('globe'),ctx=canvas.getContext('2d',{willReadFrequently:true});

function renderMap(context,view,{ratio=1,scale=1,screen=false,preview=false}={}){
 const m=activeMode(),clouds=atmosphere.enabled(),phase=Number($('phase').value)*R;
 AtlasGeography.renderFrame(context,view,{
  ratio,preview,antialiasCoast:true,night:m==='night',sample:fieldSampler(m,clouds,phase,Boolean(view.radius)),
  overlay(painter,camera){
   if(screen&&clouds&&m==='day')AtlasGeography.air(painter,camera);
   if(screen&&$('grid').checked){
    const style={color:'#58778765',width:.65};
    for(let latitude=-60;latitude<=60;latitude+=30){
     const points=Array.from({length:13},(_,i)=>[-180+i*30,latitude]);
     AtlasGeography.stroke(painter,points,camera,style,ratio);
    }
    for(let l=-150;l<180;l+=30)AtlasGeography.stroke(painter,[[l,-90],[l,90]],camera,style,ratio);
   }
   physicalVectors(painter,camera,m,HY,ratio,scale);
   otherVectors(painter,camera,m,ratio,scale);
   if(m==='night')AtlasTools.lights(painter,camera,nightCentres,radiusKm);
   if(m==='transport'&&returnCamera){
    const {edges,cut,origin}=supplyExample();
    for(const e of edges){
     let closed=interrupted&&e===cut;
     const pts=e.sections;
     AtlasGeography.strokeBatch(painter,pts,camera,{color:'#152334',width:4*scale},ratio);
     AtlasGeography.strokeBatch(painter,pts,camera,{color:closed?'#ff5746':'#ffe467',width:2.4*scale,dash:closed?[4,4]:[]},ratio)
    }
    const [x,y,d]=camera.project(origin.lo,origin.la);if(d>0){painter.fillStyle='#192e43';painter.fillRect(x-4,y-15,45,19);painter.fillStyle='#fff5bd';painter.font='bold 13px sans-serif';painter.fillText(origin.id,x,y)}
   }
  }
 });
}
function frameSize(){
 const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
 return {w,h,ratio,base:Math.min(w,h)*.46};
}
function draw(){
 if(!terrain)return;
 const {w,h,ratio,base}=frameSize();
 if(w<2||h<2)return;
 const width=Math.round(w*ratio),height=Math.round(h*ratio);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 zoom=Math.min(zoom,AtlasGeography.zoomLimit(radiusKm,base,ratio,planet.minKmPerPixel));
 const r=base*zoom,cx=w/2,cy=h/2;
 geom={r,cx,cy};
 const camera=AtlasGeography.globe(cx,cy,r,lon,lat);
 const kmPerPixel=radiusKm/(r*ratio);
 canvas.dataset.map=geography.mapId(activeMode())??'';
 canvas.dataset.kmPerPixel=String(kmPerPixel);
 renderMap(ctx,camera,{ratio,screen:true,preview:motion.active()});
 $('plus').disabled=kmPerPixel<=planet.minKmPerPixel+1e-8;
 $('minus').disabled=zoom<=.6;
 $('coords').textContent=lat.toFixed(1)+'°, '+lon.toFixed(1)+'° · '+AtlasGeography.scaleLabel(kmPerPixel);
}
let frameRequest=0;
const motion=AtlasGeography.motion(requestDraw);
function requestDraw(){
 if(!frameRequest)frameRequest=requestAnimationFrame(()=>{frameRequest=0;draw();});
}
function setZoom(value){
 const {base,ratio}=frameSize();
 zoom=clamp(value,.6,AtlasGeography.zoomLimit(radiusKm,base,ratio,planet.minKmPerPixel));
 requestDraw();
}
canvas.onpointerdown=e=>{
 drag=[e.clientX,e.clientY,lon,lat];
 canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
 if(!drag)return;
 lon=wrap(drag[2]-(e.clientX-drag[0])*.35/zoom);
 lat=clamp(drag[3]+(e.clientY-drag[1])*.35/zoom,-89,89);
 motion.update();
};
canvas.onpointerup=e=>{
 if(drag&&geom&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){
  const rect=canvas.getBoundingClientRect();
  const coordinates=AtlasGeography.globe(geom.cx,geom.cy,geom.r,lon,lat).lookup(e.clientX-rect.left,e.clientY-rect.top);
  if(coordinates){
   const [lo,la]=coordinates,k=index(lo,la),elevation=channels?channels.sample(lo,la,at(lo,la)):at(lo,la);
   let summary=la.toFixed(2)+'°, '+lo.toFixed(2)+'° · отметка '+Math.round(elevation)+' м';
   if(CENSUS){
    summary+=' · '+((activeMode()==='censusDensity'?densityCells[k]:CENSUS.popCell[k])/cellAreaAt(Math.floor(k/W))).toFixed(1)+' жит./км² по реестру · '+CENSUS.unitCell[k]+' учётных единиц';
    if(CENSUS.popCell[k]>0&&activeMode()==='censusDensity'){
     const habitat=['прибрежная суша','внутренняя суша','подводное поселение','надводное поселение'];
     summary+=' · '+habitat[RF[k]];
    }
    if(POP[k]>0)summary+=' · R0'+(REG[k]+1)+' '+regionNames[REG[k]]+' · виды '+speciesShares[REG[k]].join('/')+'%';
    const p=nearbySite(lo,la);
    if(p)summary+=' · рядом '+p.id+' '+siteTypes[p.type][0]+(p.clan?' '+p.clan:'');
   }
   if(elevation<0&&HY)summary+=' · солёность '+HY.saltAt(lo,la,HY.index(lo,la)).toFixed(1)+' г/кг (модель)';
   if(elevation<0&&MORPH)summary+=' · '+floorNames[MORPH.kind[MORPH.index(lo,la)]||7];
   $('selection').textContent=summary;
  }
 }
 drag=null;
 motion.finish();
};
canvas.onpointercancel=()=>{drag=null;motion.finish();};
canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.001));motion.update();},{passive:false});
canvas.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;
 e.preventDefault();
 if(e.key==='ArrowLeft')lon=wrap(lon-10/zoom);
 if(e.key==='ArrowRight')lon=wrap(lon+10/zoom);
 if(e.key==='ArrowUp')lat=clamp(lat+10/zoom,-89,89);
 if(e.key==='ArrowDown')lat=clamp(lat-10/zoom,-89,89);
 if(e.key==='+')setZoom(zoom*1.2);
 if(e.key==='-')setZoom(zoom/1.2);
 requestDraw();
};
$('plus').onclick=()=>setZoom(zoom*1.2);
$('minus').onclick=()=>setZoom(zoom/1.2);
$('reset').onclick=()=>{lon=-75;lat=22;setZoom(1);};
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.querySelector('.atlas').requestFullscreen?.();
$('layer').onchange=()=>{leaveSupply();updateVariants();syncView();paint();};
$('variant').onchange=()=>{leaveSupply();syncView();paint();};
$('phase').onchange=requestDraw;
$('resolution').onchange=syncView;
$('grid').onchange=requestDraw;
function download(data,name){
 const link=document.createElement('a'),url=URL.createObjectURL(data);
 link.href=url;link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function exportMap(viewport){
 if(!geom)return;
 const out=document.createElement('canvas'),painter=out.getContext('2d');
 const {width,viewportRatio}=AtlasGeography.exportSize($('resolution').value);
 const view=viewport
  ? AtlasGeography.globe(geom.cx,geom.cy,geom.r,lon,lat)
  : AtlasGeography.flat(0,0,width,width/2);
 const ratio=viewport?viewportRatio:1;
 out.width=viewport?canvas.clientWidth*ratio:view.width;
 out.height=viewport?canvas.clientHeight*ratio:view.width/2;
 renderMap(painter,view,{ratio,scale:viewport?1:view.width/1536});
 const suffix=viewport?'view-'+out.width:String(out.width);
 out.toBlob(blob=>{if(blob)download(blob,'scylla-'+activeMode()+'-3290-'+suffix+'.png');},'image/png');
}
$('downloadTexture').onclick=()=>exportMap(false);
$('downloadView').onclick=()=>exportMap(true);
$('downloadSupplyAudit').onclick=()=>{
 if(!terrain)return;
 prepareSociety();ACCESS??=accessModel();
 const model={
  resolution:[terrain.w,terrain.h],
  landFraction:terrain.landFraction,shelfFraction:terrain.shelfFraction,
  meanDepth:terrain.meanDepth,waterComponents:terrain.water.components.length,
 };
 download(new Blob([JSON.stringify({...supplyDetails(),model,census:CENSUS.stats,routes:routeAudit,hydrology:HY.stats},null,2)],{type:'application/json'}),
  'scylla-supply-audit-3290.json');
};
$('downloadAccess').onclick=()=>{
 if(!terrain)return;
 prepareSociety();ACCESS??=accessModel();
 download(new Blob(['\uFEFF',accessCsv()],{type:'text/csv;charset=utf-8'}),'scylla-access-3290-km.csv');
};
$('downloadCensus').onclick=()=>{
 if(!terrain)return;
 prepareSociety();
 download(new Blob(['\uFEFF',censusCsv()],{type:'text/csv;charset=utf-8'}),'scylla-census-3290.csv');
};
updateVariants();
const params=new URLSearchParams(location.search);
if(params.get('view')==='night'||params.get('view')==='day')$('grid').checked=false;
if(params.has('view'))setView(params.get('view'),params.get('slice'));
if(['high','ultra'].includes(params.get('resolution')))$('resolution').value=params.get('resolution');
new ResizeObserver(requestDraw).observe($('stage'));
atlasIndex('geography relief tectonics climate precipitation biomes basins hydrology waterSupply orePotential agriculture rural censusHierarchy censusDensity transport localAccess transport clanRoots regions day day day night',(m,i)=>{
 if(i===16)return focusSupply(false);
 leaveSupply();
 if(i===13&&filterHabitat.selectedIndex){filterHabitat.selectedIndex=0;densityLand=densityShelf=null}
 
 setView(m);syncView();paint()
},()=>setZoom(1e6));
window.atlasAudit=()=>({riverProfile:channels?.stats,water:HY?.stats,census:CENSUS?.stats,routes:routeAudit,access:ACCESS?.stats?.unreachable,controls:mapFamilies,components:NET?.components});
startTerrain();
})();
