"""Run with python + Playwright against the generated wiki served over HTTP."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip("/") if len(sys.argv)>1 else "http://localhost:8000/wiki"
with sync_playwright() as runtime:
    browser = runtime.chromium.launch()
    for name in ("borea-globe", "scylla-globe", "tsremin-atlas"):
        errors = []
        page = browser.new_page(viewport={"width":1100, "height":760})
        page.set_default_timeout(200000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"{base}/{name}.html?view=night")
        page.wait_for_function("window.atlasAudit && (atlasAudit().ready || atlasAudit().routes)")
        menu = page.locator("#atlasIndex")
        assert menu.locator("option").count() == 24
        for i in range(1,24):
            menu.select_option(index=i)
            page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
            assert page.locator("#legend").inner_text().strip(), (name,i)
            if i==7 and name.startswith("borea"):
                page.select_option("#basinChoice",index=4)
            if i==14 and name.startswith("scylla"):
                for habitat in (1,2,3,0):
                    page.select_option("#habitat",index=habitat)
            if i==17:
                page.locator(".atlas-tools button").last.click()
                assert page.locator(".atlas-tools output").inner_text().strip()
            if i in (12,23):
                with page.expect_download() as result:
                    page.locator("#downloadTexture").click()
                assert Path(result.value.path()).read_bytes()[:8] == bytes.fromhex("89504e470d0a1a0a")
        report = page.evaluate("atlasAudit()")
        if "census" in report:
            assert report["census"]["alignment"]["remaining"] == 0
            assert report["census"]["population"] == 1500000000
            assert report["components"] == 1 and report["access"]["count"] == 0
            assert not any(x["broken"] or x["transfers"] for x in report["routes"].values())
        elif "basins" in report:
            assert page.evaluate("terrainAudit.outlines") == 52
            assert report["coast"] == 0 and len(report["basins"]) == 35
            assert sum(report["hubs"].values()) == 5187
        else:
            assert page.evaluate("terrainAudit.outlines") == 10
            assert page.evaluate("auditRoadVertices()") == 0
            assert report["mismatch"] == 0 and report["population"] == 1500000000
        page.locator(".atlas-tools button").first.click()
        page.wait_for_function("Array.from(document.querySelectorAll('canvas')).some(c=>Math.abs(+c.dataset.kmPerPixel-.5)<1e-5)")
        page.set_viewport_size({"width":390,"height":844})
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        assert not errors, (name,errors)
        print(name, report)
        page.close()
    browser.close()
