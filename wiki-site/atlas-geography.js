/* Shared reference geometry and screen rasterization for physical maps. */
'use strict';
globalThis.AtlasGeography=(()=>{
  const radians=Math.PI/180, turn=2*Math.PI;
  const wrap=lon=>lon-360*Math.floor((lon+180)/360);
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));

  function globe(cx,cy,radius,longitude,latitude) {
    const cos=Math.cos(latitude*radians),sin=Math.sin(latitude*radians);
    return {
      cx,cy,radius,
      project(lon,lat) {
        const phi=lat*radians,delta=(lon-longitude)*radians;
        const north=Math.sin(phi),east=Math.cos(phi)*Math.sin(delta),forward=Math.cos(phi)*Math.cos(delta);
        return [cx+radius*east,cy-radius*(north*cos-forward*sin),north*sin+forward*cos];
      },
      lookup(x,y) {
        const u=(x-cx)/radius,v=(cy-y)/radius,d=1-u*u-v*v;
        if(d<=0)return null;
        const z=Math.sqrt(d);
        return [wrap(longitude+Math.atan2(u,z*cos-v*sin)/radians),Math.asin(clamp(v*cos+z*sin,-1,1))/radians];
      }
    };
  }

  function flat(left,top,width,height) {
    return {
      width,
      project:(lon,lat)=>[left+(lon+180)*width/360,top+(90-lat)*height/180,1],
      lookup(x,y) {
        const u=(x-left)/width,v=(y-top)/height;
        return u>=0&&u<1&&v>=0&&v<1?[360*u-180,90-180*v]:null;
      },
    };
  }

  // Clip the same geographic segments for all layers. Refine projected curves
  // until they can be rasterized at subpixel precision at the current scale.
  function trace(points,view,ratio,path,closed=false) {
    if(points.length<2)return;
    const project=view.project;
    const tolerance=.4/ratio;
    function sample(lon,lat) {
      const [x,y,z]=project(lon,lat);
      return {lon,lat,x,y,z};
    }
    function midpoint(a,b) { return sample((a.lon+b.lon)/2,(a.lat+b.lat)/2); }
    function horizon(a,b) {
      for(let i=0;i<17;i++){
        const m=midpoint(a,b);
        if((a.z>=0)===(m.z>=0))a=m;else b=m;
      }
      return a.z>=0?a:b;
    }
    let previous=null;
    function segment(a,b,depth=0) {
      const m=midpoint(a,b);
      const error=Math.hypot(m.x-(a.x+b.x)/2,m.y-(a.y+b.y)/2);
      if(depth<15&&(Math.abs(b.lon-a.lon)>4||Math.abs(b.lat-a.lat)>4||
          error>tolerance||(a.z<0&&b.z<0&&m.z>=0))) {
        segment(a,m,depth+1);
        segment(m,b,depth+1);
        return;
      }
      if(a.z<0&&b.z<0){previous=null;return;}
      if(a.z<0)a=horizon(a,b);
      const end=b.z<0?horizon(a,b):b;
      if(previous!==a)path.moveTo(a.x,a.y);
      path.lineTo(end.x,end.y);
      previous=b.z<0?null:b;
    }
    const [firstLon,firstLat]=points[0];
    let a=sample(view.width&&Math.abs(firstLon)>180?wrap(firstLon):firstLon,firstLat);
    const n=points.length+Number(closed);
    for(let i=1;i<n;i++){
      const [lon,lat]=points[i%points.length];
      const delta=lon-a.lon;
      const b=sample(Math.abs(delta)>180? a.lon+wrap(delta):lon,lat);
      if(view.width&&(b.lon>180||b.lon< -180)){
        const seam=b.lon>180?180:-180;
        const edgeLat=a.lat+(b.lat-a.lat)*(seam-a.lon)/(b.lon-a.lon);
        segment(a,sample(seam,edgeLat));
        previous=null;
        a=sample(-seam,edgeLat);
        const next=sample(wrap(b.lon),lat);
        segment(a,next);
        a=next;
      }else{
        segment(a,b);
        a=view.width?b:sample(lon,lat);
        if(!view.width&&b.lon===lon)a=b;
      }
    }
  }

  // Use one piecewise-linear surface to infer a zero contour. Its mesh uses
  // the same diagonal as the common screen rasterizer.
  function coastFromGrid(values,width,height) {
    const lines=[], step=360/width;
    for(let j=0;j<height-1;j++){
      const north=90-(j+.5)*180/height,south=north-180/height;
      for(let i=0;i<width;i++){
        const right=(i+1)%width,k=j*width, west=-180+(i+.5)*step,east=west+step;
        const a=values[k+i],b=values[k+right],c=values[k+width+i],d=values[k+width+right];
        if((a>=0)===(b>=0)&&(a>=0)===(c>=0)&&(a>=0)===(d>=0))continue;
        const nw=[west,north,a],ne=[east,north,b],sw=[west,south,c],se=[east,south,d];
        function triangle(p,q,r){
          const edge=[];
          for(const [u,v] of [[p,q],[q,r],[r,p]]){
            if((u[2]>=0)===(v[2]>=0))continue;
            const t=u[2]/(u[2]-v[2]);
            edge.push([u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t]);
          }
          if(edge.length===2)lines.push(edge);
        }
        triangle(nw,ne,sw);
        triangle(se,sw,ne);
      }
    }
    return lines;
  }

  function polygonFill(rings,view,ratio) {
    const path=new Path2D(),tolerance=.4/ratio,radius=view.radius??0;
    for(const ring of rings){
      const samples=[];
      function midpoint(a,b){
        return [(a[0]+b[0])/2,(a[1]+b[1])/2];
      }
      function refine(a,b,pa,pb,depth=0){
        const m=midpoint(a,b),pm=view.project(...m);
        const error=Math.hypot(pm[0]-(pa[0]+pb[0])/2,pm[1]-(pa[1]+pb[1])/2,
          radius*(pm[2]-(pa[2]+pb[2])/2));
        if(depth<15&&(error>tolerance||Math.abs(a[0]-b[0])>4||Math.abs(a[1]-b[1])>4)){
          refine(a,m,pa,pm,depth+1);
          refine(m,b,pm,pb,depth+1);
        }else samples.push([a,pa]);
      }
      for(let i=0;i<ring.length;i++){
        const a=ring[i], b=ring[(i+1)%ring.length];
        refine(a,b,view.project(...a),view.project(...b));
      }
      const start=samples.findIndex(([,p])=>p[2]>=0);
      if(start<0)continue;
      path.moveTo(...samples[start][1].slice(0,2));
      function edgeAngle(a,b,side){
        for(let i=0;i<18;i++){
          const m=midpoint(a,b),p=view.project(...m);
          if((p[2]>=0)===side)a=m;else b=m;
        }
        const [x,y]=view.project(...a);
        return Math.atan2(y-view.cy,x-view.cx);
      }
      let exit;
      for(let i=0;i<samples.length;i++){
        const [a,pa]=samples[(start+i)%samples.length];
        const [b,pb]=samples[(start+i+1)%samples.length];
        if(pa[2]>=0&&pb[2]<0){
          exit=edgeAngle(a,b,true);
          path.lineTo(view.cx+Math.cos(exit)*radius,view.cy+Math.sin(exit)*radius);
        }
        if(pa[2]<0&&pb[2]>=0){
          const entry=edgeAngle(a,b,false);
          const delta=Math.atan2(Math.sin(entry-exit),Math.cos(entry-exit));
          path.arc(view.cx,view.cy,radius,exit,exit+delta,delta<0);
        }
        if(pb[2]>=0)path.lineTo(pb[0],pb[1]);
      }
      path.closePath();
    }
    return path;
  }

  function elevationField(values,width,height){
    return (lon,lat)=>{
      const x=(wrap(lon)+180)*width/360-.5;
      const y=clamp((90-lat)*height/180-.5,0,height-1);
      const ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy;
      const left=(ix+width)%width,right=(ix+1)%width;
      const top=iy*width,bottom=Math.min(iy+1,height-1)*width;
      if(dx+dy<=1)return values[top+left]*(1-dx-dy)+values[top+right]*dx+values[bottom+left]*dy;
      return values[bottom+right]*(dx+dy-1)+values[top+right]*(1-dy)+values[bottom+left]*(1-dx);
    };
  }

  function create(profile,input) {
    const settings=profile.geography;
    const mapIds=new Map();
    for(const [id,views] of Object.entries(settings.maps)){
      for(const view of views)mapIds.set(view,id);
    }
    const rings=settings.coast==='polygons'?input.rings:null;
    const lines=rings??coastFromGrid(input.heights,input.width,input.height);
    let lastView,lastRatio,previous;
    function shore(view,ratio=1){
      if(lastView===view&&lastRatio===ratio)return previous;
      const path=new Path2D();
      for(const line of lines)trace(line,view,ratio,path,!!rings);
      lastView=view;lastRatio=ratio;previous=path;
      return path;
    }
    return {
      mapId:mode=>mapIds.get(mode),rings,shore,
      land:rings?(view,ratio)=>polygonFill(rings,view,ratio):null,
      height:rings?null:elevationField(input.heights,input.width,input.height),
    };
  }

  function stroke(ctx,points,view,style,ratio=1) {
    const path=new Path2D();
    trace(points,view,ratio,path,style.closed);
    ctx.strokeStyle=style.color;
    ctx.lineWidth=style.width;
    ctx.setLineDash(style.dash??[]);
    ctx.stroke(path);
  }

  // Sample an indexed mesh in geographic coordinates. Continuous color fields
  // interpolate vertex attributes inside a triangle. Classes cover cell faces.
  function field(colors,width,height,{continuous=false,equalArea=false}={}) {
    return (lon,lat,out,index)=>{
      const x=(wrap(lon)+180)*width/360;
      const y=(equalArea?(1-Math.sin(lat*radians))/2:(90-lat)/180)*height;
      if(!continuous){
        const i=(clamp(Math.floor(y),0,height-1)*width+Math.floor(x)%width)*4;
        out[index]=colors[i];out[index+1]=colors[i+1];out[index+2]=colors[i+2];
        return;
      }
      const fx=x-.5,fy=clamp(y-.5,0,height-1),ix=Math.floor(fx),iy=Math.floor(fy);
      const dx=fx-ix,dy=fy-iy,left=(ix+width)%width,right=(ix+1)%width;
      const top=iy*width,bottom=Math.min(iy+1,height-1)*width;
      const lower=dx+dy>1;
      const a=lower?(bottom+right)*4:(top+left)*4,b=(top+right)*4,c=(bottom+left)*4;
      const wb=lower?1-dy:dx,wc=lower?1-dx:dy,wa=1-wb-wc;
      for(let t=0;t<3;t++)out[index+t]=colors[a+t]*wa+colors[b+t]*wb+colors[c+t]*wc;
    };
  }

  function raster(ctx,width,height,ratio,view,at) {
    const image=ctx.createImageData(width,height), pixels=image.data;
    const left=view.radius?Math.max(0,Math.floor((view.cx-view.radius)*ratio)):0;
    const right=view.radius?Math.min(width,Math.ceil((view.cx+view.radius)*ratio)):width;
    const top=view.radius?Math.max(0,Math.floor((view.cy-view.radius)*ratio)):0;
    const bottom=view.radius?Math.min(height,Math.ceil((view.cy+view.radius)*ratio)):height;
    for(let y=top;y<bottom;y++){
      for(let x=left;x<right;x++){
        const position=view.lookup((x+.5)/ratio,(y+.5)/ratio);
        if(!position)continue;
        const k=(y*width+x)*4;
        at(position[0],position[1],pixels,k);
        pixels[k+3]=255;
      }
    }
    ctx.putImageData(image,0,0);
  }

  function atmosphere(button,mode,changed) {
    const parameter=new URLSearchParams(location.search).get('atmosphere');
    let override=parameter===null?null:parameter==='on';
    function enabled(){return override??mode()==='space';}
    function sync(){button.setAttribute('aria-pressed',String(enabled()));}
    button.addEventListener('click',()=>{
      override=!enabled();
      const url=new URL(location.href);
      url.searchParams.set('atmosphere',override?'on':'off');
      if(location.protocol==='https:'||location.protocol==='http:')history.replaceState(null,'',url);
      sync();
      changed();
    });
    sync();
    return {enabled,sync};
  }

  function air(ctx,{cx,cy,radius}) {
    if(!radius)return;
    const gradient=ctx.createRadialGradient(cx,cy,radius*.48,cx,cy,radius*1.065);
    gradient.addColorStop(0,'#527ba800');
    gradient.addColorStop(.85,'#527ba805');
    gradient.addColorStop(.93,'#5b94c755');
    gradient.addColorStop(.96,'#78b6e498');
    gradient.addColorStop(1,'#527ba800');
    ctx.fillStyle=gradient;
    ctx.fillRect(cx-radius*1.065,cy-radius*1.065,radius*2.13,radius*2.13);
  }

  return {create,globe,flat,stroke,polygonFill,field,raster,atmosphere,air};
})();
