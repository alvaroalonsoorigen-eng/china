# AGENTS.md · China 2027, del desierto al futuro

Instrucciones para el agente que abra esta carpeta (Antigravity, Claude Code, Cursor o
cualquier otro). Léelas enteras antes de tocar nada. Están escritas para que puedas
retomar el proyecto sin conocer su historia.

---

## 1. Qué es esto

Un **documento de viaje** que compara **4 rutas** para dos semanas de agosto de 2027.
**Los vuelos están elegidos pero NO comprados** (Air China, 1.045,71 euros por persona al elegirlos; 1.041 a 20 de diciembre de 2026): Madrid a Pekín el sábado 31
de julio a la 01:50, llegada a Pekín a las 18:50; Shanghái Pudong a Barcelona el lunes 16
de agosto a las 00:40, llegada a las 07:55. Todas las rutas van de Pekín a Shanghái. Son
dos hombres de 32 años, ritmo intenso, sin techo de presupuesto, que viven en Zaragoza.

El entregable es **un `index.html` de unos 26 MB** con fotos, tipografía y mapas incrustados
en base64, más sus acompañantes: `sw.js` (modo sin conexión), `manifest.webmanifest` e
iconos (app instalable), `calendario.ics` (fechas de compra con alarmas) y `hero_wall.mp4`
(vídeo de portada, aparte desde el 6 de diciembre de 2026). Sin CDN ni librerías. La
única llamada a red es opcional: las teselas de OpenStreetMap debajo del mapa (ver punto
7). Sin conexión, el mapa vuelve a su contorno propio y todo lo demás funciona igual. El archivo suelto por WhatsApp no sirve en iPhone (no
ejecuta el código): la vía buena es la web instalada en la pantalla de inicio.

Publicado en <https://alvaroalonsoorigen-eng.github.io/china/>

---

## 1 bis. La app nueva (desde el 6 de diciembre de 2026)

Conviven dos versiones generadas de las **mismas fuentes**:

- **La guía** (`index.html` en la raíz, publicada en `/china/`): el documento largo de siempre.
- **La app** (carpeta `app/`, publicada en `/china/app/`): app instalable de muchos archivos
  pequeños, con pantallas Hoy, Días, Reservas, Plan y Guía, modo taxista, reservas con
  localizador e importe (cifradas en el móvil), presupuesto, invitación por enlace y descarga
  completa para ir sin red (unos 11 MB, fotos en AVIF).

La app se monta así (después de tocar `routes.js`, `seasons.js` o `places.js`):

```bash
cd fuentes
python3 build.py            # la guía
python3 app/build_app.py    # la app: exporta, valida y escribe ../app/
node app/prueba.mjs         # 30 comprobaciones en Chrome, sin conexión incluida
python3 app/fotos.py        # solo si cambian las fotos: AVIF en 3 tamaños, baja originales de Commons
```

- `app/exporta.js` convierte las fuentes en `app/contenido/viaje.json` (días con horario por
  campos, tareas con fecha y hora calculadas, reservas, bloques de la guía).
- `app/valida.py` para el montaje si hay rayas largas, enlaces fuera de Trip.com, noches que
  no cuadran, días incompletos, tareas sin fecha o ids repetidos.
- Los ids de checks (`c:`, `d:`, `p:`) son los mismos que en la guía: las dos comparten
  `estado.json`. Las reservas viajan cifradas en el campo `reservas` (la guía lo ignora).
- `servicio/`: servicio de Cloudflare (Workers y D1) **preparado y probado con base simulada,
  no desplegado**: falta que Álvaro cree la cuenta. Instrucciones en `servicio/LEEME.md`.
- **Vídeo 3D del recorrido** (`app/vuelo_ruta.mp4`, 19 s, 720p, en la tarjeta "La ruta" de Hoy, se carga al pulsar y no entra en la descarga sin conexión): lo genera Blender con `fuentes/vuelo_ruta.py` a partir de `app/mapa-ruta.json` y `app/fondo_mapa.jpg`. Rehacer si cambian rutas, desde `fuentes/`: `/Applications/Blender.app/Contents/MacOS/Blender -b -P vuelo_ruta.py -- "$PWD/app/vuelo_ruta.mp4"` (con `prueba` al final saca solo 6 fotogramas).
- El navegador integrado de Claude no admite service workers: el modo sin conexión se prueba
  con `prueba.mjs`.

## 2. Regla de oro antes de editar

**Nunca edites `index.html` a mano.** Es un archivo generado. Cualquier cambio que hagas
ahí se pierde en la siguiente reconstrucción. Se editan las fuentes y se reconstruye.

---

## 3. Estructura

```
China 2027 - Del desierto al futuro/
├── index.html          ← GENERADO. No tocar a mano.
├── AGENTS.md           ← este archivo
├── PROMPT.md           ← diario del proyecto: qué se decidió y por qué
├── LEEME-repositorio.md← el README que se publica en GitHub
├── PUBLICAR.md         ← cómo subir los cambios
├── CRITICA-Y-PLAN.md   ← auditoría del 6 de diciembre de 2026 y plan de cambio por fases
└── fuentes/
    ├── build.py        ← monta el index.html (ejecuta esto)
    ├── routes.js       ← LAS 8 RUTAS: itinerarios, días, textos
    ├── places.js       ← galería "qué se ve exactamente"
    ├── seasons.js      ← mayo vs agosto: pestañas, tablas, checklist
    ├── plantilla-svg.html ← estructura HTML, CSS y motor JS
    ├── plantilla.html  ← SOLO la tabla de coordenadas y nombres (C y N)
    ├── mapa.py         ← genera mapa.json a partir de routes.js
    ├── mapa.json       ← GENERADO por mapa.py. No tocar a mano.
    ├── imgs.json       ← las 63 fotos ya en base64
    ├── hero_wall.mp4   ← vídeo de portada (Muralla en slow motion)
    ├── dm-sans-latin.woff2 ← tipografía embebida
    ├── china-natural-earth.geojson ← contorno del país
    ├── extras.py       ← service worker, manifiesto, calendario .ics (lo llama build.py)
    ├── sw-plantilla.js ← plantilla del service worker
    ├── iconos.py       ← genera icon-*.png (uv run --with pillow python iconos.py)
    └── historico/      ← scripts antiguos de descarga de fotos y parches
```

---

## 4. Cómo reconstruir

```bash
cd "fuentes"
python3 mapa.py     # SOLO si has tocado rutas, tramos o coordenadas
python3 build.py    # siempre: escribe ../index.html
```

Requiere Python 3.9 o posterior (no necesita Pillow; los iconos y los scripts de fotos sí,
vía `uv`). Tarda unos segundos.

**El build es reproducible**: sin cambios en las fuentes, el `index.html` sale byte a
byte idéntico. Verificado el 3 de septiembre de 2026 sobre el commit `d01d5ea`, hash
`da1e85f86f57a73a4dd3d9f048211a9d8ef3e3b71383d98ede2d72b968dfcc73`
(8,37 MB, 63 fotos, 16 itinerarios en el mapa).

Para probar sin pisar el bueno: `OUTNAME="_prueba.html" python3 build.py`.

`build.py` sustituye estos marcadores de `plantilla-svg.html`, y falla con un aviso claro
si alguno falta: `/*__FONT__*/`, `/*__ROUTES__*/`, `/*__SEASONS__*/`,
`/*__PLACES__*/`, `/*__MAPDATA__*/{}`, `/*__FAVICON__*/`, `/*__IMGDATA__*/`.

---

## 5. Dónde se toca cada cosa

| Quiero cambiar | Archivo | Después hay que |
|---|---|---|
| El texto de un día, una parada, un aviso | `routes.js` | `build.py` |
| Añadir o quitar una parada del itinerario | `routes.js` (campo `legs` y `days`) | `mapa.py` y `build.py` |
| Una ruta entera nueva | `routes.js` + coordenadas en `plantilla.html` | `mapa.py` y `build.py` |
| La galería de fotos por sitio | `places.js` | `build.py` |
| Fechas, tablas de vuelos, checklist | `seasons.js` | `build.py` |
| Diseño, colores, CSS, JS del motor | `plantilla-svg.html` | `build.py` |
| Una foto nueva | `imgs.json` (ver punto 8) | `build.py` |

---

## 6. Las 4 rutas y su orden

Desde el 22 de noviembre de 2026 solo quedan cuatro, por decisión de Álvaro. Conservan su
número original, sin renumerar:

1. **La ruta probada, LA ELEGIDA** (`real:true`, `main:true`, rojo `#C53026`): sale de un
   viaje real de 22 noches. Desde el 22 de noviembre de 2026 es la ruta del viaje y la que
   abre la web. Reparto: Pekín 4 noches (3 días completos), Xi'an 2, Chengdú 1 (tarde y
   pandas al abrir), Chongqing 2, Fenghuang 1, Furong 1, Wulingyuan 2 (Tianmen y día y
   medio de parque) y Shanghái 2 (dos días y medio). Se quitó el valle de Wangxian para dar
   días a las ciudades; de Zhangjiajie se vuela directo a Pudong. Las ciudades llevan cada
   día en `<b>Mañana.</b>`, `<b>Tarde.</b>` y `<b>Noche.</b>` (el texto se pinta como HTML).
   Peticiones de Álvaro ya encajadas: spa de 24 horas en Lujiazui la tarde del domingo 15,
   antes del vuelo, y mercados de réplicas (Perlas y Xiushui en Pekín el martes 3, AP Plaza
   en Shanghái el domingo 15).
2. **El triángulo clásico** y 3. **El clásico ampliado** (`classic:true`): circuitos de
   agencia, puestos como referencia. La 2 va por Pekín, Datong, Xi'an, Huangshan, Hangzhou,
   Suzhou y Shanghái; la 3, por Pekín, Xi'an, Chengdú, Leshan, Longji, Yangshuo, Shenzhen
   y Shanghái.
8. **Taiwán, Avatar y el futuro** (azul `#2563EB`), antes la principal y ahora comparativa: Pekín,
   vuelo a Taipéi y Jiufen, Shenzhen, Fenghuang, Furong, Zhangjiajie, Xi'an, Shanghái y
   Suzhou. **Ojo**: es la única que sale de China continental, con dos vuelos
   internacionales (Pekín a Taipéi el lunes 2 y Taipéi a Shenzhen el jueves 5).

**Desde la noche del 22 de noviembre de 2026 la web solo muestra la ruta 1**: las rutas 2, 3
y 8 llevan `oculta:true` (la plantilla filtra `ROUTES` y guarda el total en `ROUTES_TODAS`).
Campos nuevos de cada día de la ruta 1: `c` ciudad, `h` alojamiento con enlaces, `s` spa de
24 h (solo donde existe), `r` mercados de réplicas y `f` fotos extra para la galería.

Las rutas 4 a 7 (Ruta de la Seda, China del sur, gran zigzag, Seda y panda) se retiraron.
Su contenido completo está en `_respaldo/antes-de-vuelos-air-china-2026-11-22/`. Las
galerías de Qinghai, Dunhuang, Zhangye y la Muralla salvaje se fueron con ellas.

Cada itinerario de agosto tiene 16 entradas, de "Sáb 31" (llegada nocturna) a "Dom 15"
(último día y vuelo de las 00:40). Mayo sigue en los datos pero oculto en la web.

La ruta con `main:true` sale como botón propio ("Ruta elegida") y es la que abre la web;
las demás van al desplegable, con separadores automáticos: "De un viaje real", "Clásicos"
y "A vuestra medida". Si se renumera, hay que remapear a la vez `routes.js`,
los `r:[...]` de `places.js`, `seasons.js` y los textos de la plantilla.

---

## 6 bis. Base de datos, vídeos y lo aprendido del viaje real

- **Desde el 20 de diciembre de 2026, sin clave ni invitación**: guía y app leen y guardan a través de un servicio de Cloudflare Workers (`fuentes/servicio-publico/worker.js`, cuenta de Álvaro, dirección https://china27-datos.servicio-publico.workers.dev/). La clave de GitHub vive en el servicio como secreto `GH_TOKEN` y solo toca `estado.json` de `china-datos`. Valida el formato, rechaza campos extraños y no deja desmarcar más de 25 casillas de golpe. Si el servicio no responde (bloqueos de LaLiga en España, red de China), se lee directo de GitHub y los cambios esperan en el móvil. Redesplegar: `cd fuentes/servicio-publico && npx wrangler@4 deploy`.

- **Base de datos en GitHub**: desde el 20 de diciembre de 2026, `estado.json` en el repositorio aparte
  `alvaroalonsoorigen-eng/china-datos` (rama `main`), para que una clave filtrada no pueda tocar la web.
  Los demás no tienen cuenta: entran con un **enlace de invitación** (`#invita=…`, la clave va tras el #)
  que Álvaro genera en Plan con «Copiar enlace de invitación». La rama `datos` de `china` ya no se usa. Guarda `checks` (claves `c:` del calendario de
  compra, `d:` de cada día, `p:` de la lista propia), `pendientes` y `tips` de vídeos. Leer
  no necesita clave; escribir usa una clave fine-grained de GitHub (Contents: read and write,
  solo el repositorio china) que cada uno pega en su móvil y queda en su localStorage. Sin
  clave o sin conexión, los cambios van a una cola local y se suben luego. El motor está en
  `plantilla-svg.html` (bloque `DBV`).
- **Vídeos**: sección `#videos` con consejos por ciudad. Los de partida están en `TIPS`, al
  final de `routes.js`; los que añadan ellos van a la base de datos. Sin análisis automático:
  se pegan enlace y consejo, o se le pasan los vídeos al agente para que los añada.
- **Inicio tipo app** (`#inicio`): "Lo siguiente que te toca" (calendario de compra sin hacer,
  ordenado por fecha, y durante el viaje el día de hoy), la ruta con fechas y accesos.
- La ruta 1 se reescribió con la web del viaje real de octubre de 2026 (no nombrar a sus
  autores): hoteles originales con nombre en chino, horarios y depósitos; trenes reales
  (G351, D1921, G8685, G2321, G5666); Tianmen solo por la línea C desde 天门山山门 (el
  teleférico grande cerró en octubre de 2026); Gran Cañón y Puente de Cristal; sin crucero
  de los dos ríos ni pase de Fenghuang; mercado de las bodas los sábados.
- **Enlaces de alojamiento: solo Trip.com**, nunca Booking.

## 7. El mapa, que es la parte delicada

Se genera en SVG en el build y, con conexión, va encima de **OpenStreetMap**.

- `mapa.py` proyecta en **Mercator web**, la de las teselas de OpenStreetMap, y guarda en
  `mapa.json` la transformación `merc` = [X0, Y0, S, DX, DY] (unidad SVG = (fracción
  de Mercator - X0) * S + DX). En Mercator la Y ya crece hacia el sur, como en SVG: **no
  hay que invertir el signo**. Hasta noviembre de 2026 era Albers, que sí lo invertía.
- **Mapa base propio y sin conexión**: `fondo_mapa.jpg`, relieve sombreado de Natural
  Earth (NE1_50M_SR_W, dominio público) recortado de lon 76 a 138 y lat 10 a 52 y pasado
  a Mercator con `fondo_mapa.swift` (herramientas de macOS, no hay Pillow). `mapa.py` lo
  mete en `mapa.json` como `fondo` con su caja en unidades SVG. Funciona siempre: archivo
  suelto, WhatsApp, sin conexión. El contorno de China va encima como línea discontinua.
- **OpenStreetMap solo como detalle al acercar** (nivel de tesela 7 o más, donde el relieve
  ya se queda corto) y solo si se sirve la página por http o https y un `fetch` previo de
  una tesela devuelve 200. **Ojo, ya pasó**: OpenStreetMap bloquea a quien no viene de una
  web (archivo con doble clic, apps) devolviendo una imagen de aviso "Access blocked" con
  apariencia de tesela normal, que no dispara `onerror`. Por eso la comprobación previa.
  CARTO tampoco sirve: sin web de origen pide clave.
  El crédito dice "Relieve: Natural Earth" y añade "colaboradores de OpenStreetMap" cuando
  hay teselas.
- **Pantalla completa**: el botón de arriba a la derecha mueve el mapa a `body` con la
  clase `fs` y pide la API de pantalla completa si existe (en iPhone basta la clase). Ahí
  se puede acercar con rueda, pellizco o botones y arrastrar. Escape o el mismo botón
  salen y devuelven el mapa a su sitio.
- El encuadre se ajusta a la proporción real del panel (`cajaAspecto`) para que las
  teselas lo llenen. Un `ResizeObserver` lo recoloca cuando el panel cambia de tamaño.
- Sobre OpenStreetMap las teselas van apagadas con un filtro (`saturate(.45)`) para que la
  ruta mande, y los tramos llevan halo blanco. Las excursiones de un día (`SATELITES` en
  `mapa.py`: Mutianyu, Jinshanling, Terracota) se dibujan más pequeñas para no tapar su ciudad.
- Nombres y círculos conservan su tamaño en pantalla al acercar (`escalaEtiquetas`). La
  zona táctil de cada ciudad (`circle.hit`) tiene que quedarse transparente.
- Cada ruta guarda **su propio encuadre** (`vista`), su tamaño de letra (`fuente`) y su
  radio de nodo (`r`), calculados iterando contra un panel de referencia de 430 x 576 px.
- **`diaTramo`** dice qué tramo está encendido en cada día. Un día enciende tramo si
  cambia la ciudad de su foto o si tiene campo `m` (movimiento).
- Un `m` con tercer elemento **`"stay"`** muestra la línea de transporte en el día pero
  **no** enciende tramo: es para mudanzas dentro del mismo nodo del mapa.

---

## 8. Fotos y vídeo

Las 215 fotos están en `imgs.json` (solo viajan a la web las 196 que algún dato cita) (63 originales y 148 nuevas de noviembre de 2026, a 880 px y calidad 50, verificadas con hoja de contactos) como `{clave: {b64, src, kb}}`, a 900 px de ancho y
calidad 76, unos 100 KB cada una. Vienen de **Wikimedia Commons**.

**Aviso que cuesta caro olvidar: la búsqueda por texto de Commons devuelve resultados
falsos.** En este proyecto salió una foto de Chile etiquetada como Dunhuang y gimnasia
olímpica como una aldea miao. **Verifica siempre cada imagen mirándola** (monta una hoja
de contactos y léela) antes de meterla. Nunca te fíes del nombre del archivo.

Para añadir una: bájala con la API de Commons pidiendo `iiurlwidth=1600`, redimensiona a
900 px, codifica en base64 y añádela a `imgs.json` con su `src` (URL de la página de
Commons, para el crédito).

El vídeo de portada es de Pexels (id 30806149, amanecer sobre Jinshanling). Desde el 22 de
noviembre de 2026 sale del original 4K a 60 fps: tramo de 14 a 23 segundos ralentizado al
50 %, 18 s a 30 fps reales (sin fotogramas repetidos), 1920 x 1080, H.264 a 4 Mbps, unos
9 MB. Se genera con `fuentes/hero_video.swift`, que usa las herramientas de vídeo de macOS
(ya no hay `ffmpeg` en este Mac):
`swiftc -O hero_video.swift -o hero && ./hero original_4k.mp4 hero_wall.mp4 14 9 2 1920 1080 4000000 30`.
La versión anterior (1600 px a 733 kbps, se pixelaba) está en `_respaldo/`. La foto de temporada sigue debajo como respaldo y para quien tenga
activado `prefers-reduced-motion`.

---

## 9. Diseño

Identidad heredada del planificador que Álvaro tomó como referencia:

- Rojo China `#C53026` y ámbar `#F3A216`, con degradado `--grad` en el selector de
  temporada y al pie de la portada.
- Fondo cálido `#F9F7F4`, radios de 14 px, tipografía **DM Sans embebida en base64**
  (nunca Google Fonts: está bloqueado en China y dejaría la página esperando).
- El mapa va sobre fondo oscuro `#161B26`, que es lo que hace legibles los trazados. Cada
  ruta tiene dos tonos: `hex` para la interfaz clara y `hexm`, más claro, para el mapa.
- **Ordenador** (a partir de 1000 px): rejilla de dos columnas, itinerario que se
  desplaza y mapa fijo de 430 px al lado.
- **Ordenador por pantallas** (desde el 8 de diciembre de 2026, a partir de 1000 px): el script pone
  la clase `landing` en `body`, la barra de arriba lleva un menú (Inicio, El viaje, Día a día,
  Hoteles y avisos, Trenes, Sitios, Vídeos y Plan) y solo se ve la sección elegida
  (atributo `data-landing` de cada sección). La dirección manda: `#rutas`, `#dia5`, `#plan`, y
  atrás y adelante del navegador funcionan. Día a día se lee de uno en uno con el selector de
  días, los botones de anterior y siguiente o las flechas del teclado, y el mapa sigue al día
  elegido (`diaSel`). Hoteles y avisos, Sitios y Plan van en pestañas (`.sub` con `data-t`,
  montadas por `pestanas()`). Los extras de la ruta se pintan en `#extrasbox`, no en `#routebox`.
  En el móvil no cambia nada: página larga con la barra de abajo.
- **Móvil**: barra inferior fija tipo app con Inicio, Rutas, Trenes, Vídeos y Plan, con
  resaltado según la sección visible. El mapa va en versión compacta, de 155 px de alto,
  para que no se coma la pantalla mientras se lee el itinerario.
- **Logo** (desde el 20 de diciembre de 2026): `fuentes/logo.svg`, la Gran Muralla con su torre al
  amanecer en rojo `#C53026` y ámbar `#F3A216`. Es el favicon, la marca de la cabecera de la guía y de
  la app, y los iconos de instalar (`node iconos.mjs` desde `fuentes/` genera icon-180/192/512.png;
  `iconos.py`, el de la bandera, ya no se usa). Antes, bandera de China y antes la silueta del país. El corte de la rejilla y el de `mqEstrecho` tienen
  que coincidir en 1000 px; si no, queda una franja de anchuras sin ninguno de los dos
  comportamientos.

---

## 10. Cómo verificar antes de dar algo por bueno

Levanta un servidor y compruébalo de verdad. **No sirvas la carpeta del escritorio
directamente**: el servidor de vista previa no lee rutas con espacios ni el escritorio
por permisos de macOS. Copia el `index.html` a una carpeta temporal y sirve esa.

```bash
mkdir -p /tmp/china && cp index.html /tmp/china/ && cd /tmp/china && python3 -m http.server 8901
```

Repasa: consola sin errores, los 16 días renderizan, el mapa avanza día a día, móvil y
ordenador se ven bien, y el modo sin conexión: el navegador integrado de Claude no admite
service workers; pruébalo con Playwright o Chrome, apaga el servidor y recarga.
Copia también `sw.js`, `manifest.webmanifest`, `icon-*.png`, `calendario.ics` y `hero_wall.mp4`.

**Trampa conocida**: si la pestaña del navegador está oculta o en segundo plano,
`requestAnimationFrame` se congela y ni el scroll suave, ni el mapa, ni el resaltado de la
barra inferior avanzan. Parece un fallo y no lo es. Tráela al frente, o fuerza
`scrollBehavior = 'auto'` y llama a `sincroniza()` a mano.

---

## 11. Reglas de trabajo de Álvaro

Estas mandan sobre cualquier criterio propio:

1. **Responde en español.**
2. **Nunca uses la raya larga** (—) en ningún texto: ni en la web, ni en los commits, ni
   en los mensajes. Usa coma, punto, dos puntos o reformula.
3. **Mayúsculas a la española** en los títulos: solo la primera palabra y los nombres
   propios. "El gran zigzag", no "El Gran Zigzag".
4. **Pregunta antes de subir a GitHub.** Después de cada cambio local hay que
   preguntarle si quiere subirlo al remoto. Ni subir por iniciativa propia, ni dejar el
   cambio solo en local sin avisar.
5. **El visado de 2027 está resuelto.** No lo vuelvas a plantear como riesgo.
6. **No nombres a los autores del viaje original** en el que se basa la ruta 1. Sus
   avisos operativos sí se usan; sus nombres y sus compras, no.

---

## 12. Publicar

Ver `PUBLICAR.md`. Resumen: la copia de trabajo del repositorio está en `Viajes/_repositorios-github/china`,
hay que copiar `index.html`, sus acompañantes **y la carpeta `fuentes/`**, y `gh` está en `~/.local/bin`.

---

## 13. Contexto que no se ve en el código

- **Vuelos elegidos, aún sin comprar** (aclarado por Álvaro el 20 de diciembre de 2026): entrada por Pekín el sábado 31 de julio de 2027 a las 18:50 y
  salida desde Pudong a las 00:40 del lunes 16 de agosto. Confirmado en Kayak el 6 de
  diciembre de 2026: el directo Madrid 01:50 a Pekín 18:50 existe en el programa de 2027
  y la combinación costaba unos 1.048 euros por persona.
- **Vacaciones**: 10 días laborables (del 2 al 6 y del 9 al 13 de agosto) para 15 días en
  China. El lunes 16 es festivo en Aragón: el calendario laboral de 2027 traslada ahí la
  Asunción, que cae en domingo.
- Agosto en China: vacaciones escolares todo el mes, calor húmedo de más de 33 grados en
  las grandes ciudades, final de la temporada de lluvias en Pekín y tifones posibles en
  Shanghái y Taiwán.
- Los billetes de tren chinos **salen a la venta 15 días antes**. La Ciudad Prohibida se
  reserva siete días antes a las 20:00 de Pekín y cierra los lunes: para el domingo 1 de
  agosto, la reserva abre el domingo 25 de julio.
- **Golden Week 2027: del 1 al 5 de mayo** (oficial). Solo afecta a los datos de mayo,
  que ya no se muestran.
- Hyrox de China en agosto de 2027: sin fechas a 22 de noviembre de 2026.
- **Ruta decidida: la 1, la probada.** Siguiente fase: trenes con horario y número, hoteles
  reservados y presupuesto cerrado.
- **Auditoría del 6 de diciembre de 2026**: `CRITICA-Y-PLAN.md` recoge todas las críticas
  (la más grave: el modo sin conexión que la guía promete no existe, no hay service worker
  ni manifiesto) y el plan por fases para pasar a una app instalable. Ninguna fase está
  autorizada todavía: antes de empezar una, pedir el OK de Álvaro. Ese día se corrigieron
  dos textos (trece noches de hotel, no doce; reserva del museo de Shaanxi al aterrizar),
  reconstruidos y subidos. Ese mismo día se aplicó y subió la fase 0 del plan (modo sin
  conexión, calendario, no indexar, letra y accesibilidad, vídeo aparte). Las fases 1 a 4
  siguen sin autorizar.

