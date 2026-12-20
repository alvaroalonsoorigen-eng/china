// Genera icon-180/192/512.png desde logo.svg (cuadrado a sangre: el sistema pone las esquinas).
// Uso, desde fuentes/: node iconos.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url)); const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright-core'); } catch { pw = req(path.join(process.env.HOME, '.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core')); }
const svg = fs.readFileSync(path.join(AQUI, 'logo.svg'), 'utf8').replace('<rect width="64" height="64" rx="14"/>', '<rect width="64" height="64"/>');
const b = await pw.chromium.launch({ channel: 'chrome' }); const pg = await b.newPage();
for (const n of [180, 192, 512]) {
  await pg.setViewportSize({ width: n, height: n });
  await pg.setContent('<style>html,body{margin:0}svg{display:block;width:' + n + 'px;height:' + n + 'px}</style>' + svg);
  await pg.screenshot({ path: path.join(AQUI, 'icon-' + n + '.png') });
}
await b.close(); console.log('iconos ok');
