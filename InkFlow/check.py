"""Run against dist served on port 8030. Requires Playwright, Pillow and pdftoppm."""
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont
import os,subprocess,tempfile
from pathlib import Path
with sync_playwright() as p,tempfile.TemporaryDirectory() as tmp:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--no-proxy-server'])
 page=b.new_page(viewport=dict(width=1360,height=820))
 page.set_default_timeout(6000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8030/')
 page.wait_for_function("!document.getElementById('export').disabled")
 def download(selector,name):
  with page.expect_download(timeout=16000) as dl:page.click(selector)
  path=Path(tmp)/name
  dl.value.save_as(path)
  assert path.stat().st_size>1000
  return path
 def scan(path,control='#uploadFile'):
  page.set_input_files(control,str(path))
  page.wait_for_function("scanStatus.textContent.length>0 && !scanStatus.textContent.startsWith('Reading')")
  print(page.inner_text('#scanStatus')[:55])
  return page.locator('#letters button').count()
 for lang in [0,1]:
  page.click('#openSheet')
  assert page.evaluate("getComputedStyle(document.getElementById('upload')).backgroundColor !== getComputedStyle(document.getElementById('upload')).color")
  page.select_option('#alphabet',str(lang))
  pdf=download('#getSheet','sheet.pdf')
  subprocess.run(['pdftoppm','-scale-to','1528','-singlefile','-png',pdf,str(pdf.parent/'blank')],check=True)
  blank=pdf.parent/'blank.png'
  assert scan(blank)==0 and 'No writing' in page.inner_text('#scanStatus')
  im=Image.open(blank).convert('RGB')
  draw=ImageDraw.Draw(im)
  keys=page.evaluate("async i=>(await import('./scan.js')).alphabets[i]",lang)
  font=ImageFont.truetype('NotoSansDevanagari-Regular.ttf' if lang else 'DejaVuSans.ttf',65)
  for i,key in enumerate(keys):
   x=120+i%8*120;y=293+i//8*150
   l,t,r,bottom=draw.textbbox((0,0),key,font=font)
   draw.text((x-(l+r)/2,y-(t+bottom)/2),key,fill='#172b68',font=font)
  photo=pdf.parent/'photo.jpg'
  assert scan(pdf)==0
  partial=Image.open(blank).convert("RGB")
  ImageDraw.Draw(partial).line([(90,325),(120,258),(150,325)],fill="black",width=6)
  partial.save(photo)
  assert scan(photo)==1
  assert page.locator("#letters button").first.inner_text().strip()==keys[0]
  for angle in [0,90,180,270,5]:
   im.rotate(angle,expand=True,fillcolor='white').save(photo,quality=82)
   assert scan(photo,'#cameraFile')==len(keys),angle
  im.transform(im.size,Image.Transform.QUAD,(-38,-30,15,1530,1070,1550,1100,-20),Image.Resampling.BICUBIC,fillcolor='white').save(photo)
  assert scan(photo)==len(keys)
  if lang==0: assert page.locator("#letters button").count()==62
  page.locator('#letters button').first.click()
  page.click('#importLetters')
  page.reload()
  page.click('#openSheet')
  assert scan(photo)==len(keys)
  if lang==0: assert page.locator("#letters button").count()==62
  assert page.locator('#letters [aria-pressed=true]').count()==1
  page.click('#importLetters')
  page.fill('#text',keys[:4])
  page.wait_for_timeout(200)
  download('#export','image.png')
  page.click('[data-i=book]')
  download('#export','notes.pdf')
  page.click('[data-i=photo]')
  print('saved, restored, protected existing letters, exported PNG/PDF')
 page.fill('#text','Aक')
 page.click('[data-i=film]')
 page.select_option('#speed','3')
 download('#export','video')
 page.click('[data-i=photo]')
 page.click('#myOpen')
 page.fill('#traceLabel','A')
 page.click('#deleteTrace')
 page.click('#traceClose')
 for width in [320,390,768,820,1440]:
  page.set_viewport_size(dict(width=width,height=810))
  page.click('#openSheet')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && sheets.scrollWidth<=sheets.clientWidth'),width
  page.click('#exitSheet')
 page.evaluate('async ()=>{await navigator.serviceWorker.ready;return true}')
 page.context.set_offline(True)
 page.reload()
 page.click('#openSheet')
 assert scan(photo)>0
 assert not errors, errors
 print('video, deletion, responsive layouts and offline rescan passed')
