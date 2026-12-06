# China 2027, del desierto al futuro

Guía privada de un viaje de quince noches por China en agosto de 2027, con los vuelos ya
comprados: **Madrid a Pekín el sábado 31 de julio** y **Shanghái a Barcelona el lunes 16 de
agosto** (salida a las 00:40). La ruta elegida va por Pekín, Xi'an, Chengdú, Chongqing,
Fenghuang, Furong, Zhangjiajie y Shanghái, con dos trenes nocturnos.

Publicada con GitHub Pages: `https://alvaroalonsoorigen-eng.github.io/china/`

## Qué hay

- `index.html`: la guía (unos 26 MB, 196 fotos incrustadas). Generada, no se edita a mano.
- `sw.js` y `manifest.webmanifest`: la convierten en app instalable que **funciona sin
  conexión** una vez abierta con red desde el icono de la pantalla de inicio.
- `calendario.ics`: las fechas de compra de billetes y entradas, con alarmas en hora de
  España, para añadir a Calendario.
- `hero_wall.mp4`: vídeo de portada, aparte para que la página cargue antes.
- `app/`: **la app nueva**, en `/china/app/`: pantallas Hoy, Días, Reservas, Plan y Guía,
  modo taxista para los nombres en chino, reservas cifradas, presupuesto e invitación por
  enlace. Se guarda entera en el móvil (unos 11 MB) para ir sin conexión.
- `fuentes/`: todo lo necesario para regenerar las dos (`build.py` y `app/build_app.py`).

## Regenerar

Requiere Python 3.9 o posterior (con `zoneinfo`). Node solo hace falta para `mapa.py`.

```bash
cd fuentes
python3 mapa.py     # solo si se tocan rutas, tramos o coordenadas
python3 build.py    # escribe ../index.html y los archivos que la acompañan
```

- `routes.js`: rutas y días (la web enseña solo la elegida). `seasons.js`: fechas, vuelos y
  calendario de compra. `places.js`: galería de sitios.
- `plantilla-svg.html`: estructura, estilos y motor. `extras.py`: service worker, manifiesto
  y calendario. `iconos.py`: iconos de la app.
- `imgs.json`: fotos de Wikimedia Commons en base64, verificadas a ojo.

## Datos compartidos

Los checks, la lista propia y los consejos de vídeos se guardan en `estado.json`, en la rama
`datos`. La web los lee sin clave; para guardar, cada móvil usa una clave de GitHub limitada
a este repositorio.

Fotografías de Wikimedia Commons, vídeo de Pexels, relieve de Natural Earth y mapa ©
colaboradores de OpenStreetMap.
