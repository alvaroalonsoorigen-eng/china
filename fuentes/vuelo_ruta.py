"""Vídeo del recorrido en 3D con Blender: la cámara sobrevuela el relieve de China y la línea
de la ruta avanza ciudad a ciudad, con su nombre al llegar.

Usa los mismos datos que el mapa de la app (app/mapa-ruta.json y app/fondo_mapa.jpg), así que
si cambia la ruta basta con volver a montar la app y repetir este paso.

    /Applications/Blender.app/Contents/MacOS/Blender -b -P vuelo_ruta.py -- salida.mp4 [prueba]

Con "prueba" renderiza solo unos fotogramas sueltos en PNG, a baja resolución.
Nota honesta: el relieve es la imagen sombreada de Natural Earth sobre un plano inclinado; la
sensación de montaña viene del sombreado y la perspectiva, no de alturas reales.
"""
import bpy, json, math, os, re, sys
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SALIDA = os.path.abspath(ARGS[0]) if ARGS else os.path.abspath("vuelo_ruta.mp4")
PRUEBA = len(ARGS) > 1 and ARGS[1] == "prueba"
AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(os.path.dirname(AQUI), "app")
M = json.load(open(os.path.join(APP, "mapa-ruta.json")))
R = M["ruta"]
S = 0.01                                   # unidad SVG -> unidad de Blender
FPS = 30
def lin(c): return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4   # sRGB -> lineal
ROJO = (lin(0.773), lin(0.188), lin(0.149), 1); AMBAR = (lin(0.953), lin(0.635), lin(0.086), 1)

def P(x, y, z=0.0): return Vector((x * S, -y * S, z))

# ---------- escena limpia ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = FPS
sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
w = bpy.data.worlds.new("fondo"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.91, 0.89, 0.86, 1)
sc.view_settings.view_transform = "Standard"

def mat_emision(nombre, color, fuerza=1.0):
    m = bpy.data.materials.new(nombre); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial"); e = nt.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value = color; e.inputs[1].default_value = fuerza
    nt.links.new(e.outputs[0], o.inputs[0]); return m

# ---------- el relieve ----------
x, y, ancho, alto = M["fondo"]
bpy.ops.mesh.primitive_plane_add(size=1, location=P(x + ancho / 2, y + alto / 2))
plano = bpy.context.object; plano.scale = (ancho * S, alto * S, 1)
mt = bpy.data.materials.new("relieve"); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear()
o = nt.nodes.new("ShaderNodeOutputMaterial"); e = nt.nodes.new("ShaderNodeEmission"); t = nt.nodes.new("ShaderNodeTexImage")
t.image = bpy.data.images.load(os.path.join(APP, "fondo_mapa.jpg")); t.interpolation = "Cubic"
nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0])
plano.data.materials.append(mt)

# ---------- tramos: curvas que crecen ----------
def tramo_puntos(d, n=40):
    tk = re.findall(r"[MLQC]|-?\d*\.?\d+", d); pts = []; i = 0; cur = None
    while i < len(tk):
        c = tk[i]
        if c == "M": cur = (float(tk[i + 1]), float(tk[i + 2])); pts.append(cur); i += 3
        elif c == "L": cur = (float(tk[i + 1]), float(tk[i + 2])); pts.append(cur); i += 3
        elif c == "Q":
            c1 = (float(tk[i + 1]), float(tk[i + 2])); fin = (float(tk[i + 3]), float(tk[i + 4]))
            for k in range(1, n + 1):
                u = k / n; a = (1 - u) ** 2; b = 2 * (1 - u) * u; cc = u * u
                pts.append((a * cur[0] + b * c1[0] + cc * fin[0], a * cur[1] + b * c1[1] + cc * fin[1]))
            cur = fin; i += 5
        elif c == "C":
            c1 = (float(tk[i + 1]), float(tk[i + 2])); c2 = (float(tk[i + 3]), float(tk[i + 4])); fin = (float(tk[i + 5]), float(tk[i + 6]))
            for k in range(1, n + 1):
                u = k / n; a = (1 - u) ** 3; b = 3 * (1 - u) ** 2 * u; cc = 3 * (1 - u) * u * u; dd = u ** 3
                pts.append((a * cur[0] + b * c1[0] + cc * c2[0] + dd * fin[0], a * cur[1] + b * c1[1] + cc * c2[1] + dd * fin[1]))
            cur = fin; i += 7
        else: i += 1
    return pts

nodos = {n["id"]: n for n in R["nodos"]}
tramos = [t for t in R["tramos"] if not nodos[t["a"]].get("sat")]
m_rojo = mat_emision("rojo", ROJO, 1.2); m_ambar = mat_emision("ambar", AMBAR, 1.2)
m_blanco = mat_emision("blanco", (1, 1, 1, 1), 1.0); m_tinta = mat_emision("tinta", (0.004, 0.005, 0.008, 1), 1.0)

def largo(p): return sum(math.dist(p[i], p[i + 1]) for i in range(len(p) - 1))
INTRO, PAUSA, FINAL = 45, 14, 75
cal = []; f = INTRO
for t in tramos:
    pts = tramo_puntos(t["d"]); L = largo(pts)
    dur = int(22 + 0.22 * L) if t["modo"] != "avion" else int(40 + 0.16 * L)
    cal.append((t, pts, f, f + dur, L)); f += dur + PAUSA
FIN = f + FINAL
sc.frame_start, sc.frame_end = 1, FIN

for t, pts, f0, f1, L in cal:
    cu = bpy.data.curves.new("tramo", "CURVE"); cu.dimensions = "3D"
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for k, (px, py) in enumerate(pts): sp.points[k].co = (*P(px, py, 0.012), 1)
    cu.bevel_depth = 0.022 if t["modo"] == "tren" else 0.014; cu.bevel_resolution = 3; cu.use_fill_caps = True
    ob = bpy.data.objects.new("tramo_" + t["a"], cu); sc.collection.objects.link(ob)
    ob.data.materials.append(m_ambar if t["modo"] == "avion" else m_rojo)
    cu.bevel_factor_end = 0.0; cu.keyframe_insert("bevel_factor_end", frame=f0)
    cu.bevel_factor_end = 1.0; cu.keyframe_insert("bevel_factor_end", frame=f1)
    if t["modo"] == "avion":          # el avión vuela: la línea se eleva en arco
        n = len(pts)
        for k in range(n): sp.points[k].co.z = 0.012 + 0.9 * math.sin(math.pi * k / (n - 1))

for ob in sc.objects:
    ad = ob.data.animation_data if hasattr(ob.data, "animation_data") else None
    if ad and ad.action:
        for fc in getattr(ad.action, "fcurves", []):
            for kp in fc.keyframe_points: kp.interpolation = "SINE"

# ---------- ciudades: punto y nombre al llegar ----------
FUENTE = None
for c in ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf"):
    if os.path.exists(c): FUENTE = bpy.data.fonts.load(c); break
llegada = {tramos[0]["de"]: INTRO - 30}
for t, pts, f0, f1, L in cal: llegada.setdefault(t["a"], f1)
camara_obj = None
etiquetas = []
for nid, fr in llegada.items():
    n = nodos[nid]
    bpy.ops.mesh.primitive_cylinder_add(radius=0.07, depth=0.02, location=P(n["x"], n["y"], 0.02))
    d = bpy.context.object; d.data.materials.append(m_blanco)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.095, depth=0.012, location=P(n["x"], n["y"], 0.012))
    a = bpy.context.object; a.data.materials.append(m_rojo)
    tx = bpy.data.curves.new("nombre", "FONT"); tx.body = n["n"]; tx.size = 0.15
    tx.align_x = {"end": "RIGHT", "middle": "CENTER"}.get(n.get("lado"), "LEFT"); tx.align_y = "CENTER"
    if FUENTE: tx.font = FUENTE
    tx.extrude = 0.003
    to = bpy.data.objects.new("nombre_" + nid, tx); sc.collection.objects.link(to); to.location = P(n["x"], n["y"], 0.03)
    to.data.materials.append(m_tinta)
    etiquetas.append((to, n, fr, d, a))

# ---------- cabeza de la línea ----------
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.05, location=(0, 0, 0)); cabeza = bpy.context.object; cabeza.data.materials.append(m_blanco)

# ---------- cámara: sigue la cabeza con suavidad ----------
def punto(fr):
    """posición de la cabeza de la línea y altura de cámara deseada en ese fotograma"""
    if fr < INTRO: n = nodos[tramos[0]["de"]]; return P(n["x"], n["y"]), 3.2
    for i, (t, pts, f0, f1, L) in enumerate(cal):
        sig = cal[i + 1][2] if i + 1 < len(cal) else FIN
        if fr < sig:
            u = min(1, max(0, (fr - f0) / (f1 - f0))); u = 0.5 - 0.5 * math.cos(math.pi * u)
            k = u * (len(pts) - 1); j = min(int(k), len(pts) - 2); r = k - j
            px = pts[j][0] * (1 - r) + pts[j + 1][0] * r; py = pts[j][1] * (1 - r) + pts[j + 1][1] * r
            z = 0.012 + (0.9 * math.sin(math.pi * u) if t["modo"] == "avion" else 0)
            alto = 2.2 + min(4.0, L * 0.012) * math.sin(math.pi * u) if t["modo"] != "avion" else 3.0 + 3.0 * math.sin(math.pi * u)
            if L < 40: alto = 1.6
            return P(px, py, z), alto
    t, pts, f0, f1, L = cal[-1]; return P(*pts[-1]), 2.2

v = R["vista"]; centro = P(v[0] + v[2] / 2, v[1] + v[3] * 0.62)
cam_d = bpy.data.cameras.new("cam"); cam_d.lens = 32; cam_d.clip_end = 200
cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
obj = bpy.data.objects.new("objetivo", None); sc.collection.objects.link(obj)
tc = cam.constraints.new("TRACK_TO"); tc.target = obj; tc.track_axis = "TRACK_NEGATIVE_Z"; tc.up_axis = "UP_Y"
suav = None; suav_h = None
for fr in range(1, FIN + 1):
    p, h = punto(fr)
    if fr > FIN - FINAL:                     # final: se aleja hasta ver toda la ruta
        u = (fr - (FIN - FINAL)) / FINAL; u = 0.5 - 0.5 * math.cos(math.pi * u)
        p = p.lerp(centro, u); h = h * (1 - u) + 5.0 * u
    suav = p.copy() if suav is None else suav.lerp(p, 0.12)
    suav_h = h if suav_h is None else suav_h + (h - suav_h) * 0.06
    cabeza.location = p; cabeza.keyframe_insert("location", frame=fr)
    obj.location = suav; obj.keyframe_insert("location", frame=fr)
    cam.location = suav + Vector((0, -1.15 * suav_h, suav_h)); cam.keyframe_insert("location", frame=fr)
    k = max(0.7, min(3.2, suav_h / 2.3))          # nombres y puntos crecen al alejarse
    for to, n, fl, d, a in etiquetas:
        ap = max(0.0, min(1.0, (fr - fl + 1) / 9)); ap = ap * ap * (3 - 2 * ap); s = max(0.001, ap * k)
        to.scale = (s, s, s); to.keyframe_insert("scale", frame=fr)
        to.location = P(n["x"] + (n.get("dx", 14) * 0.9) * k, n["y"] + (n.get("dy", 6) * 0.9) * k, 0.12 * k); to.keyframe_insert("location", frame=fr)
        for ob in (d, a): ob.scale = (max(0.001, ap * k * 0.8),) * 2 + (1,); ob.keyframe_insert("scale", frame=fr)
# los nombres miran siempre a la cámara
for to, n, fl, d, a in etiquetas:
    c = to.constraints.new("TRACK_TO"); c.target = cam; c.track_axis = "TRACK_Z"; c.up_axis = "UP_Y"
cabeza.hide_render = False
bpy.ops.object.select_all(action="DESELECT")
for ob in sc.objects:
    ad = ob.animation_data
    if ad and ad.action and ob.name in ("cam", "objetivo"):
        pass

# ---------- salida ----------
r = sc.render
if PRUEBA:
    r.resolution_x, r.resolution_y = 640, 360
    r.image_settings.file_format = "PNG"
    for fr in (20, cal[1][2] + 20, cal[3][3], cal[5][3], cal[-1][2] + 40, FIN - 2):
        sc.frame_set(fr); r.filepath = SALIDA.replace(".mp4", "_f%04d.png" % fr)
        bpy.ops.render.render(write_still=True)
    print("PRUEBA OK, fotogramas:", FIN)
else:
    r.resolution_x, r.resolution_y = 1280, 720
    r.image_settings.media_type = "VIDEO"; r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"; r.ffmpeg.codec = "H264"; r.ffmpeg.constant_rate_factor = "MEDIUM"; r.ffmpeg.ffmpeg_preset = "GOOD"
    r.filepath = SALIDA
    bpy.ops.render.render(animation=True)
    print("VIDEO OK", SALIDA, FIN, "fotogramas")
