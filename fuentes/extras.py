"""Archivos que acompañan a index.html: app instalable, modo sin conexión y calendario.

- manifest.webmanifest e icon-*.png: para instalarla en la pantalla de inicio.
- sw.js: service worker que guarda la guía en el móvil. Su versión es el hash de
  index.html, así que cada publicación nueva se descarga sola la siguiente vez que se abre.
- calendario.ics: las fechas de compra de seasons.js con alarmas en hora de España.
- hero_wall.mp4: el vídeo de portada, copiado tal cual.
"""
import datetime as dt, hashlib, io, json, os, re, shutil, unicodedata
from zoneinfo import ZoneInfo

MAD, PEK, UTC = ZoneInfo("Europe/Madrid"), ZoneInfo("Asia/Shanghai"), dt.timezone.utc
MESES = {"marzo": 3, "abril": 4, "mayo": 5, "junio": 6, "julio": 7, "agosto": 8}


def slug(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:60]


def tareas(base):
    """Lee la lista check de agosto en seasons.js (una tarea por línea)."""
    txt = io.open(os.path.join(base, "seasons.js"), encoding="utf-8").read()
    ago = txt[txt.index('label:"AGOSTO"'):]
    ago = ago[ago.index("check:["):]
    out = []
    for linea in ago.splitlines()[1:]:
        linea = linea.strip()
        if linea.startswith("]"):
            break
        if linea.startswith('["'):
            out.append(json.JSONDecoder().raw_decode(linea)[0])
            if linea.rstrip(",").endswith("]]"):
                break
    assert out, "no se encontró la lista check de agosto en seasons.js"
    return out


def fecha(cuando):
    c = cuando.lower()
    if "finales de marzo" in c:
        d = dt.date(2027, 3, 25)
    elif "antes de salir" in c:
        d = dt.date(2027, 7, 29)
    else:
        m = re.search(r"(\d+) de (marzo|abril|mayo|junio|julio|agosto)", c)
        if not m:
            return None
        d = dt.date(2027, MESES[m.group(2)], int(m.group(1)))
    h = re.search(r"(\d\d):(\d\d) de pekín", c)
    if h:
        return dt.datetime(d.year, d.month, d.day, int(h.group(1)), int(h.group(2)), tzinfo=PEK)
    return dt.datetime(d.year, d.month, d.day, 9, 0, tzinfo=MAD)


def esc(t):
    t = re.sub(r"<[^>]+>", "", t)
    return t.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", " ")


def pliega(l):
    b = l.encode("utf-8"); out = []
    while len(b) > 74:
        corte = 74
        while (b[corte] & 0xC0) == 0x80:
            corte -= 1
        out.append(b[:corte].decode()); b = b" " + b[corte:]
    out.append(b.decode())
    return "\r\n".join(out)


def ics(base):
    sello = "20261206T000000Z"
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//china27//guia//ES", "CALSCALE:GREGORIAN",
         "METHOD:PUBLISH", "X-WR-CALNAME:China 2027, compras", "X-WR-TIMEZONE:Europe/Madrid"]
    n = 0
    for cuando, titulo, texto in tareas(base):
        ini = fecha(cuando)
        if not ini:
            continue
        n += 1
        u = ini.astimezone(UTC)
        hora_es = ini.astimezone(MAD).strftime("%H:%M")
        desc = "%s (%s, %s en España). %s" % (titulo, cuando, hora_es, texto)
        L += ["BEGIN:VEVENT", "UID:%s@china27" % slug(titulo), "DTSTAMP:" + sello,
              "DTSTART:" + u.strftime("%Y%m%dT%H%M%SZ"),
              "DTEND:" + (u + dt.timedelta(minutes=30)).strftime("%Y%m%dT%H%M%SZ"),
              pliega("SUMMARY:" + esc("China: " + titulo)), pliega("DESCRIPTION:" + esc(desc)),
              "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + esc("Mañana: " + titulo)[:60],
              "TRIGGER:-P1D", "END:VALARM",
              "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + esc("Ahora: " + titulo)[:60],
              "TRIGGER:-PT15M", "END:VALARM", "END:VEVENT"]
    L.append("END:VCALENDAR")
    return "\r\n".join(L) + "\r\n", n


def genera(base, destino, html):
    version = hashlib.sha256(html.encode("utf-8")).hexdigest()[:12]
    for f in ("icon-180.png", "icon-192.png", "icon-512.png", "hero_wall.mp4"):
        shutil.copyfile(os.path.join(base, f), os.path.join(destino, f))
    man = {"name": "China 2027", "short_name": "China 27", "lang": "es", "start_url": "./",
           "scope": "./", "display": "standalone", "background_color": "#F9F7F4",
           "theme_color": "#C53026",
           "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
                     {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}
    io.open(os.path.join(destino, "manifest.webmanifest"), "w", encoding="utf-8").write(
        json.dumps(man, ensure_ascii=False, indent=1))
    cal, n = ics(base)
    io.open(os.path.join(destino, "calendario.ics"), "w", encoding="utf-8", newline="").write(cal)
    sw = io.open(os.path.join(base, "sw-plantilla.js"), encoding="utf-8").read().replace("__VERSION__", version)
    io.open(os.path.join(destino, "sw.js"), "w", encoding="utf-8").write(sw)
    print("extras: sw.js versión %s, manifiesto, 3 iconos, vídeo y calendario con %d fechas" % (version, n))
