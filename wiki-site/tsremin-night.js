'use strict';

const TsreminNight = (() => {
  const rad=Math.PI/180;
  const tau=Math.PI*2;
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const wrap=lon=>((lon+180)%360+360)%360-180;
  const smooth=(low,high,value)=>{
    const t=clamp((value-low)/(high-low),0,1);
    return t*t*(3-2*t);
  };
  function noise(x,y,seed){
    const left=Math.floor(x),top=Math.floor(y);
    const u=smooth(0,1,x-left),v=smooth(0,1,y-top);
    function hash(i,j){
      let h=Math.imul(i,1597334677)^Math.imul(j,3812015801)^seed;
      h=Math.imul(h^(h>>>16),2246822519);
      return (h>>>0)/4294967296;
    }
    const a=hash(left,top)*(1-u)+hash(left+1,top)*u;
    const b=hash(left,top+1)*(1-u)+hash(left+1,top+1)*u;
    return a*(1-v)+b*v;
  }

  function drawRoads(ctx,roads,camera,pixelsPerKm,ratio){
    const zoom=smooth(.04,1,pixelsPerKm);
    const regional=smooth(.075,.35,pixelsPerKm);
    if(regional>0){
      AtlasGeography.strokeBatch(ctx,roads.regional,camera,{
        color:`rgba(234,177,116,${.27*regional})`,width:.9
      },ratio);
    }
    // Keep a visible core on intercity stretches at planetary scale.
    // The local light field adds brighter patches near settlements.
    AtlasGeography.strokeBatch(ctx,roads.trunk,camera,{
      color:'rgba(218,151,79,.16)',width:2.8+.65*zoom
    },ratio);
    AtlasGeography.strokeBatch(ctx,roads.trunk,camera,{
      color:`rgba(255,199,135,${.42+.05*zoom})`,width:1.16+.42*zoom
    },ratio);
  }

  function build({radiusKm,sites,shore,rivers,roads,coverage,land}){
    const degree=radiusKm*rad,step=1,bands=360,rows=180,bins=new Map();
    const majorWater=rivers.filter(course=>course.major||course.banks);
    const water=AtlasGeography.roadClearance(radiusKm,
      {river:majorWater.map(course=>course.points)},{river:1.55});
    const roadsAt=AtlasGeography.roadClearance(radiusKm,roads,
      {trunk:.58,regional:.40,local:.23,rural:.11});
    const coastPoints=shore.flat(),riverPoints=majorWater.flatMap(course=>course.points);

    function register(site){
      const latReach=site.reach/degree;
      const lonReach=latReach/site.metric;
      const col=(wrap(site.lon)+180)/step,row=(site.lat+90)/step;
      for(let y=Math.max(0,Math.floor(row-latReach));y<=Math.min(rows-1,Math.floor(row+latReach));y++){
        const start=Math.floor(col-lonReach),end=Math.min(start+bands-1,Math.floor(col+lonReach));
        for(let x=start;x<=end;x++){
          const key=y*bands+(x%bands+bands)%bands;
          if(!bins.has(key))bins.set(key,[]);
          bins.get(key).push(site);
        }
      }
    }

    for(const input of sites){
      const {lon,lat,population,headings,profile,name}=input;
      if(!(population>0))continue;
      const radius=Math.sqrt(population/(Math.PI*2200));
      const metric=Math.max(.04,Math.cos(lat*rad));
      const seed=Math.round(Math.sin(lon*12.934+lat*3.724)*0x7fffffff);
      const angle=headings[0]??seed/0x7fffffff*Math.PI;
      const nodes=[];
      const local=([x,y])=>[wrap(x-lon)*degree*metric,(y-lat)*degree];
      function add(x,y,width,length,heading,strength){
        nodes.push({x,y,width,length,cos:Math.cos(heading),sin:Math.sin(heading),strength});
      }
      add(0,0,radius*.14,radius*.23,angle,2.1);
      if(radius>4){
        const bearings=headings.length?headings:[angle];
        for(let i=0;i<Math.min(5,bearings.length);i++){
          const a=bearings[i],distance=radius*(.37+(i%3)*.14);
          add(distance*Math.cos(a),distance*Math.sin(a),radius*.08,radius*.17,a,1.30-(i%3)*.13);
          if(radius>13){
            add(distance*1.65*Math.cos(a),distance*1.65*Math.sin(a),radius*.067,radius*.115,a,.85);
          }
        }
      }

      // Working lighting profiles use the mapped shore and watercourses.
      // River-side lighting extends inland from ports whose atlas role is estuarine.
      if(profile==='coastal'&&radius>14){
        const estuary=name.toLowerCase().includes('устьев');
        const edges=estuary?riverPoints:coastPoints;
        const nearby=[];
        for(let i=1;i<edges.length-1;i++){
          const point=edges[i];
          if(Math.abs(point[1]-lat)*degree>radius*1.48)continue;
          const [x,y]=local(point),distance=Math.hypot(x,y);
          if(distance>radius*1.48)continue;
          const [u,v]=local(edges[i+1]),[a,b]=local(edges[i-1]);
          if(Math.hypot(u-a,v-b)>12)continue;
          const bearing=Math.atan2(v-b,u-a);
          nearby.push({x,y,bearing,distance});
        }
        nearby.sort((a,b)=>a.distance-b.distance);
        const used=[];
        for(const candidate of nearby){
          const {x,y,bearing}=candidate;
          if(used.some(p=>Math.hypot(p.x-x,p.y-y)<radius*.29))continue;
          let added=false;
          const verge=radius*(estuary?.068:.12);
          for(const side of [-1,1]){
            const u=x-side*verge*Math.sin(bearing),v=y+side*verge*Math.cos(bearing);
            const longitude=wrap(lon+u/(degree*metric)),latitude=lat+v/degree;
            if(!land(longitude,latitude)||coverage(longitude,latitude)<.06)continue;
            add(u,v,radius*(estuary?.046:.074),radius*(estuary?.16:.13),bearing,estuary?2.45:3.0);
            added=true;
          }
          if(added)used.push(candidate);
          if(used.length>=4)break;
        }
      }
      register({lon,lat,metric,seed,nodes,radius,reach:radius*2.35+2});
    }

    function key(lon,lat){
      return clamp(Math.floor((lat+90)/step),0,rows-1)*bands+
        Math.floor((wrap(lon)+180)/step);
    }

    // One tile of padding catches sub-samples that straddle a populated tile.
    const nearby=new Set();
    for(const index of bins.keys()){
      const x=index%bands,y=Math.floor(index/bands);
      for(let j=Math.max(0,y-1);j<=Math.min(rows-1,y+1);j++){
        for(let i=x-1;i<=x+1;i++)nearby.add(j*bands+(i+bands)%bands);
      }
    }
    function sample(lon,lat){
      const candidates=bins.get(key(lon,lat));
      if(!candidates||!land(lon,lat))return 0;
      const built=coverage(lon,lat);
      let residential=0,centres=0,approach=0;
      for(const site of candidates){
        const x=wrap(lon-site.lon)*degree*site.metric,y=(lat-site.lat)*degree;
        const distance=Math.hypot(x,y);
        if(distance>site.reach)continue;
        if(site.radius>2){
          const access=1-smooth(site.radius*.88,site.radius*2.15,distance);
          approach=Math.max(approach,access*noise(x/7,y/7,site.seed^19937));
        }
        if(built<=0)continue;
        const fine=site.radius>4;
        const scale=fine?1:Math.max(.35,site.radius*.5);
        const set=noise(x/(4.7*scale),y/(5.4*scale),site.seed);
        const block=noise(x/(.87*scale)+set*.8,y/(1.05*scale),site.seed^971623);
        const proximity=1-smooth(site.radius*.63,site.radius*2.2,distance);
        const parcels=smooth(.23,.89,set*.57+block*.43);
        residential=Math.max(residential,proximity*(.09+.81*parcels));
        for(const node of site.nodes){
          const dx=x-node.x,dy=y-node.y;
          const along=(dx*node.cos+dy*node.sin)/node.length;
          const across=(-dx*node.sin+dy*node.cos)/node.width;
          const t=along*along+across*across;
          if(t>7)continue;
          centres=Math.max(centres,node.strength*Math.exp(-t)*(.34+.99*block));
        }
      }
      if(!built&&approach<.10)return 0;
      const river=water(lon,lat);
      const parcels=smooth(.04,.51,built);
      const traffic=roadsAt(lon,lat)*(.43*approach+.27*residential);
      return (parcels*(residential+centres)+traffic)*(1-.98*river);
    }

    return {radiusKm,sample,near:(lon,lat)=>nearby.has(key(lon,lat))};
  }
  return {build,drawRoads};
})();
