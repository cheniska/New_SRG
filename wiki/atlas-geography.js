/* Shared reference geometry and screen rasterization for physical maps. */
'use strict';
globalThis.AtlasGeography=(()=>{
  const radians=Math.PI/180;
  const wrap=lon=>lon-360*Math.floor((lon+180)/360);
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));

  function globe(cx,cy,radius,longitude,latitude) {
    const cos=Math.cos(latitude*radians),sin=Math.sin(latitude*radians);
    return {
      cx,cy,radius,longitude,latitude,
      project(lon,lat) {
        const phi=lat*radians,delta=(lon-longitude)*radians;
        const north=Math.sin(phi),east=Math.cos(phi)*Math.sin(delta),forward=Math.cos(phi)*Math.cos(delta);
        return [cx+radius*east,cy-radius*(north*cos-forward*sin),north*sin+forward*cos];
      },
      lookup(x,y,point=[]) {
        const u=(x-cx)/radius,v=(cy-y)/radius,d=1-u*u-v*v;
        if(d<=0)return null;
        const z=Math.sqrt(d);
        point[0]=wrap(longitude+Math.atan2(u,z*cos-v*sin)/radians);
        point[1]=Math.asin(clamp(v*cos+z*sin,-1,1))/radians;
        point[2]=z;
        return point;
      }
    };
  }

  function flat(left,top,width,height) {
    return {
      left,top,width,height,
      project:(lon,lat)=>[left+(lon+180)*width/360,top+(90-lat)*height/180,1],
      lookup(x,y,point=[]) {
        const u=(x-left)/width,v=(y-top)/height;
        if(u<0||u>=1||v<0||v>=1)return null;
        point[0]=360*u-180;point[1]=90-180*v;point[2]=1;
        return point;
      },
    };
  }

  function viewport(view,width,height){
    view.bounds=[-32,width+32,-32,height+32];
    if(!view.radius){
      view.visible=[(0-view.left-32)*360/view.width-180,(width-view.left+32)*360/view.width-180,
        90-(height-view.top+32)*180/view.height,90-(0-view.top-32)*180/view.height];
      return;
    }
    const far=Math.hypot(Math.max(view.cx,width-view.cx)+32,Math.max(view.cy,height-view.cy)+32);
    if(far>=view.radius)return;
    const angle=Math.asin(far/view.radius),lat=view.latitude*radians;
    const reach=angle+Math.abs(lat)>=Math.PI/2?180:Math.asin(Math.sin(angle)/Math.cos(lat))/radians;
    view.visible=[view.longitude-reach,view.longitude+reach,view.latitude-angle/radians,view.latitude+angle/radians];
  }

  const extents=new WeakMap();
  function extent(points){
    let bounds=extents.get(points);
    if(bounds)return bounds;
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,previous;
    for(const [lon,lat] of points){
      if(previous!==undefined&&Math.abs(lon-previous)>180){minX=-180;maxX=180;}
      minX=Math.min(minX,lon);maxX=Math.max(maxX,lon);previous=lon;
      minY=Math.min(minY,lat);maxY=Math.max(maxY,lat);
    }
    bounds=[minX,maxX,minY,maxY];
    extents.set(points,bounds);
    return bounds;
  }

  function visible(view,west,east,south,north){
    if(!view.visible)return true;
    const [left,right,bottom,top]=view.visible;
    if(south>top||north<bottom)return false;
    if(east>=left&&west<=right)return true;
    return east+360>=left&&west+360<=right||east-360>=left&&west-360<=right;
  }

  // Clip the same geographic segments for all layers. Refine projected curves
  // until they can be rasterized at subpixel precision at the current scale.
  function trace(points,view,ratio,path,closed=false) {
    if(points.length<2||view.visible&&!visible(view,...extent(points)))return;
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
      const bounds=view.bounds;
      if(bounds&&view.radius){
        const span=(Math.abs(b.lon-a.lon)+Math.abs(b.lat-a.lat))*radians;
        const margin=view.radius*span;
        if(a.z < -span||a.x < bounds[0]-margin||a.x > bounds[1]+margin||
            a.y < bounds[2]-margin||a.y > bounds[3]+margin){previous=null;return;}
      }
      if(Math.abs(b.lon-a.lon)+Math.abs(b.lat-a.lat)<.16&&a.z>=0&&b.z>=0&&
          (!view.radius||view.radius<50000)){
        if(previous!==a)path.moveTo(a.x,a.y);
        path.lineTo(b.x,b.y);
        previous=b;
        return;
      }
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
        if(!((a>=0)===(d>=0)&&(a>=0)!==(b>=0)&&(b>=0)===(c>=0))){
          const edges=[];
          for(const [p,q] of [[nw,ne],[ne,se],[se,sw],[sw,nw]]){
            if((p[2]>=0)===(q[2]>=0))continue;
            const t=p[2]/(p[2]-q[2]);
            edges.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);
          }
          // Parameterize the exact bilinear zero contour along its longer axis.
          const [p,q]=edges,curve=[p],horizontal=Math.abs(q[0]-p[0])>=Math.abs(q[1]-p[1]);
          for(let n=1;n<12;n++){
            let x=(p[0]+n*(q[0]-p[0])/12-west)/step,y=(north-p[1]-n*(q[1]-p[1])/12)/step;
            if(horizontal){const m=a+(b-a)*x;y=m/(m-c-(d-c)*x)}
            else{const m=a+(c-a)*y;x=m/(m-b-(d-b)*y)}
            if(Number.isFinite(x+y))curve.push([west+step*x,north-step*y]);
          }
          curve.push(q);lines.push(curve);continue;
        }
        triangle(nw,ne,sw);
        triangle(se,sw,ne);
      }
    }
    return lines;
  }

  // Prepare the world polygons once. Frame sampling only inspects edges in
  // the latitude band of the point being displayed.
  function polygonClassifier(rings) {
    const items=rings.map(points=>{
      const [left,right,bottom,top]=extent(points),bands=Math.max(64,Math.min(4096,Math.ceil(points.length/18)));
      const step=(top-bottom)/bands||1,buckets=Array.from({length:bands},()=>[]);
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const [ax,ay]=points[j],[bx,by]=points[i];
        if(ay===by)continue;
        const low=Math.min(ay,by),high=Math.max(ay,by);
        const first=clamp(Math.floor((low-bottom)/step),0,bands-1);
        const last=clamp(Math.floor((high-bottom)/step),0,bands-1);
        const edge={ax,ay,slope:(bx-ax)/(by-ay),low,high};
        for(let band=first;band<=last;band++)buckets[band].push(edge);
      }
      return {left,right,bottom,top,step,buckets,bands};
    });
    const latitudes=Array.from({length:180},()=>[]);
    for(const item of items){
      for(let j=clamp(Math.floor(item.bottom+90),0,179);j<=clamp(Math.floor(item.top+90),0,179);j++)latitudes[j].push(item);
    }
    return (x,y)=>{
      for(const {left,right,bottom,top,step,buckets,bands} of latitudes[clamp(Math.floor(y+90),0,179)]){
        const lon=left< -180&&x>right?x-360:right>180&&x<left?x+360:x;
        if(lon<left||lon>right||y<bottom||y>=top)continue;
        const band=clamp(Math.floor((y-bottom)/step),0,bands-1);
        let inside=false;
        for(const edge of buckets[band]){
          if(y>=edge.low&&y<edge.high&&lon<edge.ax+(y-edge.ay)*edge.slope)inside=!inside;
        }
        if(inside)return true;
      }
      return false;
    };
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

  function shoreElevation(values,width,height,reference){
    const smooth=gridField(values,width,height);
    return (lon,lat)=>{
      const x=Math.floor((wrap(lon)+180)*width/360-.5),y=clamp(Math.floor((90-lat)*height/180-.5),0,height-2);
      const k=y*width+(x+width)%width,l=y*width+(x+1)%width;
      const a=values[k]>=0,b=values[l]>=0,c=values[k+width]>=0,d=values[l+width]>=0;
      if(a===d&&b===c)return reference(lon,lat);
      return smooth(lon,lat);
    };
  }
  function equalAreaElevation(values,width,height){
    return gridField(values,width,height,true);
  }

  function gridField(values,width,height,equalArea=false){
    return (lon,lat)=>{
      const x=(wrap(lon)+180)*width/360-.5;
      const latitude=equalArea?.5+.5*Math.sin(lat*radians):(90-lat)/180;
      const y=clamp(latitude*height-.5,0,height-1);
      const col=Math.floor(x),row=Math.floor(y),u=x-col,v=y-row;
      const a=(col+width)%width,b=(a+1)%width,c=row*width,d=Math.min(height-1,row+1)*width;
      return (values[c+a]*(1-u)+values[c+b]*u)*(1-v)+(values[d+a]*(1-u)+values[d+b]*u)*v;
    };
  }

  // A continuous scalar surface defines the boundaries of the filled density bands.
  function densityAreas(values,width,height,equalArea=false){
    const field=gridField(values,width,height,equalArea);
    const settled=gridField(Uint8Array.from(values,n=>Number(n>0)),width,height,equalArea);
    return (lon,lat)=>{
      const t=clamp((settled(lon,lat)-.22)/.24,0,1);
      return t>0?AtlasScales.density.index(field(lon,lat)*t*t*(3-2*t)):0;
    };
  }

  // Categories follow the sign of the surface, even where an interpolation
  // triangle crosses sea level. The lookup stays within that same triangle.
  function surfaceCell(heights,width,height) {
    return (lon,lat,z)=>{
      const x=(wrap(lon)+180)*width/360-.5;
      const y=clamp((90-lat)*height/180-.5,0,height-1);
      const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
      const left=(ix+width)%width,right=(ix+1)%width;
      const top=iy*width,bottom=Math.min(iy+1,height-1)*width;
      const lower=u+v>1;
      const a=lower?bottom+right:top+left,b=top+right,c=bottom+left;
      const wb=lower?1-v:u,wc=lower?1-u:v,wa=1-wb-wc;
      const dry=z>=0;
      let best=-1,weight=-1;
      if((heights[a]>=0)===dry){best=a;weight=wa;}
      if((heights[b]>=0)===dry&&wb>weight){best=b;weight=wb;}
      if((heights[c]>=0)===dry&&wc>weight)best=c;
      return best===-1?a:best;
    };
  }

  function zoomLimit(radiusKm,baseRadius,ratio,minKmPerPixel){
    return radiusKm/(baseRadius*ratio*minKmPerPixel);
  }

  function scaleLabel(km){
    return (km<1?Math.round(km*1000)+' м':km.toFixed(1)+' км')+'/пиксель в центре';
  }

  // A fixed, continuous displacement in geographic coordinates. Its small
  // gradient preserves the topology of the reference coastline.
  function coastDisplacement(radiusKm,detail){
    const kmPerDegree=radiusKm*radians;
    const bands=detail.bands.map(([wavelength,amplitude],i)=>[
      Math.round(360*kmPerDegree/wavelength), amplitude/kmPerDegree, detail.seed+8191*i,
    ]);
    function noise(x,size,seed){
      const lower=Math.floor(x),u=x-lower,t=u*u*(3-2*u);
      function hash(i){
        let value=Math.imul((i+size)%size,1597334677)^seed;
        value=Math.imul(value^(value>>>15),2246822519);
        return (value>>>0)/2147483648-1;
      }
      return hash(lower)*(1-t)+hash(lower+1)*t;
    }
    function offset(unit,north){
      let shift=0;
      for(const [size,amplitude,seed] of bands){
        shift+=amplitude*noise(unit*size,size,north?seed^0x7f4a7c15:seed);
      }
      return shift;
    }
    const poleFade=lat=>clamp(90-Math.abs(lat),0,1);
    // Two shears keep adjacent islands and shores from crossing. The reverse
    // uses the same calculation with the known output longitude.
    return {
      move(lon,lat){
        const fade=poleFade(lat);
        const east=lon+offset((lat+90)/360,false)*fade;
        return [east,lat+offset((wrap(east)+180)/360,true)*fade];
      },
      source(lon,lat,output){
        const north=offset((wrap(lon)+180)/360,true);
        let y=lat-north*poleFade(lat);
        if(poleFade(y)<1){
          for(let i=0;i<5;i++)y=lat-north*poleFade(y);
        }
        output[0]=lon-offset((y+90)/360,false)*poleFade(y);
        output[1]=y;
        return output;
      },
    };
  }

    // Combine overlapping island outlines without moving a single exterior vertex.
  // Used for simple rings without holes or coincident edges.
  function islandUnion(rings,first){
    const fixed=rings.slice(0,first),loops=rings.slice(first).map(raw=>{
      const r=raw.filter(([x,y],i)=>x!==raw[(i+1)%raw.length][0]||y!==raw[(i+1)%raw.length][1]);
      let area=0;
      for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];area+=a[0]*b[1]-b[0]*a[1]}
      if(area<0)r.reverse();
      return {r,box:extent(r),inside:polygonClassifier([r]),other:[],cuts:new Map()};
    });
    const overlap=([a,b,c,d],[e,f,g,h])=>a<=f&&b>=e&&c<=h&&d>=g;
    function cut(obj,i,t,p){
      if(!obj.cuts.has(i))obj.cuts.set(i,[]);
      obj.cuts.get(i).push({t,p});
    }
    for(let i=0;i<loops.length;i++)for(let j=0;j<i;j++){
      const A=loops[i],B=loops[j];
      if(!overlap(A.box,B.box))continue;
      A.other.push(B);B.other.push(A);
      for(let k=0;k<A.r.length;k++){
        const a=A.r[k],b=A.r[(k+1)%A.r.length];
        const left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0]),low=Math.min(a[1],b[1]),high=Math.max(a[1],b[1]);
        if(!overlap([left,right,low,high],B.box))continue;
        for(let l=0;l<B.r.length;l++){
          const c=B.r[l],d=B.r[(l+1)%B.r.length];
          if(Math.min(c[0],d[0])>right||Math.max(c[0],d[0])<left||Math.min(c[1],d[1])>high||Math.max(c[1],d[1])<low)continue;
          const x=b[0]-a[0],y=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],det=x*v-y*u;
          if(!det)continue;
          const t=((c[0]-a[0])*v-(c[1]-a[1])*u)/det,w=((c[0]-a[0])*y-(c[1]-a[1])*x)/det;
          if(t<=0||t>=1||w<=0||w>=1)continue;
          const p=[a[0]+x*t,a[1]+y*t];cut(A,k,t,p);cut(B,l,w,p);
        }
      }
    }
    const edges=new Map();
    for(const {r,cuts,other} of loops){
      if(!other.length){fixed.push(r);continue}
      for(let i=0;i<r.length;i++){
        let a=r[i];
        const segment=b=>{
          if(!other.some(o=>o.inside((a[0]+b[0])/2,(a[1]+b[1])/2)))edges.set(a,b);
          a=b;
        };
        if(cuts.has(i))for(const hit of cuts.get(i).sort((a,b)=>a.t-b.t))segment(hit.p);
        segment(r[(i+1)%r.length]);
      }
    }
    while(edges.size){
      const start=edges.keys().next().value,path=[];let p=start;
      do{
        if(!edges.has(p))throw Error('Разомкнутая береговая линия архипелага');
        path.push(p);const next=edges.get(p);edges.delete(p);p=next;
      }while(p!==start);
      fixed.push(path);
    }
    return fixed;
  }
  function coastDetail(profile,rings,lines,baseHeight,regional,firstIsland){
    const settings=profile.geography.shoreDetail;
    const transform=coastDisplacement(profile.radiusKm,settings);
    const kmPerDegree=profile.radiusKm*radians;
    const maxShift=settings.bands.reduce((a,[,amplitude])=>a+amplitude,0);
    const step=settings.stepKm/kmPerDegree;
    function densify(points,closed){
      const output=[];
      let longitude=points[0][0];
      for(let i=1;i<points.length+Number(closed);i++){
        const a=points[i-1],b=points[i%points.length];
        const dx=wrap(b[0]-a[0]),dy=b[1]-a[1];
        const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/step));
        for(let j=0;j<count;j++){
          output.push(transform.move(longitude+dx*j/count,a[1]+dy*j/count));
        }
        longitude+=dx;
      }
      if(!closed)output.push(transform.move(longitude,points.at(-1)[1]));
      return output;
    }
    // Keep dense coastlines in bounded runs for fast rejection at local zoom.
    function runs(points){
      const result=[];
      for(let i=0;i<points.length-1;i+=48)result.push(points.slice(i,i+49));
      return result;
    }
    let detailedRings=rings?.map((ring,i)=>{const pts=densify(ring,true);return regional?pts.map(pt=>regional(pt,i)):pts});
    if(firstIsland!=null)detailedRings=islandUnion(detailedRings,firstIsland);
    if(regional?.room&&detailedRings){
      // A periodic moving average at three physical scales rounds isolated
      // corners. Limit displacement near protected roads and stream mouths.
      for(const radius of [18,6,2]){
        detailedRings=detailedRings.map(ring=>{
          const count=ring.length,n=Math.min(Math.floor(count/8),Math.round(radius/settings.stepKm));
          if(!n)return ring;
          let sx=0,sy=0;
          for(let j=-n;j<=n;j++){const p=ring[(j+count)%count];sx+=p[0];sy+=p[1]}
          return ring.map(([x,y],i)=>{
            const dx=sx/(2*n+1)-x,dy=sy/(2*n+1)-y;
            const a=ring[(i+count-n)%count],b=ring[(i+n+1)%count];
            sx+=b[0]-a[0];sy+=b[1]-a[1];
            const weight=Math.min(radius===18?.48:.31,regional.room(x,y)*.20/(.001+kmPerDegree*Math.hypot(dx,dy)));
            return [x+dx*weight,y+dy*weight];
          });
        });
      }
    }

    const detailedLines=detailedRings?detailedRings.flatMap(ring=>runs([...ring,ring[0]])):
      lines.map(line=>densify(line,false));
    if(!baseHeight)return {rings:detailedRings,lines:detailedLines,maxShift,move:transform.move};

    // Invert the displacement only inside the coastal band. Away from the
    // shoreline, the original relief and watershed cells stay in place.
    const size=1440, rows=720, tile=360/size, band=new Uint8Array(size*rows);
    for(const line of lines){
      for(const [lon,lat] of line){
        const x=Math.floor((wrap(lon)+180)/tile),y=Math.floor((lat+90)/tile);
        for(let j=Math.max(0,y-1);j<=Math.min(rows-1,y+1);j++){
          for(let i=x-1;i<=x+1;i++)band[j*size+(i+size)%size]=1;
        }
      }
    }
    const source=[];
    const height=(lon,lat,field=baseHeight)=>{
      const x=Math.floor((wrap(lon)+180)/tile), y=clamp(Math.floor((lat+90)/tile),0,rows-1);
      if(!band[y*size+x])return field(lon,lat);
      const h=field(lon,lat);
      // Fade the displacement into the reference topography by elevation.
      transform.source(lon,lat,source);
      const corrected=field(...source);
      if(Math.abs(corrected)<40||h*corrected<=0)return corrected;
      const blend=clamp((180-Math.abs(h))/120,0,1);
      return h+(corrected-h)*blend;
    };
    return {rings:detailedRings,lines:detailedLines,height,maxShift,move:transform.move};
  }

    // Continuous relief on the unit sphere. Both the height and the directional
  // slope come from the same cubic interpolation. Small octaves fade before
  // they become narrower than a screen pixel.
  function terrainDetail(profile){
    const R=profile.radiusKm,age=profile.ageGyr;
    const values=new Float32Array(65536);
    let seed=profile.geography.shoreDetail.seed;
    for(let i=0;i<values.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      values[i]=seed/2147483648-1;
    }
    const field=(i,j,k)=>values[(Math.imul(i,27179)^Math.imul(j,39419)^Math.imul(k,11987))&65535];
    const bands=[215,97,43,19,8.5,3.8,1.7];
    const layers=bands.map((km,i)=>({km,amp:Math.pow(.54,i),phase:i*31.7,cs:Math.cos(.41+i*2.39),sn:Math.sin(.41+i*2.39)}));
    const output={height:0,shade:0};
    return function sample(lon,lat,z,pixelKm){
      const u=lon*radians,v=lat*radians,s=Math.sin(u),c=Math.cos(u),t=Math.sin(v),m=Math.cos(v);
      const wet=z<0,abs=Math.abs(z);
      const mountain=Math.min(1,abs/(wet?1550:1250));
      const strength=wet?.38+.5*mountain:.25+(1.45-age*.083)*mountain;
      const fade=Math.min(1,abs/(wet?85:135));
      let height=0,slope=0,bend=0;
      for(const {km,amp,phase,cs,sn} of layers){
        const filter=clamp(km/pixelKm-.85,0,1);
        if(!filter)break;
        const f=R/km,lonC=c*cs-s*sn,lonS=s*cs+c*sn;
        const x=f*m*lonC+phase+bend,y=f*(.8*m*lonS-.6*t)-phase+.6*bend,w=f*(.6*m*lonS+.8*t)+phase*.47-.4*bend;
        const east=lonS-t*lonC,side=-lonC-t*lonS;
        const i=Math.floor(x),j=Math.floor(y),k=Math.floor(w),a=x-i,b=y-j,d=w-k;
        const A=a*a*(3-2*a),B=b*b*(3-2*b),D=d*d*(3-2*d);
        const p=field(i,j,k),q=field(i+1,j,k)-p,r=field(i,j+1,k),h=field(i+1,j+1,k)-r;
        const l=field(i,j,k+1),n=field(i+1,j,k+1)-l,o=field(i,j+1,k+1),g=field(i+1,j+1,k+1)-o;
        const lo=p+q*A,hi=l+n*A,by=r+h*A-lo,ty=o+g*A-hi;
        const base=lo+B*by,dz=hi+B*ty-base,noise=base+D*dz;
        const dx=(q+B*(h-q))*(1-D)+(n+B*(g-n))*D,dy=by+(ty-by)*D;
        const gradient=6*(dx*a*(1-a)*east+dy*b*(1-b)*(.8*side-.6*m)+dz*d*(1-d)*(.6*side+.8*m));
        const ridge=Math.sqrt(noise*noise+.0025);
        const weight=amp*filter*(1.1-.36*Math.min(1,Math.abs(bend)));
        height+=weight*(.36-ridge);
        slope+=weight*noise/ridge*gradient*45/Math.sqrt(km);
        bend=noise*.33;
      }
      const offset=height*strength*fade*(wet?107:136);
      output.height=z+clamp(offset,-abs*.60,abs*.60);
      output.shade=Math.tanh(slope*.154)*Math.min(1,strength)*fade*.86;
      return output;
    };
  }
  // Project a sample onto the nearest reach, with a smooth return to the
  // unmodified terrain at the valley rim. Only river tiles allocate lists.
  function valleys(courses,radiusKm){
    const km=radiusKm*radians,w=3600,h=w/2,tiles=new Map(),mask=new Uint8Array(w*h);
    const col=x=>Math.floor((x+180)*10),row=y=>Math.floor((90+y)*10);
    const reach=7.5,dy=reach/km;
    let uphill=0,steps=0,before=0;
    for(const c of courses){
      const p=c.points,z=c.levels;
      before+=c.uphill??0;
      for(let j=1;j<p.length;j++){
        const [x,y]=p[j-1],[u,v]=p[j],scale=Math.max(.08,Math.cos(y*radians));
        const dx=wrap(u-x),limit=dy/scale;
        const segment={x,y,a:dx*scale,b:v-y,scale,z:z[j-1],slope:z[j]-z[j-1]};
        if(segment.slope>1e-6)uphill++;
        steps++;
        for(let l=row(Math.min(y,v)-dy);l<=row(Math.max(y,v)+dy);l++)
          for(let i=col(x+Math.min(0,dx)-limit);i<=col(x+Math.max(0,dx)+limit);i++){
            const k=l*w+(i+w)%w;
            if(!mask[k]){mask[k]=1;tiles.set(k,[])}
            tiles.get(k).push(segment);
          }
      }
    }
    function sample(x,y,height){
      if(height<0)return height;
      const k=row(y)*w+(col(x)+w)%w;
      if(!mask[k])return height;
      let best=dy*dy,target=height;
      for(const e of tiles.get(k)){
        const d=x-e.x,px=(d>180?d-360:d< -180?d+360:d)*e.scale,py=y-e.y;
        const t=clamp((px*e.a+py*e.b)/(e.a*e.a+e.b*e.b||1),0,1);
        const ds=(px-t*e.a)**2+(py-t*e.b)**2;
        if(ds<best){best=ds;target=e.z+t*e.slope}
      }
      const f=Math.sqrt(best)/dy;
      return target+(height-target)*f*f*(3-2*f);
    }
    return {sample,stats:{courses:courses.length,steps,before,uphill}};
  }

  function localRelief(profile) {
    const settings=profile.geography.shoreDetail;
    const scale=Math.round(2*Math.PI*profile.radiusKm/17);
    return (lon,lat,elevation)=>{
      if(!settings||elevation<=0)return elevation;
      const x=lon*radians,y=lat*radians,seed=settings.seed*.071;
      const long=Math.sin(scale*x+3.1*Math.sin(.63*scale*y+seed));
      const short=Math.sin(Math.round(scale*2.7)*x-1.6*Math.sin(scale*1.4*y-seed));
      const transverse=Math.sin(scale*.76*y+2.7*Math.cos(Math.round(scale*.82)*x+seed));
      return elevation+Math.min(elevation*.6,settings.reliefM)*(.51*long+.29*short+.20*transverse)*Math.cos(y);
    };
  }

  function roadHeadings(radiusKm,lon,lat,sections){
    const degree=radiusKm*radians,longitudeKm=degree*Math.max(.04,Math.cos(lat*radians));
    const headings=[];
    for(const points of sections){
      const offset=([x,y])=>[wrap(x-lon)*longitudeKm,(y-lat)*degree];
      const first=offset(points[0]),last=offset(points.at(-1));
      const reverse=Math.hypot(...last)<Math.hypot(...first);
      if(Math.hypot(...(reverse?last:first))>3)continue;
      for(let i=1;i<points.length;i++){
        const [x,y]=offset(points[reverse?points.length-1-i:i]);
        if(Math.hypot(x,y)<2.5)continue;
        const angle=Math.atan2(y,x);
        if(headings.every(other=>Math.cos(angle-other)<.83))headings.push(angle);
        break;
      }
    }
    return headings;
  }

  function urbanNoise(x,y,seed){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    const a=u*u*(3-2*u),b=v*v*(3-2*v);
    function hash(col,row){
      let h=Math.imul(col,374761393)^Math.imul(row,668265263)^seed;
      h=Math.imul(h^(h>>>13),1274126177);
      return ((h^(h>>>16))>>>0)/4294967295;
    }
    const south=hash(i,j)*(1-a)+hash(i+1,j)*a;
    const north=hash(i,j+1)*(1-a)+hash(i+1,j+1)*a;
    return south*(1-b)+north*b;
  }

  function groundTexture(radiusKm){
    // Periodic longitude and a compact continuous noise field at ground scales.
    const columns=Math.round(2*Math.PI*radiusKm/3.2),rows=Math.round(columns/2);
    return (lon,lat)=>{
      const u=(wrap(lon)+180)/360,v=(lat+90)/180;
      const x=u*columns,y=v*rows;
      const slope=Math.max(.08,Math.cos(lat*radians));
      const blend=clamp((1-Math.abs(lat)/90)*6,0,1);
      const a=urbanNoise(x,y,61513),b=urbanNoise(x*.34+y*.11,y*.42,92831);
      const seam=Math.min(u,1-u)*columns*slope;
      const edge=clamp(seam*.25,0,1)*blend;
      return (.57*a+.43*b-.5)*edge;
    };
  }

  function roadClearance(radiusKm,groups,halfWidth={trunk:.42,regional:.27,local:.145,rural:.08}){
    const degree=radiusKm*radians,bands=1440,step=360/bands,tiles=new Map();
    for(const [kind,lines] of Object.entries(groups)){
      const width=halfWidth[kind];
      for(const line of lines)for(let i=1;i<line.length;i++){
        const [lon,lat]=line[i-1],[next,endLat]=line[i],delta=wrap(next-lon);
        const longitudeKm=degree*Math.max(.04,Math.cos((lat+endLat)*radians/2));
        const dx=delta*longitudeKm,dy=(endLat-lat)*degree,length2=dx*dx+dy*dy;
        if(length2===0)continue;
        const road={lon,lat,longitudeKm,dx,dy,length2,width};
        const x=(wrap(lon)+180)/step,y=(lat+90)/step;
        const shift=delta/step,rise=(endLat-lat)/step;
        const ex=width/(longitudeKm*step),ey=width/(degree*step);
        for(let j=Math.max(0,Math.floor(y+Math.min(0,rise)-ey));j<=Math.min(bands/2-1,Math.floor(y+Math.max(0,rise)+ey));j++){
          for(let col=Math.floor(x+Math.min(0,shift)-ex);col<=Math.floor(x+Math.max(0,shift)+ex);col++){
            const key=j*bands+(col%bands+bands)%bands;
            if(!tiles.has(key))tiles.set(key,[]);
            tiles.get(key).push(road);
          }
        }
      }
    }
    return (lon,lat)=>{
      const key=clamp(Math.floor((lat+90)/step),0,bands/2-1)*bands+Math.floor((wrap(lon)+180)/step);
      const roads=tiles.get(key);
      if(!roads)return 0;
      let open=0;
      for(const road of roads){
        const x=wrap(lon-road.lon)*road.longitudeKm,y=(lat-road.lat)*degree;
        const t=clamp((x*road.dx+y*road.dy)/road.length2,0,1);
        const ex=x-road.dx*t,ey=y-road.dy*t;
        const distance2=ex*ex+ey*ey;
        if(distance2>=road.width*road.width)continue;
        const amount=1-Math.sqrt(distance2)/road.width;
        open=Math.max(open,clamp(amount*2.30,0,1));
      }
      return open;
    };
  }

  // Compile fixed polygonal district boundaries in each site's local kilometre frame.
  // An edge index makes the same polygons cheap to sample in every projection.
  function urbanFabric(radiusKm,sites){
    const degree=radiusKm*radians,bands=720,step=360/bands,buckets=new Map();
    const turn=2*Math.PI;
    const directions=[8,16,32].map(sides=>Array.from({length:sides},(_,i)=>
      [Math.cos(i*turn/sides),Math.sin(i*turn/sides)]));
    for(const {lon,lat,population,headings=[],height} of sites){
      if(!(population>0))continue;
      const radius=Math.sqrt(population/(Math.PI*2200));
      const metric=Math.max(.04,Math.cos(lat*radians)),seed=Math.sin(lon*12.934+lat*3.724);
      const heading=headings[0]??seed*Math.PI;
      const districts=[];
      function add(east,north,size,angle,elongation,strength){
        const phase=seed*5+districts.length*1.7;
        const ring=directions[size<1.6?0:size<6?1:2],sides=ring.length;
        const vertices=ring.map(([x,y],i)=>{
          const a=i*turn/sides;
          const shape=1/Math.hypot(Math.cos(a-angle),elongation*Math.sin(a-angle));
          const r=size*shape*(1+.14*Math.sin(3*a+phase)+.12*Math.sin(5*a-phase)+.06*Math.cos(9*a+phase));
          return [x*r,y*r];
        });
        const edges=new Float32Array(2*sides);
        for(let i=0;i<sides;i++){
          const [x,y]=vertices[i],[u,v]=vertices[(i+1)%sides],cross=x*v-y*u;
          edges[2*i]=(v-y)/cross;
          edges[2*i+1]=(x-u)/cross;
        }
        districts.push({east,north,reach:size*1.32,edges,sides,strength});
      }
      add(0,0,radius*.92,heading,1.30,1);
      const satellites=radius<1.6?0:radius<7?2:radius<15?4:6;
      for(let i=0;i<satellites;i++){
        const angle=headings[i]??heading+(i+.3*seed)*2.399963;
        const offset=radius*(.84+.37*Math.sin(seed*5+i*2.7));
        const size=radius*(.43+.08*Math.cos(seed*4+i*1.9));
        add(offset*Math.cos(angle),offset*Math.sin(angle),size,angle,1.46,.74);
      }
      const outskirts=population>=20000&&height>=0;
      const reach=radius*(outskirts?2.45:2)/degree,x=(wrap(lon)+180)/step,y=(lat+90)/step;
      const site={lon,lat,radius,metric,height,outskirts,seed:Math.round(seed*0x7fffffff),districts};
      const minCol=Math.floor(x-reach/(step*metric));
      const maxCol=Math.min(minCol+bands-1,Math.floor(x+reach/(step*metric)));
      for(let j=Math.max(0,Math.floor(y-reach/step));j<=Math.min(bands/2-1,Math.floor(y+reach/step));j++){
        for(let i=minCol;i<=maxCol;i++){
          const key=j*bands+(i%bands+bands)%bands;
          if(!buckets.has(key))buckets.set(key,[]);
          buckets.get(key).push(site);
        }
      }
    }
    function sample(lon,lat,height,landUse){
      const key=clamp(Math.floor((lat+90)/step),0,bands/2-1)*bands+Math.floor((wrap(lon)+180)/step);
      const candidates=buckets.get(key);
      if(!candidates)return 0;
      let occupied=0,managed=0,elevationAtPoint=typeof height==='number'?height:undefined;
      for(const site of candidates){
        const east=wrap(lon-site.lon)*degree*site.metric,north=(lat-site.lat)*degree;
        const outskirts=landUse&&site.outskirts;
        const reach=site.radius*(outskirts?2.45:2);
        if(Math.abs(east)>reach||Math.abs(north)>reach)continue;
        let density=0,access=0;
        for(const district of site.districts){
          const x=east-district.east,y=north-district.north;
          const edgeReach=district.reach*(outskirts?1.52:1);
          if(Math.abs(x)>edgeReach||Math.abs(y)>edgeReach)continue;
          const angle=Math.atan2(y,x);
          const sides=district.sides;
          const i=2*(Math.floor((angle<0?angle+turn:angle)*sides/turn)%sides);
          const fromCentre=district.edges[i]*x+district.edges[i+1]*y;
          density=Math.max(density,clamp((1-fromCentre)*3.2,0,1)*district.strength);
          if(outskirts)access=Math.max(access,clamp((1.52-fromCentre)*1.8,0,1)*district.strength);
        }
        if(!density&&!access)continue;
        elevationAtPoint??=height(lon,lat);
        const elevation=Math.abs(elevationAtPoint-(site.height??elevationAtPoint)),limit=100+site.radius*7;
        if(elevation>=limit)continue;
        const wards=urbanNoise(east*.14,north*.14,site.seed);
        const blocks=urbanNoise(east*.72,north*.72,site.seed^524287);
        const texture=.31+.44*wards+.25*blocks,slope=1-.76*elevation/limit;
        occupied=Math.max(occupied,density*texture*slope);
        if(access)managed=Math.max(managed,access*clamp((wards*.7+blocks*.3-.25)*2,0,1)*slope);
      }
      return landUse&&occupied<.18&&managed>=.24?-managed:occupied;
    }
    const coverage=(lon,lat,height)=>sample(lon,lat,height,false);
    coverage.landUse=(lon,lat,height)=>sample(lon,lat,height,true);
    return coverage;
  }

  function urbanNight(ground,coverage){
    const light=Math.pow(clamp(coverage,0,1),.92);
    return [
      ground[0]*.072+3+250*light,
      ground[1]*.084+4+193*light+31*light*light,
      ground[2]*.115+8+129*light+52*light*light
    ];
  }

  const surfaceUse={
    urban:['#827370','Застройка'],
    managed:['#b8a783','Освоенные окрестности'],
    corridor:['#75604c','Полоса дорожной инфраструктуры','line'],
    shelf:['#8398a4','Шельфовая застройка']
  };
  function landUseClass(use){
    return use>=.18?'urban':use<=-.24?'managed':null;
  }

  function urbanOpacity(coverage){
    const density=clamp(coverage,0,1);
    return density>=.18?.55+.38*density:3.43*density;
  }

  const roadOptics={
    trunk:{day:.07,night:.006,importance:1,corridor:1.10},
    regional:{day:.14,night:.029,importance:.78,corridor:.76},
    local:{day:.34,night:.13,importance:.57,corridor:.48},
    rural:{day:.72,night:.36,importance:.38,corridor:.30}
  };
  function opticalRoad(pixelsPerKm,kind,night=false){
    const road=roadOptics[kind],threshold=night?road.night:road.day;
    const fade=clamp((pixelsPerKm/threshold-1)/(night?1:1.8),0,1);
    if(!fade)return null;
    const alpha=Math.round(fade*road.importance*(night?44:145));
    return {
      color:(night?'#efc097':'#64584f')+alpha.toString(16).padStart(2,'0'),
      width:night?(.56+.36*Math.min(1,pixelsPerKm))*road.importance:
        Math.min(1.05,.34+pixelsPerKm*.50)*road.importance
    };
  }
  function coverRoad(pixelsPerKm,kind){
    const width=pixelsPerKm*roadOptics[kind].corridor;
    return width>=.5?{color:surfaceUse.corridor[0],width}:null;
  }

  function create(profile,input) {
    const settings=profile.geography;
    const mapIds=new Map();
    for(const [id,views] of Object.entries(settings.maps)){
      for(const view of views)mapIds.set(view,id);
    }
    const rings=settings.coast==='polygons'?input.rings:null;
    const lines=rings??coastFromGrid(input.heights,input.width,input.height);
    const height=rings?null:elevationField(input.heights,input.width,input.height);
    const detail=settings.shoreDetail&&coastDetail(profile,rings,lines,rings?null:shoreElevation(input.heights,input.width,input.height,height),input.regional,input.firstIsland);
    let lastView,lastRatio,previous;
    function shore(view,ratio=1){
      if(lastView===view&&lastRatio===ratio)return previous;
      const path=new Path2D();
      const kmPerPixel=profile.radiusKm/((view.radius??view.width/(2*Math.PI))*ratio);
      const fine=detail&&(input.regional||detail.maxShift/kmPerPixel>.24);
      for(const line of fine?detail.lines:lines)trace(line,view,ratio,path,!!rings&&!fine);
      lastView=view;lastRatio=ratio;previous=path;
      return path;
    }
    return {
      mapId:mode=>mapIds.get(mode),rings:detail?.rings??rings,shore,
      land:rings?(view,ratio)=>polygonFill(detail?.rings??rings,view,ratio):null,
      height:detail?.height??height,
      baseHeight:height,
      referenceHeight:height&&detail?(lon,lat)=>detail.height(lon,lat,height):height,
      terrain:terrainDetail(profile),localRelief:localRelief(profile),
      coastPoint:detail?.move??((lon,lat)=>[lon,lat]),
    };
  }

  function strokeBatch(ctx,lines,view,style,ratio=1) {
    const path=new Path2D();
    for(const points of lines)trace(points,view,ratio,path,style.closed);
    ctx.setLineDash(style.dash??[]);
    ctx.strokeStyle=style.color;
    ctx.lineWidth=style.width;
    ctx.stroke(path);
  }

  function stroke(ctx,points,view,style,ratio=1){
    strokeBatch(ctx,[points],view,style,ratio);
  }

  const frames=new WeakMap(), previews=new WeakMap(), coastMasks=new WeakMap(), emissions=new WeakMap();
  function diffuseCityLight(ctx,pixels,width,height,left,right,top,bottom){
    let light=emissions.get(ctx);
    if(light?.length!==width*height){light=new Uint8Array(width*height);emissions.set(ctx,light);}
    for(let y=top;y<bottom;y++){
      for(let x=left;x<right;x++){
        const i=y*width+x,k=i*4;
        light[i]=pixels[k+3]?Math.max(0,pixels[k]-62):0;
      }
    }
    for(let y=top+1;y<bottom-1;y++){
      for(let x=left+1;x<right-1;x++){
        const i=y*width+x,k=i*4;
        if(!pixels[k+3])continue;
        const glow=(light[i-1]+light[i+1]+light[i-width]+light[i+width])*.034;
        pixels[k]+=glow;
        pixels[k+1]+=glow*.76;
        pixels[k+2]+=glow*.46;
      }
    }
  }

  const radianceFrames=new WeakMap();
  function lightingFrame(ctx,width,height,ratio,view,source,preview){
    const size=width*height;
    let field=radianceFrames.get(ctx);
    if(field?.length!==size){field=new Float32Array(size);radianceFrames.set(ctx,field);}
    else field.fill(0);
    const km=source.radiusKm/((view.radius??view.width/(2*Math.PI))*ratio);
    const grid=preview||km<1.6?1:km<10?2:3;
    const point=[];
    function sample(x,y,lon,lat){
      if(!source.near(lon,lat))return 0;
      if(grid===1)return source.sample(lon,lat);
      let light=0;
      for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){
        if(view.lookup((x+(i+.5)/grid)/ratio,(y+(j+.5)/grid)/ratio,point)){
          light+=source.sample(point[0],point[1]);
        }
      }
      return light/(grid*grid);
    }
    const reach=clamp(Math.round(1.7/km),1,4);
    function apply(pixels,left,right,top,bottom){
      for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
        const i=y*width+x,k=i*4;
        if(!pixels[k+3])continue;
        const a=x-reach>=left?field[i-reach]:0,b=x+reach<right?field[i+reach]:0;
        const c=y-reach>=top?field[i-reach*width]:0,d=y+reach<bottom?field[i+reach*width]:0;
        const glow=(a+b+c+d)*.104;
        const light=field[i]+glow;
        if(light<=0)continue;
        const exposure=1-Math.exp(-2.04*light);
        // Keep faint light warm while the strongest transport and port lights
        // approach white. Colours are mapped only after area integration.
        const white=clamp((exposure-.35)/.56,0,1);
        pixels[k]+=(255-pixels[k])*exposure;
        pixels[k+1]+=(241-pixels[k+1])*exposure*(.76+.22*white);
        pixels[k+2]+=(224-pixels[k+2])*exposure*(.54+.43*white);
      }
    }
    return {field,sample,apply};
  }

  function raster(ctx,width,height,ratio,view,at,antialiasCoast=false,night=false,source,preview=false) {
    let image=frames.get(ctx);
    if(!image||image.width!==width||image.height!==height){
      image=ctx.createImageData(width,height);
      frames.set(ctx,image);
    }
    const pixels=image.data,point=[];
    const angularPixel=1/(ratio*(view.radius||view.width/(2*Math.PI)));
    const light=source&&lightingFrame(ctx,width,height,ratio,view,source,preview);
    let shore;
    if(antialiasCoast){
      shore=coastMasks.get(ctx);
      if(shore?.length!==width*height){shore=new Uint8Array(width*height);coastMasks.set(ctx,shore);}
      else shore.fill(0);
    }
    const left=view.radius?Math.max(0,Math.floor((view.cx-view.radius)*ratio)):0;
    const right=view.radius?Math.min(width,Math.ceil((view.cx+view.radius)*ratio)):width;
    const top=view.radius?Math.max(0,Math.floor((view.cy-view.radius)*ratio)):0;
    const bottom=view.radius?Math.min(height,Math.ceil((view.cy+view.radius)*ratio)):height;
    for(let y=top;y<bottom;y++){
      for(let x=left;x<right;x++){
        const k=(y*width+x)*4;
        if(!view.lookup((x+.5)/ratio,(y+.5)/ratio,point)){
          pixels[k+3]=0;continue;
        }
        const land=at(point[0],point[1],pixels,k,point[2],angularPixel);
        if(shore&&typeof land==='boolean')shore[k/4]=land?2:1;
        if(light)light.field[k/4]=light.sample(x,y,point[0],point[1]);
        pixels[k+3]=255;
      }
    }
    if(shore){
      const sample=new Uint8ClampedArray(3);
      let r,g,b,count;
      function visit(x,y){
        if(!view.lookup(x/ratio,y/ratio,point))return;
        at(point[0],point[1],sample,0,point[2],angularPixel);
        r+=sample[0];g+=sample[1];b+=sample[2];count++;
      }
      for(let y=top;y<bottom;y++){
        for(let x=left;x<right;x++){
          const i=y*width+x,side=shore[i],opposite=3-side;
          if(!side)continue;
          if(!(x>left&&shore[i-1]===opposite||x+1<right&&shore[i+1]===opposite||
              y>top&&shore[i-width]===opposite||y+1<bottom&&shore[i+width]===opposite))continue;
          r=0;g=0;b=0;count=0;
          visit(x+.25,y+.25);visit(x+.75,y+.25);visit(x+.25,y+.75);visit(x+.75,y+.75);
          if(count){pixels[i*4]=r/count;pixels[i*4+1]=g/count;pixels[i*4+2]=b/count;}
        }
      }
    }
    for(let y=0;y<height;y++){
      const start=y*width*4;
      if(y<top||y>=bottom)pixels.fill(0,start,start+width*4);
      else{
        pixels.fill(0,start,start+left*4);
        pixels.fill(0,start+right*4,start+width*4);
      }
    }
    if(light)light.apply(pixels,left,right,top,bottom);
    else if(night)diffuseCityLight(ctx,pixels,width,height,left,right,top,bottom);
    ctx.putImageData(image,0,0);
  }

  function renderFrame(ctx,view,{ratio=1,sample,overlay,preview=false,antialiasCoast=false,night=false,lighting}){
    const {width,height}=ctx.canvas;
    viewport(view,width/ratio,height/ratio);
    if(preview){
      let small=previews.get(ctx);
      if(!small){
        small=document.createElement('canvas').getContext('2d');
        previews.set(ctx,small);
      }
      const reduced=ratio*.48,w=Math.ceil(width*.48),h=Math.ceil(height*.48);
      if(small.canvas.width!==w||small.canvas.height!==h){small.canvas.width=w;small.canvas.height=h;}
      raster(small,w,h,reduced,view,sample,false,false,lighting,true);
      ctx.save();
      ctx.resetTransform();
      ctx.clearRect(0,0,width,height);
      ctx.drawImage(small.canvas,0,0,width,height);
      ctx.restore();
    }else raster(ctx,width,height,ratio,view,sample,antialiasCoast,night,lighting);
    if(!overlay)return;
    ctx.save();
    ctx.setTransform(ratio,0,0,ratio,0,0);
    overlay(ctx,view);
    ctx.restore();
  }

  function motion(requestDraw){
    let timer=0;
    return {
      update(){
        clearTimeout(timer);
        timer=setTimeout(()=>{timer=0;requestDraw();},125);
        requestDraw();
      },
      finish(){if(timer){clearTimeout(timer);timer=0;requestDraw();}},
      active:()=>timer!==0,
    };
  }

  function exportSize(value){
    if(value==='ultra'||value==='6144')return {width:6144,viewportRatio:3};
    if(value==='high'||value==='3072')return {width:3072,viewportRatio:2};
    return {width:1536,viewportRatio:1};
  }

  function opticalView(mode){
    return mode==='space'||mode==='surface'?'day':mode;
  }

  function atmosphere(button,mode,changed) {
    const query=new URLSearchParams(location.search);
    const parameter=query.get('atmosphere'),legacyAtmosphere=query.get('view')==='space';
    let override=parameter===null?null:parameter==='on';
    function enabled(){return override??(mode()==='day'&&legacyAtmosphere);}
    function sync(){button.setAttribute('aria-pressed',String(enabled()));}
    button.addEventListener('click',()=>{
      override=!enabled();
      const url=new URL(location.href);
      url.searchParams.set('atmosphere',override?'on':'off');
      if(location.protocol==='https:'||location.protocol==='http:')history.replaceState(null,'',url);
      sync();
      if(!button.dataset.switching)changed();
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

  return {valleys,create,globe,flat,viewport,visible,stroke,strokeBatch,polygonClassifier,polygonFill,elevationField,equalAreaElevation,gridField,densityAreas,surfaceCell,roadHeadings,roadClearance,groundTexture,urbanFabric,urbanNight,surfaceUse,landUseClass,urbanOpacity,opticalRoad,coverRoad,zoomLimit,scaleLabel,raster,renderFrame,motion,exportSize,opticalView,atmosphere,air};
})();

const AtlasTools=(()=>{
 if(typeof document==='undefined')return {};
 const style=document.createElement('style');
 style.textContent='.atlas-tools{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:10px 0}.atlas-tools button{border:1px solid #547789;border-radius:6px;padding:8px 12px;background:#1a3549;color:#edfaff;font:500 13px system-ui;cursor:pointer}.atlas-tools button:hover,.atlas-tools button[aria-pressed=true]{background:#26645f;border-color:#82d8c6}.atlas-tools output{color:#c7e7ef;flex:1 1 270px;line-height:1.55;font:13px/1.5 system-ui}.atlas-tools output:empty{display:none}';
 document.head.append(style);
 function panel(actions){
  const box=document.createElement('div'),info=document.createElement('output');
  box.className='atlas-tools';
  for(let [label,fn] of Object.entries(actions)){
   const btn=document.createElement('button');btn.type='button';btn.textContent=label;
   btn.onclick=()=>fn(btn);box.append(btn);
  }
  box.append(info);
  const el=document.getElementById('stage')||document.querySelector('canvas').parentElement;
  el.before(box);return info;
 }
 function lights(ctx,view,sites,radius){
  const pp=(view.radius??view.width/(2*Math.PI))/radius;
  const gain=Math.min(1,.27/pp);
  ctx.save();ctx.globalCompositeOperation='screen';
  for(const s of sites){
   if(s.population<12000&&pp<.09)continue;
   const [x,y,d]=view.project(s.lon,s.lat);if(d<.02)continue;
   const strength=Math.min(1,Math.pow(s.population/1800000,.34))*(s.factor??1);
   const r=(1.1+4.4*strength)*Math.min(1.7,.84+pp*3);
   if(x< -r||y< -r||x>ctx.canvas.width+r||y>ctx.canvas.height+r)continue;
   const grad=ctx.createRadialGradient(x,y,0,x,y,r);
   grad.addColorStop(0,'#fff5dc');grad.addColorStop(.14,'#ffd891ba');grad.addColorStop(.45,'#ffb25d45');grad.addColorStop(1,'#ff9b4200');
   ctx.fillStyle=grad;ctx.globalAlpha=gain*(.15+.67*strength)*Math.min(1,d*4);
   ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  ctx.restore();
 }
 function road(ctx,view,paths,ratio){
  for(const [color,width] of [['#f6a85429',2.7],['#ffca8878',1.04]])
   AtlasGeography.strokeBatch(ctx,paths,view,{color,width},ratio);
 }
 return {lights,road,panel};
})();
let naturalView=typeof location!=='undefined'&&['space','surface'].includes(new URLSearchParams(location.search).get('view'));
function atlasIndex(list,select,zoom){
 const names=['G01 География','G02 Высоты и глубины','G03 Геологические структуры','C01 Климат','C02 Осадки','C03 Природный покров','W01 Реки и водосборы','W02 Озёра и моря','W03 Доступность воды','E01 Ресурсы','E02 Производство пищи','E03 Хозяйственные узлы','S01 Расселение','S02 Плотность населения','T01 Магистрали','T02 Местное сообщение','T03 Подвоз и перебои','H01 Исторические очаги','H02 Современные регионы','V01 Из космоса с атмосферой','V02 Из космоса без атмосферы','V03 День с городами','V04 Ночь с огнями'];
 const box=document.querySelector('.atlas-tools'),menu=document.createElement('select'),btn=document.createElement('button');
 menu.setAttribute('aria-label','Единый реестр карт');menu.id='atlasIndex';menu.style.cssText='max-width:100%;width:auto;height:35px;font:13px system-ui;color:#ecf8ff;background:#183245;border:1px solid #577487;border-radius:6px;padding:0 6px';
 menu.add(new Option('Все 23 представления',''));names.forEach((s,i)=>menu.add(new Option(s,s.slice(0,3))));
 btn.type='button';btn.textContent='500 м/пикс.';btn.onclick=zoom;
 const options=list.split(' '),layer=document.getElementById('layer');
 layer.addEventListener('change',()=>{naturalView=false;menu.value=''},true);
 document.getElementById('variant')?.addEventListener('change',()=>{menu.value=''},true);
 document.getElementById('atmosphere')?.addEventListener('click',event=>{
  if(!event.currentTarget.dataset.switching&&menu.value.startsWith('V'))menu.value='';
 });
 menu.onchange=()=>{
  const i=menu.selectedIndex-1;if(i<0)return;
  naturalView=i===19||i===20;
  if(i>=19){
   const atm=document.getElementById('atmosphere');
   if((atm.getAttribute('aria-pressed')==='true')!==(i===19)){
    atm.dataset.switching='1';
    try{atm.click()}finally{delete atm.dataset.switching}
   }
   document.getElementById('grid').checked=false;
  }
  select(options[i],i);menu.selectedIndex=i+1;
 };
 box.prepend(menu,btn);
}
function dryPosition(x,y,valid){
 if(valid(x,y))return [x,y];
 for(let step=1;step<=160;step++){
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16,u=((x+.003*step*Math.cos(a)/Math.max(.15,Math.cos(y*Math.PI/180))+540)%360)-180,v=y+.003*step*Math.sin(a);
   if(Math.abs(v)<90&&valid(u,v))return [u,v];
  }
 }
 throw Error('Нет сухой точки в окрестности '+x+', '+y);
}

// Intermediate coastal scales in km. Keep the existing sub-kilometre
// sampling and anchor the old shore at surveyed crossings and estuaries.
function regionalShores(model,planet,sections,toGeo){
 const degree=planet.radiusKm*Math.PI/180,mask=new Uint8Array(3600*1800);
 function pin(x,y){
  const u=Math.floor((180+x)*10),v=Math.floor((90+y)*10);
  if(u>=0&&u<3600&&v>=0&&v<1800)mask[v*3600+u]=1;
 }
 function protect(points){
  for(let i=0;i<points.length;i++){
   const [x,y]=points[i], [a,b]=points[i-1]??points[i];
   const count=Math.max(1,Math.ceil(Math.hypot(x-a,y-b)*14));
   for(let j=1;j<=count;j++)pin(a+(x-a)*j/count,b+(y-b)*j/count);
  }
 }
 if(model.roadGeometry){
  for(const rows of [model.cities,model.villages])for(const [,x,y] of rows)pin(x,y);
  for(const group of model.roadGeometry.segments)for(const path of group){
   const line=[];
   for(let i=0;i<path.length;i+=2)line.push([path[i]/1e5,path[i+1]/1e5]);
   protect(line);
  }
  for(const f of sections)if(f.geometry.type==='LineString')protect(f.geometry.coordinates);
 }else{
 for(const group of sections)for(const path of group)protect(path);
 for(const p of [...model.agglomerations,...model.majorCities,...model.mediumCities,...model.smallSettlements,...model.lakes])pin(...toGeo([p.x,p.y]));
 for(const [x,y,a,b] of [...model.streams,...model.riverEnds])protect([toGeo([x,y]),toGeo([a,b])]);
 for(const p of model.trunkRoutes.crossings)protect(p.points.map(toGeo));
 for(const p of model.passages)protect(p.path.map(toGeo));
 for(const p of model.smallSettlements)if(p.sailing)protect(p.sailing.map(toGeo));
 }
 // Two-pass distance transform. Longitude cells are narrower at high latitude.
 const dist=new Float32Array(mask.length);
 for(let i=0;i<mask.length;i++)dist[i]=mask[i]?0:200;
 for(const d of [1,-1]){
  for(let j=d===1?1:1798;j>0&&j<1799;j+=d){
   const east=degree*.1*Math.cos((j*.1-90)*Math.PI/180),north=degree*.1,diag=Math.hypot(east,north);
   for(let i=d===1?1:3598;i>0&&i<3599;i+=d){
    const k=j*3600+i,q=k-d*3600;
    dist[k]=Math.min(dist[k],dist[k-d]+east,dist[q]+north,dist[q-1]+diag,dist[q+1]+diag);
   }
  }
 }
 function clearance(x,y){
  const u=(180+x)*10-.5,v=(90+y)*10-.5,a=Math.floor(u),b=Math.floor(v),k=b*3600+a;
  return Math.max(0,((1-u+a)*dist[k]+(u-a)*dist[k+1])*(1-v+b)+((1-u+a)*dist[k+3600]+(u-a)*dist[k+3601])*(v-b)-17);
 }
 function fb(t,seed){
  const h=i=>{let v=Math.imul(i,1597334677)^seed;v=Math.imul(v^(v>>>15),2246822519);return (v>>>0)/2147483648-1};
  const i=Math.floor(t),u=t-i;
  return h(i)+(h(i+1)-h(i))*u*u*(3-2*u);
 }
 const bands=[[357,71],[159,42],[71,23],[32,11],[14,5.4],[6,2.3]];
 function bend(x,seed){
  let sum=0;
  for(const [size,amplitude] of bands)
   sum+=amplitude*fb(x*degree/size,seed+size*2729+(model.roadGeometry?811:0));
  return sum;
 }
 function shift([x,y],index){
  const distance=clearance(x,y);
  if(!distance)return [x,y];
  const scale=model.roadGeometry?(index>=8?.27:.84):(index>=3?.46:1);
  const dx=Math.max(-.31*distance,Math.min(.31*distance,scale*bend(y,6197)));
  const next=x+dx/degree,limit=.31*clearance(next,y);
  const dy=Math.max(-limit,Math.min(limit,scale*bend(next,1931)));
  return [next,y+dy/degree];
 };
 shift.room=clearance;
 return shift;
}
