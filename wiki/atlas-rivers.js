/* Chart a drainage graph within its modeled valley at any display resolution. */
'use strict';
globalThis.AtlasRivers=(()=>{
  const wrap=lon=>((lon+540)%360)-180;
  const difference=(a,b)=>wrap(a-b);
  const mix=(a,b,t)=>a+(b-a)*t;
  const between=(a,b,t)=>[wrap(a[0]+difference(b[0],a[0])*t),mix(a[1],b[1],t)];
  const span=(a,b)=>Math.hypot(difference(a[0],b[0])*Math.cos((a[1]+b[1])*Math.PI/360),a[1]-b[1]);

  function shoreBetween(a,b,heightAt) {
    let dry=a,wet=b;
    for(let i=0;i<18;i++) {
      const halfway=between(dry,wet,.5);
      if(heightAt(...halfway)>=0) dry=halfway;
      else wet=halfway;
    }
    return dry;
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

  return {curves,shoreBetween,extendToShore,deltaRoute};
})();
