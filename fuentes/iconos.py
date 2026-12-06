"""Genera los iconos de la app (bandera de China) en 180, 192 y 512 px.
Uso: ~/.local/bin/uv run --with pillow python iconos.py"""
from PIL import Image, ImageDraw
import re
P = ["5.00,2.00 5.67,4.07 7.85,4.07 6.09,5.35 6.76,7.43 5.00,6.15 3.24,7.43 3.91,5.35 2.15,4.07 4.33,4.07",
     "9.14,2.51 9.62,1.97 9.25,1.34 9.91,1.63 10.39,1.08 10.33,1.80 11.00,2.09 10.29,2.25 10.22,2.97 9.85,2.35",
     "11.01,4.14 11.66,3.82 11.56,3.10 12.07,3.62 12.72,3.30 12.38,3.95 12.88,4.47 12.17,4.34 11.83,4.99 11.73,4.27",
     "11.04,6.73 11.76,6.70 11.96,6.00 12.21,6.68 12.94,6.66 12.37,7.10 12.62,7.79 12.01,7.38 11.44,7.83 11.64,7.13",
     "9.22,8.38 9.90,8.63 10.35,8.06 10.32,8.79 11.00,9.05 10.30,9.24 10.26,9.96 9.87,9.36 9.16,9.55 9.62,8.98"]
for n in (180, 192, 512):
    S = 4 * n; s = S / 512 * 30; dx = S / 2 - 7.55 * s; dy = S / 2 - 5.52 * s
    im = Image.new("RGB", (S, S), "#DE2910"); d = ImageDraw.Draw(im)
    for p in P:
        pts = [(float(x) * s + dx, float(y) * s + dy) for x, y in (q.split(",") for q in p.split())]
        d.polygon(pts, fill="#FFDE00")
    im.resize((n, n), Image.LANCZOS).save("icon-%d.png" % n, optimize=True)
print("iconos ok")
