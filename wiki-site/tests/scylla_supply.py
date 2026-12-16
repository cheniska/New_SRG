"""Run against the exported wiki. The test exposes model data only in this page."""
import json
import os
import sys
from playwright.sync_api import sync_playwright

probe = """window.auditSupply = () => {
  prepareSociety();
  ACCESS ??= accessModel();
  const data = supplyDetails(), terminals = {}, invalid = [];
  for (let i=0; i<CENSUS.cell.length; i++) {
    let k=CENSUS.cell[i], id=WATER.labels[k];
    if (!id || id===WATER.main || CENSUS.env[i]<2) continue;
    const steps = [];
    for (const prev of [ACCESS.localPrev, ACCESS.prev]) {
      while (prev[k]>=0) {
        const q=prev[k];
        if (Z[k]<0 && Z[q]<0 && WATER.labels[k]!==WATER.labels[q]) invalid.push([i,k,q]);
        if ((Z[k]<0)!==(Z[q]<0)) {
          const land=Z[k]<0?q:k;
          if (!ACCESS.transfers[land]) invalid.push([i,k,q]);
          steps.push(land);
        }
        k=q;
      }
    }
    if (!steps.length) invalid.push([i]);
    const used=terminals[id]??={};
    used[steps[0]]=(used[steps[0]]||0)+1;
  }
  // Block one primary shore cell at a time. Search from land and ocean
  // anchors only, so an inland water anchor cannot mimic a through route.
  data.outages = [];
  const queue=new Int32Array(N), next=new Int32Array(N);
  for (const [id,used] of Object.entries(terminals)) for(const key of Object.keys(used)) {
    const cut=Number(key), alternatives={}, missing=[];
    next.fill(-1);
    let tail=0;
    for(const {k} of ACCESS.hubs) if(k!==cut && next[k]<0 && (Z[k]>=0 || WATER.labels[k]===WATER.main)){
      next[k]=k; queue[tail++]=k;
    }
    function visit(k,q) {
      if(q<0 || q>=N || q===cut || next[q]>=0) return;
      if(Z[k]<0 && Z[q]<0 && WATER.labels[k]!==WATER.labels[q]) return;
      if((Z[k]<0)!==(Z[q]<0) && !ACCESS.transfers[Z[k]<0?q:k]) return;
      next[q]=k;queue[tail++]=q;
    }
    for(let i=0;i<tail;i++){
      const k=queue[i],x=k%W;
      visit(k,k-W);visit(k,k+W);
      visit(k,k+(x===0?W-1:-1));visit(k,k+(x===W-1?1-W:1));
    }
    for(let i=0;i<CENSUS.cell.length;i++){
      let k=CENSUS.cell[i];
      if(CENSUS.env[i]<2 || WATER.labels[k]!==Number(id)) continue;
      if(next[k]<0){missing.push(i+1);continue}
      while(Z[k]<0 && next[k]!==k) k=next[k];
      if(Z[k]<0) throw Error('Missing land transfer');
      alternatives[k]=(alternatives[k]||0)+1;
    }
    data.outages.push({id,cut,alternatives,missing});
  }
  const cap=SITES.find(p=>p.type==='capital').id;
  for (const v of Object.values(data.profiles)) {
    const reaches=(edge,node)=>{
      const seen=new Set([v.trunkAnchor]);
      for(const u of seen) for (const e of NET.edges) {
        if(e===edge||e.a===node||e.b===node) continue;
        if(e.a===u||e.b===u) seen.add(e.a===u?e.b:e.a);
      }
      return seen.has(cap);
    };
    v.criticalLinks=NET.edges.filter(e=>!reaches(e,null)).map(e=>[e.a,e.b]);
    v.criticalNodes=SITES.filter(s=>s.id!==cap&&s.id!==v.trunkAnchor&&!reaches(null,s.id)).map(s=>s.id);
  }
  return {...data,terminals,invalid};
};"""
with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page()
    def instrument(route):
        response = route.fetch()
        src = response.text()
        pos = src.rindex("startTerrain();")
        route.fulfill(response=response, body=src[:pos]+probe+src[pos:])
    page.route("**/scylla-globe.js*", instrument)
    page.goto(sys.argv[1].rstrip("/")+"/scylla-globe.html?view=transport")
    page.wait_for_function("window.atlasAudit && atlasAudit().routes", timeout=240000)
    data = page.evaluate("auditSupply()")
    print(json.dumps(data, ensure_ascii=False, indent=2))
    assert len(data["profiles"]) == 4 and all(data["profiles"].values())
    assert sum(sum(t.values()) for t in data["terminals"].values()) == data["counts"]["fineIsolated"]
    assert not data["invalid"]
    assert len(data["outages"]) == sum(len(t) for t in data["terminals"].values())
    for test in data["outages"]:
        assert not test["missing"], test
        assert str(test["cut"]) not in test["alternatives"], test
    browser.close()
