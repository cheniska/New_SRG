__SCALES__
async function openAtlas(){
 const embedded=__MODEL__;
 const modelUrl=document.querySelector('[data-model]').dataset.model;
 async function readModel(){
  const response=await fetch(modelUrl);
  if(!response.ok||!response.body)throw Error('Atlas model HTTP '+response.status);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
 }
const D=embedded??await readModel(), $=s=>document.getElementById(s),{R,w,sites,edges,regions}=D,h=w/2,unit=Math.PI*R/h,pi=Math.PI,rad=pi/h;
const degrees=180/pi, stepDeg=360/w;
const ang=(x,y)=>[(x+.5)*stepDeg-180,90-(y+.5)*stepDeg];
const groups=['Физическая география','Климат и гидрография','Ресурсы и хозяйство','Расселение','Транспорт','История и регионы','Оптические виды'];
const regionColors='57b4a1 d99c66 849ccc bf829b 9fbc67 d9c26e ee784a b18cda f2b872';
const terrain='17283d 7096a5 748f69 ccbc96 f4e7ce 946f58', grade='273342 526486 3a9c9b 8bcc8c f5da84',heat='243361 4b92be 9cd5d5 f5df9e eb904d b64331',city='d2e7dc 66d8cf ffc075 ff795d',tr='ffc16c 89d2da f58e65';
const layers={
G01:[0,'Три зоны','Положение относительно Кхелена. Граница обитаемости проходит по выходам воды.',terrain,'Ночная сторона|Мёрзлая кромка|Терминатор|Дневная пустыня|Соляные поля|Скалы'],
G02:[0,'Высота поверхности','Метры от условного нуля. Отмывка показывает склоны. Океанов нет.','314861 528881 98ae7b e0c18c b28160 f4eee2','ниже 0|0–500|500–1 000|1 000–1 800|1 800–2 800|от 2 800'],
G03:[0,'Древние структуры','Остаточные швы разделяют древние массивы. У их подножий возможна разгрузка подземных вод.','2a4053 64798b b39274 f6bf74','Впадины|Платформы|Высокие массивы|Полосы разломов'],
C01:[1,'Температура','Сценарий в °C по расстоянию от Терминатора и высоте. Классических сезонов нет.',heat,'ниже −60|−60…−20|−20…20|20…35|35…45|от 45'],
C02:[1,'Конденсация','Индекс 0–1. Осаждение влаги из переносимого воздуха с поправкой на рельеф. Миллиметры осадков не установлены.',grade],
C03:[1,'Покров и освоение','Водосбор растёт у жил. Низкий кустарник закрепляет межоазисные участки. При увеличении видна застройка.','263951 8baeba b88567 f2e0bd c4ab66 87965c 317757','Мёрзлый грунт|Иней|Скалы|Соль|Лишайник|Салхибут|Усцуглуур'],
W01:[1,'Сток в оазисах','В пределах ±354 км оттенки разделяют местные водосборы. Короткие линии показывают возможный сток после конденсации.','547185 65e9ff 123555','Бассейны по рельефу|Временные русла|Вне расчёта'],
W02:[1,'Замкнутые чаши','Понижения с притоком у выходов жил. Точки обозначают возможные зеркала воды размером меньше ячейки. Морей и постоянных больших рек нет.','233747 956d52 61e3ef','Сухой грунт|Солончак|Влажная чаша'],
W03:[1,'Водоносные жилы','Относительная доступность воды у поверхности. Насыщение зависит от древних швов, высоты и конденсации. Вне полосы нужны скважины или подвоз.',grade],
E01:[2,'Ресурсы','Прогноз тяжёлых и редких элементов в светлых полях. Ветер даёт энергию поясу.','283846 79bdba c5b99d f9a349 ed613e','Прочая поверхность|Ветроэнергетика|Соль|Рудные поля|Высокий потенциал'],
E02:[2,'Пищевые культуры','Пригодность для оазисного земледелия с учётом жары, высоты и доступной влаги.',grade],
E03:[2,'Хозяйственные узлы','Специализация центров. Добыча зависит от кланов, орбитальная промышленность сосредоточена в анклавах.','8edd7e 78c6f5 c098ff ff9168 ffe498','Пища и волокно|Ветер и вода|Промышленность|Добыча|Обмен'],
S01:[3,'Поселения','Без двойного учёта. На обзоре крупные ядра, при приближении весь реестр. Для кланов показаны точки обслуживания.',city,'До 10 тыс.|10–100 тыс.|100 тыс. – 1 млн|От 1 млн'],
S02:[3,'Плотность','Жителей на км². Между центрами ячеек 0,9375° × 0,9375° показана интерполяция. Итоги по исходной переписи, включая кланы.','172734 305579 378e96 8ecb83 f5d37f ef7953','0|до 1|1–10|10–50|50–150|от 150'],
T01:[4,'Магистрали','Кольцо связывает оазисные центры. Подходы к анклавам и условные караванные коридоры продолжают сеть в пустыню.',tr,'Основная дорога|Узел|Караванный путь'],
T02:[4,'Местный доступ','Выберите поселение, чтобы увидеть его опорный центр и длину подъезда. У кланов это переход к сборному пункту.',tr,'Магистраль|Местный путь|Караванный путь'],
T03:[4,'Подвоз при буре','', 'ffb75a 85f1c1 ff7553','Подвоз|Источник|Получатель'],
H01:[5,'Первые очаги','Около 9 тыс. до н. э. появились оазисные культуры. Около 5 тыс. до н. э. часть родов ушла в пустыню. Точки и направления гипотетичны.','ffdf8a e38658','Очаг оседлости|Выход родов'],
H02:[5,'Области 3290 года','Шесть секторов кольца и два анклава. Кланы показаны узлами без сплошных владений. Границы условны.',regionColors,regions.map(s=>s[0]+' · '+s[1]+' млн').join('|')],
V01:[6,'Под атмосферой','Пыль и облачные полосы над постоянной границей света. Освещение следует положению Кхелена.'],
V02:[6,'Открытая поверхность','Тот же ракурс без рассеяния. Скользящий свет подчёркивает останцы и склоны.'],
V03:[6,'Дневная сторона','Светлые соляные равнины, тёмные массивы и застройка. Приблизьте дневные анклавы.', '79543f b4c2c4','Трассы|Застройка'],
V04:[6,'Ночная кромка','Кхелен остаётся на месте. Вид с тёмной стороны на огни сумеречного пояса. В глубине ночи постоянных городов нет.','ffd89c d39150','Города|Свет магистралей'],
Z01:[1,'Цепи оазисов','Выходы воды и цепочки населённых мест. Разрывы земледельческой полосы преодолевают по дорогам.', '334355 4ea28a bbe99d ffc16c','Сухая седловина|Жила|Продуктивный оазис|Связь'],
Z02:[4,'Переходы в пустыню','Караванные коридоры через соляные поля. Риск встреч с говьаварга показан по среде обитания.','273949 b88a65 b64b43 f58e65','Обычный фон|Жара|Поля повышенного риска|Переход']
};
const packRGB=([r,g,b])=>Math.round(r)*65536+Math.round(g)*256+Math.round(b);
const altLUT=Array.from({length:7001},(_,i)=>packRGB(AtlasScales.heightColor(i-1200)));
const tempLUT=Array.from({length:1601},(_,i)=>packRGB(AtlasScales.temperature.color(i/10-90)));
for(let [k,leg] of [['S02',AtlasScales.density.legend],['G02',[...AtlasScales.depth.legend.slice(1,6).reverse().map(([c,t])=>[c,'−'+t]),...AtlasScales.elevation.legend.slice(0,7)]],['C01',AtlasScales.temperature.legend]]){
 layers[k][3]=leg.map(a=>a[0].slice(1)).join(' ');layers[k][4]=leg.map(a=>a[1].replace('<','&lt;')).join('|')
}
// Display interpolation only. Population budgets use the original spherical cells.
function densityAt(u,v){
 const x=u/8-.5,y=clamp(v/8-.5,0,D.den.length-1),a=Math.floor(x),b=Math.floor(y);
 const row=r=>r[mod(a,r.length)]*(1-x+a)+r[(a+1)%r.length]*(x-a);
 return row(D.den[b])*(1-y+b)+row(D.den[b+1]||D.den[b])*(y-b)
}
function sample(a,u,v,k){
 let xx=u-.5,yy=clamp(v-.5,0,h-1),x=Math.floor(xx),y=Math.floor(yy),fx=xx-x,fy=yy-y;
 if(x<0)x+=w;
 let i=(y*w+x)*4+k,j=i+(x==w-1?4-4*w:4),delta=y==h-1?0:4*w;
 return (a[i]*(1-fx)+a[j]*fx)*(1-fy)+(a[i+delta]*(1-fx)+a[j+delta]*fx)*fy
}
const [to,from,,km]=D.supply,fmt=n=>n.toLocaleString('ru-RU'),need=sites[to][2]*.7/1000;
const disruption='№'+from+' → №'+to+' · '+km+' км. При 0,7 кг сухого пайка на жителя в сутки нужно '+need.toFixed(2)+' т/сут. Буря сокращает подвоз вдвое на 7 суток. Из запаса на 5 суток уйдёт '+(3.5*need).toFixed(2)+' т, останется на 1,5 суток. Второго подъезда нет.';
layers.T03[2]=disruption;
layers.V01.push('c1e0f6 e0bf99','Рассеяние у края|Пылевые полосы');
layers.V02.push('e8dfca 68432e','Соль|Каменные массивы');
layers.C03[3]+=' 775644 b5b6ae';layers.C03[4]+='|Дороги|Застройка';
const extras={Z01:'Цепи оазисов',Z02:'Переходы в пустыню'};
const keys=Object.keys({...commonMaps,...extras}),canvas=$('globe'),sel=$('layer');
for(const [el,maps] of [[sel,commonMaps],[$('extra'),extras]]){
 el.append(new Option('Выберите карту','',true,true));el.options[0].disabled=true;
 for(const [code,label] of Object.entries(maps)){
  if(!layers[code])throw Error(code);
  el.append(new Option(code+' · '+label,code))
 }
}
function symbol(k,i){
 if(['S01','E03'].includes(k)||k=='W02'&&i==2||k=='H02'&&i==8||k=='T03'&&i)return 'dot';
 if(k=='H01')return i?'dash':'dot';
 if(k=='T01'&&i==1)return 'dot';
 if(k=='V04')return i?'line':'dot';
 if(k=='V03'||k=='C03'&&i>=7)return i==0||i==7?'line':'area';
 if(k=='Z02'&&i==3||['T01','T02'].includes(k)&&i==2)return 'dash';
 return k[0]=='T'||k=='W01'&&i==1||k=='Z01'&&i==3?'line':'area'
}
let returnView=null;
let id='V01',flat=false,zoom=1,lon=0,lat=0,air=true,roads=false,selected=-1,ready=false,base,water,drain,fog,drag,frame;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),mod=(x,n)=>(x%n+n)%n,colors=s=>s.split(' ').map(c=>parseInt(c,16)),decode=async s=>{let img=new Image();img.src='data:image/png;base64,'+s;await img.decode();let c=document.createElement('canvas');c.width=img.width;c.height=img.height;let t=c.getContext('2d');t.drawImage(img,0,0);return t.getImageData(0,0,c.width,c.height).data};
const parent=new Map(edges.filter(e=>!e[2]).map(e=>[e[0],e])),ponds=[];
function region(X,Y){let d=(h/2-Y-.5)*unit;if(Math.abs(d)<310)return Math.floor(X/512);for(let k=0;k<2;k++)if(((X-[710,2210][k])/69)**2+((d-880)/455)**2<1)return k+6;return 8}
function temp(d,H){return (d>0?28+9*Math.min(1,d/300)+21*(1-Math.exp(-d/1800)):28-8*Math.min(1,-d/270)-92*clamp((-d-270)/1200))-Math.max(0,H-450)*.002}
function baseRadius(W,H,plane=flat){
 return plane?Math.min(W/(2*pi),H/pi):Math.min(W,H)*.419;
}
function geometry(W,H,all){
 const plane=all||flat, r=all?W/(2*pi):baseRadius(W,H,plane)*zoom;
 let view, copies;
 if(plane){
  const span=2*pi*r, left=W/2-r*(pi+(all?0:lon)), top=H/2-r*(pi/2-(all?0:lat));
  view=AtlasGeography.flat(left,top,span,span/2);
  if(!all){
   const lookup=view.lookup;
   view.lookup=(x,y,out)=>Math.abs(x-W/2)>=span/2?null:lookup(left+mod(x-left,span),y,out);
   copies=[-span,0,span].map(shift=>AtlasGeography.flat(left+shift,top,span,span/2));
  }
 }else view=AtlasGeography.globe(W/2,H/2,r,lon*degrees,lat*degrees);
 function project(x,y){
  const [px,py,depth]=view.project(...ang(x,y));
  if(depth<0)return null;
  return [plane&&!all?W/2+mod(px-W/2+pi*r,2*pi*r)-pi*r:px,py];
 }
 function reverse(x,y){
  const p=view.lookup(x,y);
  return p?[mod((p[0]+180)/stepDeg,w),clamp((90-p[1])/stepDeg,0,h-.001),p[2]]:null;
 }
 return {project,reverse,r,plane,view,copies:copies??[view]};
}

const paths=edges.map(([a,b,,,mid])=>{
 const points=[sites[a].slice(0,2),...mid,sites[b].slice(0,2)];
 const path=[ang(...points[0])];
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i-1],[u,v]=points[i],dx=mod(u-x+w/2,w)-w/2,dy=v-y;
  for(let n=1;n<5;n++){
   const f=n/5,bend=.043*Math.sin(pi*f)*Math.cos(x*.85+y);
   path.push(ang(x+dx*f+dy*bend,y+dy*f-dx*bend));
  }
  path.push(ang(u,v));
 }
 return path;
});

// Fixed world coordinates, independent of the camera, tiles and output size.
// Each octave wraps at ±180°. Its analytic derivative supplies hill shading.
function hash(x,y){
 let a=Math.imul(x,0x1f123bb5)^Math.imul(y,0x5f356495)^3290;
 a=Math.imul(a^(a>>>16),0x7feb352d);
 a=Math.imul(a^(a>>>15),0x846ca68b);
 return ((a^(a>>>16))>>>0)/2147483648-1
}
function field(u,v,n,derivative=false){
 const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
 const ix=mod(i,n*w),next=(ix+1)%(n*w);
 const p=hash(ix,j),q=hash(next,j),s=hash(ix,j+1),t=hash(next,j+1);
 const fx=a*a*(3-2*a),fy=b*b*(3-2*b),cross=p-q-s+t;
 if(derivative)return .62*6*a*(1-a)*(q-p+fy*cross)+.78*6*b*(1-b)*(s-p+fx*cross);
 return p+fx*(q-p)+fy*(s-p)+fx*fy*cross
}
function microSlope(u,v,pp){
 // Domain warping breaks up the grid. Suppress unresolved frequencies.
 const latitude=Math.sin(v*rad);
 if(pp*latitude<1)return 0;
 const x=u+.21*field(u,v,1),y=v+.19*field(u+17,v,1);
 let sum=0;
 for(let n=1,weight=.16;n<=16&&pp*latitude>n;n*=2,weight*=.78)
  sum+=weight*clamp(pp*latitude/n-1)*field(x+y*.25,y-x*.25,n,true);
 return sum*latitude
}
// Interpolate membership weights, never the numerical basin IDs.
// Feather the winning boundary over approximately one output pixel.
const basinColors=Array.from({length:251},(_,s)=>[(36+s%83),69+s%104,84+s%120]);
function basinColor(u,v,pp){
 const x=u-.5+.18*field(u,v,2),y=clamp(v-740.5+.18*field(u+23,v,2),0,55);
 const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
 const k=4*(j*w+mod(i,w)),l=k+4*(mod(i,w)==w-1?1-w:1),d=j==55?0:w*4;
 const A=drain[k],B=drain[l],C=drain[k+d],E=drain[l+d];
 const score=s=>(s===A?(1-a)*(1-b):0)+(s===B?a*(1-b):0)+(s===C?(1-a)*b:0)+(s===E?a*b:0);
 let winner=A,runner=A,high=score(A),low=0;
 for(const id of [B,C,E]){
  if(id===winner||id===runner)continue;
  const val=score(id);
  if(val>high){runner=winner;low=high;winner=id;high=val}
  else if(val>low){runner=id;low=val}
 }
 const f=.5*clamp(1-(high-low)*Math.max(3,pp)*.7);
 const c=basinColors[winner],e=basinColors[runner];
 return Math.round(c[0]+f*(e[0]-c[0]))*65536+Math.round(c[1]+f*(e[1]-c[1]))*256+Math.round(c[2]+f*(e[2]-c[2]))
}
// Preserve source, junction and outlet positions. Smooth only internal bends.
function riverPaths(){
 const down=new Map(D.channels),incoming=new Map();
 for(const [,b] of D.channels)incoming.set(b,(incoming.get(b)||0)+1);
 const result=[];
 for(const [a] of D.channels){
  if(incoming.get(a)===1)continue;
  let k=a,x=a%w,y=740+Math.floor(a/w);
  const pts=[[x,y]];
  while(down.has(k)){
   const next=down.get(k),dx=mod(next%w-k%w+w/2,w)-w/2,dy=Math.floor(next/w)-Math.floor(k/w);
   for(let j=1;j<=6;j++){
    const f=j/6,bend=.115*Math.sin(pi*f)*hash(k,3290)+.032*Math.sin(2*pi*f);
    pts.push([x+dx*f+dy*bend,y+dy*f-dx*bend])
   }
   x+=dx;y+=dy;k=next;
   if(incoming.get(k)!==1)break
  }
  // Smooth in unwrapped coordinates so a crossing of ±180° stays local.
  let curve=pts;
  for(let pass=0;pass<4;pass++){
   curve=curve.map(([x,y],i)=>i===0||i===curve.length-1?[x,y]:[
    (2*x+curve[i-1][0]+curve[i+1][0])/4,
    (2*y+curve[i-1][1]+curve[i+1][1])/4
   ])
  }
  result.push(curve.map(([x,y])=>ang(mod(x,w),y)));
 }
 return result
}
const rivers=riverPaths();
let ratio=1;

function draw(c=canvas,all=false,fast=false){
 if(!ready)return;
 const dpr=all?1:ratio,W=c.width/dpr,H=c.height/dpr,t=c.getContext('2d');
 const {project:P,r,plane,view,copies}=geometry(W,H,all),m=r*rad,pp=m*dpr;
 const scale=all?W/3072:1,op=id[0]==='V',night=id==='V04',infra=night||id==='V03',detail=m>1.8&&!all;
 const withRelief=!fast&&pp>1&&(op||['G01','G02','G03','C03','W01','W02'].includes(id));
 const pal=colors(layers[id][3]||terrain);
 function pixel(lambda,phi,pix,off,z){
 let red,green,blue;
 const u=mod((lambda+180)/stepDeg,w),v=clamp((90-phi)/stepDeg,0,h-.001);
 let X=u|0,Y=v|0,B=sample(base,u,v,0),alt=B*28-1200,fault=sample(base,u,v,1),cloud=sample(base,u,v,2)/255,wet=sample(water,u,v,0)/255,salt=sample(water,u,v,1)/255,ore=sample(water,u,v,2)/255,d=(h/2-v)*unit,ad=Math.abs(d),T=temp(d,alt),dr=((Y-740)*w+X)*4,food=wet*clamp(1.07-Math.abs(d-35)/430-Math.max(alt,0)/5400),den=id=='S02'?densityAt(u,v):0,j=0,p;
 let dx=sample(base,(u+1)%w,v,0)-B,dy=sample(base,u,v+1,0)-B;
 let shade=clamp(.98+(dy*.65+dx*.38)*.022,.52,1.33);
 if(withRelief){
  const slope=microSlope(u,v,pp);
  shade*=clamp(1+slope*(.61+fault/340+Math.min(.4,Math.abs(dx+dy)*.03))*(1-.38*salt),.48,1.58)
 }
 switch(id){
 case 'G01':j=d< -850?0:d< -300?1:d<300?2:alt>2100?5:salt>.51?4:3;break;
 case 'G02':p=altLUT[clamp(Math.round(alt+1200),0,7000)];break;
 case 'G03':j=fault>190?3:alt<320?0:alt<1400?1:2;break;
 case 'C01':p=tempLUT[clamp(Math.round(T*10+900),0,1600)];shade=1;break;
 case 'C02':j=Math.min(4,Math.floor(5*sample(fog,u,v,0)/255));break;
 case 'C03':j=d< -300?(alt>1000||cloud>.57?1:0):d>550?(salt>.45?3:2):d>260?4:wet>.5?6:5;break;
 case 'W01':shade=1+.38*(shade-1);if(dr>=0&&dr<drain.length){p=basinColor(u,v,pp)}else j=2;break;
 case 'W02':shade=1+.55*(shade-1);j=salt>.52?1:0;break;
 case 'W03':case 'E02':j=Math.min(4,Math.floor(5*(id=='W03'?wet:food)));break;
 case 'E01':j=ore>.58?4:ore>.31?3:salt>.37?2:ad<310?1:0;break;
 case 'S02':j=AtlasScales.density.index(den);shade=1;break;
 case 'H02':j=region(u,v-.5);if(j==8)p=0x20323f;break;
 case 'Z01':j=food>.45?2:wet>.25?1:0;break;
 case 'Z02':j=ore>.3?2:d>900?1:0;break;
 default:p=ad<310?0x365353:d<0?0x152636:0x564738;
 }
 if(op){
 let lit=clamp(.38+.65*Math.sin(d/R)+.24*Math.tanh(d/460),.045,1),haze=air?clamp((cloud-.51)*2.1)*(.18+.64*Math.exp(-ad/1550)):0;
 let mineral=clamp(salt+.21-alt/5800),cool=clamp((210-d)/820),oasis=wet*.7;
 const fine=fast||pp<2?1:1+.068*field(u,v,2)*clamp(pp/2-1)*Math.sin(v*rad);
 let k=lit*shade*(.91+.16*cloud)*(night?.58:1)*fine;
 red=(131+119*mineral-69*cool-82*oasis)*k;green=(92+147*mineral+5*cool+12*oasis)*k;blue=(69+145*mineral+76*cool-26*oasis)*k;
 if(air){let rim=(1-z)**3;red+=(255*lit-red)*haze+rim*52;green+=(244*lit-green)*haze+rim*92;blue+=(236*lit-blue)*haze+rim*135}
 }else{
  const color=p??pal[j];
  red=(color>>16)*shade;green=(color>>8&255)*shade;blue=(color&255)*shade;
 }
 pix[off]=red;pix[off+1]=green;pix[off+2]=blue;
 }
 function overlay(t){
 if(op&&air&&!plane)AtlasGeography.air(t,view);
 function stroke(lines,color,width,dash=[]){
  for(const projection of copies)
   AtlasGeography.strokeBatch(t,lines,projection,{color,width,dash});
 }
 function line(points,color,width,dash=false){
  stroke([points.map(p=>ang(...p))],color,width,dash?[4*scale,5*scale]:[]);
 }
 t.save();t.lineCap='round';t.lineJoin='round';
 if(!plane){t.beginPath();t.arc(W/2,H/2,r,0,2*pi);t.clip();}
 else if(!all){t.beginPath();t.rect(W/2-pi*r,0,2*pi*r,H);t.clip();}
 function dot(pt,size,col){if(!pt)return;t.beginPath();t.arc(...pt,size,0,pi*2);t.fillStyle=col;t.fill()}
 if($('grid').checked){
  const step=r>5000?1:r>1400?5:15,grid=[];
  for(let l=-180;l<180;l+=step)grid.push([[l,-90],[l,90]]);
  for(let b=-90+step;b<90;b+=step)if(b)grid.push([[-180,b],[-90,b],[0,b],[90,b],[180,b]]);
  stroke(grid,'#ddf5ff52',.8*scale);
  stroke([[[-180,0],[-90,0],[0,0],[90,0],[180,0]]],'#fff4c890',scale);
 }
 if(id=='W01'||detail&&['H02','G01'].includes(id))stroke(rivers,'#69eaff',Math.max(.8,scale,Math.min(1.7,m*.09)));
 if(id=='W02'||detail&&['H02','G01'].includes(id))for(let pt of ponds)dot(P(...pt),Math.max(1,Math.min(3,m*.24)),'#61e3ef');
 if(id=='H01')D.history.forEach((k,i)=>{let [x,y]=sites[k];if(i%3==0)line([[x,y],[x+8,y-28],[x+38,y-65]],'#e38658',2,true);dot(P(x,y),3*scale,'#ffdf8a')});
 if(roads||infra||['C03','T01','T02','T03','Z01','Z02'].includes(id)){
  const batches=new Map(), storm=id==='T03'&&$('storm').checked;
  function addRoute(path,color,width,dash=false){
   const key=[color,width,dash].join('|');
   if(!batches.has(key))batches.set(key,{lines:[],color,width,dash});
   batches.get(key).lines.push(path);
  }
  edges.forEach(([a,b,kind],index)=>{
   let k=kind;
   const disrupted=id==='T03'&&a===to&&b===from,chosen=disrupted||a===selected&&k===0;
   if(id==='Z02'&&k!==2)return;
   if(!k&&!chosen&&id!=='T02'&&!roads&&!detail)return;
   if(id==='T03'&&!chosen&&!k)return;
   if(id==='T02'&&!k&&sites[a][3]===8)k=2;
   if((infra||id==='C03')&&(k===2||sites[a][3]===8))return;
   const color=chosen?(storm?'#ff7553':'#ffb75a'):night?k?'#f8ae6899':'#ffb97049':
    infra||id==='C03'?'#775644ac':id==='T03'?'#63747f77':k===1?'#ffc16c':k===2?'#f58e65':'#89d2daaa';
   const width=night?(k?.86:.5):chosen?3:k?1.35:.65;
   if(night&&k)addRoute(paths[index],'#ff942c28',3.3);
   addRoute(paths[index],color,width,k===2||disrupted&&storm);
  });
  const ordered=[...batches.values()].sort((a,b)=>
   +(b.color==='#ff942c28')-+(a.color==='#ff942c28')||a.width-b.width);
  for(const {lines,color,width,dash} of ordered)stroke(lines,color,width*scale,dash?[4*scale,5*scale]:[]);
 }
 for(let i=0;i<sites.length;i++){
 let [x,y,n,g,role,hub]=sites[i],cls=n<1e4?0:n<1e5?1:n<1e6?2:3,pt=P(x,y);
 if(id=='S01'&&$('tier').value!='all'&&cls!=+$('tier').value)continue;
 if(!pt||pt[0]<-100||pt[0]>W+100||pt[1]<-100||pt[1]>H+100)continue;
 if(infra||id=='C03'){
 let size=Math.max(clamp(Math.sqrt(n/1e6),.16,1.7)*scale,Math.sqrt(n/(g==8?8000:2450)/pi)*m/unit);
 if(night&&g==8)size*=.36;
 if(night&&size>.52){let glow=t.createRadialGradient(...pt,0,...pt,size*4.8);glow.addColorStop(0,'#ffbf6adc');glow.addColorStop(.33,'#f798374d');glow.addColorStop(1,'#ed6f1500');dot(pt,size*4.8,glow)}
 let fill=night?'#ffe6b0':'#b5b6ae';
 if(size>1.5){let v=P(...sites[hub].slice(0,2)),angle=hub==i||!v?i:Math.atan2(v[1]-pt[1],v[0]-pt[0]);t.save();t.translate(...pt);t.rotate(angle);for(let s=-2;s<=2;s++)dot([s*size*.51,Math.sin(i+s)*size*.23],size*(.7-.16*Math.abs(s)),fill);t.restore()}else dot(pt,size,fill)
 }else if(id=='T03'){if(i==to||i==from)dot(pt,5*scale,i==to?'#ff7553':'#85f1c1')}
 else if(id=='H02'&&g==8&&hub==i)dot(pt,2*scale,'#f2b872');
 else if(['S01','E03','T01','T02','Z01','Z02'].includes(id)){
 if(!(id=='S01'&&$('tier').value!='all')&&!detail&&!all&&cls<2&&hub!=i&&id!='T02')continue;
 if((id=='T01'||id=='E03'||id=='Z02')&&hub!=i)continue;
 let color=id=='S01'||id=='E03'?'#'+layers[id][3].split(' ')[id=='S01'?cls:role]:id=='Z01'?'#f6df98':'#89d2da';
 dot(pt,(.66+cls*.78)*scale,color)}
 }
 if(id=='T03'||id=='H02'||(detail&&['S01','T01','E03'].includes(id))){
 t.font='bold '+Math.max(11,11*scale)+'px system-ui';t.textAlign='center';t.lineWidth=3;t.strokeStyle='#0a1524';t.fillStyle='white';t.setLineDash([]);
 for(let k of id=='T03'?[from,to]:regions.map(a=>a[3])){
  const pos=P(...sites[k].slice(0,2));if(!pos)continue;
  const label=id=='H02'?regions[sites[k][3]][0]:'№'+k;
  if(id=='H02'&&W<1100&&!detail)continue;
  t.strokeText(label,pos[0],pos[1]-11);t.fillText(label,pos[0],pos[1]-11)
 }
}
if(selected>=0&&!all){let p=P(...sites[selected].slice(0,2));if(p){t.setLineDash([]);t.strokeStyle='white';t.lineWidth=1.5;t.beginPath();t.arc(...p,9,0,2*pi);t.stroke()}}
 t.restore();
 }
 t.save();
 AtlasGeography.renderFrame(t,view,{ratio:dpr,sample:pixel,preview:fast,overlay});
 // Keep the stage background in screenshots and exported viewpoints.
 t.globalCompositeOperation='destination-over';
 t.fillStyle='#070e16';t.fillRect(0,0,c.width,c.height);t.restore();
 if(!all)$('coords').textContent=(plane?'Развёртка':'Глобус')+'   ·   '+(R/(r*dpr)).toFixed(2)+' км/пикс   ·   '+(lon*180/pi).toFixed(1)+'°   ·   '+Math.round(lat*R)+' км';
}
let refine;
function request(fast=false){
 cancelAnimationFrame(frame);clearTimeout(refine);
 frame=requestAnimationFrame(()=>draw(canvas,false,fast));
 if(fast)refine=setTimeout(()=>request(),140)
}
function resize(){
 const W=canvas.clientWidth,H=canvas.clientHeight;
 if(!W||!H)return;
 // Limit transient ImageData memory on large fullscreen displays.
 ratio=Math.min(window.devicePixelRatio||1,Math.sqrt(10000000/(W*H)));
 const width=Math.round(W*ratio),height=Math.round(H*ratio);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 limit();request()
}
function limit(){lon=mod(lon+pi,2*pi)-pi;lat=clamp(lat,-pi/2,pi/2);zoom=Math.max(1,Math.min(zoom,AtlasGeography.zoomLimit(R,baseRadius(canvas.width/ratio,canvas.height/ratio),ratio,D.scale)))}
function go(x,y,k){lon=(x+.5)*rad-pi;lat=pi/2-(y+.5)*rad;zoom=k;limit();request()}
function show(i,move=false){
 let [x,y,n,g,role,hub]=sites[i],edge=parent.get(i);selected=i;
 $('selection').innerHTML='<b>№'+i+' · '+regions[g][0]+'</b><br>'+fmt(n)+' жителей · '+layers.E03[4].split('|')[role]+'<br>'+Math.round((h/2-y-.5)*unit)+' км от Терминатора<br>'+(edge?(g==8?'Переход':'Подъезд')+' к №'+hub+' · '+edge[3]+' км':'Опорный узел')+'<br>В области '+regions[g][1]+' млн · '+fmt(regions[g][2])+' точек';
 if(move)go(x,y,13);else request();
 try{history.replaceState(null,'','?view='+id+'&site='+i)}catch{}
}
function focus(){
 if(id=='T03'){let a=sites[to],b=sites[from];go((a[0]+b[0])/2,(a[1]+b[1])/2,Math.min(30,1.55*R/km));show(to);return}
 if(id=='Z02'){let [x,y]=sites[regions[8][3]];go(x,y,5);return}
 if(id=='V03'||id=='E01'){go(705,675,4);return}
 if(id=='V04'){go(780,800,6);return}
 go(783,768,9)
}
function choose(v,move=true){
 if(id!='T03'&&v=='T03')returnView=[lon,lat,zoom,flat];
 if(id=='T03'&&v!='T03'&&returnView){[lon,lat,zoom,flat]=returnView;returnView=null;move=false}
 id=v;sel.value=commonMaps[id]?id:'';$('extra').value=extras[id]?id:'';
 $('storm').hidden=id!='T03';$('tier').hidden=id!='S01';selected=-1;roads=false;air=id=='V01';$('selection').textContent='Коснитесь карты для проверки точки.';
 $('stormControl').hidden=id!='T03';if(id=='T03')supplyNote();
 let [group,name,desc,pal,labels]=layers[id];
 $('stats').textContent=id+' · '+name+' · '+(id=='H01'?'ранняя история':'3290');$('note').textContent=desc;$('legend').innerHTML=pal?(labels||'0–0,2|0,2–0,4|0,4–0,6|0,6–0,8|0,8–1').split('|').map((l,k)=>'<span class="key"><i class="swatch swatch-'+symbol(id,k)+'" style="--swatch:#'+pal.split(' ')[k]+'"></i>'+l+'</span>').join(''):'';
 $('air').hidden=group!=6;$('atmosphere').checked=air;$('roads').textContent='Связи';$('roads').hidden=group==6;
 if(move&&id=='T03')focus();
 $('mode').textContent=flat?'Глобус':'Развёртка';request();try{history.replaceState(null,'','?view='+id)}catch{}
}
$('mode').onclick=()=>{flat=!flat;$('mode').textContent=flat?'Глобус':'Развёртка';limit();request()};
$('atmosphere').onchange=()=>{air=!air;if(['V01','V02'].includes(id))choose(air?'V01':'V02',false);else{$('atmosphere').checked=air;request()}};
$('roads').onclick=()=>{roads=!roads;$('roads').textContent='Связи '+(roads?'✓':'');request()};
$('focus').onclick=focus;$('belt').onclick=()=>go(783,768,12);
$('reset').onclick=()=>{selected=-1;go(w/2-.5,h/2-.5,1)};
for(let [n,d] of [['prev',-1],['next',1]])$(n).onclick=()=>choose(keys[mod(keys.indexOf(id)+d,keys.length)]);
$('extra').onchange=()=>choose($('extra').value);
sel.onchange=()=>choose(sel.value);
function magnify(k){zoom*=k;limit();request()}
$('zoomIn').onclick=()=>magnify(1.7);$('zoomOut').onclick=()=>magnify(1/1.7);
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.002))};
const fingers=new Map(),span=()=>{let [a,b]=fingers.values();return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.offsetX,e.offsetY]);if(fingers.size>1){drag=null;return}drag=[e.offsetX,e.offsetY,lon,lat]};
canvas.onpointermove=e=>{if(fingers.size>1){let old=span();fingers.set(e.pointerId,[e.offsetX,e.offsetY]);zoom*=span()/old;limit();request(true);return}if(!drag)return;let r=geometry(canvas.width/ratio,canvas.height/ratio,false).r;lon=drag[2]-(e.offsetX-drag[0])/r/(flat?1:Math.max(.16,Math.cos(lat)));lat=drag[3]+(e.offsetY-drag[1])/r;limit();request(true)};
canvas.onpointercancel=e=>{fingers.delete(e.pointerId);drag=null;request()};
canvas.onpointerup=e=>{fingers.delete(e.pointerId);request();
 if(!drag)return;let X=e.offsetX,Y=e.offsetY,click=Math.hypot(X-drag[0],Y-drag[1])<6;drag=null;request();if(!click||!ready)return;
 let {project:P,reverse:Q}=geometry(canvas.width/ratio,canvas.height/ratio,false),p=Q(X,Y);if(!p)return;
 let best=14,idx=-1;sites.forEach(([a,b],k)=>{let pt=P(a,b);if(pt){let s=Math.hypot(pt[0]-X,pt[1]-Y);if(s<best){best=s;idx=k}}});
 let u=p[0]|0,v=p[1]|0,d=Math.round((h/2-p[1])*unit),A=Math.round(sample(base,...p.slice(0,2),0)*28-1200);
 if(idx>=0&&['S01','E03','T01','T02','T03','Z01','Z02','V03','V04'].includes(id))show(idx);
 else {selected=-1;let j=region(p[0],p[1]-.5);$('selection').innerHTML='<b>'+(j==8?(d<0?'Ночная сторона':'Дневная сторона'):regions[j][0])+'</b><br>λ '+(p[0]*360/w-180).toFixed(2)+'° · '+d+' км<br>'+A+' м · '+temp(d,A).toFixed(1)+' °C<br>Вода '+(sample(water,p[0],p[1],0)/255).toFixed(2)+' · '+densityAt(...p).toFixed(2)+' жит./км²'}
};
regions.forEach(([name,n,count,k],i)=>{let b=document.createElement('button');b.textContent=name+' · '+n+' млн';b.onclick=()=>{choose('S01',false);show(k,true)};$('list').append(b)});
function supplyNote(){
 layers.T03[2]=$('storm').checked?disruption:'№'+from+' → №'+to+' · '+km+' км. Обычный подвоз '+need.toFixed(2)+' т/сут. Запас '+(need*5).toFixed(2)+' т на пять суток. Включите бурю для сравнения.';
 $('note').textContent=layers.T03[2];
}
$('storm').onchange=()=>{supplyNote();request()};
$('grid').onchange=$('tier').onchange=()=>request();
$('maxZoom').onclick=()=>magnify(1e6);
$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.querySelector('main').requestFullscreen();
new ResizeObserver(resize).observe($('stage'));
canvas.onkeydown=e=>{
 let delta=60/geometry(canvas.width/ratio,canvas.height/ratio,false).r;
 switch(e.key){
 case '+':case '=':magnify(1.7);break;
 case '-':magnify(1/1.7);break;
 case 'ArrowLeft':lon-=delta;break;
 case 'ArrowRight':lon+=delta;break;
 case 'ArrowUp':lat+=delta;break;
 case 'ArrowDown':lat-=delta;break;
 default:return
 }
 e.preventDefault();limit();request()
};
function save(world){
 if(!ready)return;
 let c=canvas;
 if(world){c=document.createElement('canvas');c.width=parseInt($('resolution').value);c.height=c.width/2}
 draw(c,world);
 let name='Tarvak-'+id+'-'+(world?c.width:'view')+'.png';
 c.toBlob(blob=>{let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)})
}
$('downloadTexture').onclick=()=>save(true);
$('downloadView').onclick=()=>save(false);
$('lookup').onsubmit=e=>{e.preventDefault();choose('T02',false);show(+$('number').value,true)};
window.onresize=resize;resize();go(766,720,1);
await Promise.all([D.base,D.water,D.drain,D.fog].map(decode)).then(res=>{[base,water,drain,fog]=res;for(let i=2;i<drain.length;i+=4)if(drain[i])ponds.push([(i>>2)%w,740+Math.floor((i>>2)/w)]);ready=true;sel.disabled=$('extra').disabled=false;let params=new URLSearchParams(location.search),v=params.get('view');choose(keys.includes(v)?v:'V01');if(/^\d+$/.test(params.get('site'))&&sites[+params.get('site')])show(+params.get('site'),true)});
}
const atlasReady=openAtlas().catch(error=>{
 document.getElementById('error').hidden=false;
 console.error(error);
 return false;
});
