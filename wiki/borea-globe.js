'use strict';
(async () => {
const $=id=>document.getElementById(id), data=globalThis.BOREA_DATA;
if(!data){$('error').hidden=false;return}
const planet=AtlasPlanet.from(ATLAS_PLANETS,'borea');
const stage=$('stage'), canvas=$('globe'), overlay=$('overlay'), ctxO=overlay.getContext('2d',{willReadFrequently:true});
const layer=$('layer'), season=$('season'), grid=$('grid');
const transportMode=$('transportMode'), densityMode=$('densityMode');
transportMode.add(new Option('Местные дороги и сельские подъезды','local'),2);
transportMode.addEventListener('change',()=>{const menu=$('atlasIndex');if(menu)menu.value=''});
const riverContext=mode=>['geography','transport','cities'].includes(mode)||isPolitical(mode)||isHistorical(mode);
let urbanFabric;
const isSettlementMode=mode=>isOptical(mode)||['transport','cities','population','cover','agriculture','regions3290','economy'].includes(mode);
const canSelectSettlement=mode=>mode==='transport'||mode==='cities';
const fmt=value=>BoreaSettlement.format.format(value);
const PI=Math.PI, RAD=PI/180, TAU=2*PI, W=planet.geography.modelWidth,H=W/2;
const wrap=x=>((x+180)%360+360)%360-180, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const land=data.continents.features.filter(f=>['continent','island'].includes(f.properties.category));
$('stats').textContent='Сверка берегов с реестром поселений и дорог…';
const network=await BoreaSettlement.load('borea-3290.json.gz?v=roads-2');
const geography=AtlasGeography.create(planet,{
 rings:land.map(f=>f.geometry.coordinates[0]),
 firstIsland:land.findIndex(f=>f.properties.category==='island'),
 regional:regionalShores(network,planet,data.hydrology.features)
});
window.terrainAudit={outlines:geography.rings.length};
const north=data.continents.features.find(f=>f.properties.category==='schematic_northern_perennial_ice_extent');
const onLand=AtlasGeography.polygonClassifier(geography.rings);
let baseElevation;
let channels;
function heightAt(lon,lat){
 if(!channels)getWorld();
 return channels.sample(lon,lat,rawHeight(lon,lat));
}
function rawHeight(lon,lat){
 baseElevation??=AtlasGeography.elevationField(getNatural().height,W,H);
 const z=baseElevation(lon,lat);
 return onLand(lon,lat)?geography.localRelief(lon,lat,Math.max(0,z)):Math.min(-.01,z);
}
const tect=data.tectonics.features, cl=data.climate,nodes=data.settlements?.features??[],fields=tect.filter(f=>f.properties.category==='geothermal'),summits=tect.filter(f=>f.properties.category==='high_peak'),plateLabels=tect.filter(f=>f.properties.category==='plate_label'),waterFeatures=data.hydrology?.features??[],lakeNodes=waterFeatures.filter(f=>f.properties.category==='lake_candidate');
const landLabels=[[-122,58],[-30,68],[31,69],[94,69],[154,68],[-127,-34],[52,-22],[146,-37]];
function surface(){const c=document.createElement('canvas');c.width=W;c.height=H;return c}
function xy(lon,lat){return[(lon+180)*W/360,(90-lat)*H/180]}
function path(ctx,pts,close=false){ctx.beginPath();pts.forEach(([lon,lat],i)=>{const [x,y]=xy(lon,lat);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});if(close)ctx.closePath()}
function makeMask(features){
 const mask=surface(),ctx=mask.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='#fff';
 for(const f of features){
  const ring=f.geometry.coordinates[0];
  path(ctx,ring,true);ctx.fill();
  if(ring.some(([lon])=>lon< -180)){
   path(ctx,ring.map(([lon,lat])=>[lon+360,lat]),true);ctx.fill();
  }
  if(ring.some(([lon])=>lon>180)){
   path(ctx,ring.map(([lon,lat])=>[lon-360,lat]),true);ctx.fill();
  }
 }
 const data=ctx.getImageData(0,0,W,H).data;
 return Uint8Array.from({length:W*H},(_,k)=>Number(data[k*4+3]>127));
}
const isLand=makeMask(geography.rings.map(ring=>({geometry:{coordinates:[ring]}}))),isNorth=makeMask([north]),scores=new Float32Array(W*H);
const weights=new Float32Array(H),lats=new Float32Array(H);
let oceanWeight=0, potentialWeight=0;
for(let j=0;j<H;j++){let lat=90-(j+.5)*180/H;lats[j]=lat;weights[j]=Math.cos(lat*RAD);
 for(let i=0;i<W;i++){let k=j*W+i,lon=-180+(i+.5)*360/W;if(isLand[k]){scores[k]=99;continue}
 oceanWeight+=weights[j]; if(isNorth[k]){scores[k]=99;continue}let best=99;
 for(const b of cl.potential_seasonal_opening_basins){const a=wrap(lon-b.center[0])/b.axes[0],u=(lat-b.center[1])/b.axes[1],d=a*a+u*u;
 if(d>1.55)continue;
 const theta=Math.atan2(u,a),ir=1+.085*Math.sin(3*theta+b.phase)+.045*Math.sin(5*theta-b.phase);
 best=Math.min(best,d/(ir*ir))}
 scores[k]=best;if(best<=1)potentialWeight+=weights[j];
 }}
const surfaceUse=AtlasGeography.surfaceUse;
const C={extraction:'#963f2d',foodHub:'#317338',thermal:'#b44074',trade:'#3c559d',processing:'#855820',
 land:'#f1ebd7', earth:'#f5f2e9', sea:'#badaed', north:'#deedf7',
 mild:'#f0bd73', cold:'#e4dfaa', tundra:'#bbced5', polar:'#e9eef4',
 ice:'#d5e7f4', seasonal:'#a7cfee', open:'#6fb1d6',
 stable:'#e5d7b8', low:'#dbe9c7', mount:'#865b43',
 converge:'#af4434', rift:'#2676a8', riftLand:'#985b70', transform:'#5e5490',
 geo:'#b36523', snow:'#f0f3f5', rock:'#a07c70', water:'#32576e',
 floe:'#bad2e4', cloud:'#fffefa', arc:'#c36a26', oasis:'#287748', warmPatch:'#c5e1b6',
 plate:'#625d59', glacier:'#a4cae5', landSnow:'#f9faf7', dryLand:'#f1ebd7',
 seaPerennial:'#dae9f6', seaSeason:'#b8d7ee', waterOpen:'#6fb1d6',
 riverOpen:'#236a9c', riverFrozen:'#507eab', lakeOpen:'#3e94c3', lakeIce:'#bfdef4',
 coverUrban:surfaceUse.urban[0], coverManaged:surfaceUse.managed[0], coverCorridor:surfaceUse.corridor[0],
 coverOasis:'#78a371', coverIce:'#a4cae5', coverSnow:'#f9faf7', coverRock:'#89848a', coverMoss:'#98637c',
 oasisNatural:'#537b55', nightDark:'#141a28', regionalUnknown:'#e4e0d9',
 majorCity:'#421f36', regionalCity:'#663954', smallCity:'#8b6177',
 summit:'#fdfbf4', continentLabel:'#fffdf7'
};
const mapPalettes={
 precipitation:[C.sea,'#fff6df','#e1e9d2','#aacfc5','#60aeb3','#226c85'],
 waterResources:[C.sea,'#f2eee2','#dce9ec','#9dcbe3','#5299c5','#175584',C.glacier],
 mineralResources:[C.sea,'#f0ebdd','#b98d71','#d57d59','#936eae','#eab970','#99c3cb','#60a9a0'],
 agriculture:[C.sea,'#4e8d55','#a0c98a','#e4d59a','#c9c4a4','#d8e6ee'],
 ancestry:[C.sea,'#cc9a5d','#80abd0','#ae87aa','#a0bd79','#e7c86d','#87b8ae','#ac9b83','#e7e2d5'],
 states2100:[C.sea,'#a8cbe4','#edac79','#b9ce89','#c7b1db','#eed176','#dc9f9e','#90c9bd'],
 regions3290:[C.sea,'#a8cbe4','#edac79','#b9ce89','#c7b1db','#eed176','#dc9f9e','#90c9bd']
};
for(const [i,[color]] of AtlasScales.reliefLegend.entries())C['height'+i]=color;
const history=data.history??{}, historyFeatures=history.features??[], histModes=['ancestry','refugia','historyRegions','modernHeritage'];
const isHistorical=m=>histModes.includes(m)&&historyFeatures.length>0;
const politics=data.politics, isPolitical=mode=>Object.hasOwn(politics.layers,mode);
const regional={...(data.regional?.layers??{}),...(history.layers??{}),...politics.layers}, regionalSummary=data.regional?.summary??{}, regionalDecoded={};
const historyGrid=m=>m==='ancestry'?history.grid:isPolitical(m)?politics.grid:data.regional.grid;
const historyMarkers=m=>historyFeatures.filter(f=>f.geometry.type==='Point'&&f.properties.views?.includes(m));
const historyColors={bunker:'#8c429a',surface:'#d1803e',region:'#547e84',deradan:'#b83b4d',heritage_valley:'#c48a4b',heritage_plain:'#94af66',heritage_upland:'#729fca'};
Object.assign(C,BoreaSettlement.colors,historyColors,{deradanArea:'#af6270',heritageMixed:'#405368'});
const isRegional=m=>Object.hasOwn(regional,m);
for(const [mode,layer] of Object.entries(regional)){
 const palette=mapPalettes[mode]??layer.colors;
 for(let i=0;i<palette.length;i++)C[mode+i]=palette[i];
}
const rgba=Object.fromEntries(Object.entries(C).map(([k,v])=>[k,[parseInt(v.slice(1,3),16),parseInt(v.slice(3,5),16),parseInt(v.slice(5,7),16)]]));
const ground=['land','Суша'], ocean=['sea','Океан'], northIce=['north','Многолетний лёд северного массива'];
const fieldKey=['geo','Промышленное тепловое поле','square'];
const oasisKey=['oasis','Кандидат естественного оазиса','diamond'];
const peakKey=['summit','Редкая вершина выше 8,85 км','peak'];
const reliefKey=AtlasScales.reliefLegend.map(([,label],i)=>['height'+i,label]);
const coverTypes=[['sea','Море'],['coverOasis','Окрестность теплового оазиса'],['coverIce','Расчётный ледник'],['coverSnow','Сезонный снег'],['coverRock','Скалы и холодные высокоширотные поверхности'],['coverMoss','Потенциальная тундра кровяного мха']];
const coverUseKeys=[['coverUrban',surfaceUse.urban[1]],['coverManaged',surfaceUse.managed[1]]];
const naturalLegend=[['rock','Грунт, скалы и тундра'],['snow','Снег и ледники'],['floe','Морской лёд'],['water','Открытая вода'],['oasisNatural','Естественные оазисы']];
const legends={
 catchments:[ocean,ground,['riverOpen','Русло и притоки','line'],['trade','Граница водосбора','line']],
 economy:[ground,ocean,['thermal','Геотермальная энергетика','dot'],['foodHub','Пища и переработка','dot'],['extraction','Добыча и обогащение','dot'],['processing','Промышленная переработка','dot'],['trade','Межрайонный обмен','dot'],['trunkRoad','Магистрали','line']],
 cover:[...coverTypes,...coverUseKeys,['coverCorridor',surfaceUse.corridor[1],'line']],
 geography:[ground,ocean,northIce,['continentLabel','Номер материка','dot',14]],
 tectonics:[ground,ocean,northIce,['stable','Устойчивый массив'],['low','Низменность'],['mount','Горный пояс','line',3],
  ['converge','Сближение плит','line',2],['rift','Океанический рифт','line',2],['riftLand','Континентальный рифт','line',2],
  ['transform','Сдвиговой пояс','dash'],['arc','Вулканическая дуга','dotted'],['plate','Предполагаемая граница плит','dash'],peakKey],
 climate:[ocean,['mild','Мягкий пояс · 0–18°'],['cold','Холодный сезонный · 18–38°'],['tundra','Тундровый · 38–65°'],['polar','Полярный · 65–90°']],
 ice:[ground,['ice','Многолетний морской лёд'],['seasonal','Сезонный лёд'],['open','Открытая вода'],northIce],
 relief:[...reliefKey,peakKey],
 heat:[['earth','Суша'],ocean,northIce,['warmPatch','Окрестность оазиса на текстуре'],oasisKey,fieldKey],
 cities:[ground,ocean,northIce,...BoreaSettlement.legends.cities],
 population:[ocean,northIce,...BoreaSettlement.legends.population],
 hydrology:[['dryLand','Суша без сплошного снега'],['landSnow','Сезонный снег'],['glacier','Наземный ледник'],
  ['seaPerennial','Многолетний морской лёд'],['seaSeason','Сезонный морской лёд'],['waterOpen','Открытое море'],
  ['riverOpen','Река','line',3],['riverOpen','Приток','line'],['riverFrozen','Замёрзшее русло','dash'],
  ['lakeOpen','Озёрный бассейн','oval'],['lakeIce','Замёрзший озёрный бассейн','oval'],['warmPatch','Оазис']],
 transport:[ground,ocean,northIce,...BoreaSettlement.legends.transport],
 day:[...naturalLegend,...coverUseKeys,['dayRoad','Дорога','line']],
 night:[['nightDark','Ночная поверхность'],['nightTown','Огни поселений','dot',7],['nightRoad','Дорожные коридоры','line']]
};
for(const [mode,layer] of Object.entries(regional)){
 legends[mode]=layer.labels.map((label,i)=>[mode+i,label]);
 legends[mode].push(['regionalUnknown','Участок без класса']);
 if(mode==='ancestry')legends[mode].push(['bunker','Поздний очаг B01','diamond']);
 if(mode==='waterResources'||mode==='agriculture')legends[mode].push(['riverOpen','Рабочая речная сеть','line'],oasisKey,fieldKey);
 if(mode==='agriculture')legends[mode].push(['coverUrban','Застроенные земли'],['majorCity','Главный опорный узел','dot',13],['regionalCity','Региональный опорный узел','dot',10],['smallCity','Специализированный узел','dot',8]);
 if(mode==='mineralResources')legends[mode].push(['plate','Тектонический пояс','dash']);
 if(isPolitical(mode))legends[mode].push(northIce);
 if(mode==='regions3290')legends[mode].push(['plate','Граница государств около 2100 года','line'],['coverUrban','Застройка 3290 · затемнение']);
}
legends.refugia=[ground,ocean,northIce,['surface','Кандидат поверхностного очага RF','dot',9],['bunker','Подземный очаг B01','diamond']];
legends.historyRegions=[ground,ocean,northIce,['region','Историко-хозяйственное ядро HR','dot',9],['deradan','Исторический центр Дерадана','star'],['deradanArea','Дераданская низменность','dash'],['bunker','Исторический очаг B01','diamond']];
legends.modernHeritage=[ground,ocean,northIce,['heritage_valley','Долинное наследие','ring'],['heritage_upland','Нагорное наследие','ring'],['heritage_plain','Равнинное наследие','ring'],['heritageMixed','Смешанный городской узел','dot',9],['bunker','Исторический очаг B01','diamond']];
function regionalGrid(mode){
 if(regionalDecoded[mode])return regionalDecoded[mode];
 const [w,h]=historyGrid(mode),arr=new Uint8Array(w*h);let pos=0;
 for(const [code,n] of regional[mode].runs){arr.fill(code,pos,pos+n);pos+=n}
 if(pos!==arr.length)throw Error('Invalid Borea regional grid: '+mode);
 return regionalDecoded[mode]=arr
}
function regionalSampler(mode){
 const [w,h]=historyGrid(mode),values=regionalGrid(mode),palette=regional[mode].colors.map((c,i)=>rgba[mode+i]);
 return (lon,lat,land,north)=>{
  const x=Math.floor((lon+180)*w/360),y=Math.min(h-1,Math.floor((90-lat)*h/180));
  const code=values[y*w+x],marine=mode==='mineralResources'&&code>=6;
  return land?(code&&!marine?palette[code]:rgba.regionalUnknown):
   marine?palette[code]:isPolitical(mode)&&north?rgba.north:palette[0];
 };
}
let formerBorders;
function borderVectors(){
 const [w,h]=historyGrid('states2100'),cells=regionalGrid('states2100'),lines=[];
 const point=(x,y)=>[-180+x*360/w,90-y*180/h];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=y*w+x,value=cells[k],east=cells[y*w+(x+1)%w],south=cells[k+w];
  if(!value)continue;
  if(east&&east!==value)lines.push([point(x+1,y),point(x+1,y+1)]);
  if(south&&south!==value)lines.push([point(x,y+1),point(x+1,y+1)]);
 }
 return lines;
}
function drawHistoryMarker(ctx,x,y,p,S=1){
 const r=(p.kind==='bunker'||p.kind==='deradan'?7.0:p.category==='heritage_node'?(p.node_kind==='major'?5.5:4.1):5.2)*S;
 ctx.save();ctx.beginPath();
 if(p.kind==='deradan'){
  for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,d=(i%2===0?1:.45)*r;const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath()
 }else if(p.kind==='bunker'){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath()}
 else ctx.arc(x,y,r,0,TAU);
 const color=historyColors[p.kind];ctx.fillStyle=p.category==='heritage_node'?C.heritageMixed:color;
 ctx.strokeStyle=p.category==='heritage_node'?color:'#fff5da';ctx.lineWidth=(p.category==='heritage_node'?2.15:1.25)*S;ctx.fill();ctx.stroke();ctx.restore();return r
}
const historyStats={
 ancestry:'Три древние природные линии · B01 сформировался после −7000',
 refugia:(history.validation?.surface_refuge_candidates??0)+' кандидатов поверхностных очагов · один подземный',
 historyRegions:(history.validation?.historical_region_anchors??0)+' рабочих региональных ориентиров · район Дерадана согласован',
 modernHeritage:(history.validation?.modern_nodes??0)+' смешанных хозяйственных узлов · доли линий не определены'
};
const historyNotes={
 ancestry:'Природные области формирования, а не точная карта древних популяций. Использован современный рельеф как ориентир. Пересечения обозначают переходные зоны; B01 — отдельный поздний очаг.',
 refugia:'≈−7000…−2000. Точки — возможные пережившие катастрофу районы возле тепла. Береговые линии и северный морской лёд показаны современными для ориентира, древнее оледенение не реконструировано.',
 historyRegions:'Рабочие историко-хозяйственные ядра; не государства и не административные границы. Контур на материке 7 — существующая низменность как согласованный природный район Дерадана, не граница диктатуры. Центр пока предварительный. Нажмите на метку.',
 modernHeritage:'Все узлы смешанные. Цветное кольцо обозначает вероятное историческое наследие окружающей местности, а не принадлежность населения к линии, её долю или большинство. B01 — место происхождения, не распределение потомков.'
};
const regionalStats={
 states2100:'Около 2100 года · семь государств после войны 2050 года',
 regions3290:'3290 год · семь регионов метрополии · 1 млрд жителей',
 precipitation:'Годовой потенциал осадков · логарифмический индекс 0–100',
 waterResources:'Поверхностный сток и доступность · не расход в м³/с',
 mineralResources:'Геологические обстановки · не подтверждённые месторождения',
 agriculture:'Доля суши в лучшем классе: '+(regionalSummary.agriculture_pct_by_class?.[0]??0).toLocaleString('ru-RU')+'% · условно пригодна: '+(regionalSummary.agriculture_pct_by_class?.[1]??0).toLocaleString('ru-RU')+'%'
};
const regionalNotes={
 states2100:'Рабочие границы после восстановления. Нажмите на территорию, чтобы узнать её историческую роль.',
 regions3290:'Цвет показывает регион 3290 года, тонкая линия — границу около 2100 года. Нажмите на регион, чтобы открыть его карточку.',
 precipitation:'Модель учитывает сезонно открытые моря, низкую влагоёмкость холодного воздуха, условный перенос с учётом ретроградного вращения, подъём воздуха и дождевую тень. На большей части суши осадки — снег. Это не миллиметры.',
 waterResources:'Модель учитывает осадки, снеготаяние, ледниковое накопление и сток по рельефу. Нажмите на тепловое поле: покажется ориентир потенциальной подпитки, а не доказанный дебит. Грунтовые воды, очистка и перекачка отдельно.',
 mineralResources:'Перспективные типы пород и тектонические обстановки, а не запас или качество руды. Метановые гидраты — лишь холодные осадочные области; подводный рифт — отдельная гипотеза. Границы условны.',
 agriculture:'Классы описывают только природную пригодность для открытого хозяйства. Фактическая пашня, почвы, культуры и урожайность ещё не установлены. Теплицы, орошение, резервное тепло и промысел позволяют хозяйству работать и на холодной суше.'
};
// Illustrative seasonal threshold within the established annual opening envelope.
// North summer/late summer expands northern openings; south counterpart expands southern ones.
// The phase and thermal lag are editorial choices, not inferred meteorology.
const phases=cl.seasonal_preview_parameters;
const isOptical=m=>m==='day'||m==='night';
let frameSample=null, yaw=-112,pitch=10,zoom=1, pending=false,natural=null,settlement=null,world=null,settlementLoad=null,selectedSettlement=null,visibleMarkers=[],prevMode=layer.value,mapGrid=grid.checked,options=null;
if(typeof location!=='undefined'){options=new URLSearchParams(location.search);const view=AtlasGeography.opticalView(options.get('view')),p=options.get('season');if(view&&Object.hasOwn(legends,view)){layer.value=view;prevMode=view;if(isOptical(view))grid.checked=false;}if(p&&['overview',...Object.keys(phases)].includes(p))season.value=p;const focus=options.get('focus');if(focus==='deradan'){yaw=54;pitch=4}else if(focus==='bunker'){yaw=-104;pitch=-13}}
const atmosphere=AtlasGeography.atmosphere($('atmosphere'),()=>layer.value,()=>isOptical(layer.value)?textureFor():requestDraw());
function getNatural(){if(!natural)natural=BoreaNatural.create({W,H,isLand,isNorth,scores,lats,tect,surface,xy,phases,weights,radiusKm:planet.radiusKm});return natural}
// Two smooth shears bend long reaches across the old drainage grid. Bound
// the gradient near mouths and preserve the original tributary junctions.
function bendCourses(courses){
 const degree=planet.radiusKm*RAD,locked=new Set();
 for(const c of courses)if(c.properties.joins)locked.add(c.points.at(-1).join(','));
 for(const c of courses){
  const pts=c.points,n=pts.length,travel=new Float64Array(n),free=new Float64Array(n),draft=[];
  for(let i=0;i<n;i++){
   const [x,y]=pts[i],m=Math.max(.2,Math.cos(y*RAD));
   if(i)travel[i]=travel[i-1]+degree*Math.hypot(wrap(x-pts[i-1][0])*m,y-pts[i-1][1]);
   const u=degree*y,v=degree*x;
   const east=6.7*Math.sin(u/30+.6*Math.sin(v/97))+1.9*Math.sin(u/9.3+2)+.56*Math.sin(u/3.5);
   const north=5.9*Math.sin((v+east/m)/34+1.6)+1.4*Math.sin(v/11)+.53*Math.sin(v/3.4);
   const q=[wrap(x+east/(degree*m)),y+north/degree];
   draft.push(q);
   if(!i||i===n-1||locked.has(pts[i].join(',')))continue;
   if(!onLand(...q)||!onLand(x+.5*wrap(q[0]-x),.5*(y+q[1])))continue;
   free[i]=Math.min(1,free[i-1]+(travel[i]-travel[i-1])/48);
  }
  for(let i=n-2;i>0;i--){
   free[i]=Math.min(free[i],free[i+1]+(travel[i+1]-travel[i])/48);
   const t=free[i]*free[i]*(3-2*free[i]);
   if(!t)continue;
   const [x,y]=pts[i],q=draft[i],p=[wrap(x+t*wrap(q[0]-x)),y+t*(q[1]-y)];
   if(onLand(...p))pts[i]=p;
  }
 }
}
// Monotone least-squares fit (pool adjacent violators). Start at the trunk,
// so a tributary inherits the exact elevation at its confluence.
function fitRivers(courses){
 const byId=new Map(courses.map(c=>[c.properties.id,c]));
 function fit(c){
  if(c.levels)return;
  const parent=byId.get(c.properties.joins),points=c.points,n=points.length;
  let end=0;
  if(parent){
   fit(parent);
   const [x,y]=points[n-1],j=parent.points.findIndex(p=>p[0]===x&&p[1]===y);
   if(j<0)throw Error('Missing confluence '+c.properties.id);
   end=parent.levels[j];
  }
  const blocks=[],z=new Float64Array(n);
  c.uphill=0;
  for(let i=0;i<n;i++){
   z[i]=rawHeight(...points[i]);
   if(i&&z[i]>z[i-1]+1e-6)c.uphill++;
   if(i===n-1)break;
   let sum=z[i]+i*.004,count=1;
   while(blocks.length&&blocks.at(-1).mean<sum/count){
    const last=blocks.pop();sum+=last.mean*last.count;count+=last.count;
   }
   blocks.push({mean:sum/count,count});
  }
  let i=0;
  for(const block of blocks)for(let k=0;k<block.count;k++,i++)
    z[i]=Math.max(end+.004*(n-1-i),block.mean-i*.004);
  z[n-1]=end;c.levels=z;
 }
 courses.forEach(fit);
 return AtlasGeography.valleys(courses,planet.radiusKm);
}
function getWorld(){
 if(!world){
  world=BoreaWorld.create({W,H,natural:getNatural(),waterFeatures,heightAt:rawHeight,onLand,planet});
  bendCourses(world.courses);
  channels=fitRivers(world.courses);
 }
 return world;
}

let returnCamera,hubs,closed=false,queuedSupply=false;
const supplyNote=AtlasTools.panel({
 'Подвоз в северную деревню':()=>startSupply(false),
 'Ограничить подвоз':btn=>{btn.textContent=closed?'Ограничить подвоз':'Снять ограничение';startSupply(!closed)}
});
atlasIndex('geography relief tectonics climate precipitation cover catchments hydrology waterResources mineralResources agriculture economy cities population transport transport transport refugia regions3290 day day day night',(m,i)=>{
 if(i===16){returnCamera??=[yaw,pitch,zoom];return startSupply(false)}
 if(returnCamera){[yaw,pitch,zoom]=returnCamera;returnCamera=null}
 closed=globalThis.supplyClosed=false;
 supplyNote.previousElementSibling.textContent='Ограничить подвоз';
 layer.value=m;selectedSettlement=null;queuedSupply=false;
 if(i===14)transportMode.value='all';if(i===15)transportMode.value='local';
 if(i===13)densityMode.value='total';
 textureFor()
},()=>setZoom(1e6));
// Priority flood from the authored river network and the open coast on a spherical grid.
let watersheds;
const basinChoice=document.createElement('select');
basinChoice.setAttribute('aria-label','Водосбор Бореи');basinChoice.style.width='auto';basinChoice.id='basinChoice';basinChoice.hidden=true;
document.querySelector('.atlas-tools').append(basinChoice);
basinChoice.onchange=()=>{
 const item=watersheds.list[basinChoice.selectedIndex];
 if(item){yaw=item.mouth[0];pitch=item.mouth[1];setZoom(3)}
 textureFor()
};
function delineate(){
 const [w,h]=data.regional.grid,n=w*h,step=360/w,r=planet.radiusKm;
 const owner=new Int16Array(n).fill(-1),height=new Float32Array(n),heap=[],level=new Float32Array(n);
 const index=(x,y)=>clamp(Math.floor((90-y)/step),0,h-1)*w+(Math.floor((x+180)/step)+w)%w;
 const courses=getWorld().courses,list=[null],ids=new Map();
 for(const c of courses)if(c.properties.category==='river'){
  ids.set(c.properties.id,list.length);
  list.push({id:c.properties.id,area:0,mouth:c.points.at(-1)});
 }
 function seed(k,id,z){
  if(owner[k]!==-1)return;
  owner[k]=id;level[k]=z;
  let j=heap.length;while(j){const p=(j-1)>>1;if(level[heap[p]]<=z)break;heap[j]=heap[p];j=p}
  heap[j]=k;
 }
 function visit(k,fn){
  const x=k%w;
  fn(x===0?k+w-1:k-1);fn(x===w-1?k-w+1:k+1);
  if(k>=w)fn(k-w);if(k<n-w)fn(k+w);
 }
 for(let k=0;k<n;k++){
  const x=(k%w+.5)*step-180,y=90-(Math.floor(k/w)+.5)*step;
  if(!onLand(x,y))owner[k]=-2;else height[k]=Math.max(0,heightAt(x,y));
 }
 for(const c of courses){
  const id=ids.get(c.properties.joins||c.properties.id);
  if(id)for(const p of c.points){const k=index(...p);seed(k,id,height[k])}
 }
 for(let k=0;k<n;k++)if(owner[k]===-1)visit(k,j=>{if(owner[j]===-2)seed(k,0,height[k])});
 while(heap.length){
  const k=heap[0],last=heap.pop();
  if(heap.length){
   let j=0;while(j*2+1<heap.length){
    let u=j*2+1;if(u+1<heap.length&&level[heap[u+1]]<level[heap[u]])u++;
    if(level[heap[u]]>=level[last])break;heap[j]=heap[u];j=u
   }heap[j]=last;
  }
  visit(k,j=>seed(j,owner[k],Math.max(height[j],level[k]+.002)));
  const y=Math.floor(k/w)*step*RAD;
  if(owner[k]>0)list[owner[k]].area+=r*r*step*RAD*(Math.cos(y)-Math.cos(y+step*RAD));
 }
 const borders=[];
 for(let k=0;k<n;k++){
  if(owner[k]<0)continue;
  const x=k%w*step-180,y=90-Math.floor(k/w)*step;
  const right=k%w===w-1?k-w+1:k+1;
  if(owner[right]>=0&&owner[right]!==owner[k])borders.push([[x+step,y],[x+step,y-step]]);
  if(k+w<n&&owner[k+w]>=0&&owner[k+w]!==owner[k])borders.push([[x,y-step],[x+step,y-step]]);
 }
 basinChoice.add(new Option('Все водосборы'));
 for(const item of list.slice(1))basinChoice.add(new Option(item.id+' · '+fmt(Math.round(item.area))+' км²'));
 return {owner,list,borders,index};
}

function startSupply(block){
 closed=globalThis.supplyClosed=block;queuedSupply=true;transportMode.value='land';layer.value='transport';layer.dispatchEvent(new Event('change'));
}
function updateSupply(mode){
 supplyNote.textContent='';
 if(mode!=='transport'){queuedSupply=false;return}
 if(queuedSupply){
  queuedSupply=false;
  selectedSettlement=settlement.rural.filter(p=>p.kind==='village'&&p.lat>45&&p.km>30&&p.km<150&&onLand(p.lon,p.lat)&&settlement.accessRoute(p).length).sort((a,b)=>b.lat-a.lat)[0]||settlement.rural.find(p=>p.km>20);
  const p=selectedSettlement;yaw=p.lon;pitch=p.lat;$('settlementId').value=p.id;setZoom(18)
 }
 const p=selectedSettlement;if(!p?.city)return;
 const demand=p.population*7;
 supplyNote.textContent=p.city.id+' → '+p.id+' · '+Math.round(p.km)+' км · '+fmt(p.population)+' жителей. На неделю нужно '+fmt(demand)+' суточных рационов. '+(closed?'При снижении подвоза вдвое за неделю из резерва потребуется '+fmt(Math.ceil(demand/2))+' рационов. Подъезд остаётся открыт.':'При полном подвозе запас сохраняется.')+' Расчётный сценарий.';
}
function economicNodes(){
 const sample=(m,p)=>{const [w,h]=historyGrid(m);return regionalGrid(m)[Math.floor((90-p.lat)*h/180)*w+Math.floor((180+p.lon)*w/360)]};
 const t=getNatural();
 return settlement.city.map((p,i)=>{
 const k=Math.floor((90-p.lat)*H/180)*W+Math.floor((180+p.lon)*W/360);
 const mining=sample('mineralResources',p),food=sample('agriculture',p);
 const type=settlement.approaches[i].length>=5?'trade':t.warm[k]>.32?'thermal':mining>=2&&mining<=5?'extraction':food===1||food===2?'foodHub':'processing';
 return {...p,type};
 }).filter(p=>onLand(p.lon,p.lat)).sort((a,b)=>a.population-b.population);
}
window.atlasAudit=()=>({riverProfile:channels?.stats,ready:!!settlement,counts:settlement?.counts,basins:watersheds?.list.slice(1).map(p=>Math.round(p.area)),hubs:hubs?.reduce((a,p)=>(a[p.type]=(a[p.type]||0)+1,a),{}),coast: settlement?[...settlement.byId.values()].filter(p=>!onLand(p.lon,p.lat)).length:null});
function textureFor(){
 const mode=layer.value, phase=season.value, optical=isOptical(mode), relief=mode==='relief', pop=mode==='population', hydro=mode==='hydrology', region=isRegional(mode), hist=isHistorical(mode), overview=phase==='overview';
 const transport=mode==='transport', heat=mode==='heat', detail=isSettlementMode(mode);
 const seasonal=mode==='ice'||mode==='cover'||hydro||optical||transport&&['all','sea'].includes(transportMode.value);
 season.disabled=!seasonal;atmosphere.sync();
 $('oasisMarks').disabled=!optical;
 $('transportOptions').hidden=!transport;
 $('densityOptions').hidden=!pop;
 $('settlementSearch').hidden=!canSelectSettlement(mode);
 $('downloadTexture').hidden=true;$('downloadView').hidden=true;
 $('error').hidden=true;
 if(detail&&!settlement){
  $('stats').textContent='Загружаются данные расселения и транспорта за 3290 год…';
  $('note').textContent='';
  $('legend').replaceChildren();
  $('selection').hidden=true;
  frameSample=null;
  ctxO.resetTransform();ctxO.clearRect(0,0,overlay.width,overlay.height);
  if(!settlementLoad){
   settlementLoad=Promise.resolve(network).then(model=>{
    settlement=BoreaSettlement.create(model,onLand);
    if(isSettlementMode(layer.value)){
     const id=options?.get('settlement')?.trim().toUpperCase();
     if(!id||!canSelectSettlement(layer.value)||!focusSettlement(id))textureFor();
    }
   }).catch(error=>{
    console.error(error);
    settlementLoad=null;
    if(isSettlementMode(layer.value)){
     $('error').hidden=false;
     $('stats').textContent='Слой за 3290 год недоступен.';
    }
   });
  }
  return;
 }
 updateSupply(mode);
 basinChoice.hidden=mode!=='catchments';
 if(mode==='catchments')watersheds??=delineate();
 if(mode==='economy')hubs??=economicNodes();
 const hydroStatus=hydro?getNatural().cryosphereStats(phase):null;
 const openWeight=optical||mode==='ice'?getNatural().cryosphereStats(optical&&overview?'summer':phase).open:0;
 frameSample=makeFrameSample(mode,phase);
 const routes={local:['localRoad','ruralRoad'],land:['trunkRoad','regionalRoad','localRoad','ruralRoad'],air:['airRoad'],sea:['seaRoad'],ice:['iceRoad']};
 const items=(optical&&atmosphere.enabled()&&mode!=='night'?[...legends[mode],['cloud','Облака']]:legends[mode]).filter(([key])=>(key!=='cloud'||atmosphere.enabled())&&!(overview&&(key==='seasonal'||key==='seaSeason'))&&
  (key!=='selectedRoad'||selectedSettlement?.city)&&
  (!transport||transportMode.value==='all'||['land','sea','north','small','selectedRoad'].includes(key)||routes[transportMode.value].includes(key)));
 if(naturalView&&mode==='day')items.splice(0,items.length,...naturalLegend);
 if(riverContext(mode))items.push(['riverOpen','Реки','line']);
 const legend=$('legend');
 legend.replaceChildren(...items.map(([key,label,shape='area',weight])=>{
  const el=document.createElement('span');el.className='key';
  const sw=document.createElement('i');sw.className='swatch swatch-'+shape;
  sw.style.setProperty('--swatch',C[key]);if(weight)sw.style.setProperty('--weight',weight+'px');
  if(overview&&(key==='open'||key==='waterOpen'))label='Область возможного сезонного открытия';
  el.append(sw,document.createTextNode(label));return el;
 }));
 if(pop||relief){
  const unit=document.createElement('p');unit.className='legend-unit';
  unit.textContent=pop?'Плотность · жителей на км²':'Высота / глубина · опорные значения, м';
  legend.prepend(unit);
 }
 const rate=(100*(overview&&!optical?potentialWeight:openWeight)/oceanWeight);
 const {cities=0,rural=0,roads=0,air=0,sea=0,ice=0,seaBySeason={}}=settlement?.counts??{};
 const modernStats={
 catchments:mode==='catchments'?((watersheds.list.length-1)+' речных систем · '+fmt(Math.round(watersheds.list.slice(1).reduce((a,s)=>a+s.area,0)))+' км² в выделенных бассейнах'):'',
 economy:mode==='economy'?fmt(hubs.length)+' городских узлов · 3290 год':'',
  cities:fmt(cities+rural)+' поселений · '+fmt(cities)+' городов · '+fmt(rural)+' посёлков и деревень',
  transport:({
   all:fmt(roads)+' межгородских связей · '+fmt(rural)+' поселений с сельскими подъездами',
   local:fmt(rural)+' сельских пунктов · местные дороги и подъезды',
   land:fmt(roads)+' межгородских связей · '+fmt(rural)+' поселений с сельскими подъездами',
   air:fmt(air)+' воздушных связей-кандидатов',
   sea:(overview?fmt(sea)+' сезонных записей одного межматерикового направления':
    seaBySeason[phase]?fmt(seaBySeason[phase])+' морская связь в выбранном сезоне':'В выбранном сезоне морских связей-кандидатов нет'),
   ice:fmt(ice)+' ледовых осей потребности'
  })[transportMode.value],
  population:pop?fmt(settlement.populationTotals[densityMode.value])+' жителей · плотность в жителях на км²':'',
  cover:'Покров и освоение · '+(overview?'лето на севере':season.options[season.selectedIndex].text),
  day:naturalView?'Природная поверхность': 'Дневная поверхность · '+fmt(cities+rural)+' поселений и наземная сеть',
  night:'Ночная поверхность · огни '+fmt(cities+rural)+' поселений'
 };
 const modernNotes={
  cities:'Нажмите на точку или введите код поселения. Точки внутри одной ячейки могут сливаться при общем обзоре.',
  transport:'Подъезды показаны по ячейкам модели. Нажмите на карту или введите код посёлка или деревни, чтобы выделить подъезд к городу. Межматериковые кандидаты: '+air+' воздушных, '+sea+' сезонных морских и '+ice+' ледовых осей потребности.',
  population:'Цветовые области показывают диапазоны плотности по интерполяции переписи. Итоги считаются по исходным ячейкам.',
  day:naturalView?'Изображение без городской застройки.':'Ширина дорог и размеры поселений увеличены для читаемости.',
  night:'Ночной вид из космоса. Основной свет дают поселения. Тусклые межгородские коридоры и местные подъезды проявляются по мере приближения.',
  cover:'Застройка и освоенные окрестности выделены по модели расселения. На ближних масштабах видны полосы сухопутной инфраструктуры.'
 };
 $('stats').textContent=hist?historyStats[mode]:region?regionalStats[mode]:hydro?(overview?'Годовая область возможного открытия моря: ':'Открытая морская вода: ')+(100*hydroStatus.open/hydroStatus.sea).toFixed(1).replace('.',',')+'% · наземный ледник '+(100*hydroStatus.glacier/hydroStatus.land).toFixed(1).replace('.',',')+'% суши':(detail||mode==='catchments')?modernStats[mode]:mode==='climate'?'4 широтных пояса суши · условная климатическая схема':mode==='heat'?fields.filter(f=>f.properties.kind==='oasis').length+' кандидатов естественных оазисов · '+fields.length+' тепловых районов':relief?'Черновой диапазон: '+(getNatural().range[0]/1000).toFixed(2).replace('.',',')+'…+'+(getNatural().range[1]/1000).toFixed(2).replace('.',',')+' км':optical?(mode==='space'?'Орбитальный вид · облака и атмосферная дымка':'Поверхность · без облаков и атмосферы')+(overview?' · лето на севере':''):seasonal?(overview?'Возможное сезонное открытие: ':'Условная открытая вода: ')+rate.toFixed(1).replace('.',',')+'% площади океана':mode==='tectonics'?'6 основных тектонических поясов · 4 рабочие макроплиты':'8 основных материков · 40% суши / 60% океана';
 $('note').textContent=mode==='catchments'?'Выберите реку для просмотра площади. Модель по высотам и руслам на сетке 768 × 384. Разные цвета разделяют бассейны. Бежевым показан прямой сток к берегу и участки вне основных бассейнов.':mode==='economy'?'Модель специализации по числу подходов дорог, тепловым полям, минеральным районам и пригодности сельхозземель. Размер знака зависит от населения. Приблизьте карту для малых центров.':hist?historyNotes[mode]:region?regionalNotes[mode]:hydro?((getWorld().counts.rivers+' речных систем, '+getWorld().counts.tributaries+' притоков и '+getWorld().counts.lakes+' кандидатов озёрных бассейнов. Лёд рек обозначает замерзающую поверхность, а не прекращение стока. ')+(overview?'Годовой ареал возможного открытия, не один момент.':'Сезоны указаны для северного полушария.')):detail?modernNotes[mode]:mode==='climate'?'Пояса заданы широтой в обоих полушариях. Подробности местного увлажнения показаны на карте осадков.':mode==='heat'?'Зелёный фон показывает приближённую окрестность естественного оазиса на модели поверхности. Нажмите на ромб или квадрат, чтобы открыть карточку.':relief?'Цвета — высоты и глубины. Шесть редких вершин >8,85 км в поясах A, B и D; абсолютные отметки предварительные. Нажмите на маркер.':optical?'Незамерзающие оазисы видны как контрастные тёмно-зеленовато-пурпурные участки. В облачном режиме часть может быть скрыта.':seasonal?(overview?'Показан объединённый годовой ареал возможного открытия, а не одновременная свободная ото льда площадь.':'Приблизительная сезонная иллюстрация. Сезон обозначен для северного полушария; на юге он противоположный. Площади не утверждены.'):mode==='tectonics'?planet.tectonicLabel+' · '+planet.tectonics.summary+' Штриховые соединения условно замыкают четыре макроплиты; режимы и скорости этих участков неизвестны. F — внутриплитный рифт.':'Материки 1–5 соединены постоянным морским льдом, но лёд не считается сушей.';
 if(mode==='relief')$('note').textContent+=' Мелкие формы рельефа и отмывка процедурные. Исходная сетка 3072 × 1536.';
 $('downloadTexture').hidden=false;$('downloadView').hidden=false;if(selectedSettlement&&canSelectSettlement(mode))showSettlement(selectedSettlement);else $('selection').hidden=true;
 requestDraw()
}
canvas.style.visibility='hidden';
function size(){return stage.getBoundingClientRect()}
function radius(w,h){return Math.min(w,h)*.445*zoom}
function syncSize(c,w,h){if(c.width!==w)c.width=w;if(c.height!==h)c.height=h}
function makeFrameSample(mode,phase){
 const optical=isOptical(mode),clouds=atmosphere.enabled()&&mode!=='night',overview=phase==='overview';
 const regional=isRegional(mode)?regionalSampler(mode):null;
 const population=mode==='population'?settlement.densitySampler(densityMode.value):null;
 getWorld();
 const terrain=optical||['relief','hydrology','cover','heat'].includes(mode)?getNatural():null;
 const night=mode==='night',coverMap=mode==='cover';
 const settlementMap=mode==='cities'||mode==='transport'||mode==='regions3290';
 const farmMap=mode==='agriculture';
 if(optical||coverMap||settlementMap||farmMap)urbanFabric??=settlement.makeUrban(planet.radiusKm,heightAt);
 const landCover=coverTypes.map(([key])=>rgba[key]),[t1,t2,t3]=cl.land_zones_abs_lat_degrees;
 return (lon,lat,pixel,offset,depth,angularPixel)=>{
  const x=Math.floor((lon+180)*W/360),y=clamp(Math.floor((90-lat)*H/180),0,H-1),k=y*W+x;
  const land=onLand(lon,lat),north=isNorth[k],a=Math.abs(lat);
  let color;
  if(optical){
   const use=land&&(!naturalView||night)?(night?urbanFabric(lon,lat,heightAt):urbanFabric.landUse(lon,lat,heightAt)):0;
   color=terrain.optical(k,lon,lat,clouds,phase,land,night?0:use,channels.sample);
   if(night)color=AtlasGeography.urbanNight(color,use);
   else{
    const detail=geography.terrain(lon,lat,rawHeight(lon,lat),angularPixel*planet.radiusKm);
    const factor=1+detail.shade*(land?.18:.09);
    color=color.map(c=>c*factor);
   }
  }else if(mode==='catchments'){
   const id=watersheds.owner[watersheds.index(lon,lat)],pick=basinChoice.selectedIndex;
   color=!land?rgba.sea:id<=0?rgba.land:pick&&id!==pick?[214,215,203]:[[151,195,170],[187,177,212],[220,188,128],[139,182,203],[198,165,155],[177,197,126]][id%6];
  }else if(mode==='relief'){
   const detail=geography.terrain(lon,lat,rawHeight(lon,lat),angularPixel*planet.radiusKm);
   color=terrain.relief(k,channels.sample(lon,lat,detail.height),lon,lat).map(c=>c*(1+.19*detail.shade));
  }
  else if(mode==='hydrology')color=terrain.cryosphere(k,lat,phase,land);
  else if(coverMap){
   const use=land?AtlasGeography.landUseClass(urbanFabric.landUse(lon,lat,heightAt)):null;
   color=use==='urban'?rgba.coverUrban:use==='managed'?rgba.coverManaged:terrain.cover(k,lat,phase,landCover,land);
  }
  else if(population)color=population(lon,lat,land,north);
  else if(regional)color=regional(lon,lat,land,north);
  else{
   let name;
   if(land){
    if(mode==='climate')name=a<=t1?'mild':a<=t2?'cold':a<=t3?'tundra':'polar';
    else if(mode==='heat')name=terrain.warm[k]>.32?'warmPatch':'earth';
    else name='land';
   }else if(mode==='ice'){
    const ph=phases[phase],limit=overview?1:clamp(ph.bias+ph.hem*clamp(lat/20,-1,1),.18,1);
    name=north?'north':scores[k]<=limit?'open':scores[k]<=1?'seasonal':'ice';
   }else name=north&&mode!=='climate'?'north':'sea';
   color=rgba[name];
  }
  if(land&&(settlementMap||farmMap)){
   const built=urbanFabric(lon,lat,heightAt);
   if(farmMap&&AtlasGeography.landUseClass(built)==='urban')color=rgba.coverUrban;
   if(settlementMap&&built){
    const tint=built*(mode==='regions3290'?.44:.64);
    color=color.map((value,i)=>value*(1-tint)+[97,80,74][i]*tint);
   }
  }
  const light=optical&&mode!=='night'?.4+.6*depth:1;
  for(let i=0;i<3;i++)pixel[offset+i]=color[i]*light;
  return land;
 };
}
function project(lon,lat,w,h){const l=lat*RAD,d=wrap(lon-yaw)*RAD,p=pitch*RAD, cos=Math.cos(l),x=cos*Math.sin(d),y=Math.sin(l)*Math.cos(p)-cos*Math.cos(d)*Math.sin(p),z=Math.sin(l)*Math.sin(p)+cos*Math.cos(d)*Math.cos(p),r=radius(w,h);return{x:w/2+x*r,y:h/2-y*r,z}}
function markersFor(mode){
 if(isHistorical(mode))return historyMarkers(mode);
 if(mode==='tectonics'||mode==='relief')return summits;
 if(mode==='heat'||mode==='waterResources')return fields;
 if(mode==='hydrology')return lakeNodes;
 if(mode==='agriculture')return [...fields,...nodes];
 if(isOptical(mode)&&$('oasisMarks').checked)return fields.filter(f=>f.properties.kind==='oasis');
 return [];
}
function drawMapMarker(ctx,x,y,f,S=1){
 const p=f.properties;
 const city=p.category==='settlement_node',peak=p.category==='high_peak',lake=p.category==='lake_candidate';
 const r=(city?(p.kind==='major'?6.5:p.kind==='regional'?5:3.8):peak?5.8:5)*S;
 ctx.save();ctx.beginPath();
 if(peak){ctx.moveTo(x,y-r-2*S);ctx.lineTo(x-r,y+r-S);ctx.lineTo(x+r,y+r-S);ctx.closePath()}
 else if(lake)ctx.ellipse(x,y,r,.65*r,0,0,TAU);
 else if(city)ctx.arc(x,y,r,0,TAU);
 else if(p.kind==='oasis'){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath()}
 else ctx.rect(x-r*.8,y-r*.8,r*1.6,r*1.6);
 const lakeColor=lake&&getWorld().frozen(...f.geometry.coordinates,season.value)?C.lakeIce:C.lakeOpen;
 ctx.fillStyle=lake?lakeColor:peak?C.summit:city?C[{major:'majorCity',regional:'regionalCity',specialized:'smallCity'}[p.kind]]:C[p.kind==='oasis'?'oasis':'geo'];
 ctx.strokeStyle=peak||lake?'#514c43':'#fffdf7';ctx.lineWidth=(city?1.5:1.2)*S;ctx.fill();ctx.stroke();
 ctx.restore();
 return r;
}
function naturalVectors(ctx,view,mode,ratio,scale=1,screen=false){
 const optical=isOptical(mode);
 const line=(points,color,width,dash=[],closed=false)=>AtlasGeography.stroke(ctx,points,view,
  {color,width:width*scale,dash:dash.map(d=>d*scale),closed},ratio);
 ctx.save();
 ctx.lineJoin='round';ctx.lineCap='round';
 if(!optical&&mode!=='population'){
  ctx.strokeStyle=mode==='relief'?'#9ab9bb':'#647987';ctx.lineWidth=.9*scale;
  ctx.stroke(geography.shore(view,ratio));
 }
 if(grid.checked&&!optical){
  for(let la=-60;la<=60;la+=30){
   const points=Array.from({length:13},(_,i)=>[-180+i*30,la]);
   line(points,'#58778765',.65);
  }
  for(let lo=-150;lo<180;lo+=30)line([[lo,-90],[lo,90]],'#58778765',.65);
 }
 if(['hydrology','day'].includes(mode))getWorld().water(season.value,mode,{line,lake(points,color){
  ctx.fillStyle=color;
  ctx.fill(AtlasGeography.polygonFill([points],view,ratio));
  if(mode==='hydrology')line(points,'#36566c',.7,[],true);
 }});
 if(mode==='tectonics'){
  const activity={convergence:'converge',ocean_rift:'rift',continental_rift:'riftLand',transform:'transform'};
  for(const f of tect){
   const cat=f.properties.category,points=f.geometry.coordinates;
   if(cat==='stable_massif'||cat==='lowland'){ctx.fillStyle=C[cat==='stable_massif'?'stable':'low'];ctx.fill(AtlasGeography.polygonFill(points,view,ratio));line(points[0],'#526f60',.9,[],true);}
   if(cat==='mountain_belt'||cat==='old_mountain_belt'){line(points,C.mount,5);line(points,'#f1d9b7',1.1);}
   if(activity[cat]){line(points,'#233b4d',5);line(points,C[activity[cat]],2.8,cat==='transform'?[7,4]:[]);}
   if(cat==='plate_extension'){line(points,'#27374a',3.5);line(points,C.plate,1.8,[6,4]);}
   if(cat==='volcanic_arc')line(points,C.arc,2.8,[1,4]);
  }
 }

 if(mode==='mineralResources'){
  for(const f of tect){
   if(['convergence','continental_rift','ocean_rift','transform'].includes(f.properties.category))
    line(f.geometry.coordinates,C.plate,1.5,[5,3]);
  }
 }
 if(mode==='regions3290'){
  formerBorders??=borderVectors();
  ctx.globalAlpha=.65;
  AtlasGeography.strokeBatch(ctx,formerBorders,view,{color:C.plate,width:.85*scale},ratio);
  ctx.globalAlpha=1;
 }
 if(isHistorical(mode)){
  for(const f of historyFeatures){
   if(f.geometry.type!=='Polygon'||!f.properties.views?.includes(mode))continue;
   ctx.fillStyle='#af62705a';
   ctx.fill(AtlasGeography.polygonFill(f.geometry.coordinates,view,ratio));
   line(f.geometry.coordinates[0],'#c44358',2,[5,4],true);
  }
 }
 if(mode==='catchments')AtlasGeography.strokeBatch(ctx,watersheds.borders,view,{color:'#435381b0',width:.75*scale},ratio);
 if(mode==='catchments'||mode==='waterResources'||mode==='agriculture'||riverContext(mode)){
  for(const {points,properties} of getWorld().courses)line(points,C.riverOpen,properties.category==='river'?1.2:.75);
 }
 if(settlement){
  if(optical&&(!naturalView||mode!=='day')||mode==='cover'||mode==='transport')
   settlement.drawRoads(ctx,view,ratio,scale,mode,season.value,transportMode.value,
    screen?null:selectedSettlement,planet.radiusKm);
  if(mode==='night'){
    AtlasTools.road(ctx,view,settlement.landRoads.trunk,ratio);
    AtlasTools.lights(ctx,view,settlement.city,planet.radiusKm);
   }
   if(mode==='economy'){
    AtlasGeography.strokeBatch(ctx,settlement.landRoads.trunk,view,{color:C.trunkRoad,width:1.15*scale},ratio);
    for(const p of hubs){
     if(p.population<250000&&(view.radius||view.width/6)<620)continue;
     const [x,y,d]=view.project(p.lon,p.lat);if(d<=0)continue;
     ctx.beginPath();ctx.arc(x,y,scale*(2+Math.min(4,Math.sqrt(p.population/800000))),0,TAU);
     ctx.fillStyle=C[p.type];ctx.fill();ctx.strokeStyle='#fffbec';ctx.lineWidth=scale;ctx.stroke();
     if((view.radius||0)>2400&&p.population>350000){ctx.font='bold 11px sans-serif';ctx.fillStyle='#182a39';ctx.fillText(p.id,x+7,y-4)}
    }
   }
   if(['cities','transport'].includes(mode))settlement.drawPoints(ctx,view,scale,mode);
 }
 ctx.restore();
}
function draw(){
 pending=false;
 if(!frameSample)return;
 const rect=size(),w=rect.width,h=rect.height,dpr=Math.min(devicePixelRatio||1,1.7);
 if(w<2||h<2)return;
 zoom=Math.min(zoom,maxZoom(w,h,dpr));
 syncSize(overlay,Math.round(w*dpr),Math.round(h*dpr));
 visibleMarkers=[];
 const mode=layer.value,view=AtlasGeography.globe(w/2,h/2,radius(w,h),yaw,pitch);
 AtlasGeography.renderFrame(ctxO,view,{ratio:dpr,sample:frameSample,preview:motion.active(),antialiasCoast:true,night:mode==='night',overlay(ctx,view){
  if(atmosphere.enabled()&&mode==='day')AtlasGeography.air(ctx,view);
  naturalVectors(ctx,view,mode,dpr,1,true);
 }});
 ctxO.setTransform(dpr,0,0,dpr,0,0);
 overlay.dataset.map=geography.mapId(mode)??'';
 if(layer.value==='geography')for(let n=0;n<landLabels.length;n++){const q=project(...landLabels[n],w,h);if(q.z<.23||q.x<10||q.y<10||q.x>w-10||q.y>h-10)continue;ctxO.beginPath();ctxO.arc(q.x,q.y,9.2,0,TAU);ctxO.fillStyle=C.continentLabel;ctxO.fill();ctxO.strokeStyle='#4c6979';ctxO.lineWidth=1;ctxO.stroke();ctxO.fillStyle='#233747';ctxO.font='bold 11px system-ui';ctxO.textAlign='center';ctxO.textBaseline='middle';ctxO.fillText(n+1,q.x,q.y+.3)}
 const markerSet=markersFor(mode);
 for(const f of markerSet){const p=f.properties,q=project(...f.geometry.coordinates,w,h);if(q.z<.16||q.x<5||q.y<5||q.x>w-5||q.y>h-5)continue;
  if(isHistorical(mode)){
   const r=drawHistoryMarker(ctxO,q.x,q.y,p);
   if((p.kind==='bunker'||p.kind==='deradan'||(zoom>1.25&&mode!=='modernHeritage'))&&q.z>.28){
    ctxO.font='bold 10px system-ui';ctxO.textAlign='left';ctxO.textBaseline='middle';ctxO.strokeStyle='#162b3b';ctxO.lineWidth=3;
    const label=p.kind==='deradan'?'Дерадан':p.id;ctxO.strokeText(label,q.x+r+2,q.y);ctxO.fillStyle='#fff4de';ctxO.fillText(label,q.x+r+2,q.y);
   }visibleMarkers.push({f,x:q.x,y:q.y,r});continue;
  }
  const r=drawMapMarker(ctxO,q.x,q.y,f);
  if((mode==='relief'||mode==='tectonics')&&q.z>.4&&zoom>1.23){ctxO.font='bold 10px system-ui';ctxO.textAlign='left';ctxO.textBaseline='middle';ctxO.strokeStyle='#27323a';ctxO.lineWidth=3;const label=(p.height_m/1000).toFixed(2).replace('.',',')+' км';ctxO.strokeText(label,q.x+r+2,q.y);ctxO.fillStyle='#fff4de';ctxO.fillText(label,q.x+r+2,q.y)}
  visibleMarkers.push({f,x:q.x,y:q.y,r});
 }
 if(mode==='transport'&&selectedSettlement?.city){
  const sections=settlement.accessRoute(selectedSettlement);
  AtlasGeography.strokeBatch(ctxO,sections,view,{color:'#253646',width:5},dpr);
  AtlasGeography.strokeBatch(ctxO,sections,view,{color:closed?"#ff6745":C.selectedRoad,width:2.5,dash:closed?[6,3]:[]},dpr);
 }
 if(selectedSettlement&&canSelectSettlement(mode)){
  const q=project(selectedSettlement.lon,selectedSettlement.lat,w,h);
  if(q.z>0){
   ctxO.beginPath();ctxO.arc(q.x,q.y,7,0,TAU);
   ctxO.lineWidth=3.5;ctxO.strokeStyle='#253646';ctxO.stroke();
   ctxO.lineWidth=1.5;ctxO.strokeStyle=C.selectedRoad;ctxO.stroke();
  }
 }
 if(mode==='tectonics'){for(const f of plateLabels){const q=project(...f.geometry.coordinates,w,h);if(q.z<.2||q.x<16||q.y<16||q.x>w-16||q.y>h-16)continue;ctxO.font='bold 12px system-ui';ctxO.textAlign='center';ctxO.textBaseline='middle';ctxO.strokeStyle='#213646';ctxO.lineWidth=3;ctxO.strokeText(f.properties.id,q.x,q.y);ctxO.fillStyle='#f8efbd';ctxO.fillText(f.properties.id,q.x,q.y)}}
 const formatted=(v,pos,neg)=>Math.abs(v).toFixed(0)+'° '+(v>=0?pos:neg);
 const km=planet.radiusKm/(view.radius*dpr);
 overlay.dataset.kmPerPixel=String(km);
 $('coords').textContent='Центр: '+formatted(pitch,'с.ш.','ю.ш.')+' · '+formatted(yaw,'в.д.','з.д.')+' · '+AtlasGeography.scaleLabel(km);
}
const motion=AtlasGeography.motion(requestDraw);
function requestDraw(){if(!pending){pending=true;requestAnimationFrame(draw)}}
function maxZoom(w,h,ratio){return AtlasGeography.zoomLimit(planet.radiusKm,Math.min(w,h)*.445,ratio,planet.minKmPerPixel)}
function setZoom(z){const {width,height}=size();zoom=clamp(z,.65,maxZoom(width,height,Math.min(devicePixelRatio||1,1.7)));requestDraw()}
function reset(){yaw=-112;pitch=10;zoom=1;requestDraw()}
function showSettlement(point){
 $('selection').textContent=settlement.describe(point);
 $('selection').hidden=false;
}
function pickSettlement(x,y,w,h){
 let nearest=null,distance=11;
 for(const point of settlement.byId.values()){
  const q=project(point.lon,point.lat,w,h);
  if(q.z<.12)continue;
  const d=Math.hypot(x-q.x,y-q.y);
  if(d<distance){nearest=point;distance=d}
 }
 selectedSettlement=nearest;
 textureFor();
}
function focusSettlement(id){
 const point=settlement.byId.get(id);
 if(!point)return false;
 selectedSettlement=point;
 $('settlementId').value=id;
 yaw=point.lon;
 pitch=point.lat;
 setZoom(8);
 textureFor();
 return true;
}
$('settlementSearch').addEventListener('submit',event=>{
 event.preventDefault();
 if(!settlement)return;
 const id=$('settlementId').value.trim().toUpperCase();
 if(focusSettlement(id))return;
 $('selection').textContent='Поселение с кодом '+id+' не найдено.';
 $('selection').hidden=false;
});
function selectRegion(mode,x,y,w,h){
 const r=radius(w,h), px=(x-w/2)/r, py=(h/2-y)/r, depth=1-px*px-py*py;
 const selection=$('selection');
 selection.hidden=true;
 if(depth<0)return;
 const z=Math.sqrt(depth), tilt=pitch*RAD;
 const lat=Math.asin(clamp(py*Math.cos(tilt)+z*Math.sin(tilt),-1,1))/RAD;
 const lon=wrap(yaw+Math.atan2(px,z*Math.cos(tilt)-py*Math.sin(tilt))/RAD);
 const [tw,th]=historyGrid(mode);
 const i=Math.floor((lon+180)*tw/360), j=Math.min(th-1,Math.floor((90-lat)*th/180));
 if(!onLand(lon,lat))return;
 const region=regionalGrid(mode)[j*tw+i];
 if(!region)return;
 const name=politics.layers[mode].labels[region];
 const note=politics.summaries[mode][region-1];
 const population=mode==='regions3290'?' '+fmt(politics.supply_scenario.regions[region-1].residents)+' жителей по модели.':'';
 selection.textContent=name+'. '+note+population;
 selection.hidden=false;
}
function selectMarker(e){if(!$('selection'))return;const b=size(),x=e.clientX-b.left,y=e.clientY-b.top;if(isPolitical(layer.value)){selectRegion(layer.value,x,y,b.width,b.height);return}if(canSelectSettlement(layer.value)&&settlement){pickSettlement(x,y,b.width,b.height);return}const hits=visibleMarkers.map(m=>({m,d:Math.hypot(x-m.x,y-m.y)})).filter(m=>m.d<15).sort((a,b)=>a.d-b.d);if(!hits.length){$('selection').hidden=true;return}const p=hits[0].m.f.properties;let t;if(isHistorical(layer.value)){t=p.id+' · '+p.name+'. '+p.description+(p.view_notes?.[layer.value]?' '+p.view_notes[layer.value]:'');$('selection').textContent=t;$('selection').hidden=false;return}if(p.category==='high_peak')t=p.id+': '+p.height_m.toLocaleString('ru-RU')+' м, пояс '+p.zone+'; редкая вершина над утолщённой корой.';else if(p.category==='geothermal')t=p.id+' · '+p.name+' — '+(p.kind==='oasis'?'кандидат естественного оазиса':'тепловой ресурс, не естественный оазис')+'. '+p.heat_source+'.';else if(p.category==='lake_candidate')t=p.id+' · Кандидат озёрной котловины; условная высота '+p.height_m+' м. Точное зеркало воды и объём не установлены.';else t=p.id+' · '+p.role+(p.thermal_field?' (связь с '+p.thermal_field+')':'')+'. Рабочий узел, точная площадка и название не утверждены.';if(layer.value==='waterResources'&&p.category==='geothermal'){const a=regionalSummary.thermal_fields?.find(x=>x.id===p.id);if(a)t+=' Потенциальная подпитка: '+a.class+' (индекс '+a.screen_index+'/100); оценка в окрестности 400 км, не дебит.'}if(layer.value==='agriculture'&&p.category==='settlement_node'){const a=regionalSummary.settlement_nodes?.find(x=>x.id===p.id);if(a)t+=' Доля природно благоприятных и условных сельхозкандидатов в рабочей окрестности узла: '+a.near_open_candidate_pct.toLocaleString('ru-RU')+'%; это не фактическая пашня.'}$('selection').textContent=t;$('selection').hidden=false}
const pointers=new Map();function gap(){const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
overlay.addEventListener('pointerdown',e=>{e.preventDefault();overlay.focus({preventScroll:true});overlay.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});});
overlay.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),before=pointers.size===2?gap():0;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:old.sx,sy:old.sy});if(pointers.size===2&&before>0){setZoom(zoom*gap()/before);motion.update();return}if(pointers.size!==1)return;const b=size(),r=radius(b.width,b.height);yaw=wrap(yaw-(e.clientX-old.x)*55/r);pitch=clamp(pitch+(e.clientY-old.y)*55/r,-89,89);motion.update()});
function release(e){pointers.delete(e.pointerId);if(!pointers.size)motion.finish()}overlay.addEventListener('pointerup',e=>{const p=pointers.get(e.pointerId);if(p&&pointers.size===1&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<5)selectMarker(e);release(e)});overlay.addEventListener('pointercancel',release);overlay.addEventListener('lostpointercapture',release);
overlay.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0015));motion.update()},{passive:false});
overlay.addEventListener('keydown',e=>{let handled=true;switch(e.key){case 'ArrowLeft':yaw=wrap(yaw-10/zoom);break;case 'ArrowRight':yaw=wrap(yaw+10/zoom);break;case 'ArrowUp':pitch=clamp(pitch+10/zoom,-89,89);break;case 'ArrowDown':pitch=clamp(pitch-10/zoom,-89,89);break;case '+':case '=':setZoom(zoom*1.18);break;case '-':setZoom(zoom/1.18);break;case 'Home':reset();break;default:handled=false}if(handled){e.preventDefault();requestDraw()}});
$('zoomIn').onclick=()=>setZoom(zoom*1.2);$('zoomOut').onclick=()=>setZoom(zoom/1.2);$('reset').onclick=reset;
$('fullscreen').onclick=()=>{if(document.fullscreenElement){document.exitFullscreen();return}const a=document.querySelector('.atlas');if(a.requestFullscreen)a.requestFullscreen().catch(()=>{});else window.open(location.href,'_blank','noopener')};
layer.addEventListener('change',()=>{const optical=isOptical(layer.value),was=isOptical(prevMode);if(optical&&!was){mapGrid=grid.checked;grid.checked=false;}else if(!optical&&was)grid.checked=mapGrid;prevMode=layer.value;selectedSettlement=null;setZoom(zoom);textureFor()});
for(const el of [season,transportMode,densityMode])el.addEventListener('change',textureFor);grid.addEventListener('change',requestDraw);if($('oasisMarks'))$('oasisMarks').addEventListener('change',requestDraw);
if(['high','ultra'].includes(options?.get('resolution')))$('resolution').value=options.get('resolution');
function exportMap(viewport){
 if(!frameSample)return;
 const mode=layer.value;
 const phase=season.value;
 const variation=mode==='population'?densityMode.value:mode==='transport'?transportMode.value+'-'+phase:
  isHistorical(mode)?'working':isRegional(mode)||season.disabled?'annual':phase==='overview'&&isOptical(mode)?'summer':phase;
 const out=document.createElement('canvas'),{width,viewportRatio}=AtlasGeography.exportSize($('resolution').value);
 const ratio=viewport?viewportRatio:1,scale=viewport?1:width/1536;
 const {width:w,height:h}=size();
 out.width=viewport?Math.round(w*ratio):width;
 out.height=viewport?Math.round(h*ratio):width/2;
 const ctx=out.getContext('2d'),view=viewport?AtlasGeography.globe(w/2,h/2,radius(w,h),yaw,pitch):
  AtlasGeography.flat(0,0,width,width/2);
 AtlasGeography.renderFrame(ctx,view,{ratio,sample:frameSample,antialiasCoast:true,night:mode==='night',overlay(ctx,view){
  if(viewport&&atmosphere.enabled()&&mode==='day')AtlasGeography.air(ctx,view);
  naturalVectors(ctx,view,mode,ratio,scale);
 }});
 ctx.setTransform(ratio,0,0,ratio,0,0);
 for(const f of markersFor(mode)){
  const [x,y,z]=view.project(...f.geometry.coordinates),p=f.properties;
  if(z<0)continue;
  if(isHistorical(mode))drawHistoryMarker(ctx,x,y,p,scale);
  else drawMapMarker(ctx,x,y,f,scale);
 }
 if(mode==='geography'){
  ctx.font='bold '+(12*scale)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<landLabels.length;i++){
   const [x,y,z]=view.project(...landLabels[i]);if(z<0)continue;ctx.beginPath();ctx.arc(x,y,9*scale,0,TAU);
   ctx.fillStyle=C.continentLabel;ctx.fill();ctx.fillStyle='#233747';ctx.fillText(String(i+1),x,y);
  }
 }
 out.toBlob(blob=>{
  if(!blob)return;
  const u=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=u;a.download='borea-'+mode+'-'+variation+(viewport?'-view':'')+'.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(u),2000);
 },'image/png');
}
$('downloadTexture').onclick=()=>exportMap(false);
$('downloadView').onclick=()=>exportMap(true);
if('ResizeObserver'in window)new ResizeObserver(requestDraw).observe(stage);else addEventListener('resize',requestDraw);
textureFor();
})().catch(error=>{
 console.error(error);
 document.getElementById('error').hidden=false;
 document.getElementById('stats').textContent='Не удалось загрузить атлас Бореи.';
});
