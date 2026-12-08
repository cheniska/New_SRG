/* Borea working hydrography on the common atlas grid.
   Visual widths and urban pixels are planetary-scale cartographic exaggerations. */
'use strict';
globalThis.BoreaWorld=(()=>{
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,delta=(x,y)=>((x-y+540)%360)-180;
const hems={spring:-.32,summer:1,autumn:.50,winter:-1};
function create({W,H,natural,waterFeatures,xy}){
 const S=W/1536,rivers=waterFeatures.filter(f=>['river','tributary'].includes(f.properties.category)),lakes=waterFeatures.filter(f=>f.properties.category==='lake_candidate');
 function darken(buf){
  for(let q=0;q<buf.length;q+=4){
   buf[q]=buf[q]*.095+5;
   buf[q+1]=buf[q+1]*.115+6;
   buf[q+2]=buf[q+2]*.145+12;
  }
 }
 function landIndex(lon,lat){const x=((Math.floor((lon+180)*W/360)%W)+W)%W,y=clamp(Math.floor((90-lat)*H/180),0,H-1);return y*W+x}
 function frozen(lon,lat,phase){const k=landIndex(lon,lat),h=Math.max(0,natural.height[k]),ab=Math.abs(lat),p=phase==='overview'?(lat>=0?'summer':'winter'):phase;
  const t=2-.49*ab-.0045*h+(10+10*ab/90)*hems[p]*Math.tanh(lat/6)+16*natural.warm[k];
  return t<0;
 }
 // Avoid drawing across the map seam.
 function path(ctx,points){ctx.beginPath();points.forEach(([lo,la],i)=>{const q=xy(lo,la);if(i===0||Math.abs(lo-points[i-1][0])>180)ctx.moveTo(...q);else ctx.lineTo(...q)})}
 function water(ctx,phase,mode){const map=mode==='hydrology',optical=mode==='surface'||mode==='day';
  if(!map&&!optical)return;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  for(const f of rivers){let a=f.geometry.coordinates,p=f.properties;const w=(p.category==='river'?1.55:.95)*S;
   for(let i=0;i<a.length-1;i++){const u=a[i],v=a[i+1],steps=Math.max(1,Math.ceil(Math.hypot(delta(v[0],u[0])*Math.cos(u[1]*Math.PI/180),v[1]-u[1])/.8));for(let j=0;j<steps;j++){const b=[mix(u[0],v[0],j/steps),mix(u[1],v[1],j/steps)],c=[mix(u[0],v[0],(j+1)/steps),mix(u[1],v[1],(j+1)/steps)],m=[mix(b[0],c[0],.5),mix(b[1],c[1],.5)],ice=frozen(...m,phase);if(optical&&ice)continue;
    ctx.strokeStyle=map?(ice?'#507eab':'#236a9c'):'#235264b8';ctx.lineWidth=map?w:.66*S;if(map&&ice)ctx.setLineDash([3*S,2*S]);else ctx.setLineDash([]);path(ctx,[b,c]);ctx.stroke();
   }}
  }
  ctx.setLineDash([]);
  for(const f of lakes){let [lo,la]=f.geometry.coordinates,ice=frozen(lo,la,phase),[x,y]=xy(lo,la),r=f.properties.radius_deg*W/360;
   if(optical&&ice)continue;ctx.beginPath();ctx.ellipse(x,y,Math.max(map?2.0*S:0.8*S,r*.88),Math.max(map?1.6*S:.7*S,r*.62),.22,0,Math.PI*2);ctx.fillStyle=map?(ice?'#bfdef4':'#3e94c3'):'#245d72';ctx.fill();if(map){ctx.strokeStyle='#36566c';ctx.lineWidth=.7*S;ctx.stroke()}
  }ctx.restore();
 }
 return{darken,water,frozen,counts:{rivers:rivers.filter(f=>f.properties.category==='river').length,tributaries:rivers.filter(f=>f.properties.category==='tributary').length,lakes:lakes.length}};
}
return{create};
})();
