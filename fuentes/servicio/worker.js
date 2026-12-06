/* Servicio de datos compartidos del viaje en Cloudflare Workers con D1.
   Guarda un único estado por viaje (checks, lista propia, consejos y reservas cifradas).
   El viaje se identifica por un código secreto largo: el servicio solo guarda su hash.
     GET  /estado   cabecera X-Viaje: <código>   -> {estado, version}
     PUT  /estado   cabecera X-Viaje: <código>   cuerpo {estado, version}  -> 409 si alguien escribió antes
     POST /viaje    cabecera X-Alta: <ALTA>      -> {codigo}  (crea un viaje; ALTA es un secreto del despliegue)
   Las reservas llegan ya cifradas desde el móvil: el servicio no puede leerlas. */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,X-Viaje,X-Alta' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...CORS } });
async function hash(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (url.pathname === '/viaje' && req.method === 'POST') {
      if (!env.ALTA || req.headers.get('X-Alta') !== env.ALTA) return json({ error: 'no autorizado' }, 401);
      const codigo = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
      await env.DB.prepare('INSERT INTO estado (viaje, json, version) VALUES (?, ?, 0)')
        .bind(await hash(codigo), JSON.stringify({ version: 1, checks: {}, pendientes: [], tips: [] })).run();
      return json({ codigo });
    }
    if (url.pathname !== '/estado') return json({ error: 'no existe' }, 404);
    const cod = req.headers.get('X-Viaje') || '';
    if (cod.length < 32) return json({ error: 'falta el código del viaje' }, 401);
    const id = await hash(cod);
    const fila = await env.DB.prepare('SELECT json, version FROM estado WHERE viaje = ?').bind(id).first();
    if (!fila) return json({ error: 'viaje desconocido' }, 401);
    if (req.method === 'GET') return json({ estado: JSON.parse(fila.json), version: fila.version });
    if (req.method === 'PUT') {
      const cuerpo = await req.json().catch(() => null);
      if (!cuerpo || typeof cuerpo.estado !== 'object') return json({ error: 'cuerpo no válido' }, 400);
      const texto = JSON.stringify(cuerpo.estado);
      if (texto.length > 900000) return json({ error: 'demasiado grande' }, 413);
      const r = await env.DB.prepare('UPDATE estado SET json = ?, version = version + 1, cambiado = CURRENT_TIMESTAMP WHERE viaje = ? AND version = ?')
        .bind(texto, id, cuerpo.version | 0).run();
      if (!r.meta.changes) return json({ error: 'otro móvil guardó antes' }, 409);
      return json({ ok: true, version: (cuerpo.version | 0) + 1 });
    }
    return json({ error: 'método no permitido' }, 405);
  }
};
