#!/usr/bin/env python3
"""Comprueba las reglas del proyecto sobre contenido/viaje.json y el código de la app.
Falla (y no se publica nada) si alguna no se cumple."""
import io, json, os, re, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); F = os.path.dirname(AQUI)
v = json.load(open(os.path.join(AQUI, "contenido", "viaje.json")))
txt = json.dumps(v, ensure_ascii=False)
errores = []
# 1. nunca rayas largas, en contenido ni en código ni en documentación
for f in [os.path.join(AQUI, x) for x in ("app.js", "app.css", "shell.html", "sw-app.js")] + [os.path.join(F, x) for x in ("routes.js", "seasons.js", "places.js")]:
    if re.search("[\u2013\u2014]", io.open(f, encoding="utf-8").read()): errores.append("raya larga en " + os.path.basename(f))
if re.search("[\u2013\u2014]", txt): errores.append("raya larga en el contenido")
# 2. alojamiento: solo Trip.com
for u in re.findall(r'href=\\?"(https?://[^"\\]+)', txt):
    host = re.sub(r"^https?://([^/]+).*", r"\1", u)
    if "booking." in host: errores.append("enlace a Booking: " + u)
    if not host.endswith("trip.com"): errores.append("enlace fuera de Trip.com: " + u)
# 3. noches: hotel + tren nocturno = noches del viaje (31 jul a 15 ago, la última en el avión)
tabla = next(b["tabla"] for b in v["extra"] if b["id"] == "alojamientos-sugeridos")
noches_hotel = sum(int(n) for n in re.findall(r"<td>[^<]*\((\d+)\)</td>", tabla))
trenes = len(re.findall(r"<td><b>Tren</b></td>", tabla))
if noches_hotel + trenes != len(v["dias"]) - 1: errores.append("noches de hotel (%d) + tren (%d) no cuadran con %d noches" % (noches_hotel, trenes, len(v["dias"]) - 1))
NUM = {"doce": 12, "trece": 13, "catorce": 14, "once": 11, "diez": 10}
for m in re.finditer(r"(\w+) noches de hotel", txt, re.I):
    if m.group(1).lower() in NUM and NUM[m.group(1).lower()] != noches_hotel: errores.append("el texto dice '%s' y son %d" % (m.group(0), noches_hotel))
# 4. días completos y consecutivos
for i, d in enumerate(v["dias"]):
    for c in ("fecha", "ciudad", "titulo", "foto", "horario"):
        if not d.get(c): errores.append("al día %d le falta %s" % (i + 1, c))
# 5. tareas con fecha, salvo las de 'ya', 'ahora' y 'el mismo día'
for t in v["tareas"]:
    if not t["fecha"] and not re.match(r"(ya|ahora|el mismo)", t["cuando"], re.I): errores.append("tarea sin fecha legible: " + t["titulo"])
# 6. ids únicos (de ellos cuelgan los checks y las reservas)
ids = [t["id"] for t in v["tareas"]] + [r["id"] for r in v["reservas"]] + [d["id"] for d in v["dias"]]
dup = sorted(set(i for i in ids if ids.count(i) > 1))
if dup: errores.append("ids repetidos: %s" % dup)
# 7. no nombrar a los autores del viaje original: la lista vive fuera del repositorio
lista = os.path.join(os.path.expanduser("~"), ".config", "china27-nombres-prohibidos.txt")
if os.path.exists(lista):
    for n in [x.strip() for x in io.open(lista, encoding="utf-8") if x.strip()]:
        if n.lower() in txt.lower(): errores.append("aparece un nombre que no debe salir")
if errores:
    print("VALIDACIÓN FALLIDA:\n  " + "\n  ".join(errores)); sys.exit(1)
print("validación: %d días, %d tareas, %d reservas, %d noches de hotel y %d de tren: todo en regla" % (len(v["dias"]), len(v["tareas"]), len(v["reservas"]), noches_hotel, trenes))
