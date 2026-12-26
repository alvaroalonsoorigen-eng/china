// Convierte las fuentes de la guía (routes.js, seasons.js, places.js y los bloques fijos de
// plantilla-svg.html) en un único viaje.json ordenado por campos, que es lo que lee la app.
// Uso: node exporta.js   (escribe app/contenido/viaje.json)
const fs = require("fs"), path = require("path");
const F = path.join(__dirname, "..");
const lee = f => fs.readFileSync(path.join(F, f), "utf8");
const ROUTES = new Function(lee("routes.js") + ";return ROUTES")();
const TIPS = new Function(lee("routes.js") + ";return TIPS")();
const SEASONS = new Function(lee("seasons.js") + ";return SEASONS")();
const PLACES = new Function(lee("places.js") + ";return PLACES")();
const HISTORIA = new Function(lee("historia.js") + ";return HISTORIA")();
const tpl = lee("plantilla-svg.html");

const slug = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const R = ROUTES.find(r => r.main), S = R.ago;
const fechaDia = i => { const d = new Date(Date.UTC(2027, 6, 31 + i)); return d.toISOString().slice(0, 10); };

// horario: "<b>08:30.</b> qué se hace<br>" pasa a [{hora, que}]
function horario(x) {
  const out = [], suelto = [];
  String(x).split(/<br\s*\/?>/).forEach(t => {
    const m = t.match(/^\s*<b>([^<]{1,40}?)\.?<\/b>\s*([\s\S]*)$/);
    if (m) out.push({ hora: m[1].replace(/\.$/, ""), que: m[2].trim() });
    else if (t.trim()) suelto.push(t.trim());
  });
  if (suelto.length) out.unshift({ hora: "", que: suelto.join("<br>") });
  return out;
}

const dias = S.days.map((D, i) => ({
  n: i + 1, id: "d:" + D.d, fecha: fechaDia(i), etiqueta: D.d, ciudad: D.c || "", titulo: D.t,
  foto: D.img, pie: D.cap, fotos: (D.f || []).map(p => ({ k: p[0], pie: p[1] })),
  horario: horario(D.x), movimiento: D.m ? { modo: D.m[0], texto: D.m[1], dentro: D.m[2] === "stay" } : null,
  duerme: D.h || "", spa: D.s || "", replicas: D.r || ""
}));

// noches: cada día con alojamiento abre estancia hasta el siguiente que lo cambie
const MESES = { marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8 };
function cuando(txt) {
  const c = txt.toLowerCase(); let d;
  if (/finales de marzo/.test(c)) d = [3, 25];
  else if (/antes de salir/.test(c)) d = [7, 29];
  else { const m = c.match(/(\d+) de (marzo|abril|mayo|junio|julio|agosto)/); if (!m) return null; d = [MESES[m[2]], +m[1]]; }
  const h = c.match(/(\d\d):(\d\d) de pekín/);
  // Pekín es UTC+8; España en verano UTC+2 y antes del 28 de marzo UTC+1. Sin hora: 09:00 en España
  if (h) return new Date(Date.UTC(2027, d[0] - 1, d[1], +h[1] - 8, +h[2])).toISOString();
  const off = (d[0] < 3 || (d[0] === 3 && d[1] < 28)) ? 1 : 2;
  return new Date(Date.UTC(2027, d[0] - 1, d[1], 9 - off, 0)).toISOString();
}
const tareas = SEASONS.ago.check.map(c => ({ id: "c:" + slug(c[1]), cuando: c[0], titulo: c[1], texto: c[2], fecha: cuando(c[0]) }));

const MES3 = { jul: 7, ago: 8 };
const fechaTxt = t => { const m = String(t).match(/(\d+) (jul|ago)/); return m ? "2027-0" + MES3[m[2]] + "-" + ("0" + m[1]).slice(-2) : t; };
const reservas = [
  { id: "r:vuelo-ida", tipo: "vuelo", fecha: "2027-07-31", titulo: "Madrid a Pekín", estado: "hecho", detalle: "Air China CA898, directo. MAD T1 01:50 a PEK T3 18:50" },
  ...S.trenes.map((T, k) => ({ id: "r:t" + k + "-" + slug(T.de).slice(0, 18), tipo: T.modo === "avion" ? "vuelo" : (T.modo === "tren" ? "tren" : "traslado"),
    fecha: fechaTxt(T.d), titulo: T.de + " a " + T.a, detalle: T.tren + ". " + T.hora + " (" + T.dur + "). " + T.plaza, venta: T.venta, planb: T.alt || "", url: T.url || "" })),
  { id: "r:vuelo-vuelta", tipo: "vuelo", fecha: "2027-08-16", titulo: "Shanghái Pudong a Barcelona", estado: "hecho", detalle: "Air China CA839, directo. PVG T2 00:40 del lunes 16 a BCN T1 07:55" }
];
let prev = null;
dias.forEach(D => { if (D.duerme && D.duerme !== prev) { const txt = D.duerme.replace(/<[^>]+>/g, ""); reservas.push({ id: "r:h-" + slug(D.ciudad) + "-" + D.fecha, tipo: "hotel", fecha: D.fecha, titulo: D.ciudad + ": " + txt.split(/[,(]/)[0].trim(), detalle: D.duerme }); prev = D.duerme; } });

// bloques fijos de la plantilla: apps y dinero, y plan antijetlag
const tarjetas = [...tpl.matchAll(/<div class="card"><div class="eyebrow">([^<]+)<\/div><h3[^>]*>([^<]+)<\/h3><p>([\s\S]*?)<\/p>/g)]
  .map(m => ({ etiqueta: m[1], titulo: m[2], texto: m[3] })).filter(t => t.etiqueta !== "Instalarla como app");
const jl = tpl.slice(tpl.indexOf("Plan antijetlag"));
const jetlag = [...jl.slice(0, jl.indexOf("</ul>")).matchAll(/<li><span class="when">([^<]+)<\/span><div><strong>([^<]+)<\/strong><p>([\s\S]*?)<\/p>/g)]
  .map(m => ({ cuando: m[1], titulo: m[2], texto: m[3] }));

// bloques de "lo aprendido": cada xcard pasa a tarjeta; las tablas se guardan como HTML
const extra = [];
R.extra.split(/<h3 class="xh"[^>]*>/).slice(1).forEach(b => {
  const titulo = b.slice(0, b.indexOf("</h3>")), cuerpo = b.slice(b.indexOf("</h3>") + 5);
  const intro = (cuerpo.match(/<p class="xlede">([\s\S]*?)<\/p>/) || [, ""])[1];
  const cartas = [...cuerpo.matchAll(/<div class="xcard"><h4>([\s\S]*?)<\/h4>([\s\S]*?)<\/div>/g)].map(m => ({ titulo: m[1], texto: m[2] }));
  const tabla = (cuerpo.match(/<div class="tw">([\s\S]*?<\/table>)<\/div>/) || [, ""])[1];
  extra.push({ id: slug(titulo), titulo, intro, cartas, tabla });
});

const sitios = PLACES.filter(p => p.r.includes(R.id)).map(p => ({ titulo: p.t, sub: p.s, texto: p.x, fotos: p.i.map(q => ({ k: q[0], pie: q[1] })) }));
const consejos = TIPS.map(t => ({ ciudad: t[0], texto: t[1], url: t[2] || "" }));

const viaje = {
  generado: "por exporta.js", nombre: "China 2027", ruta: R.name, color: R.hex,
  inicio: "2027-07-31", fin: "2027-08-15", vuelta: "2027-08-16",
  portada: { foto: SEASONS.ago.hero, alt: SEASONS.ago.heroAlt, titulo: SEASONS.ago.title, etiquetas: SEASONS.ago.pills },
  resumen: R.ago.pitch || R.pitch, si: S.yes || R.yes, no: S.no || R.no, notaTrenes: S.trenesNota,
  vuelos: { tabla: SEASONS.ago.winTable, nota: SEASONS.ago.winNote },
  dias, tareas, reservas, tarjetas, jetlag, extra, sitios, consejos, historia: HISTORIA
};
fs.mkdirSync(path.join(__dirname, "contenido"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "contenido", "viaje.json"), JSON.stringify(viaje, null, 1));
console.log("viaje.json:", dias.length, "días,", tareas.length, "tareas,", reservas.length, "reservas,", extra.length, "bloques,", sitios.length, "sitios,", consejos.length, "consejos,", tarjetas.length, "tarjetas,", jetlag.length, "jetlag");
