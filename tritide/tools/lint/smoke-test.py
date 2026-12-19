# Tri-Tide · browser smoke tests · © 2026 Ethan Carson (MIT)
# Needs: pip install playwright && playwright install chromium; npm install axe-core (in this folder)
# Run from the repo root while serving it:  python3 -m http.server 8765  then  python3 tools/lint/smoke-test.py
import asyncio, datetime, json, os, sys
from playwright.async_api import async_playwright
URL = os.environ.get("URL", "http://localhost:8765/index.html")
AXE = open(os.path.join(os.path.dirname(__file__), "node_modules/axe-core/axe.min.js")).read()
SHOTS = os.environ.get("SHOTS")
problems = []
def bad(m): problems.append(m); print("✗", m)

def seed(lang, entries=True, **extra):
  es = [{"id":"a1","day":"2026-12-19","period":"morning","ts":1797689400000,"text":"Made coffee","good":"Smelled amazing","stat":"grit"},
        {"id":"a2","day":"2026-12-19","period":"evening","ts":1797717000000,"text":"Edited a video","good":"","stat":"craft"}] if entries else []
  st = {"settings": {"lang": lang, "onboarded": True, **extra}, "entries": es}
  return f"localStorage.setItem('tritide.v1', {json.dumps(json.dumps(st))})"

async def open_page(b, hour, init, width=390, logo=None, minute=30):
  ctx = await b.new_context(viewport={"width": width, "height": 844}, accept_downloads=True)
  page = await ctx.new_page(); errs = []
  page.on("pageerror", lambda e: errs.append(str(e)))
  page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "favicon" not in m.text else None)
  page.on("dialog", lambda d: (bad(f"native dialog/alert fired: {d.message}"), asyncio.ensure_future(d.dismiss())))
  if logo is not None:
    await page.add_init_script(f"window.__logoOverride={json.dumps(logo)}; Object.defineProperty(window,'TRITIDE_CONFIG',{{configurable:true,set(v){{Object.assign(v,window.__logoOverride);Object.defineProperty(window,'TRITIDE_CONFIG',{{value:v,writable:true}})}}}});")
  await page.clock.install(time=datetime.datetime(2026, 12, 19, hour, minute))
  if init: await page.add_init_script(init)
  await page.goto(URL); await page.clock.run_for(900)
  return ctx, page, errs

async def axe(page, label):
  await page.add_script_tag(content=AXE)
  r = await page.evaluate("axe.run(document,{resultTypes:['violations'],runOnly:['wcag2a','wcag2aa']}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes.slice(0,3).map(x=>x.target.join(' '))})))")
  for v in r:
    if v["impact"] in ("serious", "critical"): bad(f"axe {label}: {v['id']} ({v['impact']}) x{v['n']} e.g. {v['t']}")
    else: print(f"  · axe {label}: {v['id']} ({v['impact']}) x{v['n']}")

async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--no-sandbox"])
    # 1) every language x period: renders, no errors, no horizontal overflow at 320px, a11y
    for lang in ["en", "tp-sp", "tp-sl"]:
      for hour, pid in [(9, "morning"), (16, "evening"), (22, "night")]:
        for w in (320, 390):
          ctx, page, errs = await open_page(b, hour, seed(lang), width=w)
          cls = await page.evaluate("document.body.className")
          if f"p-{pid}" not in cls: bad(f"{lang} {pid}: body class {cls}")
          ow = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
          if ow > 0: bad(f"{lang} {pid} @{w}px: horizontal overflow {ow}px")
          if not await page.locator(".credits .ai-badge").count(): bad(f"{lang} {pid}: AI notice missing")
          if not await page.locator(".credits .logo-frame").count(): bad(f"{lang} {pid}: logo frame missing")
          if w == 390:
            await axe(page, f"{lang}/{pid}/main")
            await page.click("[data-act=settings]"); await page.clock.run_for(300)
            await axe(page, f"{lang}/{pid}/settings")
            if SHOTS: await page.screenshot(path=f"{SHOTS}/s_{lang}_{pid}.png", full_page=True)
          for e in errs: bad(f"{lang} {pid} @{w}: console {e}")
          await ctx.close()
    # 2) XSS: hostile entry, period name, good part
    ctx, page, errs = await open_page(b, 10, seed("en", entries=False))
    await page.evaluate("window.__pwned=0")
    payload = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=2</script>'
    await page.fill("#fText", payload); await page.fill("#fGood", payload); await page.click("[data-act=add]"); await page.clock.run_for(500)
    await page.click("[data-act=settings]"); await page.fill("#pn0", payload); await page.click("[data-act=savePeriods]"); await page.clock.run_for(300)
    await page.click("[data-act=recap]"); await page.clock.run_for(300)
    await page.click("[data-act=history]"); await page.clock.run_for(300)
    pw = await page.evaluate("window.__pwned"); imgs = await page.evaluate("document.querySelectorAll('img[src=x]').length")
    if pw or imgs: bad(f"XSS: pwned={pw} injected imgs={imgs}")
    else: print("✓ XSS payload rendered as text everywhere")
    for e in errs: bad(f"xss: console {e}")
    await ctx.close()
    # 3) missing logo -> placeholder, dark backing, unsafe link ignored
    ctx, page, errs = await open_page(b, 10, seed("en"), logo={"logo": "brand/does-not-exist.png", "logoBacking": "dark", "logoLink": "javascript:alert(1)"})
    await page.clock.run_for(800); await page.wait_for_timeout(300)
    ph = await page.locator(".credits .logo-ph").count(); dark = await page.locator(".credits .logo-frame.dark").count(); js = await page.locator(".logo-frame a").count()
    if not ph: bad("missing logo did not fall back to placeholder")
    if not dark: bad("logoBacking dark not applied")
    if js: bad("unsafe logoLink was rendered")
    if ph and dark and not js: print("✓ missing logo → placeholder, dark backing, unsafe link blocked")
    await ctx.close()
    # 4) real logo loads
    ctx, page, errs = await open_page(b, 10, seed("en"))
    nw = await page.evaluate("new Promise(r=>{const i=document.querySelector('.credits .logo-frame img'); if(!i) return r(-1); i.complete? r(i.naturalWidth): i.onload=()=>r(i.naturalWidth)})")
    if nw <= 0: bad(f"logo did not load (naturalWidth={nw})")
    else: print("✓ placeholder logo loads")
    await ctx.close()
    # 5) period crossing at 13:59:50 -> 14:00
    ctx, page, errs = await open_page(b, 13, seed("en"), minute=59)
    await page.clock.run_for(65000)
    if "p-evening" not in await page.evaluate("document.body.className"): bad("crossing to evening did not happen")
    else: print("✓ period crossing")
    await ctx.close()
    # 6) export/import roundtrip + dedupe, in-app confirm
    ctx, page, errs = await open_page(b, 10, seed("en"))
    await page.click(".entry .x"); await page.clock.run_for(200)
    if not await page.locator("[data-yes]").count(): bad("in-app confirm missing")
    await page.click("[data-no]"); await page.clock.run_for(200)
    n0 = await page.evaluate("window.__tritide.data.entries.length")
    await page.click("[data-act=settings]")
    async with page.expect_download() as dl: await page.click("[data-act=export]")
    f = await (await dl.value).path()
    ctx2 = await b.new_context(); p2 = await ctx2.new_page()
    await p2.add_init_script(seed("en", entries=False)); await p2.goto(URL); await p2.wait_for_timeout(300)
    for _ in range(2): await p2.set_input_files("#importFile", f); await p2.wait_for_timeout(300)
    n2 = await p2.evaluate("window.__tritide.data.entries.length")
    if n0 != 2 or n2 != 2: bad(f"export/import: before={n0} imported={n2}")
    else: print("✓ cancel-delete kept entry; export → import(x2) round trip deduped")
    await ctx.close(); await ctx2.close()
    # 7) garbage import + corrupt storage don't crash
    ctx, page, errs = await open_page(b, 10, "localStorage.setItem('tritide.v1','{not json')")
    await page.set_input_files("#importFile", {"name": "x.json", "mimeType": "application/json", "buffer": b"[1,2,3]"}); await page.clock.run_for(300)
    for e in errs: bad(f"corrupt/garbage: console {e}")
    if not errs: print("✓ corrupt storage + garbage import handled")
    await ctx.close()
    await b.close()
  print("\n" + (f"{len(problems)} problem(s)" if problems else "✓ all smoke tests passed"))
  sys.exit(1 if problems else 0)
asyncio.run(main())
