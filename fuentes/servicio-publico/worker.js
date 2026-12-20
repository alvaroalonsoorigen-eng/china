// Servicio público de datos del viaje China 2027.
// Cualquiera con la web puede marcar casillas y añadir notas sin cuenta ni clave.
// La clave de GitHub vive aquí como secreto (GH_TOKEN) y solo puede tocar estado.json del
// repositorio china-datos: la web y la app (repositorio china) quedan fuera de su alcance.
// Imita la API de contenidos de GitHub para que guía y app cambien lo mínimo.
const REPO = "alvaroalonsoorigen-eng/china-datos", RAMA = "main";
const GH = `https://api.github.com/repos/${REPO}/contents/estado.json`;
const ORIGENES = ["https://alvaroalonsoorigen-eng.github.io", "http://localhost:8901"];
const MAX = 150000;                // tamaño máximo del archivo
const MAX_BORRADOS = 25;           // casillas que se pueden desmarcar de una vez

function cors(req) {
  const o = req.headers.get("Origin") || "";
  return { "Access-Control-Allow-Origin": ORIGENES.includes(o) ? o : ORIGENES[0], "Access-Control-Allow-Methods": "GET,PUT,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", "Vary": "Origin" };
}
const json = (req, d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(req) } });
const b64d = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, "")), c => c.charCodeAt(0)));
const b64e = t => { const u = new TextEncoder().encode(t); let s = ""; for (const c of u) s += String.fromCharCode(c); return btoa(s); };
const texto = (v, n) => typeof v === "string" && v.length <= n;

function valida(e) {
  if (!e || typeof e !== "object" || Array.isArray(e)) return "formato";
  for (const k of Object.keys(e)) if (!["version", "checks", "pendientes", "tips", "reservas"].includes(k)) return "campo " + k;
  const c = e.checks || {};
  if (typeof c !== "object" || Array.isArray(c) || Object.keys(c).length > 1500) return "checks";
  for (const [k, v] of Object.entries(c)) if (!/^[cdp]:[\w:.\-]{1,100}$/.test(k) || !(typeof v === "number" || texto(v, 40) || v === true)) return "check " + k;
  for (const [n, campo] of [["pendientes", ["id", "txt"]], ["tips", ["id", "c", "txt", "url"]]]) {
    const a = e[n] || [];
    if (!Array.isArray(a) || a.length > 300) return n;
    for (const x of a) {
      if (!x || typeof x !== "object") return n;
      for (const k of Object.keys(x)) if (!campo.includes(k) || !texto(x[k], k === "txt" ? 500 : 300)) return n + "." + k;
      if (x.url && !/^https?:\/\//i.test(x.url)) return n + ".url";
    }
  }
  if (e.reservas !== undefined && e.reservas !== null && !texto(e.reservas, 100000)) return "reservas";
  return "";
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    const h = { Authorization: "Bearer " + env.GH_TOKEN, Accept: "application/vnd.github+json", "User-Agent": "china27-datos" };
    const actual = await fetch(GH + "?ref=" + RAMA, { headers: h });
    if (!actual.ok) return json(req, { error: "github " + actual.status }, 502);
    const a = await actual.json();
    if (req.method === "GET") return json(req, { content: a.content, sha: a.sha });
    if (req.method !== "PUT") return json(req, { error: "método" }, 405);

    let p; try { p = await req.json(); } catch { return json(req, { error: "json" }, 400); }
    if (!p || typeof p.content !== "string" || p.content.length > MAX * 1.4) return json(req, { error: "tamaño" }, 413);
    if (p.sha !== a.sha) return json(req, { error: "versión" }, 409);
    let nuevo; try { nuevo = JSON.parse(b64d(p.content)); } catch { return json(req, { error: "contenido" }, 400); }
    const fallo = valida(nuevo); if (fallo) return json(req, { error: "no válido: " + fallo }, 422);
    const viejo = JSON.parse(b64d(a.content)), antes = Object.keys(viejo.checks || {}), despues = nuevo.checks || {};
    if (antes.filter(k => !(k in despues)).length > MAX_BORRADOS) return json(req, { error: "demasiados borrados de golpe" }, 422);
    const quien = (String(p.message || "").match(/ de ([\p{L} ]{1,30})$/u) || [, ""])[1];
    const n = (String(p.message || "").match(/(\d{1,4}) cambios/) || [, "1"])[1];
    const r = await fetch(GH, { method: "PUT", headers: { ...h, "Content-Type": "application/json" },
      body: JSON.stringify({ message: `Viaje: ${n} cambios${quien ? " de " + quien : ""}`, content: b64e(JSON.stringify(nuevo, null, 1)), sha: a.sha, branch: RAMA }) });
    if (!r.ok) return json(req, { error: "github " + r.status }, r.status === 409 ? 409 : 502);
    const j = await r.json();
    return json(req, { ok: true, sha: j.content.sha });
  }
};
