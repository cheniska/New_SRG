from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,hashlib,os
from PIL import Image
target = sys.argv[1]
url = target if target.startswith(('http://', 'https://')) else Path(target).resolve().as_uri()

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu','--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport=dict(width=1100,height=800))
 errors=[]
 p.on('pageerror',lambda e: (errors.append(str(e)),print(str(e)[:160])))
 p.goto(url)
 p.wait_for_function("document.querySelector('main').dataset.interface==='shared'",timeout=45000)
 def frame():
  p.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
 frame()
 print(p.locator('#coords').inner_text())
 import tempfile
 def pick(code):
  p.select_option('#layer' if code[0]!='Z' else '#extra',code)
  frame()
 def digest():
  return hashlib.sha256(p.evaluate("document.querySelector('#globe').toDataURL()").encode()).hexdigest()
 codes=p.eval_on_selector_all('#layer option,#extra option','els=>els.map(e=>e.value).filter(Boolean)')
 assert codes=='G01 G02 G03 C01 C02 C03 W01 W02 W03 E01 E02 E03 S01 S02 T01 T02 T03 H01 H02 V01 V02 V03 V04 Z01 Z02'.split()
 seen=set()
 for code in codes:
  pick(code)
  assert code in p.inner_text('#stats') and p.inner_text('#note') and p.inner_text('#legend')
  d=digest()
  assert d not in seen,code
  seen.add(d)
  if code=='T03':
   p.uncheck('#storm');frame()
   assert d!=digest() and 'Обычный' in p.inner_text('#note')
  print(code,flush=True)
 pick('V01')
 before=digest()
 p.uncheck('#atmosphere');frame()
 assert p.input_value('#layer')=='V02' and before!=digest()
 p.check('#atmosphere');frame()
 assert digest()==before
 p.click('#maxZoom');frame()
 assert '0.50' in p.inner_text('#coords')
 d=digest()
 pick('T03');pick('V01')
 assert d==digest()
 if not p.is_visible('#number'):p.click('.atlas-filters summary')
 p.fill('#number','4640');p.press('#number','Enter');frame()
 assert '3572' in p.inner_text('#selection')
 p.click('#mode');p.check('#grid');frame()
 pick('Z01')
 with tempfile.TemporaryDirectory() as td:
  for size in (0,1536,3072,6144):
   if size:p.select_option('#resolution',index=[1536,3072,6144].index(size))
   with p.expect_download(timeout=100000) as event:
    p.click('#downloadTexture' if size else '#downloadView',timeout=100000)
   dest=Path(td)/'test.png'
   event.value.save_as(dest)
   with Image.open(dest) as im:
    print('PNG',im.size,flush=True)
    assert im.size==((size,size//2) if size else tuple(p.locator('#globe').evaluate('c=>[c.width,c.height]')))
    im.verify()
 p.set_viewport_size(dict(width=390,height=844))
 p.goto(url+'?view=T02&site=4640')
 p.wait_for_function("document.querySelector('#selection').innerText.includes('3572')")
 frame()
 assert p.evaluate('document.documentElement.scrollWidth<=390')
 if not p.is_visible('#focus'):p.click('.atlas-filters summary')
 pick('Z02');p.click('#focus');frame()
 assert p.input_value('#extra')=='Z02'
 p.click('#fullscreen');p.wait_for_function('!!document.fullscreenElement');frame()
 p.click('#fullscreen');p.wait_for_function('!document.fullscreenElement');frame()
 p.locator('#globe').press('ArrowRight');frame()
 pick('S01');p.select_option('#tier','0');frame()
 assert p.input_value('#tier')=='0' 
 assert not errors,errors
 print('25 views and PNG sizes OK')
 # A high-density viewport must actually render all device pixels.
 p=b.new_page(viewport=dict(width=390,height=844),device_scale_factor=3)
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto(url)
 p.wait_for_function("document.querySelector('main').dataset.interface==='shared'",timeout=45000)
 frame()
 size=p.locator('#globe').evaluate('c=>[c.width,c.height,c.clientWidth,c.clientHeight]')
 assert size[:2]==[3*n for n in size[2:]],size
 p.click('.atlas-filters summary');p.click('#belt');p.click('#maxZoom');frame()
 assert '0.50' in p.inner_text('#coords')
 d=digest()
 pick('W01');water=digest()
 assert d!=water
 pick('W02');pick('W01')
 assert digest()==water
 pick('V01')
 assert d==digest()
 p.locator('#globe').click(position={'x':size[2]//2,'y':size[3]//2})
 assert p.inner_text('#coords').split('·')[-1].strip() in p.inner_text('#selection'),p.inner_text('#selection')
 with p.expect_download() as event:p.click('#downloadView')
 with Image.open(event.value.path()) as im:
  assert im.size==tuple(size[:2])
  im.verify()
 assert not errors,errors
 print('DPR 3, repeated terrain and drainage, pointing and PNG OK',size)
