/* Chart a drainage graph within its modeled valley at any display resolution. */
'use strict';
globalThis.AtlasRivers=(()=>{
  const wrap=lon=>((lon+540)%360)-180;
  const difference=(a,b)=>wrap(a-b);
  const mix=(a,b,t)=>a+(b-a)*t;
  const between=(a,b,t)=>[wrap(a[0]+difference(b[0],a[0])*t),mix(a[1],b[1],t)];
  const span=(a,b)=>Math.hypot(difference(a[0],b[0])*Math.cos((a[1]+b[1])*Math.PI/360),a[1]-b[1]);

  const radians=Math.PI/180;

  function localReach(a,b) {
    const metric=Math.max(.035,Math.cos((a[1]+b[1])*radians/2));
    const dx=difference(b[0],a[0])*metric,dy=b[1]-a[1];
    const length=Math.hypot(dx,dy);
    return {
      length,
      at(t,offset=0){
        return [wrap(a[0]+(dx*t-dy*offset/length)/metric),a[1]+dy*t+dx*offset/length];
      },
    };
  }

  // Fill short reaches between drainage anchors. Terrain controls the room
  // for bends and each original junction and mouth keeps its coordinates.
  function refine(points,heightAt,profile) {
    const degreeKm=profile.radiusKm*radians;
    const {stepKm,riverBendKm,seed}=profile.geography.shoreDetail;
    const output=[points[0]];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],reach=localReach(a,b),km=reach.length*degreeKm;
      if(km<=stepKm){output.push(b);continue;}
      const start=heightAt(...a),end=heightAt(...b);
      const gradient=Math.abs(start-end)/km;
      const amplitude=Math.min(km*.14,riverBendKm/(1+gradient/8))/degreeKm;
      const count=Math.ceil(km/stepKm);
      const phase=(Math.sin(a[0]*59.13+a[1]*23.91+seed*.013)*.5+.5)*Math.PI*2;
      for(let j=1;j<count;j++){
        const t=j/count,center=reach.at(t),z=heightAt(...center);
        const bend=amplitude*Math.sin(Math.PI*t)**2*
          (.68*Math.sin(phase+t*km*.19)+.32*Math.sin(phase*.64+t*km*.43));
        const candidate=reach.at(t,bend);
        const h=heightAt(...candidate);
        output.push(h>=0&&h<=Math.max(0,z)+12&&h>=z-65?candidate:center);
      }
      output.push(b);
    }
    return output;
  }

  // Find a local ground corridor through each pair of network anchors.
  // Dynamic programming compares distance and grade between offset stations.
  function road(points,heightAt,profile) {
    const degreeKm=profile.radiusKm*radians;
    const {roadSearchKm}=profile.geography.shoreDetail;
    const result=[];
    let active=[];
    function append(a,b){
      if(active.at(-1)!==a){active=[a];result.push(active);}
      active.push(b);
    }
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],reach=localReach(a,b),length=reach.length*degreeKm;
      if(length<1e-8)continue;
      const count=Math.max(2,Math.ceil(length/8));
      const width=Math.min(roadSearchKm,length*.32)/degreeKm;
      const startHeight=heightAt(...a),endHeight=heightAt(...b);
      let previous=startHeight>=0&&endHeight>=0?[{point:a,h:startHeight,cost:0}]:[];
      for(let j=1;j<=count&&previous.length;j++){
        const t=j/count,options=j===count?[0]:[-1,-.66,-.33,0,.33,.66,1],nodes=[];
        for(const offset of options){
          const point=j===count?b:reach.at(t,offset*width),h=j===count?endHeight:heightAt(...point);
          if(h<0&&j!==count)continue;
          let cost=Infinity,parent=null;
          for(const node of previous){
            const km=span(node.point,point)*degreeKm;
            if(km<1e-8)continue;
            const mid=heightAt(...between(node.point,point,.5));
            const q1=heightAt(...between(node.point,point,.25));
            const q3=heightAt(...between(node.point,point,.75));
            if(Math.min(mid,q1,q3)<0)continue;
            const grade=4*Math.max(Math.abs(q1-node.h),Math.abs(mid-q1),Math.abs(q3-mid),Math.abs(h-q3))/(1000*km);
            const effort=node.cost+km*(1+grade/.045+(grade/.11)**2)+Math.abs(offset)*.014*km;
            if(effort<cost){cost=effort;parent=node;}
          }
          if(parent)nodes.push({point,h,cost,parent});
        }
        previous=nodes;
      }
      const routed=[];
      let end=previous[0];
      while(end?.parent){routed.push(end.point);end=end.parent;}
      if(routed.length){
        let last=a;
        for(const point of routed.reverse()){append(last,point);last=point;}
      }else{
        // An open-water gap in a coarse corridor cannot stand for a road.
        // Retain the land approaches and finish them on the shared shore.
        const samples=Math.max(2,Math.ceil(length/1.5));
        let last=a,dry=startHeight>=0;
        for(let j=1;j<=samples;j++){
          const point=j===samples?b:reach.at(j/samples),next=heightAt(...point)>=0;
          if(dry&&next)append(last,point);
          else if(dry)append(last,shoreBetween(last,point,heightAt));
          else if(next)append(shoreBetween(point,last,heightAt),point);
          last=point;
          dry=next;
        }
      }
    }
    return result;
  }

  function roadRouter(heightAt,profile){
    const segments=new Map();
    return points=>{
      const sections=[];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],left=a.join(','),right=b.join(',');
        const reverse=right<left;
        const key=reverse?right+'|'+left:left+'|'+right;
        if(!segments.has(key))segments.set(key,road(reverse?[b,a]:[a,b],heightAt,profile));
        const pieces=segments.get(key);
        for(let j=0;j<pieces.length;j++){
          const piece=reverse?pieces[pieces.length-1-j].slice().reverse():pieces[j];
          const section=sections.at(-1),end=section?.at(-1);
          if(end&&end[0]===piece[0][0]&&end[1]===piece[0][1])section.push(...piece.slice(1));
          else sections.push(piece.slice());
        }
      }
      return sections;
    };
  }

  function shoreBetween(a,b,heightAt) {
    let dry=a,wet=b;
    for(let i=0;i<18;i++) {
      const halfway=between(dry,wet,.5);
      if(heightAt(...halfway)>=0) dry=halfway;
      else wet=halfway;
    }
    return dry;
  }

  function estuary(points,radiusKm,widthKm,lengthKm){
    const degreeKm=radiusKm*radians,banks=[[],[]];
    let remaining=0;
    for(let i=points.length-1;i>=1;i--){
      const a=points[i-1],b=points[i],reach=localReach(a,b),km=reach.length*degreeKm;
      if(km<1e-8)continue;
      const fraction=1-Math.min(1,remaining/lengthKm);
      const width=widthKm*(.12+.88*fraction*fraction)/degreeKm/2;
      banks[0].push(reach.at(1,width));
      banks[1].push(reach.at(1,-width));
      if(remaining+km>=lengthKm){
        const head=reach.at(1-(lengthKm-remaining)/km);
        banks[0].push(head);
        banks[1].push(head);
        break;
      }
      remaining+=km;
    }
    return [...banks[0],...banks[1].reverse()];
  }

  function extendToShore(a, before, heightAt, limit=.9) {
    if(heightAt(...a)<=0) return a;
    const metric=Math.max(.18,Math.cos(a[1]*Math.PI/180));
    const direction=Math.atan2(a[1]-before[1],difference(a[0],before[0])*metric);
    let best=a, score=Infinity;
    for(let n=0;n<16;n++) {
      const turn=n*Math.PI/8, angle=direction+turn;
      const east=Math.cos(angle)/metric, north=Math.sin(angle);
      for(let distance=.06;distance<=limit;distance+=.06) {
        const b=[wrap(a[0]+east*distance),a[1]+north*distance];
        if(heightAt(...b)>=0) continue;
        const cost=distance*(1+.45*(1-Math.cos(turn)));
        if(cost<score){score=cost;best=shoreBetween(a,b,heightAt)}
        break;
      }
    }
    return best;
  }

  function curves(edges,heightAt,step=.09) {
    const incoming=new Map(), outgoing=new Map(), key=p=>p.join(',');
    for(const {a,b} of edges) {
      const start=key(a),end=key(b);
      outgoing.set(start,b);
      incoming.set(end,incoming.has(end)?null:a);
    }
    return edges.map(edge=>{
      const {a,b}=edge, start=key(a), end=key(b);
      const before=incoming.get(start)??a;
      const after=incoming.get(end)===null?b:outgoing.get(end)??b;
      const length=span(a,b);
      if(length<1e-8) return {...edge,points:[a,b]};
      const left=Math.min(.5,length/(length+span(before,a)));
      const right=Math.min(.5,length/(length+span(b,after)));
      const dx=difference(b[0],a[0]),dy=b[1]-a[1];
      const tx=difference(b[0],before[0])*left, ty=(b[1]-before[1])*left;
      const ux=difference(after[0],a[0])*right, uy=(after[1]-a[1])*right;
      const count=Math.max(2,Math.ceil(length/step)), points=[a];
      for(let j=1;j<count;j++){
        const t=j/count, t2=t*t, t3=t2*t;
        const along=3*t2-2*t3, upstream=t3-2*t2+t, downstream=t3-t2;
        const x=wrap(a[0]+along*dx+upstream*tx+downstream*ux);
        const y=a[1]+along*dy+upstream*ty+downstream*uy;
        const z=heightAt(x,y);
        const reference=heightAt(...between(a,b,t));
        // Avoid new marine crossings or jumping into adjacent terrain.
        if(z<0 || z>Math.max(0,reference)+80) return {...edge,points:[a,b]};
        points.push([x,y]);
      }
      points.push(b);
      return {...edge,points};
    });
  }

  // Search for an optional lowland distributary. The caller supplies the
  // receiving sea, incoming runoff, wave/tide screen and valley limits.
  function deltaRoute(start, excluded, neighbors, height, eligibleSea, maxSteps=6) {
    const queue=[start], parent=new Map([[start,null]]), depth=new Map([[start,0]]);
    const maximum=Math.min(100,height(start)+12);
    for(let i=0;i<queue.length;i++) {
      const current=queue[i], steps=depth.get(current);
      if(steps===maxSteps) continue;
      for(const next of neighbors(current)) {
        if(parent.has(next)||excluded.has(next))continue;
        const z=height(next);
        if(z<0){
          if(!eligibleSea(next)||steps<2)continue;
          const path=[next];
          for(let cell=current;cell!==null;cell=parent.get(cell))path.push(cell);
          return path.reverse();
        }
        if(z>maximum || z>height(current)+14)continue;
        parent.set(next,current);
        depth.set(next,steps+1);
        queue.push(next);
      }
    }
    return [];
  }

  return {curves,refine,road,roadRouter,shoreBetween,extendToShore,deltaRoute,estuary};
})();
