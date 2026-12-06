// Pruebas automáticas de la app: node prueba.mjs  (usa Playwright y el Chrome instalado)
// Sirve ../../app en local, recorre todas las pantallas en móvil y ordenador, simula un día
// del viaje, espera a que se guarde todo para ir sin red, apaga el servidor y comprueba que
// la app sigue abriendo. Sale con error si algo falla.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright-core'); } catch { pw = req(process.env.PLAYWRIGHT_CORE || path.join(process.env.HOME, '.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core')); }
const RAIZ = path.resolve(AQUI, '..', '..', 'app');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.ics': 'text/calendar', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(RAIZ, p); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const BASE = 'http://127.0.0.1:' + srv.address().port + '/';
const fallos = [], ok = (c, m) => { console.log((c ? '  ok   ' : '  FALLO ') + m); if (!c) fallos.push(m); };
const nav = await pw.chromium.launch({ channel: 'chrome', headless: true });
for (const [nombre, vp] of [['móvil', { width: 375, height: 812 }], ['ordenador', { width: 1280, height: 800 }]]) {
  console.log('== ' + nombre);
  const ctx = await nav.newContext({ viewport: vp, serviceWorkers: 'allow' }), pg = await ctx.newPage(), errores = [];
  pg.on('pageerror', e => errores.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/api\.github\.com|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  await pg.goto(BASE + '#hoy'); await pg.waitForSelector('nav.tabs a[aria-current=page]');
  ok(await pg.locator('main .next li').count() > 0, 'Hoy enseña lo siguiente que toca');
  await pg.goto(BASE + '#dias'); await pg.waitForTimeout(300);
  ok(await pg.locator('.dlist a').count() === 16, '16 días en la lista');
  for (let d = 1; d <= 16; d++) { await pg.goto(BASE + '#dia/' + d); await pg.waitForTimeout(80); if (await pg.locator('.tl li').count() < 1) ok(false, 'el día ' + d + ' tiene horario'); }
  ok(true, 'los 16 días tienen horario');
  ok(await pg.locator('.mapa svg path.leg').count() > 5, 'el mapa del día tiene sus tramos');
  for (const p of ['mapa', 'reservas', 'plan', 'guia']) { await pg.goto(BASE + '#' + p); await pg.waitForTimeout(250); ok((await pg.locator('main').innerText()).length > 200, 'pantalla ' + p + ' con contenido'); if (p === 'reservas') ok(await pg.locator('.res[data-r]').count() === 19, '19 reservas'); }
  await pg.goto(BASE + '?hoy=2027-08-09T13:30#hoy'); await pg.waitForTimeout(300);
  ok(/día 10/i.test(await pg.locator('main').innerText()), 'simulación del 9 de agosto: Hoy dice día 10');
  await pg.locator('.zh').first().click(); ok(await pg.locator('#taxi.on').count() === 1, 'modo taxista se abre al tocar un nombre en chino');
  const ancho = await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth); ok(ancho, 'sin desbordes horizontales');
  await pg.screenshot({ path: path.join(AQUI, '_captura-' + (nombre === 'móvil' ? 'movil' : 'ordenador') + '.png') });
  if (nombre === 'móvil') {
    await pg.goto(BASE + '#hoy');
    await pg.waitForFunction(() => /Lista para usar sin conexión/.test(document.body.innerText), null, { timeout: 120000 }).catch(() => {});
    ok(/Lista para usar sin conexión/.test(await pg.locator('main').innerText()), 'descarga completa para ir sin red');
    await ctx.setOffline(true);
    await pg.reload(); await pg.waitForTimeout(800); await pg.goto(BASE + '#dia/12'); await pg.waitForTimeout(500);
    ok(await pg.locator('.tl li').count() > 3, 'sin conexión: abre y enseña el día 12');
    ok(await pg.evaluate(() => [...document.querySelectorAll('main img')].some(i => i.complete && i.naturalWidth > 0)), 'sin conexión: se ven las fotos');
    ok(/Sin conexión/.test(await pg.locator('#net').innerText()), 'sin conexión: lo indica arriba');
  }
  ok(errores.length === 0, 'consola sin errores' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
await nav.close(); srv.close();
console.log(fallos.length ? '\n' + fallos.length + ' FALLOS' : '\nTodo correcto'); process.exit(fallos.length ? 1 : 0);
