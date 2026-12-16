/* Borea working hydrography on the common atlas grid.
   Visual widths and urban pixels are planetary-scale cartographic exaggerations. */
'use strict';
globalThis.BoreaWorld=(()=>{
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,delta=(x,y)=>((x-y+540)%360)-180;
const hems={spring:-.32,summer:1,autumn:.50,winter:-1};
const pointKey = point => point.join(',');
const wrapLongitude = lon => ((lon + 540) % 360) - 180;
const between = (from, to, t) => [
  wrapLongitude(from[0] + delta(to[0], from[0]) * t), mix(from[1], to[1], t),
];
const span = (a,b) => Math.hypot(
  delta(b[0],a[0])*Math.cos((a[1]+b[1])*Math.PI/360), b[1]-a[1],
);

function riverCourses(features, heightAt) {
  const sources = new Map(features.map(f => [f.properties.id, f.geometry.coordinates]));
  const junctions = new Set();

  // A tributary can reach an intermediate cell of a straight, compressed reach.
  // Insert the junction before refining the two courses.
  for (const {properties, geometry} of features) {
    if (!properties.joins) continue;
    const trunk = sources.get(properties.joins);
    if (!trunk) continue;
    const outlet = geometry.coordinates.at(-1);
    let anchor, position, distance = Infinity;
    for (let i=1;i<trunk.length;i++) {
      const a=trunk[i-1], b=trunk[i];
      const metric=Math.cos(outlet[1]*Math.PI/180);
      const dx=delta(b[0],a[0])*metric, dy=b[1]-a[1];
      const t=clamp((delta(outlet[0],a[0])*metric*dx+(outlet[1]-a[1])*dy)/(dx*dx+dy*dy));
      const projected=t===0?a:t===1?b:between(a,b,t);
      const gap=span(outlet,projected);
      if (gap<distance) {
        distance=gap;anchor=projected;position=i;
      }
    }
    if (distance>.005) continue;
    const reach=trunk.slice();
    if (anchor!==reach[position-1] && anchor!==reach[position]) reach.splice(position,0,anchor);
    sources.set(properties.joins,reach);
    sources.set(properties.id,[...geometry.coordinates.slice(0,-1),anchor]);
    junctions.add(pointKey(anchor));
  }

  return features.map(({properties}) => {
    const source=sources.get(properties.id);
    const points=source.slice();
    function acceptable(point, reference) {
      const current=heightAt(...point), previous=heightAt(...reference);
      return (current>=0 || previous<0) && current<=Math.max(0,previous)+120;
    }
    function safeLine(index, a, b) {
      const steps=Math.max(2,Math.ceil(Math.max(span(a,b),span(source[index],source[index+1]))/.09));
      for(let j=1;j<=steps;j++) {
        const t=j/steps;
        if(!acceptable(between(a,b,t),between(source[index],source[index+1],t))) return false;
      }
      return true;
    }
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],b=points[i],c=points[i+1];
      if(junctions.has(pointKey(b))) continue;
      const left=span(a,b),right=span(b,c);
      const center=between(a,c,left/(left+right));
      const candidate=between(b,center,Math.min(.5,.18/Math.max(.1,Math.min(left,right))));
      if(safeLine(i-1,a,candidate)&&safeLine(i,candidate,c)) points[i]=candidate;
    }
    const output=[points[0]];

    for (let i=0;i<points.length-1;i++) {
      const a=points[i], b=points[i+1], p=points[Math.max(0,i-1)], q=points[Math.min(points.length-1,i+2)];
      const length=span(a,b);
      const steps=Math.max(2,Math.ceil(Math.max(length,span(source[i],source[i+1]))/.09));
      const left=Math.min(.5,length/(length+span(p,a)));
      const right=Math.min(.5,length/(length+span(b,q)));
      const start=[delta(b[0],p[0])*left,(b[1]-p[1])*left];
      const finish=[delta(q[0],a[0])*right,(q[1]-a[1])*right];
      const curve=[];
      let safe=true;
      for(let j=1;j<=steps;j++) {
        const t=j/steps, t2=t*t, t3=t2*t;
        const progress=3*t2-2*t3, before=t3-2*t2+t, after=t3-t2;
        const point=j===steps?b:[
          wrapLongitude(a[0]+progress*delta(b[0],a[0])+before*start[0]+after*finish[0]),
          a[1]+progress*(b[1]-a[1])+before*start[1]+after*finish[1],
        ];
        if(!acceptable(point,between(source[i],source[i+1],t))) safe=false;
        curve.push(point);
      }
      if (safe) output.push(...curve);
      else for(let j=1;j<=steps;j++) output.push(j===steps?b:between(a,b,j/steps));
    }
    return {properties, points:output};
  });
}
function create({W,H,natural,waterFeatures,onLand,heightAt,planet}){
 const rivers=waterFeatures.filter(f=>['river','tributary'].includes(f.properties.category));
 const lakes=waterFeatures.filter(f=>f.properties.category==='lake_candidate');
 function landIndex(lon,lat){const x=((Math.floor((lon+180)*W/360)%W)+W)%W,y=clamp(Math.floor((90-lat)*H/180),0,H-1);return y*W+x}
 const courses=riverCourses(rivers,heightAt);
 for(const course of courses){
  if(course.properties.category!=='river')continue;
  const last=course.points.at(-1), before=course.points.at(-2);
  if(heightAt(...last)<0&&heightAt(...before)>=0){
   course.points[course.points.length-1]=AtlasRivers.shoreBetween(before,last,heightAt);
  }else{
   const mouth=AtlasRivers.extendToShore(last,before,heightAt);
   if(mouth!==last)course.points.push(mouth);
  }
 }
 for(const course of courses)course.points=AtlasRivers.refine(course.points,heightAt,planet);
 function frozen(lon,lat,phase){const k=landIndex(lon,lat),h=Math.max(0,natural.height[k]),ab=Math.abs(lat),p=phase==='overview'?(lat>=0?'summer':'winter'):phase;
  const t=2-.49*ab-.0045*h+(10+10*ab/90)*hems[p]*Math.tanh(lat/6)+16*natural.warm[k];
  return t<0;
 }
 const bySeason=new Map();
 function runs(phase){
  if(bySeason.has(phase))return bySeason.get(phase);
  const grouped=[];
  for(const {points,properties} of courses){
   const w=properties.category==='river'?1.55:.95;
   let run=[], previous;
   function stroke(){
    if(run.length<2)return;
    for(let i=0;i<run.length-1;i+=48)grouped.push({points:run.slice(i,i+49),w,ice:previous==='ice'});
   }
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],middle=between(a,b,.5);
    const state=!onLand(...middle)?'water':frozen(...middle,phase)?'ice':'open';
    if(state!==previous){
     stroke();
     run=[a];
     previous=state;
    }
    if(state!=='water') run.push(b);
   }
   stroke();
  }
  bySeason.set(phase,grouped);
  return grouped;
 }
 function water(phase,mode,projected){
  const map=mode==='hydrology';
  for(const {points,w,ice} of runs(phase)){
   if(!map&&ice)continue;
   const color=map?(ice?'#507eab':'#236a9c'):'#235264b8';
   projected.line(points,color,map?w:.66,map&&ice?[3,2]:[]);
  }
   for(const f of lakes){
    const [lon,lat]=f.geometry.coordinates,r=f.properties.radius_deg;
    const rx=Math.max((map?2:.8)*360/1536,.88*r),ry=Math.max((map?1.6:.7)*360/1536,.62*r);
    const points=Array.from({length:28},(_,i)=>{
     const angle=i*Math.PI/14,x=rx*Math.cos(angle),y=ry*Math.sin(angle);
     return [lon+x*Math.cos(.22)-y*Math.sin(.22),lat-x*Math.sin(.22)-y*Math.cos(.22)];
    });
    const ice=frozen(lon,lat,phase);
    if(map||!ice)projected.lake(points,map?(ice?'#bfdef4':'#3e94c3'):'#245d72');
   }
 }
 return{water,frozen,courses,counts:{rivers:rivers.filter(f=>f.properties.category==='river').length,tributaries:rivers.filter(f=>f.properties.category==='tributary').length,lakes:lakes.length}};
}
return{create,riverCourses};
})();
