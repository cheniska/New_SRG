// Reproducible equal-area density and hierarchy maps; no external dependencies.
function render(pop,base,...cities){
const [W,H]=pop.grid,N=W*H,total=new Uint32Array(N),urban=new Uint32Array(N);let pos=0;for(const [v,c] of pop.runs){total.fill(v,pos,pos+c);pos+=c}if(pos!==N)throw Error("grid");
const cell=([x,y])=>Math.min(H-1,Math.max(0,Math.floor((90-y)*H/180)))*W+((Math.floor((x+180)*W/360)%W+W)%W);
const features=cities.flatMap(x=>x.features);for(const f of features)urban[cell(f.geometry.coordinates)]+=f.properties.population;
const rural=Uint32Array.from(total,(v,k)=>{if(v<urban[k])throw Error("negative rural");return v-urban[k]});
const sum=a=>a.reduce((s,v)=>s+v,0);if(sum(total)!==1e9||sum(urban)!==825e6||sum(rural)!==175e6)throw Error("population");
const colors=["#303a43","#ddd9ce","#c6cead","#9bbd91","#6da779","#408b75","#27717a","#31588a","#66458b","#b72c68"],bounds=[0,.1,.5,2,5,15,50,150,500],labels=["0"," >0 – <0.1","0.1 – <0.5","0.5 – <2","2 – <5","5 – <15","15 – <50","50 – <150","150 – <500","500+"];
const cls=v=>v===0?0:bounds.filter(x=>v>=x).length;
const width=1536,height=850,ox=48,oy=83,ww=1440,hh=650;
const x=lo=>ox+(lo+180)/360*ww,y=la=>oy+(1-Math.sin(la*Math.PI/180))/2*hh;
const land=base.features.filter(f=>["continent","island"].includes(f.properties.category));
const outlines=land.map(f=>`<path d="${f.geometry.coordinates[0].map(([lo,la],i)=>`${i?"L":"M"}${x(lo).toFixed(2)},${y(la).toFixed(2)}`).join("")}Z" fill="#303a43" stroke="#718494" stroke-width=".6"/>`).join("");
const gridlines=Array.from({length:7},(_,i)=>-180+i*60).map(lo=>`<path d="M${x(lo)},${oy}V${oy+hh}" stroke="#b8c5cc" opacity=".16" stroke-width=".6"/>`).join("")+[-60,-30,0,30,60].map(la=>`<path d="M${ox},${y(la)}H${ox+ww}" stroke="#b8c5cc" opacity=".16" stroke-width=".6"/>`).join("");
const header=(title,sub)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#13232f"/><text x="48" y="38" fill="#f3f5f4" font-family="sans-serif" font-size="27" font-weight="bold">${title}</text><text x="48" y="63" fill="#b9c9d2" font-family="sans-serif" font-size="15">${sub}</text><rect x="${ox}" y="${oy}" width="${ww}" height="${hh}" fill="#243f55"/>${outlines}`;
const maps={},stats={};
for(const [name,arr,title] of [["total",total,"БОРЕЯ · общая плотность"],["urban",urban,"БОРЕЯ · городское население"],["rural",rural,"БОРЕЯ · посёлки и деревни"]]){
let buckets=Array.from({length:10},()=>({cells:0,population:0,area_km2:0})),paths=Array.from({length:10},()=>[]);
for(let j=0;j<H;j++){const top=y(90-j*180/H),bottom=y(90-(j+1)*180/H),area=pop.area_km2_by_latitude_row[j];for(let i=0;i<W;i++){let k=j*W+i,v=arr[k];if(!v)continue;let c=cls(v/area);buckets[c].cells++;buckets[c].population+=v;buckets[c].area_km2+=area;paths[c].push(`M${(ox+i*ww/W).toFixed(2)},${top.toFixed(2)}h${(ww/W).toFixed(3)}v${(bottom-top).toFixed(3)}h-${(ww/W).toFixed(3)}Z`)}}
let svg=header(title,`3290 · ${sum(arr)/1e6} млн жителей · равновеликая проекция · жители на км² полной ячейки`);
for(let c=1;c<10;c++)svg+=`<path fill="${colors[c]}" d="${paths[c].join("")}"/>`;svg+=gridlines;
for(let c=0;c<10;c++)svg+=`<rect x="${48+c*144}" y="755" width="134" height="13" fill="${colors[c]}"/><text x="${48+c*144}" y="787" fill="#dbe4e9" font-size="13" font-family="sans-serif">${labels[c].replaceAll("<","&lt;")}</text>`;
svg+=`<text x="48" y="822" fill="#b9c9d2" font-size="14" font-family="sans-serif">Рабочая модель; береговые ячейки включают воду. Нулевая плотность — тёмная суша. Не плотность городской застройки.</text></svg>`;
maps[`population_density_${name}_3290.svg`]=svg;stats[name]={population:sum(arr),populated_cells:buckets.reduce((s,v)=>s+v.cells,0),classes:buckets.slice(1)};
}
let svg=header("БОРЕЯ · иерархия городов","3290 · 5187 городских центров · 825 млн жителей · размер символа зависит от класса")+gridlines;
const styles={small:[.8,"#9baebc"],medium:[1.6,"#b7d1d2"],large:[2.7,"#efd998"],largest:[4,"#f6ae57"],mega:[6,"#ff6f62"]};
for(const f of [...features].sort((a,b)=>styles[a.properties.kind][0]-styles[b.properties.kind][0])){let [lo,la]=f.geometry.coordinates,[r,c]=styles[f.properties.kind];svg+=`<circle cx="${x(lo).toFixed(2)}" cy="${y(la).toFixed(2)}" r="${r}" fill="${c}" opacity=".87"/>`}
const cap=features.find(f=>f.properties.id==="U12");if(cap){let [lo,la]=cap.geometry.coordinates;svg+=`<circle cx="${x(lo)}" cy="${y(la)}" r="8" fill="none" stroke="#fff" stroke-width="1.5"/><text x="${x(lo)+10}" y="${y(la)-8}" fill="#fff" font-family="sans-serif" font-size="12">U12</text>`}
let j=0;for(const [k,[r,c]] of Object.entries(styles)){let n=features.filter(f=>f.properties.kind===k).length;svg+=`<circle cx="${65+j*285}" cy="766" r="${Math.max(2,r)}" fill="${c}"/><text x="${80+j*285}" y="771" fill="#e1e8eb" font-family="sans-serif" font-size="14">${({small:"Малые",medium:"Средние",large:"Крупные",largest:"Крупнейшие",mega:"Мегаполисы"})[k]} · ${n}</text>`;j++}
svg+=`<text x="48" y="818" fill="#b9c9d2" font-size="14" font-family="sans-serif">Посёлки и деревни представлены отдельной картой плотности; на глобальном масштабе индивидуальные маркеры не показаны.</text></svg>`;maps["settlement_hierarchy_3290.svg"]=svg;
return {maps,stats};
}
const fs=require('fs'),path=require('path');const names=["population_grid_3290.json","continents_draft.geojson","major_centres_3290.geojson","medium_centres_3290.geojson","small_centres_3290.geojson"];const out=render(...names.map(n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8'))));for(const [n,s] of Object.entries(out.maps))fs.writeFileSync(path.join(__dirname,n),s);fs.writeFileSync(path.join(__dirname,'population_visualization_validation.json'),JSON.stringify(out.stats,null,2)+'\n');
