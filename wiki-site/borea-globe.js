'use strict';
(() => {
const $=id=>document.getElementById(id), data=globalThis.BOREA_DATA;
if(!data){$('error').hidden=false;return}
const planet=AtlasPlanet.from(ATLAS_PLANETS,'borea');
const stage=$('stage'), canvas=$('globe'), overlay=$('overlay'), ctxO=overlay.getContext('2d',{willReadFrequently:true});
const layer=$('layer'), season=$('season'), grid=$('grid');
const transportMode=$('transportMode'), densityMode=$('densityMode');
const isSettlementMode=mode=>['transport','cities','population','day','night'].includes(mode);
const canSelectSettlement=mode=>mode==='transport'||mode==='cities';
const fmt=value=>BoreaSettlement.format.format(value);
const PI=Math.PI, RAD=PI/180, TAU=2*PI, W=(typeof location!=='undefined'&&new URLSearchParams(location.search).get('resolution')==='high')?3072:1536,H=W/2;
const wrap=x=>((x+180)%360+360)%360-180, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const land=data.continents.features.filter(f=>['continent','island'].includes(f.properties.category));
const geography=AtlasGeography.create(planet,{rings:land.map(f=>f.geometry.coordinates[0])});
const north=data.continents.features.find(f=>f.properties.category==='schematic_northern_perennial_ice_extent');
const tect=data.tectonics.features, cl=data.climate,nodes=data.settlements?.features??[],fields=tect.filter(f=>f.properties.category==='geothermal'),summits=tect.filter(f=>f.properties.category==='high_peak'),plateLabels=tect.filter(f=>f.properties.category==='plate_label'),waterFeatures=data.hydrology?.features??[],lakeNodes=waterFeatures.filter(f=>f.properties.category==='lake_candidate');
const landLabels=[[-122,58],[-30,68],[31,69],[94,69],[154,68],[-127,-34],[52,-22],[146,-37]];
function surface(){const c=document.createElement('canvas');c.width=W;c.height=H;return c}
function xy(lon,lat){return[(lon+180)*W/360,(90-lat)*H/180]}
function path(ctx,pts,close=false){ctx.beginPath();pts.forEach(([lon,lat],i)=>{const [x,y]=xy(lon,lat);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});if(close)ctx.closePath()}
const mask=surface(), mc=mask.getContext('2d',{willReadFrequently:true});
function makeMask(features){mc.clearRect(0,0,W,H);mc.fillStyle='#fff';for(const f of features){path(mc,f.geometry.coordinates[0],true);mc.fill()}return mc.getImageData(0,0,W,H).data}
const lm=makeMask(geography.rings.map(ring=>({geometry:{coordinates:[ring]}}))), nm=makeMask([north]), isLand=new Uint8Array(W*H), isNorth=new Uint8Array(W*H), scores=new Float32Array(W*H), weights=new Float32Array(H), lats=new Float32Array(H);
let oceanWeight=0, potentialWeight=0;
for(let j=0;j<H;j++){let lat=90-(j+.5)*180/H;lats[j]=lat;weights[j]=Math.cos(lat*RAD);
 for(let i=0;i<W;i++){let k=j*W+i,lon=-180+(i+.5)*360/W;isLand[k]=lm[4*k+3]>127;isNorth[k]=nm[4*k+3]>127;if(isLand[k]){scores[k]=99;continue}
 oceanWeight+=weights[j]; if(isNorth[k]){scores[k]=99;continue}let best=99;
 for(const b of cl.potential_seasonal_opening_basins){const a=wrap(lon-b.center[0])/b.axes[0],u=(lat-b.center[1])/b.axes[1],theta=Math.atan2(u,a),ir=1+.085*Math.sin(3*theta+b.phase)+.045*Math.sin(5*theta-b.phase);
 best=Math.min(best,(a*a+u*u)/(ir*ir))}
 scores[k]=best;if(best<=1)potentialWeight+=weights[j];
 }}
const texture=surface(),tc=texture.getContext('2d',{willReadFrequently:true});
const C={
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
const naturalLegend=[['rock','Грунт, скалы и тундра'],['snow','Снег и ледники'],['floe','Морской лёд'],['water','Открытая вода'],['oasisNatural','Естественные оазисы']];
const legends={
 cover:coverTypes,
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
 surface:naturalLegend,
 space:[...naturalLegend,['cloud','Облака']],
 day:[...naturalLegend,['dayTown','Поселение','dot',6],['dayRoad','Дорога','line']],
 night:[['nightDark','Ночная поверхность'],['nightTown','Огни поселений','dot',7],['nightRoad','Дорожные коридоры','line']]
};
for(const [mode,layer] of Object.entries(regional)){
 legends[mode]=layer.labels.map((label,i)=>[mode+i,label]);
 legends[mode].push(['regionalUnknown','Участок без класса']);
 if(mode==='ancestry')legends[mode].push(['bunker','Поздний очаг B01','diamond']);
 if(mode==='waterResources'||mode==='agriculture')legends[mode].push(['riverOpen','Рабочая речная сеть','line'],oasisKey,fieldKey);
 if(mode==='agriculture')legends[mode].push(['majorCity','Главный опорный узел','dot',13],['regionalCity','Региональный опорный узел','dot',10],['smallCity','Специализированный узел','dot',8]);
 if(mode==='mineralResources')legends[mode].push(['plate','Тектонический пояс','dash']);
 if(isPolitical(mode))legends[mode].push(northIce);
 if(mode==='regions3290')legends[mode].push(['plate','Граница государств около 2100 года','line']);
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
function regionalPixels(mode,buf){
 const [w,h]=historyGrid(mode),arr=regionalGrid(mode),palette=regional[mode].colors.map((c,i)=>rgba[mode+i]);
 for(let y=0;y<H;y++){const sy=Math.min(h-1,Math.floor((y+.5)*h/H))*w;
  for(let x=0;x<W;x++){const k=y*W+x,q=k*4,code=arr[sy+Math.min(w-1,Math.floor((x+.5)*w/W))];
   // Use the authoritative coastline. Tiny islands below the regional grid are not classified.
   const c=isLand[k]?(code&&!(mode==='mineralResources'&&code>=6)?palette[code]:rgba.regionalUnknown):
       mode==='mineralResources'&&code>=6?palette[code]:isPolitical(mode)&&isNorth[k]?rgba.north:palette[0];
   buf[q]=c[0];buf[q+1]=c[1];buf[q+2]=c[2];buf[q+3]=255
  }
 }
}
function drawFormerBorders(ctx){
 const [w,h]=historyGrid('states2100'),cells=regionalGrid('states2100');
 const dx=W/w,dy=H/h,edges=new Path2D();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=y*w+x,value=cells[k];
  if(!value)continue;
  const east=cells[y*w+(x+1)%w],south=cells[k+w];
  if(east&&east!==value){
   edges.moveTo((x+1)*dx,y*dy);edges.lineTo((x+1)*dx,(y+1)*dy);
  }
  if(south&&south!==value){
   edges.moveTo(x*dx,(y+1)*dy);edges.lineTo((x+1)*dx,(y+1)*dy);
  }
 }
 ctx.save();ctx.strokeStyle=C.plate;ctx.lineWidth=.85*(W/1536);ctx.globalAlpha=.65;
 ctx.stroke(edges);ctx.restore();
}
function regionalOverlays(ctx,mode){
 const S=W/1536;ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 if(mode==='waterResources'||mode==='agriculture'){
  ctx.strokeStyle=C.riverOpen;for(const f of waterFeatures){if(!['river','tributary'].includes(f.properties.category))continue;ctx.lineWidth=(f.properties.category==='river'?1.2:.75)*S;path(ctx,f.geometry.coordinates);ctx.stroke()}
 }
 if(mode==='mineralResources'){ctx.strokeStyle=C.plate;ctx.lineWidth=1.5*S;ctx.setLineDash([5*S,3*S]);for(const f of tect){if(!['convergence','continental_rift','ocean_rift','transform'].includes(f.properties.category))continue;path(ctx,f.geometry.coordinates);ctx.stroke()}}
 ctx.restore()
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
function historyOverlay(ctx,m,flat=false){
 ctx.save();const S=W/1536;
 for(const f of historyFeatures){const p=f.properties;if(!p.views?.includes(m))continue;
  if(f.geometry.type==='Polygon'){
   path(ctx,f.geometry.coordinates[0],true);ctx.fillStyle='#af62705a';ctx.fill();ctx.strokeStyle='#c44358';ctx.lineWidth=2*S;ctx.setLineDash([5*S,4*S]);ctx.stroke();ctx.setLineDash([]);
  }else if(flat){
   const [x,y]=xy(...f.geometry.coordinates);drawHistoryMarker(ctx,x,y,p,S);
  }
 }ctx.restore()
}
function historyBase(buf){
 for(let k=0;k<isLand.length;k++){const c=rgba[isLand[k]?'land':isNorth[k]?'north':'sea'],q=k*4;buf[q]=c[0];buf[q+1]=c[1];buf[q+2]=c[2];buf[q+3]=255}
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
const isOptical=m=>['space','surface','day','night'].includes(m);
let raw=null, renderTex=null, yaw=-112,pitch=10,zoom=1, pending=false,natural=null,settlement=null,world=null,settlementLoad=null,selectedSettlement=null,visibleMarkers=[],prevMode=layer.value,mapGrid=grid.checked,options=null;
if(typeof location!=='undefined'){options=new URLSearchParams(location.search);const view=options.get('view'),p=options.get('season');if(view&&Object.hasOwn(legends,view)){layer.value=view;prevMode=view;if(isOptical(view))grid.checked=false;}if(p&&['overview',...Object.keys(phases)].includes(p))season.value=p;const focus=options.get('focus');if(focus==='deradan'){yaw=54;pitch=4}else if(focus==='bunker'){yaw=-104;pitch=-13}}
const atmosphere=AtlasGeography.atmosphere($('atmosphere'),()=>layer.value,()=>isOptical(layer.value)?textureFor():requestDraw());
let physicalField=null;
function getNatural(){if(!natural)natural=BoreaNatural.create({W,H,isLand,isNorth,scores,lats,tect,surface,xy,phases,weights});return natural}
function getWorld(){if(!world)world=BoreaWorld.create({W,H,natural:getNatural(),waterFeatures,xy});return world}
function textureFor(){
 const mode=layer.value, phase=season.value, optical=isOptical(mode), relief=mode==='relief', pop=mode==='population', hydro=mode==='hydrology', region=isRegional(mode), hist=isHistorical(mode), overview=phase==='overview';
 const transport=mode==='transport', heat=mode==='heat', detail=isSettlementMode(mode);
 const seasonal=mode==='ice'||mode==='cover'||hydro||optical||transport&&['all','sea'].includes(transportMode.value);
 season.disabled=!seasonal;atmosphere.sync();
 $('oasisMarks').disabled=!optical;
 $('transportOptions').hidden=!transport;
 $('densityOptions').hidden=!pop;
 $('settlementSearch').hidden=!canSelectSettlement(mode);
 $('downloadTexture').hidden=true;
 $('error').hidden=true;
 if(detail&&!settlement){
  $('stats').textContent='Загружаются данные расселения и транспорта за 3290 год…';
  $('note').textContent='';
  $('legend').replaceChildren();
  $('selection').hidden=true;
  raw=null;
  ctxO.clearRect(0,0,overlay.width,overlay.height);
  if(gl)gl.clear(gl.COLOR_BUFFER_BIT);else ctxCPU.clearRect(0,0,cpuCanvas.width,cpuCanvas.height);
  if(!settlementLoad){
   settlementLoad=BoreaSettlement.load('borea-3290.json.gz').then(model=>{
    settlement=BoreaSettlement.create(model,{W,H,xy,isLand,isNorth});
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
 const thermal=heat?getNatural().warm:null;
 const pixels=tc.createImageData(W,H), buf=pixels.data;let openWeight=0,opticalStatus=null,hydroStatus=null;
 if(optical){opticalStatus=getNatural().optical(buf,atmosphere.enabled()&&mode!=='night'?'space':'surface',phase);openWeight=opticalStatus.visible;if(mode==='night')getWorld().darken(buf);}else if(hydro){hydroStatus=getNatural().cryosphere(buf,phase);openWeight=hydroStatus.open;}else if(relief)getNatural().relief(buf);else if(mode==='cover')getNatural().cover(buf,phase,coverTypes.map(([key])=>rgba[key]));else if(pop)settlement.drawDensity(buf,densityMode.value);else if(region)regionalPixels(mode,buf);else if(hist)historyBase(buf);else{
 for(let j=0;j<H;j++){const lat=lats[j],a=Math.abs(lat),[t1,t2,t3]=cl.land_zones_abs_lat_degrees;
   const landColor=a<=t1?'mild':a<=t2?'cold':a<=t3?'tundra':'polar';
   const ph=phases[phase],limit=overview?1:clamp(ph.bias+ph.hem*clamp(lat/20,-1,1),.18,1);
   for(let i=0;i<W;i++){const k=j*W+i;
     let name;if(isLand[k])name=mode==='climate'?landColor:heat?(thermal[k]>.32?'warmPatch':'earth'):'land';
     else if(['geography','tectonics','heat','cities','transport','climate'].includes(mode))name=mode!=='climate'&&isNorth[k]?'north':'sea';
     else if(isNorth[k])name=mode==='ice'?'north':'ice';
     else if(scores[k]<=limit){name='open';openWeight+=weights[j]}
     else if(scores[k]<=1)name='seasonal';else name='ice';
     const c=rgba[name],q=k*4;buf[q]=c[0];buf[q+1]=c[1];buf[q+2]=c[2];buf[q+3]=255;
   }}
 }
 tc.putImageData(pixels,0,0);
 if(region)regionalOverlays(tc,mode);
 if(mode==='regions3290')drawFormerBorders(tc);
 if(hist)historyOverlay(tc,mode);
 if(['surface','day'].includes(mode))getWorld().water(tc,phase,mode);
 if(['day','night','transport'].includes(mode))settlement.drawRoads(tc,mode,phase,transportMode.value,selectedSettlement);
 if(['day','night','cities','transport'].includes(mode))settlement.drawPoints(tc,mode);
 const S=W/1536;
 if(grid.checked&&!geography.mapId(mode)){tc.lineWidth=.65*S;tc.strokeStyle='#58778765';for(let la=-60;la<=60;la+=30){path(tc,[[-180,la],[180,la]]);tc.stroke()}for(let lo=-150;lo<180;lo+=30){path(tc,[[lo,-90],[lo,90]]);tc.stroke()}}
 // Borders of all actual continents and islands. The texture adheres to geographic coordinates.

 if(mode==='tectonics'){
  for(const f of tect){
   const cat=f.properties.category;
   if(cat!=='stable_massif'&&cat!=='lowland')continue;
   tc.fillStyle=C[cat==='stable_massif'?'stable':'low'];
   path(tc,f.geometry.coordinates[0],true);tc.fill();
  }
 }

 raw=tc.getImageData(0,0,W,H).data;
 physicalField=geography.mapId(mode)?AtlasGeography.field(raw,W,H,{continuous:relief}):null;
 if(renderTex&&!physicalField)renderTex();
 const routes={land:['trunkRoad','regionalRoad','localRoad','ruralRoad'],air:['airRoad'],sea:['seaRoad'],ice:['iceRoad']};
 const items=(optical&&atmosphere.enabled()&&mode!=='space'&&mode!=='night'?[...legends[mode],['cloud','Облака']]:legends[mode]).filter(([key])=>(key!=='cloud'||atmosphere.enabled())&&!(overview&&(key==='seasonal'||key==='seaSeason'))&&
  (key!=='selectedRoad'||selectedSettlement?.city)&&
  (!transport||transportMode.value==='all'||['land','sea','north','small','selectedRoad'].includes(key)||routes[transportMode.value].includes(key)));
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
  unit.textContent=pop?'Плотность · жителей на км² ячейки':'Высота / глубина · опорные значения, м';
  legend.prepend(unit);
 }
 const rate=(100*(overview&&!optical?potentialWeight:openWeight)/oceanWeight);
 const {cities=0,rural=0,roads=0,air=0,sea=0,ice=0,seaBySeason={}}=settlement?.counts??{};
 const modernStats={
  cities:fmt(cities+rural)+' поселений · '+fmt(cities)+' городов · '+fmt(rural)+' посёлков и деревень',
  transport:({
   all:fmt(roads)+' межгородских связей · '+fmt(rural)+' поселений с сельскими подъездами',
   land:fmt(roads)+' межгородских связей · '+fmt(rural)+' поселений с сельскими подъездами',
   air:fmt(air)+' воздушных связей-кандидатов',
   sea:(overview?fmt(sea)+' сезонных записей одного межматерикового направления':
    seaBySeason[phase]?fmt(seaBySeason[phase])+' морская связь в выбранном сезоне':'В выбранном сезоне морских связей-кандидатов нет'),
   ice:fmt(ice)+' ледовых осей потребности'
  })[transportMode.value],
  population:pop?fmt(settlement.populationTotals[densityMode.value])+' жителей · плотность в жителях на км²':'',
  day:'Дневная поверхность · '+fmt(cities+rural)+' поселений и наземная сеть',
  night:'Ночная поверхность · огни '+fmt(cities+rural)+' поселений'
 };
 const modernNotes={
  cities:'Нажмите на точку или введите код поселения. Точки внутри одной ячейки могут сливаться при общем обзоре.',
  transport:'Подъезды показаны по ячейкам модели. Нажмите на карту или введите код посёлка или деревни, чтобы выделить подъезд к городу. Межматериковые кандидаты: '+air+' воздушных, '+sea+' сезонных морских и '+ice+' ледовых осей потребности.',
  population:'Плотность рассчитана по полной площади ячейки, включая воду в береговых ячейках.',
  day:'Ширина дорог и размеры поселений увеличены для читаемости.',
  night:'Условный ночной вид всей поверхности. Яркость и размеры огней подобраны для читаемости.'
 };
 $('stats').textContent=hist?historyStats[mode]:region?regionalStats[mode]:hydro?(overview?'Годовая область возможного открытия моря: ':'Открытая морская вода: ')+(100*hydroStatus.open/hydroStatus.sea).toFixed(1).replace('.',',')+'% · наземный ледник '+(100*hydroStatus.glacier/hydroStatus.land).toFixed(1).replace('.',',')+'% суши':detail?modernStats[mode]:mode==='climate'?'4 широтных пояса суши · условная климатическая схема':mode==='heat'?fields.filter(f=>f.properties.kind==='oasis').length+' кандидатов естественных оазисов · '+fields.length+' тепловых районов':relief?'Черновой диапазон: '+(getNatural().range[0]/1000).toFixed(2).replace('.',',')+'…+'+(getNatural().range[1]/1000).toFixed(2).replace('.',',')+' км':optical?(mode==='space'?'Орбитальный вид · облака и атмосферная дымка':'Поверхность · без облаков и атмосферы')+(overview?' · лето на севере':''):seasonal?(overview?'Возможное сезонное открытие: ':'Условная открытая вода: ')+rate.toFixed(1).replace('.',',')+'% площади океана':mode==='tectonics'?'6 основных тектонических поясов · 4 рабочие макроплиты':mode==='cover'?'Потенциальный покров · '+(overview?'лето на севере':season.options[season.selectedIndex].text):'8 основных материков · 40% суши / 60% океана';
 $('note').textContent=hist?historyNotes[mode]:region?regionalNotes[mode]:hydro?((getWorld().counts.rivers+' речных систем, '+getWorld().counts.tributaries+' притоков и '+getWorld().counts.lakes+' кандидатов озёрных бассейнов. Лёд рек обозначает замерзающую поверхность, а не прекращение стока. ')+(overview?'Годовой ареал возможного открытия, не один момент.':'Сезоны указаны для северного полушария.')):detail?modernNotes[mode]:mode==='climate'?'Пояса заданы широтой в обоих полушариях. Подробности местного увлажнения показаны на карте осадков.':mode==='heat'?'Зелёный фон показывает приближённую окрестность естественного оазиса на модели поверхности. Нажмите на ромб или квадрат, чтобы открыть карточку.':relief?'Цвета — высоты и глубины. Шесть редких вершин >8,85 км в поясах A, B и D; абсолютные отметки предварительные. Нажмите на маркер.':optical?'Незамерзающие оазисы видны как контрастные тёмно-зеленовато-пурпурные участки. В облачном режиме часть может быть скрыта.':seasonal?(overview?'Показан объединённый годовой ареал возможного открытия, а не одновременная свободная ото льда площадь.':'Приблизительная сезонная иллюстрация. Сезон обозначен для северного полушария; на юге он противоположный. Площади не утверждены.'):mode==='tectonics'?planet.tectonicLabel+' · '+planet.tectonics.summary+' Штриховые соединения условно замыкают четыре макроплиты; режимы и скорости этих участков неизвестны. F — внутриплитный рифт.':mode==='cover'?'Карта различает сезонный снег, ледники, модельную тундру и окрестности оазисов. Границы покрова предварительны.':'Материки 1–5 соединены постоянным морским льдом, но лёд не считается сушей.';
 if($('downloadTexture'))$('downloadTexture').hidden=false;if(selectedSettlement&&canSelectSettlement(mode))showSettlement(selectedSettlement);else $('selection').hidden=true;
 requestDraw()
}
let gl=null;
try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true})}catch{}
let program,tex,uni={};
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function initGL(){
 const vs=shader(gl.VERTEX_SHADER,'attribute vec2 pos; void main(){gl_Position=vec4(pos,0.0,1.0);}');
 const fs=shader(gl.FRAGMENT_SHADER,`precision highp float;
 uniform vec2 size; uniform float radius; uniform float yaw; uniform float pitch; uniform sampler2D atlas; uniform float optical; uniform float atmosphere; uniform float night;
 const float PI=3.14159265359;
 void main(){vec2 p=(gl_FragCoord.xy-size/2.0)/radius;float r=dot(p,p);float rr=sqrt(r);if(r>1.0){float a=atmosphere*0.62*exp(-max(0.0,rr-1.0)*88.0)*(1.0-smoothstep(1.007,1.045,rr));gl_FragColor=vec4(0.40,0.70,0.92,a);return;}float z=sqrt(max(0.0,1.0-r));
 float s=sin(pitch),c=cos(pitch);float lat=asin(clamp(p.y*c+z*s,-1.0,1.0));float lon=yaw+atan(p.x,z*c-p.y*s);vec2 uv=vec2(fract(lon/(2.0*PI)+0.5),0.5-lat/PI);
 vec3 col=texture2D(atlas,uv).rgb;float sun=max(0.0,dot(vec3(p,z),normalize(vec3(-0.48,0.38,0.83))));float diffuse=mix(mix(1.0,0.32+0.68*sun,optical),1.0,night);
 float rim=pow(1.0-z,2.6);col=col*diffuse;col=mix(col,vec3(0.38,0.64,0.84)*(0.62+0.38*sun),atmosphere*(0.06+0.61*rim));float edge=clamp((1.0-rr)*radius,0.0,1.0);float alpha=mix(edge,max(0.62,edge),atmosphere);gl_FragColor=vec4(col,alpha);}`);
 program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 for(const n of ['size','radius','yaw','pitch','atlas','optical','atmosphere','night'])uni[n]=gl.getUniformLocation(program,n);
 tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 renderTex=()=>{gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture)}
}
let cpuCanvas=null,ctxCPU=null;
if(gl){try{initGL()}catch(e){console.warn('Globe WebGL fallback',e);gl=null}}
if(!gl){cpuCanvas=document.createElement('canvas');cpuCanvas.id='globe';canvas.replaceWith(cpuCanvas);ctxCPU=cpuCanvas.getContext('2d')}
function size(){return stage.getBoundingClientRect()}
function radius(w,h){return Math.min(w,h)*.445*zoom}
function syncSize(c,w,h){if(c.width!==w)c.width=w;if(c.height!==h)c.height=h}
function drawCPU(cssW,cssH){const factor=Math.min(1,780/Math.max(cssW,cssH)),w=Math.max(1,Math.round(cssW*factor)),h=Math.max(1,Math.round(cssH*factor));syncSize(cpuCanvas,w,h);const img=ctxCPU.createImageData(w,h),buf=img.data,r=radius(w,h),cx=w/2,cy=h/2,s=Math.sin(pitch*RAD),c=Math.cos(pitch*RAD),optical=isOptical(layer.value),atm=atmosphere.enabled(),outer=atm?1.045:1;
 for(let j=Math.max(0,Math.floor(cy-r*outer));j<Math.min(h,Math.ceil(cy+r*outer));j++){const y=(cy-j-.5)/r,half=r*Math.sqrt(Math.max(0,outer*outer-y*y));for(let i=Math.max(0,Math.floor(cx-half));i<Math.min(w,Math.ceil(cx+half));i++){const x=(i+.5-cx)/r,rr=x*x+y*y,q=(j*w+i)*4;if(rr>1){if(atm){const a=Math.sqrt(rr)-1;buf[q]=102;buf[q+1]=178;buf[q+2]=235;buf[q+3]=Math.max(0,.62*Math.exp(-a*88)*(1-clamp((a-.007)/.038,0,1))*255)}continue}
 const z=Math.sqrt(1-rr),lat=Math.asin(clamp(y*c+z*s,-1,1)),lon=yaw+Math.atan2(x,z*c-y*s)/RAD,tx=Math.min(W-1,Math.floor((wrap(lon)+180)*W/360)),ty=clamp(Math.floor((.5-lat/PI)*H),0,H-1),k=(ty*W+tx)*4,sun=Math.max(0,-.48*x+.38*y+.83*z),light=layer.value==='night'?1:optical?.32+.68*sun:1,rim=Math.pow(1-z,2.6),haze=atm?.06+.61*rim:0;
 buf[q]=raw[k]*light*(1-haze)+(atm?97*(.62+.38*sun)*haze:0);buf[q+1]=raw[k+1]*light*(1-haze)+(atm?163*(.62+.38*sun)*haze:0);buf[q+2]=raw[k+2]*light*(1-haze)+(atm?214*(.62+.38*sun)*haze:0);buf[q+3]=(atm?Math.max(.62,clamp((1-Math.sqrt(rr))*r,0,1)):clamp((1-Math.sqrt(rr))*r,0,1))*255}}
 ctxCPU.putImageData(img,0,0)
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
function naturalVectors(ctx,view,mode,ratio,scale=1){
 const optical=isOptical(mode);
 const line=(points,color,width,dash=[],closed=false)=>AtlasGeography.stroke(ctx,points,view,
  {color,width:width*scale,dash:dash.map(d=>d*scale),closed},ratio);
 ctx.save();
 ctx.lineJoin='round';ctx.lineCap='round';
 if(!optical&&mode!=='population'){
  ctx.strokeStyle=mode==='relief'?'#9ab9bb':'#647987';ctx.lineWidth=.9*scale;
  ctx.stroke(geography.shore(view,ratio));
 }
 if(grid.checked&&geography.mapId(mode)){
  for(let la=-60;la<=60;la+=30){
   const points=Array.from({length:13},(_,i)=>[-180+i*30,la]);
   line(points,'#58778765',.65);
  }
  for(let lo=-150;lo<180;lo+=30)line([[lo,-90],[lo,90]],'#58778765',.65);
 }
 if(mode==='hydrology')getWorld().water(ctx,season.value,mode,{line,lake(points,color){
  ctx.fillStyle=color;
  ctx.fill(AtlasGeography.polygonFill([points],view,ratio));
  line(points,'#36566c',.7,[],true);
 }});
 if(mode==='tectonics'){
  const activity={convergence:'converge',ocean_rift:'rift',continental_rift:'riftLand',transform:'transform'};
  for(const f of tect){
   const cat=f.properties.category,points=f.geometry.coordinates;
   if(cat==='stable_massif'||cat==='lowland')line(points[0],'#526f60',.9,[],true);
   if(cat==='mountain_belt'||cat==='old_mountain_belt'){line(points,C.mount,5);line(points,'#f1d9b7',1.1);}
   if(activity[cat]){line(points,'#233b4d',5);line(points,C[activity[cat]],2.8,cat==='transform'?[7,4]:[]);}
   if(cat==='plate_extension'){line(points,'#27374a',3.5);line(points,C.plate,1.8,[6,4]);}
   if(cat==='volcanic_arc')line(points,C.arc,2.8,[1,4]);
  }
 }
 ctx.restore();
}
function draw(){pending=false;if(!raw)return;const rect=size(),w=rect.width,h=rect.height;if(w<2||h<2)return;const dpr=Math.min(devicePixelRatio||1,1.7);
 canvas.style.visibility=physicalField?'hidden':'';
 if(cpuCanvas)cpuCanvas.style.visibility=canvas.style.visibility;
 if(!physicalField&&gl){const pw=Math.round(w*dpr),ph=Math.round(h*dpr);syncSize(canvas,pw,ph);gl.viewport(0,0,pw,ph);gl.useProgram(program);gl.uniform2f(uni.size,pw,ph);gl.uniform1f(uni.radius,radius(w,h)*dpr);gl.uniform1f(uni.yaw,yaw*RAD);gl.uniform1f(uni.pitch,pitch*RAD);gl.uniform1i(uni.atlas,0);gl.uniform1f(uni.optical,isOptical(layer.value)?1:0);gl.uniform1f(uni.atmosphere,atmosphere.enabled()?1:0);gl.uniform1f(uni.night,layer.value==='night'?1:0);gl.drawArrays(gl.TRIANGLES,0,6)}
 else if(!physicalField)drawCPU(w,h);
 syncSize(overlay,Math.round(w*dpr),Math.round(h*dpr));ctxO.resetTransform();ctxO.clearRect(0,0,overlay.width,overlay.height);ctxO.setTransform(dpr,0,0,dpr,0,0);

 visibleMarkers=[];
 const mode=layer.value;
 const view=AtlasGeography.globe(w/2,h/2,radius(w,h),yaw,pitch);
 if(physicalField){
  // The vector canvas is also the destination for the physical field.
  AtlasGeography.raster(ctxO,overlay.width,overlay.height,dpr,view,physicalField);
  if(atmosphere.enabled())AtlasGeography.air(ctxO,view);
 }
 naturalVectors(ctxO,view,mode,dpr);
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
  ctxO.beginPath();
  let visible=false;
  for(const [lon,lat] of settlement.accessRoute(selectedSettlement)){
   const q=project(lon,lat,w,h);
   if(q.z<=0){visible=false;continue}
   if(visible)ctxO.lineTo(q.x,q.y);else ctxO.moveTo(q.x,q.y);
   visible=true;
  }
  ctxO.lineJoin='round';ctxO.lineCap='round';
  ctxO.lineWidth=5;ctxO.strokeStyle='#253646';ctxO.stroke();
  ctxO.lineWidth=2.5;ctxO.strokeStyle=C.selectedRoad;ctxO.stroke();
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
 $('coords').textContent='Центр: '+formatted(pitch,'с.ш.','ю.ш.')+' · '+formatted(yaw,'в.д.','з.д.');
}
function requestDraw(){if(!pending){pending=true;requestAnimationFrame(draw)}}
function setZoom(z){zoom=clamp(z,.65,canSelectSettlement(layer.value)?12:W>1536?4.0:2.4);requestDraw()}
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
 const [tx,ty]=xy(lon,lat);
 if(!isLand[Math.min(H-1,Math.floor(ty))*W+Math.floor(tx)])return;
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
overlay.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),before=pointers.size===2?gap():0;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:old.sx,sy:old.sy});if(pointers.size===2&&before>0){setZoom(zoom*gap()/before);return}if(pointers.size!==1)return;const b=size(),r=radius(b.width,b.height);yaw=wrap(yaw-(e.clientX-old.x)*55/r);pitch=clamp(pitch+(e.clientY-old.y)*55/r,-89,89);requestDraw()});
function release(e){pointers.delete(e.pointerId)}overlay.addEventListener('pointerup',e=>{const p=pointers.get(e.pointerId);if(p&&pointers.size===1&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<5)selectMarker(e);release(e)});overlay.addEventListener('pointercancel',release);overlay.addEventListener('lostpointercapture',release);
overlay.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0015))},{passive:false});
overlay.addEventListener('keydown',e=>{let handled=true;switch(e.key){case 'ArrowLeft':yaw=wrap(yaw-10);break;case 'ArrowRight':yaw=wrap(yaw+10);break;case 'ArrowUp':pitch=clamp(pitch+10,-89,89);break;case 'ArrowDown':pitch=clamp(pitch-10,-89,89);break;case '+':case '=':setZoom(zoom*1.18);break;case '-':setZoom(zoom/1.18);break;case 'Home':reset();break;default:handled=false}if(handled){e.preventDefault();requestDraw()}});
$('zoomIn').onclick=()=>setZoom(zoom*1.2);$('zoomOut').onclick=()=>setZoom(zoom/1.2);$('reset').onclick=reset;
$('fullscreen').onclick=()=>{if(document.fullscreenElement){document.exitFullscreen();return}const a=document.querySelector('.atlas');if(a.requestFullscreen)a.requestFullscreen().catch(()=>{});else window.open(location.href,'_blank','noopener')};
layer.addEventListener('change',()=>{const optical=isOptical(layer.value),was=isOptical(prevMode);if(optical&&!was){mapGrid=grid.checked;grid.checked=false;}else if(!optical&&was)grid.checked=mapGrid;prevMode=layer.value;selectedSettlement=null;setZoom(zoom);textureFor()});
for(const el of [season,grid,transportMode,densityMode])el.addEventListener('change',textureFor);if($('oasisMarks'))$('oasisMarks').addEventListener('change',requestDraw);
if($('resolution')){ $('resolution').value=W>1536?'high':'standard';$('resolution').addEventListener('change',()=>{const u=new URL(location.href);u.searchParams.set('view',layer.value);u.searchParams.set('season',season.value);if($('resolution').value==='high')u.searchParams.set('resolution','high');else u.searchParams.delete('resolution');location.href=u.toString()});}
$('downloadTexture').onclick=()=>{
 const mode=layer.value;
 const phase=season.value;
 const variation=mode==='population'?densityMode.value:mode==='transport'?transportMode.value+'-'+phase:
  isHistorical(mode)?'working':isRegional(mode)||season.disabled?'annual':phase==='overview'&&isOptical(mode)?'summer':phase;
 const out=surface(),ctx=out.getContext('2d'),scale=W/1536;
 ctx.drawImage(texture,0,0);
 naturalVectors(ctx,AtlasGeography.flat(0,0,W,H),mode,scale,scale);
 for(const f of markersFor(mode)){
  const [x,y]=xy(...f.geometry.coordinates),p=f.properties;
  if(isHistorical(mode))drawHistoryMarker(ctx,x,y,p,scale);
  else drawMapMarker(ctx,x,y,f,scale);
 }
 if(mode==='geography'){
  ctx.font='bold '+(12*scale)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<landLabels.length;i++){
   const [x,y]=xy(...landLabels[i]);ctx.beginPath();ctx.arc(x,y,9*scale,0,TAU);
   ctx.fillStyle=C.continentLabel;ctx.fill();ctx.fillStyle='#233747';ctx.fillText(String(i+1),x,y);
  }
 }
 out.toBlob(blob=>{
  if(!blob)return;
  const u=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=u;a.download='borea-'+mode+'-'+variation+'.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(u),2000);
 },'image/png');
};
if('ResizeObserver'in window)new ResizeObserver(requestDraw).observe(stage);else addEventListener('resize',requestDraw);
textureFor();
})();
