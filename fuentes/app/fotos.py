"""Fotos de la app en AVIF y tres tamaños, a partir de imgs.json y de Wikimedia Commons.

  {clave}-s.avif  miniatura de 360 px, para listas
  {clave}-m.avif  800 px, la de la ficha (sale de la foto ya verificada de imgs.json)
  {clave}-l.avif  1600 px, para el visor (se baja el original de Commons; si falla, no hay)

Solo procesa las fotos que cita contenido/viaje.json. Los originales se guardan en
_originales/ (no se publican). Uso: python3 fotos.py   Usa sips, de macOS.
"""
import base64, json, os, subprocess, sys, time, urllib.parse, urllib.request
AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(AQUI, "..", "..", "app", "img"); ORIG = os.path.join(AQUI, "_originales")
os.makedirs(SALIDA, exist_ok=True); os.makedirs(ORIG, exist_ok=True)
imgs = json.load(open(os.path.join(AQUI, "..", "imgs.json")))
v = json.load(open(os.path.join(AQUI, "contenido", "viaje.json")))
usadas = set()
def mira(o):
    if isinstance(o, dict):
        for k, x in o.items():
            if k in ("foto", "k") and isinstance(x, str): usadas.add(x)
            else: mira(x)
    elif isinstance(o, list):
        for x in o: mira(x)
mira(v)
faltan = sorted(k for k in usadas if k not in imgs)
assert not faltan, "fotos citadas que no existen: %s" % faltan
UA = {"User-Agent": "GuiaViajePersonal/1.0 (uso privado)"}

def sips(src, dst, ancho, q):
    if os.path.exists(dst): return
    subprocess.run(["sips", "-Z", str(ancho), "-s", "format", "avif", "-s", "formatOptions", str(q), src, "--out", dst],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

# 1) urls de 1600 px en Commons, de 40 en 40
urls = {}
claves = sorted(usadas); pend = [k for k in claves if not os.path.exists(os.path.join(ORIG, k + ".jpg"))]
for i in range(0, len(pend), 40):
    lote = pend[i:i + 40]
    nombre = lambda s: urllib.parse.unquote(s.split("/wiki/")[-1]).replace("File:", "").replace("_", " ")
    tit = {"File:" + nombre(imgs[k]["src"]): k for k in lote}
    q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url",
                                "iiurlwidth": 1600, "titles": "|".join(tit)})
    try:
        d = json.load(urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + q, headers=UA), timeout=40))
    except Exception as e:
        print("lote sin respuesta:", e); continue
    norm = {n["to"]: n["from"] for n in d["query"].get("normalized", [])}
    for p in d["query"]["pages"].values():
        t = norm.get(p["title"], p["title"])
        if t in tit and p.get("imageinfo"): urls[tit[t]] = p["imageinfo"][0].get("thumburl") or p["imageinfo"][0]["url"]
# 2) bajar originales
for k, u in urls.items():
    dst = os.path.join(ORIG, k + ".jpg")
    for intento in range(3):
        try:
            open(dst, "wb").write(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()); break
        except Exception as e:
            print("reintento", k, e); time.sleep(10 * (intento + 1))
    time.sleep(1.2)
# 3) convertir
tmp = os.path.join(ORIG, "_m"); os.makedirs(tmp, exist_ok=True)
sin_l = []
for k in claves:
    m = os.path.join(tmp, k + ".jpg")
    if not os.path.exists(m): open(m, "wb").write(base64.b64decode(imgs[k]["b64"]))
    sips(m, os.path.join(SALIDA, k + "-s.avif"), 360, 40)
    sips(m, os.path.join(SALIDA, k + "-m.avif"), 800, 50)
    o = os.path.join(ORIG, k + ".jpg")
    if os.path.exists(o) and os.path.getsize(o) > 20000: sips(o, os.path.join(SALIDA, k + "-l.avif"), 1600, 45)
    else: sin_l.append(k)
json.dump({"usadas": claves, "sin_grande": sin_l, "creditos": {k: urllib.parse.unquote(imgs[k]["src"].split("/wiki/")[-1]).replace("File:", "").replace("_", " ") for k in claves}},
          open(os.path.join(SALIDA, "indice.json"), "w"), ensure_ascii=False)
tot = sum(os.path.getsize(os.path.join(SALIDA, f)) for f in os.listdir(SALIDA))
print("fotos: %d, sin versión grande: %d, peso total %.1f MB" % (len(claves), len(sin_l), tot / 1048576))
