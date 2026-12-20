#!/usr/bin/env python3
"""Monta la app nueva en ../../app/ a partir de las mismas fuentes que la guía.

    python3 fotos.py      # solo si cambian las fotos (tarda: baja originales de Commons)
    python3 build_app.py  # exporta el contenido, lo valida y escribe la app

Pasos: node exporta.js (contenido/viaje.json), valida.py (reglas del proyecto), copia de
app.js, app.css y shell.html, mapa de la ruta elegida, calendario, iconos, vídeo de 720p,
manifiesto, service worker y precache.json (la lista que la app guarda para ir sin red).
"""
import hashlib, io, json, os, shutil, subprocess, sys, base64
AQUI = os.path.dirname(os.path.abspath(__file__)); F = os.path.dirname(AQUI)
OUT = os.path.join(os.path.dirname(F), "app"); os.makedirs(OUT, exist_ok=True)
sys.path.insert(0, F)
import extras

subprocess.run(["node", os.path.join(AQUI, "exporta.js")], check=True)
subprocess.run([sys.executable, os.path.join(AQUI, "valida.py")], check=True)

viaje = io.open(os.path.join(AQUI, "contenido", "viaje.json"), encoding="utf-8").read()
io.open(os.path.join(OUT, "viaje.json"), "w", encoding="utf-8").write(json.dumps(json.loads(viaje), ensure_ascii=False, separators=(",", ":")))

# mapa: solo la ruta elegida en agosto, y el relieve como archivo aparte
mapa = json.load(open(os.path.join(F, "mapa.json")))
ruta = mapa["rutas"]["1ago"]
fondo = mapa["fondo"]["src"].split(",", 1)[1]
open(os.path.join(OUT, "fondo_mapa.jpg"), "wb").write(base64.b64decode(fondo))
json.dump({"ruta": {k: ruta[k] for k in ("tramos", "nodos", "diaTramo", "vista")}, "fondo": mapa["fondo"]["caja"]},
          open(os.path.join(OUT, "mapa-ruta.json"), "w"), ensure_ascii=False, separators=(",", ":"))

for f in ("logo.svg", "dm-sans-latin.woff2", "icon-180.png", "icon-192.png", "icon-512.png"):
    shutil.copyfile(os.path.join(F, f), os.path.join(OUT, f))
shutil.copyfile(os.path.join(AQUI, "hero_720.mp4"), os.path.join(OUT, "hero_720.mp4"))
shutil.copyfile(os.path.join(AQUI, "vuelo_ruta.mp4"), os.path.join(OUT, "vuelo_ruta.mp4"))
cal, n = extras.ics(F)
io.open(os.path.join(OUT, "calendario.ics"), "w", encoding="utf-8", newline="").write(cal)

# versión: hash del contenido, el código y las fotos
h = hashlib.sha256()
for f in ("app.js", "app.css", "shell.html", "sw-app.js"):
    h.update(open(os.path.join(AQUI, f), "rb").read())
h.update(viaje.encode()); h.update(open(os.path.join(OUT, "mapa-ruta.json"), "rb").read())
imgdir = os.path.join(OUT, "img")
fotos = sorted(f for f in os.listdir(imgdir) if f.endswith(".avif"))
for f in fotos: h.update(f.encode()); h.update(str(os.path.getsize(os.path.join(imgdir, f))).encode())
version = h.hexdigest()[:12]

for f in ("app.js", "app.css"):
    shutil.copyfile(os.path.join(AQUI, f), os.path.join(OUT, f))
io.open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(
    io.open(os.path.join(AQUI, "shell.html"), encoding="utf-8").read().replace("__VERSION__", version))
io.open(os.path.join(OUT, "sw.js"), "w", encoding="utf-8").write(
    io.open(os.path.join(AQUI, "sw-app.js"), encoding="utf-8").read().replace("__VERSION__", version))
json.dump({"name": "China 2027", "short_name": "China 27", "lang": "es", "start_url": "./#hoy", "scope": "./",
           "display": "standalone", "background_color": "#F9F7F4", "theme_color": "#F9F7F4",
           "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
                     {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]},
          io.open(os.path.join(OUT, "manifest.webmanifest"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# lo que se guarda para ir sin red: todo menos las fotos grandes (se guardan al verlas) y el vídeo
archivos = ["./", "index.html", "app.js?v=" + version, "app.css?v=" + version, "viaje.json", "mapa-ruta.json",
            "fondo_mapa.jpg", "dm-sans-latin.woff2", "manifest.webmanifest", "logo.svg", "icon-180.png", "icon-192.png",
            "icon-512.png", "calendario.ics", "img/indice.json"] + ["img/" + f for f in fotos if not f.endswith("-l.avif")]
json.dump({"version": version, "archivos": archivos}, open(os.path.join(OUT, "precache.json"), "w"), separators=(",", ":"))
peso = sum(os.path.getsize(os.path.join(OUT, a.split("?")[0])) for a in archivos if a != "./")
print("app: versión %s, %d archivos para ir sin red (%.1f MB), %d fotos AVIF en total, calendario con %d fechas"
      % (version, len(archivos), peso / 1048576, len(fotos), n))
