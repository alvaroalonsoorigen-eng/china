#!/usr/bin/env python3
"""Monta index.html: plantilla + datos + mapa + fotos, todo en un archivo.

    python3 mapa.py     # recalcula el mapa (contorno, tramos y días)
    python3 build.py    # escribe ../index.html
"""
import io, json, os

BASE = os.path.dirname(os.path.abspath(__file__))
tpl = io.open(os.path.join(BASE, "plantilla-svg.html"), encoding="utf-8").read()

for marca, fichero in (("/*__ROUTES__*/", "routes.js"),
                       ("/*__SEASONS__*/", "seasons.js"),
                       ("/*__PLACES__*/", "places.js"),
                       ("/*__HISTORIA__*/", "historia.js")):
    assert tpl.count(marca) == 1, "falta el marcador " + marca
    tpl = tpl.replace(marca, io.open(os.path.join(BASE, fichero), encoding="utf-8").read())

# La tipografia DM Sans viaja embebida: el fichero no depende de Google Fonts
import base64
woff = base64.b64encode(open(os.path.join(BASE, "dm-sans-latin.woff2"), "rb").read()).decode()
fuente = ("@font-face{font-family:'DM Sans';font-style:normal;font-weight:100 1000;"
          "font-display:swap;src:url(data:font/woff2;base64," + woff + ") format('woff2');"
          "unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122;}")
assert tpl.count("/*__FONT__*/") == 1, "falta el marcador /*__FONT__*/"
tpl = tpl.replace("/*__FONT__*/", fuente)

# El video de portada va como archivo aparte (hero_wall.mp4 junto a index.html): asi la
# pagina se pinta sin esperar 12 MB. Sin el archivo, se ve la foto de portada.

mapa = json.load(open(os.path.join(BASE, "mapa.json")))
tpl = tpl.replace("/*__MAPDATA__*/{}", json.dumps(mapa, separators=(",", ":"), ensure_ascii=False))

import urllib.parse
# Logo del viaje (Gran Muralla al amanecer): favicon y marca de la cabecera
logo_svg = open(os.path.join(BASE, "logo.svg"), encoding="utf-8").read().strip()
logo_uri = "data:image/svg+xml," + urllib.parse.quote(" ".join(logo_svg.split()))
tpl = tpl.replace("/*__FAVICON__*/",
                  '<link rel="icon" href="%s"><style>body.landing .tnmarca i,.seasonbar .nlogo{background:url("%s") center/cover!important}</style>' % (logo_uri, logo_uri))

imgs = json.load(open(os.path.join(BASE, "imgs.json")))
# solo viajan las fotos que algun dato cita
imgs = {k: v for k, v in imgs.items() if ('"%s"' % k) in tpl or ("'%s'" % k) in tpl}
blob = "var IMG=" + json.dumps({k: {"b64": v["b64"]} for k, v in imgs.items()},
                               separators=(",", ":")) + ";"
out = tpl.replace("/*__IMGDATA__*/", blob)
assert "IMGDATA" not in out and "__ROUTES__" not in out and "__MAPDATA__" not in out

destino = os.path.join(os.path.dirname(BASE), os.environ.get("OUTNAME", "index.html"))
io.open(destino, "w", encoding="utf-8").write(out)
import extras
extras.genera(BASE, os.path.dirname(destino), out)
print("%s: %.2f MB · %d fotos · %d itinerarios en el mapa"
      % (os.path.basename(destino), os.path.getsize(destino) / 1048576, len(imgs), len(mapa["rutas"])))
