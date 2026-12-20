/* App de viaje China 2027.
   Lee contenido/viaje.json (generado por exporta.js) y lo pinta en pantallas:
   Hoy, Días (y ficha de cada día), Mapa, Reservas, Plan y Guía.
   Guarda el estado en IndexedDB y lo sincroniza con GitHub o con el servicio de Cloudflare. */
'use strict';
var V = null, MAPA = null, IDX = null;
var $ = function (s, c) { return (c || document).querySelector(s); };
var $$ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function plano(h) { var d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent; }
function slug(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60); }
function img(k, t) { return 'img/' + k + '-' + (t || 'm') + '.avif'; }
function toast(t) { var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 3200); }

var ICO = {
  cama: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/></svg>',
  spa: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3c-1 2 1 3 0 5M12 3c-1 2 1 3 0 5M16 3c-1 2 1 3 0 5"/><path d="M3 12h18v2a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z"/></svg>',
  bolsa: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
  tren: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="13" rx="2"/><path d="M4 10h16M8 20l-2 2M16 20l2 2"/></svg>',
  atras: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>'
};

/* ================= hora: todo el viaje va en hora de China ================= */
function ahora() {
  var p = new URLSearchParams(location.search).get('hoy');   // para probar: ?hoy=2027-08-03T10:00
  if (p) return new Date(p + (p.length <= 10 ? 'T09:00' : '') + ':00+08:00');
  return new Date();
}
function enChina(d) {
  var f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  var o = {}; f.forEach(function (x) { o[x.type] = x.value; });
  return { fecha: o.year + '-' + o.month + '-' + o.day, hora: o.hour + ':' + o.minute };
}
function diasEntre(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fCorta(iso) { var d = new Date(iso + 'T12:00:00Z'); return d.getUTCDate() + ' ' + MES[d.getUTCMonth()]; }
function horaEs(iso) { return new Date(iso).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }

/* ================= almacén local: IndexedDB ================= */
var DB = (function () {
  var db = null, mem = {};
  function abre() {
    return new Promise(function (ok) {
      if (!window.indexedDB) return ok(null);
      var r = indexedDB.open('china27', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { db = r.result; ok(db); };
      r.onerror = function () { ok(null); };
    });
  }
  function get(k) {
    if (!db) return Promise.resolve(mem[k]);
    return new Promise(function (ok) { var q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(undefined); }; });
  }
  function set(k, v) {
    mem[k] = v; if (!db) return Promise.resolve();
    return new Promise(function (ok) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = ok; });
  }
  function del(k) { delete mem[k]; if (!db) return Promise.resolve(); return new Promise(function (ok) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = ok; }); }
  return { abre: abre, get: get, set: set, del: del };
})();

/* ================= cifrado de las reservas (localizadores, importes) =================
   Se cifran en el móvil con la frase del viaje (AES-GCM, clave derivada con PBKDF2).
   Así pueden guardarse en un repositorio público sin que nadie más las lea. */
var CIF = {
  clave: null,
  prepara: function (frase) {
    if (!frase || !crypto.subtle) { CIF.clave = null; return Promise.resolve(); }
    var en = new TextEncoder();
    return crypto.subtle.importKey('raw', en.encode(frase), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: en.encode('china27-reservas'), iterations: 150000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }).then(function (k) { CIF.clave = k; });
  },
  b64: function (b) { var s = ''; new Uint8Array(b).forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s); },
  de64: function (s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
  cifra: function (obj) {
    if (!CIF.clave) return Promise.resolve(null);
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, CIF.clave, new TextEncoder().encode(JSON.stringify(obj)))
      .then(function (c) { return { iv: CIF.b64(iv), d: CIF.b64(c) }; });
  },
  descifra: function (x) {
    if (!x || !CIF.clave) return Promise.resolve(null);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: CIF.de64(x.iv) }, CIF.clave, CIF.de64(x.d))
      .then(function (p) { return JSON.parse(new TextDecoder().decode(p)); }, function () { return 'mala'; });
  }
};

/* ================= estado compartido ================= */
var ST = {
  base: { version: 1, checks: {}, pendientes: [], tips: [] },  // lo último que vino del servidor
  cola: [],          // cambios hechos aquí y aún no subidos
  res: {},           // reservas descifradas: id -> {estado, loc, asiento, importe, moneda, nota, t}
  conf: {}           // backend, token, url, codigo, frase, quien, cambio
};
function aplica(e, op) {
  e = JSON.parse(JSON.stringify(e)); e.checks = e.checks || {}; e.pendientes = e.pendientes || []; e.tips = e.tips || [];
  if (op.t === 'check') { if (op.v) e.checks[op.k] = op.quando || 1; else delete e.checks[op.k]; }
  else if (op.t === 'p+') { if (!e.pendientes.some(function (x) { return x.id === op.x.id; })) e.pendientes.push(op.x); }
  else if (op.t === 'p-') e.pendientes = e.pendientes.filter(function (x) { return x.id !== op.id; });
  else if (op.t === 't+') { if (!e.tips.some(function (x) { return x.id === op.x.id; })) e.tips.push(op.x); }
  else if (op.t === 't-') e.tips = e.tips.filter(function (x) { return x.id !== op.id; });
  return e;
}
function estado() { return ST.cola.filter(function (o) { return o.t !== 'r'; }).reduce(aplica, ST.base); }
function mezclaRes(a, b) {          // b gana si es más reciente, registro a registro
  var o = JSON.parse(JSON.stringify(a || {}));
  Object.keys(b || {}).forEach(function (k) { if (!o[k] || (b[k].t || 0) >= (o[k].t || 0)) o[k] = b[k]; });
  return o;
}
function guarda() { return Promise.all([DB.set('base', ST.base), DB.set('cola', ST.cola), DB.set('res', ST.res), DB.set('conf', ST.conf)]); }
function op(o) { ST.cola.push(o); guarda(); pinta(); SYNC.sube(); }
function check(k) { return !!estado().checks[k]; }
function alterna(k) { op({ t: 'check', k: k, v: !check(k), quando: new Date().toISOString().slice(0, 10) }); }
function reserva(id) { return ST.res[id] || {}; }
function ponReserva(id, campos) {
  campos.t = Date.now(); campos.quien = ST.conf.quien || '';
  ST.res[id] = Object.assign({}, ST.res[id] || {}, campos);
  op({ t: 'r', id: id });
}

/* ================= sincronía: GitHub o Cloudflare ================= */
var SYNC = (function () {
  var REPO = 'alvaroalonsoorigen-eng/china-datos', API = 'https://api.github.com/repos/' + REPO + '/contents/estado.json', RAMA = 'main';
  var ocupado = false, ultimo = '', msg = '';
  function dec(b) { return decodeURIComponent(escape(atob(b.replace(/\n/g, '')))); }
  function enc(t) { return btoa(unescape(encodeURIComponent(t))); }
  function hora() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function gh() { var h = { Accept: 'application/vnd.github+json' }; if (ST.conf.token) h.Authorization = 'Bearer ' + ST.conf.token; return h; }
  /* lee: devuelve {estado, sha|version} */
  function lee() {
    if (ST.conf.backend === 'cf' && ST.conf.url && ST.conf.codigo)
      return fetch(ST.conf.url.replace(/\/$/, '') + '/estado', { headers: { 'X-Viaje': ST.conf.codigo }, cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
        .then(function (j) { return { e: j.estado || { version: 1, checks: {}, pendientes: [], tips: [] }, v: j.version || 0 }; });
    return fetch(API + '?ref=' + RAMA + '&t=' + Date.now(), { headers: gh(), cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (j) { return { e: JSON.parse(dec(j.content)), v: j.sha }; });
  }
  function escribe(e, v, n) {
    if (ST.conf.backend === 'cf')
      return fetch(ST.conf.url.replace(/\/$/, '') + '/estado', { method: 'PUT', headers: { 'X-Viaje': ST.conf.codigo, 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: e, version: v }) })
        .then(function (r) { if (!r.ok) throw r.status; });
    return fetch(API, { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, gh()),
      body: JSON.stringify({ message: 'Viaje: ' + n + ' cambios' + (ST.conf.quien ? ' de ' + ST.conf.quien : ''), content: enc(JSON.stringify(e, null, 1)), sha: v, branch: RAMA }) })
      .then(function (r) { if (!r.ok) throw r.status; });
  }
  function puedeEscribir() { return ST.conf.backend === 'cf' ? !!(ST.conf.url && ST.conf.codigo) : !!ST.conf.token; }
  function carga() {
    return lee().then(function (x) {
      ST.base = x.e;
      return CIF.descifra(x.e.reservas).then(function (r) {
        if (r === 'mala') msg = 'La frase del viaje no coincide: las reservas compartidas no se pueden leer';
        else if (r) ST.res = mezclaRes(r, ST.res);
        ultimo = hora(); guarda(); pinta(); pintaSync();
      });
    }).catch(function () { pintaSync(); });
  }
  function sube(reintento) {
    if (ocupado || !ST.cola.length || !puedeEscribir() || !navigator.onLine) return pintaSync();
    ocupado = true; pintaSync('Guardando…');
    var enviada = ST.cola.slice();
    lee().then(function (x) {
      var nuevo = enviada.filter(function (o) { return o.t !== 'r'; }).reduce(aplica, x.e);
      return CIF.descifra(x.e.reservas).then(function (rem) {
        var hayRes = enviada.some(function (o) { return o.t === 'r'; });
        var todas = mezclaRes(rem && rem !== 'mala' ? rem : {}, ST.res);
        var p = (hayRes && CIF.clave) ? CIF.cifra(todas).then(function (c) { nuevo.reservas = c; ST.res = todas; }) : Promise.resolve();
        return p.then(function () { return escribe(nuevo, x.v, enviada.length); }).then(function () {
          ST.base = nuevo; ST.cola = ST.cola.slice(enviada.length);
          // las reservas sin frase del viaje no salen del móvil: se quedan en la cola
          if (hayRes && !CIF.clave) ST.cola = enviada.filter(function (o) { return o.t === 'r'; }).slice(0, 1).concat(ST.cola);
          ultimo = hora(); guarda();
        });
      });
    }).then(function () { ocupado = false; pinta(); pintaSync(); if (ST.cola.some(function (o) { return o.t !== 'r'; })) setTimeout(sube, 800); })
      .catch(function (e) {
        ocupado = false;
        if ((e === 409 || e === 422) && !reintento) { setTimeout(function () { sube(true); }, 700); return; }
        msg = (e === 401 || e === 403) ? 'La clave no vale o no tiene permiso de escritura' : 'Sin conexión con el servidor: se subirá luego';
        pintaSync(); setTimeout(sube, 30000);
      });
  }
  function texto() {
    var pend = ST.cola.filter(function (o) { return o.t !== 'r'; }).length, resLoc = ST.cola.some(function (o) { return o.t === 'r'; }) && !CIF.clave;
    if (msg) { var m = msg; msg = ''; return [m, 'err']; }
    if (!puedeEscribir()) return ['Solo en este móvil: falta abrir el enlace de invitación', ''];
    if (pend) return ['Pendiente de subir: ' + pend + ' cambios', ''];
    if (resLoc) return ['Sincronizado. Las reservas, solo en este móvil: falta la frase del viaje', ''];
    return ['Sincronizado' + (ultimo ? ' a las ' + ultimo : ''), 'ok'];
  }
  return { carga: carga, sube: sube, texto: texto, puedeEscribir: puedeEscribir };
})();
function pintaSync(t) {
  var e = $('#syncTxt'); if (!e) return;
  var x = t ? [t, ''] : SYNC.texto(); e.textContent = x[0]; e.className = 'chip ' + (x[1] === 'ok' ? 'ok' : x[1] === 'err' ? 'red' : 'pend');
}

/* ================= invitación =================
   El enlace lleva en el fragmento (lo que va tras #, que no llega a ningún servidor) la
   forma de guardar y la frase del viaje. Se abre una vez y el móvil queda emparejado. */
function b64u(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function deb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
function enlaceInvitacion() {
  var c = ST.conf, o = { b: c.backend || 'gh', f: c.frase || '' };
  if (o.b === 'cf') { o.u = c.url; o.c = c.codigo; } else o.k = c.token;
  return location.origin + location.pathname + '#invita=' + b64u(JSON.stringify(o));
}
function leeInvitacion() {
  var m = location.hash.match(/^#invita=([\w-]+)/); if (!m) return Promise.resolve(false);
  try {
    var o = JSON.parse(deb64u(m[1]));
    ST.conf.backend = o.b === 'cf' ? 'cf' : 'gh';
    if (o.k) { ST.conf.token = o.k; try { localStorage.setItem('china27-token', o.k); } catch (e) {} } if (o.u) ST.conf.url = o.u; if (o.c) ST.conf.codigo = o.c; if (o.f) ST.conf.frase = o.f;
    history.replaceState(null, '', location.pathname + '#hoy');
    return guarda().then(function () { return CIF.prepara(ST.conf.frase); }).then(function () { toast('Móvil emparejado: ya compartís checks y reservas'); return true; });
  } catch (e) { toast('El enlace de invitación no es válido'); return Promise.resolve(false); }
}

/* ================= descarga para usar sin conexión ================= */
var OFF = { total: 0, hechas: 0, lista: false, cache: null };
function preparaSinConexion() {
  if (!('caches' in window) || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register('sw.js').catch(function () {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  fetch('precache.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (p) {
    if (!p) return;
    var nombre = 'china27-app-' + p.version; OFF.total = p.archivos.length;
    return caches.open(nombre).then(function (c) {
      OFF.cache = c;
      return c.keys().then(function (ks) {
        var ya = {}; ks.forEach(function (q) { ya[new URL(q.url).pathname.split('/').pop()] = 1; });
        var falta = p.archivos.filter(function (a) { return !ya[a.split('/').pop()]; });
        OFF.hechas = OFF.total - falta.length; pintaOff();
        var i = 0;
        function sig() {
          if (i >= falta.length) { OFF.lista = true; pintaOff(); return limpiaViejas(nombre); }
          var lote = falta.slice(i, i + 6); i += 6;
          return Promise.all(lote.map(function (a) { return c.add(a).then(function () { OFF.hechas++; }, function () {}); }))
            .then(function () { pintaOff(); return sig(); });
        }
        return sig();
      });
    });
  });
}
function limpiaViejas(actual) { return caches.keys().then(function (ks) { ks.forEach(function (k) { if (k.indexOf('china27-app-') === 0 && k !== actual) caches.delete(k); }); }); }
function pintaOff() {
  $$('.offst').forEach(function (e) {
    if (!OFF.total) { e.textContent = 'Para usarla sin conexión, abridla desde la web e instaladla.'; return; }
    var pc = Math.floor(100 * OFF.hechas / OFF.total);
    e.innerHTML = (OFF.lista || pc >= 100 ? '<span class="chip ok">Lista para usar sin conexión</span>' : 'Guardando para usar sin conexión: <b>' + pc + ' %</b>') +
      '<div class="prog" style="margin-top:8px"><i style="width:' + pc + '%"></i></div>';
  });
}

/* ================= chino: modo taxista ================= */
function marcaChino(raiz) {
  var w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), nodos = [];
  while (w.nextNode()) if (/[\u3400-\u9fff]{2}/.test(w.currentNode.nodeValue) && !w.currentNode.parentNode.closest('.zh,.zhbig,script,style')) nodos.push(w.currentNode);
  nodos.forEach(function (n) {
    var f = document.createDocumentFragment(), partes = n.nodeValue.split(/([\u3400-\u9fff][\u3400-\u9fff·\d]*)/);
    partes.forEach(function (p, i) {
      if (i % 2 && p.length >= 2) { var b = document.createElement('button'); b.type = 'button'; b.className = 'zh'; b.textContent = p; b.setAttribute('aria-label', 'Enseñar en grande: ' + p); f.appendChild(b); }
      else if (p) f.appendChild(document.createTextNode(p));
    });
    n.parentNode.replaceChild(f, n);
  });
}
function taxista(t) {
  var x = $('#taxi'); $('.zhbig', x).textContent = t;
  $('#taxiMapa').href = 'https://maps.apple.com/?q=' + encodeURIComponent(t);
  $('#taxiAmap').href = 'https://uri.amap.com/search?keyword=' + encodeURIComponent(t);
  x.classList.add('on'); $('#taxiCerrar').focus();
}
document.addEventListener('click', function (e) {
  var z = e.target.closest('.zh'); if (z) { e.preventDefault(); taxista(z.textContent); }
});

/* ================= visor de fotos ================= */
var VW = { al: [], i: 0, vuelta: null };
function abreFotos(al, i) {
  VW.al = al; VW.i = i || 0; VW.vuelta = document.activeElement; pintaFoto(); $('#viewer').classList.add('on'); $('#viewer .x').focus();
}
function pintaFoto() {
  var p = VW.al[VW.i], im = $('#viewer img'), sinL = IDX && IDX.sin_grande.indexOf(p.k) >= 0;
  im.src = img(p.k, 'm'); if (!sinL) { var g = new Image(); g.onload = function () { if (VW.al[VW.i] === p) im.src = g.src; }; g.src = img(p.k, 'l'); }
  im.alt = p.pie || ''; $('#viewer p').textContent = (p.pie || '') + '  ·  ' + (VW.i + 1) + ' / ' + VW.al.length;
  var cred = IDX && IDX.creditos[p.k]; $('#viewer .cred').textContent = cred ? 'Foto: Wikimedia Commons, ' + cred : '';
}
function pasaFoto(n) { if (VW.al.length < 2) return; VW.i = (VW.i + n + VW.al.length) % VW.al.length; pintaFoto(); }
function cierraFotos() { $('#viewer').classList.remove('on'); if (VW.vuelta) VW.vuelta.focus(); }
document.addEventListener('keydown', function (e) {
  if ($('#viewer').classList.contains('on')) {
    if (e.key === 'Escape') cierraFotos(); else if (e.key === 'ArrowRight') pasaFoto(1); else if (e.key === 'ArrowLeft') pasaFoto(-1);
    else if (e.key === 'Tab') { var bs = $$('#viewer button'), k = bs.indexOf(document.activeElement); e.preventDefault(); bs[(k + (e.shiftKey ? -1 : 1) + bs.length) % bs.length].focus(); }
  } else if ($('#taxi').classList.contains('on') && e.key === 'Escape') $('#taxi').classList.remove('on');
  else if ($('#sheet').classList.contains('on') && e.key === 'Escape') cierraHoja();
});
function deslizar(el, fn) {
  var x0 = null, y0 = null;
  el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', function (e) {
    if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) fn(dx < 0 ? 1 : -1);
  });
}

/* ================= utilidades del viaje ================= */
function diaHoy() { var h = enChina(ahora()).fecha; return V.dias.filter(function (d) { return d.fecha === h; })[0] || null; }
function hotelDe(D) {           // el alojamiento vigente esa noche (el último día con campo duerme)
  var i = D.n - 1;
  for (var j = i; j >= 0; j--) if (V.dias[j].duerme) {
    var tren = V.dias[i].horario.some(function (h) { return /tren nocturno/i.test(h.que) && /^2[0-3]:/.test(h.hora); });
    return tren ? '<b>En el tren nocturno.</b> ' + esc(V.dias[i].horario.filter(function (h) { return /tren nocturno/i.test(h.que); })[0].que.replace(/<[^>]+>/g, '')) : V.dias[j].duerme;
  }
  return '';
}
function tareasPendientes() {
  var ya = V.tareas.filter(function (t) { return !t.fecha && /^ahora/i.test(t.cuando) && !check(t.id); });
  return ya.concat(V.tareas.filter(function (t) { return t.fecha && !check(t.id); }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; }));
}
function aEuros(imp, mon) { imp = +imp || 0; if (mon === 'CNY') return imp / (+ST.conf.cambio || 8.2); return imp; }

/* ================= pantallas ================= */
function cab(t, atras) {
  $('#cabTit').textContent = t;
  var b = $('#cabAtras'); b.hidden = !atras; if (atras) b.onclick = function () { location.hash = atras; };
}
var PANT = {};

PANT.hoy = function (m) {
  cab('China 2027');
  var hoy = enChina(ahora()), D = diaHoy(), h = '';
  if (D) {
    var hz = D.horario.filter(function (x) { return /^\d\d:\d\d$/.test(x.hora); }), act = null, sig = null;
    hz.forEach(function (x) { if (x.hora <= hoy.hora) act = x; else if (!sig) sig = x; });
    h += '<div class="eyebrow">Hoy, día ' + D.n + ' de ' + V.dias.length + ' · ' + esc(D.ciudad) + '</div><h2 style="margin:4px 0 14px">' + esc(D.titulo) + '</h2>';
    if (act) h += '<div class="card ahora"><div class="eyebrow">Ahora</div><div class="row" style="align-items:flex-start;margin-top:6px"><span class="hora">' + act.hora + '</span><div>' + act.que + '</div></div></div>';
    if (sig) h += '<div class="card" style="margin-top:12px"><div class="eyebrow">Lo siguiente</div><div class="row" style="align-items:flex-start;margin-top:6px"><span class="hora" style="font-weight:760;font-size:1.3rem">' + sig.hora + '</span><div>' + sig.que + '</div></div></div>';
    h += '<div class="card info" style="margin-top:12px"><div>' + ICO.cama + '<div><b>Esta noche:</b> ' + hotelDe(D) + '</div></div></div>';
    var prox = V.reservas.filter(function (r) { return r.tipo !== 'hotel' && r.fecha >= hoy.fecha; })[0];
    if (prox) h += '<div class="card info" style="margin-top:12px"><div>' + ICO.tren + '<div><b>Próximo trayecto, ' + fCorta(prox.fecha) + ':</b> ' + esc(prox.titulo) + '<div class="sm muted">' + esc(prox.detalle) + '</div>' + refReserva(prox.id) + '</div></div></div>';
    h += '<p style="margin-top:14px"><a class="btn" href="#dia/' + D.n + '">Abrir el día completo</a></p>';
  } else {
    var falta = diasEntre(hoy.fecha, V.inicio);
    h += '<div class="hero"><video autoplay muted loop playsinline preload="none" poster="' + img(V.portada.foto, 'm') + '" src="hero_720.mp4" aria-hidden="true"></video>' +
      '<div class="in"><div class="eyebrow" style="color:#fff;opacity:.85">' + esc(V.ruta) + '</div><h1>' + esc(V.portada.titulo) + '</h1>' +
      '<div class="tags" style="margin-top:10px">' + V.portada.etiquetas.map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + '</div></div></div>';
    if (falta > 0) {
      var hechas0 = V.tareas.filter(function (t) { return check(t.id); }).length, pend0 = V.tareas.length - hechas0;
      h += '<div class="stats"><div class="card"><b>' + falta + '</b><span>días para despegar</span></div><div class="card"><b>' + hechas0 + '/' + V.tareas.length + '</b><span>hechos</span></div><div class="card"><b>15</b><span>noches</span></div><div class="card"><b>8</b><span>ciudades</span></div></div>' +
        '<p class="sm muted" style="margin-top:8px">Se sale de Madrid la noche del viernes 30 de julio: el avión despega el sábado 31 a la 01:50.</p>';
      var m1 = (V.vuelos.tabla || '').match(/<div class="fcard sel">[\s\S]*?<p class="fnote">[\s\S]*?<\/p><\/div>/);
      if (m1) h += '<div class="sec"><div class="row" style="justify-content:space-between"><h2>Vuelo</h2><a class="btn ghost sm" href="#guia">Ver alternativas</a></div>' + m1[0] + '</div>';
    }
    else if (hoy.fecha > V.fin) h += '<div class="card" style="margin-top:14px"><b>Viaje terminado.</b> Aquí queda todo para recordarlo.</div>';
  }
  var pend = tareasPendientes(), hechas = V.tareas.filter(function (t) { return check(t.id); }).length;
  h += '<div class="sec"><h2>Lo siguiente que te toca</h2><div class="card"><ul class="next">' +
    (pend.length ? pend.slice(0, 4).map(function (t) {
      if (!t.fecha) return '<li><div class="cd">Ahora</div><div><b>' + esc(t.titulo) + '</b><div class="sm muted">' + esc(plano(t.texto)).slice(0, 110) + '</div></div></li>';
      var d = diasEntre(hoy.fecha, enChina(new Date(t.fecha)).fecha), et = d < 0 ? 'Atrasado' : d === 0 ? 'Hoy' : d + '<small>' + (d === 1 ? 'día' : 'días') + '</small>';
      return '<li><div class="cd">' + et + '</div><div><b>' + esc(t.titulo) + '</b><div class="sm muted">' + esc(t.cuando) + ' · ' + horaEs(t.fecha) + ' en España</div></div></li>';
    }).join('') : '<li class="vacio">No queda nada con fecha pendiente.</li>') +
    '</ul><div class="row" style="margin-top:10px"><div class="prog" style="flex:1"><i style="width:' + Math.round(100 * hechas / V.tareas.length) + '%"></i></div><span class="sm muted">' + hechas + ' de ' + V.tareas.length + '</span></div>' +
    '<p style="margin-top:12px" class="row"><a class="btn ghost sm" href="#plan">Ver todo el plan</a><a class="btn ghost sm" href="calendario.ics" download>Añadir al calendario</a></p></div></div>';
  h += '<div class="sec"><h2>La ruta</h2><div class="card"><div class="tags">' + tramos().map(function (t) {
    return '<a class="chip" style="text-decoration:none;min-height:36px;display:inline-flex;align-items:center" href="#dia/' + t.n + '">' + esc(t.c) + ' · ' + fCorta(t.f) + (t.k > 1 ? ' a ' + fCorta(V.dias[t.n + t.k - 2].fecha) : '') + '</a>';
  }).join('') + '</div><video class="vuelo" controls muted playsinline preload="none" poster="' + img(V.portada.foto, 'm') + '" src="vuelo_ruta.mp4" aria-label="Vídeo del recorrido en 3D, 19 segundos"></video><p class="sm muted" style="margin-top:6px">El recorrido en 3D, 19 segundos. Necesita conexión.</p><p style="margin-top:12px"><a class="btn ghost sm" href="#mapa">Ver el mapa</a></p></div></div>';
  h += '<div class="sec card"><div class="row" style="justify-content:space-between;flex-wrap:wrap"><b>Sin conexión</b></div><div class="offst sm" style="margin-top:6px"></div>' +
    '<div class="row" style="margin-top:12px;flex-wrap:wrap"><b>Datos compartidos</b><span id="syncTxt" class="chip"></span></div></div>';
  m.innerHTML = h;
};
function tramos() { var g = []; V.dias.forEach(function (D) { if (!D.ciudad) return; var u = g[g.length - 1]; if (u && u.c === D.ciudad) u.k++; else g.push({ c: D.ciudad, n: D.n, f: D.fecha, k: 1 }); }); return g; }
function refReserva(id) {
  var r = reserva(id), x = [];
  if (r.loc) x.push('Localizador <b>' + esc(r.loc) + '</b>'); if (r.asiento) x.push(esc(r.asiento));
  return x.length ? '<div class="res ref">' + x.join(' · ') + '</div>' : '';
}

PANT.dias = function (m) {
  cab('Día a día');
  var hoy = enChina(ahora()).fecha;
  m.innerHTML = '<p class="muted sm" style="margin-bottom:12px">' + esc(V.resumen) + '</p><div class="dlist">' + V.dias.map(function (D) {
    return '<a href="#dia/' + D.n + '" class="' + (D.fecha === hoy ? 'hoy ' : '') + (check(D.id) ? 'hecho' : '') + '"><img loading="lazy" alt="" src="' + img(D.foto, 's') + '"><div class="t"><span class="meta">Día ' + D.n + ' · ' + esc(D.etiqueta) + ' · ' + esc(D.ciudad) + '</span><b>' + esc(D.titulo) + '</b></div></a>';
  }).join('') + '</div><p style="margin-top:6px"><a class="btn ghost" href="#mapa">Ver el mapa de la ruta</a></p>';
};

PANT.dia = function (m, n) {
  var D = V.dias[(+n || 1) - 1]; if (!D) { location.hash = '#dias'; return; }
  cab('Día ' + D.n + ' · ' + D.etiqueta, '#dias');
  var al = [{ k: D.foto, pie: D.pie }].concat(D.fotos), hoy = enChina(ahora()), esHoy = hoy.fecha === D.fecha;
  var h = '<div class="foto"><img id="fprin" alt="' + esc(D.pie) + '" src="' + img(D.foto, 'm') + '"></div><p class="sm muted" style="margin-top:6px">' + esc(D.pie) + '</p>';
  if (D.fotos.length) h += '<div class="thumbs">' + D.fotos.map(function (p, i) { return '<button type="button" data-f="' + (i + 1) + '" aria-label="Ver foto: ' + esc(p.pie) + '"><img loading="lazy" alt="" src="' + img(p.k, 's') + '"></button>'; }).join('') + '</div>';
  h += '<div class="eyebrow" style="margin-top:14px">' + esc(D.ciudad) + '</div><h2 style="margin:4px 0 12px">' + esc(D.titulo) + '</h2>';
  if (D.movimiento && !D.movimiento.dentro) h += '<div class="mov">' + ICO.tren + esc(D.movimiento.texto) + '</div>';
  var ultimo = -1; if (esHoy) D.horario.forEach(function (x, i) { if (/^\d\d:\d\d$/.test(x.hora) && x.hora <= hoy.hora) ultimo = i; });
  h += '<div class="card" style="margin-top:12px"><ol class="tl">' + D.horario.map(function (x, i) {
    return '<li class="' + (esHoy ? (i < ultimo ? 'ya' : i === ultimo ? 'now' : '') : '') + '"><span class="h">' + esc(x.hora || '·') + '</span><div>' + x.que + '</div></li>';
  }).join('') + '</ol></div>';
  var inf = '';
  if (D.replicas) inf += '<div>' + ICO.bolsa + '<div><b>Mercados de réplicas.</b> ' + D.replicas + '</div></div>';
  if (D.spa) inf += '<div>' + ICO.spa + '<div><b>Spa de 24 horas.</b> ' + D.spa + '</div></div>';
  inf += '<div>' + ICO.cama + '<div><b>Dormís en:</b> ' + hotelDe(D) + '</div></div>';
  h += '<div class="card info" style="margin-top:12px">' + inf + '</div>';
  h += '<div class="mapa" style="margin-top:12px">' + svgMapa(D.n) + '</div>';
  h += '<p style="margin-top:14px"><button type="button" class="ck" id="dhecho" aria-pressed="' + check(D.id) + '"><span class="box"></span>Día hecho</button></p>';
  h += '<div class="pager">' + (D.n > 1 ? '<a class="btn ghost" href="#dia/' + (D.n - 1) + '">‹ Día ' + (D.n - 1) + '</a>' : '<span></span>') +
    (D.n < V.dias.length ? '<a class="btn ghost" href="#dia/' + (D.n + 1) + '">Día ' + (D.n + 1) + ' ›</a>' : '') + '</div>';
  m.innerHTML = h;
  $('#fprin').onclick = function () { abreFotos(al, 0); };
  $$('.thumbs button', m).forEach(function (b) { b.onclick = function () { abreFotos(al, +b.dataset.f); }; });
  $('#dhecho').onclick = function () { alterna(D.id); };
  conectaMapa(m);
  deslizar(m, function (d) { var k = D.n + d; if (k >= 1 && k <= V.dias.length) location.hash = '#dia/' + k; });
};

/* mapa de la ruta: el SVG generado por mapa.py, con relieve propio y sin conexión */
function svgMapa(dia) {
  if (!MAPA) return '';
  var R = MAPA.ruta, v = R.vista, col = V.color, k = v[2] / 600, on = dia ? R.diaTramo[dia - 1] : 99;
  var ciudad = dia ? V.dias[dia - 1].ciudad : '';
  var s = '<svg viewBox="' + v.join(' ') + '" role="img" aria-label="Mapa de la ruta' + (dia ? ', día ' + dia : '') + '">';
  s += '<image href="fondo_mapa.jpg" x="' + MAPA.fondo[0] + '" y="' + MAPA.fondo[1] + '" width="' + MAPA.fondo[2] + '" height="' + MAPA.fondo[3] + '" preserveAspectRatio="none"/>';
  R.tramos.forEach(function (t, i) { s += '<path class="leg ' + t.modo + (i <= on ? ' on' : '') + '" d="' + t.d + '" stroke="' + col + '" stroke-width="' + (4.5 * k).toFixed(2) + '"><title>' + esc(t.km + ' km, ' + t.dur) + '</title></path>'; });
  R.nodos.forEach(function (n) {
    if (n.sat) return;
    var esta = ciudad && (n.n === ciudad || ciudad.indexOf(n.n) === 0 || n.n.indexOf(ciudad) === 0);
    s += '<g class="n" data-id="' + n.id + '" tabindex="0" role="button" aria-label="' + esc(n.n) + '"><circle class="nd' + (esta ? ' on' : '') + '" cx="' + n.x + '" cy="' + n.y + '" r="' + (7 * k).toFixed(2) + '" stroke="' + col + '" stroke-width="' + (3 * k).toFixed(2) + '"/>' +
      '<circle cx="' + n.x + '" cy="' + n.y + '" r="' + (22 * k).toFixed(2) + '" fill="transparent"/>' +
      '<text x="' + (n.x + (n.dx || 14) * k * .8) + '" y="' + (n.y + (n.dy == null ? 6 : n.dy) * k * .8) + '" text-anchor="' + (n.lado || 'start') + '" font-size="' + (16 * k).toFixed(2) + '" stroke-width="' + (4 * k).toFixed(2) + '">' + esc(n.n) + '</text></g>';
  });
  return s + '</svg><p class="sm muted" style="padding:6px 10px;background:#fff">Relieve: Natural Earth. Línea continua, tren; discontinua, avión; punteada, coche o bus.</p>';
}
function conectaMapa(raiz) {
  $$('.mapa g.n', raiz).forEach(function (g) {
    function va() { var n = MAPA.ruta.nodos.filter(function (x) { return x.id === g.dataset.id; })[0]; var D = V.dias.filter(function (d) { return d.ciudad && n && (d.ciudad === n.n || d.ciudad.indexOf(n.n) === 0 || n.n.indexOf(d.ciudad) === 0); })[0]; if (D) location.hash = '#dia/' + D.n; }
    g.onclick = va; g.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); va(); } };
  });
}
PANT.mapa = function (m) {
  cab('Mapa de la ruta', '#dias');
  m.innerHTML = '<div class="mapa">' + svgMapa(0) + '</div><p class="sm muted" style="margin-top:10px">Pulsad una ciudad para ir al día en que llegáis. Para moveros dentro de cada ciudad, el botón «Abrir en mapas» de cada nombre en chino.</p>';
  conectaMapa(m);
};

var TIPOS = { vuelo: 'Vuelos', tren: 'Trenes', traslado: 'Traslados', hotel: 'Alojamientos' };
PANT.reservas = function (m) {
  cab('Reservas');
  var tot = 0, pagadas = 0, hechas = 0;
  V.reservas.forEach(function (r) { var x = reserva(r.id); tot += aEuros(x.importe, x.moneda); if (x.estado === 'comprado' || r.estado === 'hecho') hechas++; });
  var h = '<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap"><div><div class="eyebrow">Presupuesto apuntado</div><div class="big money" style="margin-top:6px">' + tot.toLocaleString('es-ES', { maximumFractionDigits: 0 }) + ' €</div>' +
    '<div class="sm muted">Suma de los importes que apuntéis, yuanes pasados a euros a ' + String(+ST.conf.cambio || 8.2).replace('.', ',') + ' (cambiadlo en Plan)</div></div><div><span class="chip ok">' + hechas + ' de ' + V.reservas.length + ' compradas</span></div></div></div>';
  Object.keys(TIPOS).forEach(function (tp) {
    var lista = V.reservas.filter(function (r) { return r.tipo === tp; }); if (!lista.length) return;
    h += '<div class="sec"><h2>' + TIPOS[tp] + '</h2><div class="stack">' + lista.map(function (r) {
      var x = reserva(r.id), est = x.estado || r.estado || 'pendiente';
      var chip = est === 'comprado' || est === 'hecho' ? '<span class="chip ok">Comprado</span>' : est === 'no' ? '<span class="chip">No hace falta</span>' : '<span class="chip pend">Por comprar</span>';
      return '<button type="button" class="card res" data-r="' + esc(r.id) + '"><div class="row"><div><div class="sm muted" style="font-weight:700">' + fCorta(r.fecha) + '</div><h4>' + esc(plano(r.titulo)) + '</h4></div>' + chip + '</div>' +
        '<div class="det">' + esc(plano(r.detalle)).slice(0, 180) + '</div>' + (r.venta ? '<div class="sm" style="margin-top:4px"><b>Compra:</b> ' + esc(r.venta) + '</div>' : '') +
        (x.importe ? '<div class="sm money" style="margin-top:4px">' + esc(x.importe) + ' ' + (x.moneda === 'CNY' ? '¥' : '€') + '</div>' : '') + refReserva(r.id) + '</button>';
    }).join('') + '</div></div>';
  });
  h += '<p class="sm muted sec">Localizadores, asientos e importes se cifran en el móvil con la frase del viaje antes de compartirse. Los PDF con datos del pasaporte, mejor en una carpeta compartida de iCloud.</p>';
  m.innerHTML = h;
  $$('.res[data-r]', m).forEach(function (b) { b.onclick = function () { hojaReserva(b.dataset.r); }; });
};
function hojaReserva(id) {
  var r = V.reservas.filter(function (x) { return x.id === id; })[0], x = reserva(id), est = x.estado || r.estado || 'pendiente';
  var nombreZh = (plano(r.detalle).match(/[\u3400-\u9fff][\u3400-\u9fff·\d]+/) || [''])[0];
  var p = $('#sheet .pan');
  p.innerHTML = '<div class="eyebrow">' + esc(TIPOS[r.tipo] || '') + ' · ' + fCorta(r.fecha) + '</div><h3 style="margin:4px 0 8px">' + esc(plano(r.titulo)) + '</h3><div class="sm" id="hdet">' + r.detalle + '</div>' +
    (r.planb ? '<p class="sm" style="margin-top:6px"><b>Plan B:</b> ' + esc(r.planb) + '</p>' : '') +
    (/^https:\/\/www\.trip\.com\//.test(r.url || '') ? '<p style="margin-top:10px"><a class="btn sm" target="_blank" rel="noopener" href="' + esc(r.url) + '">Horarios, precios y fotos en Trip.com</a></p>' : '') +
    (nombreZh ? '<p style="margin-top:10px" class="row"><a class="btn ghost sm" target="_blank" rel="noopener" href="https://maps.apple.com/?q=' + encodeURIComponent(nombreZh) + '">Abrir en Mapas</a><a class="btn ghost sm" target="_blank" rel="noopener" href="https://uri.amap.com/search?keyword=' + encodeURIComponent(nombreZh) + '">Abrir en Amap</a></p>' : '') +
    '<label class="f" for="rEst">Estado</label><select id="rEst"><option value="pendiente">Por comprar</option><option value="comprado">Comprado</option><option value="no">No hace falta</option></select>' +
    '<label class="f" for="rLoc">Localizador o número de pedido</label><input type="text" id="rLoc" autocomplete="off">' +
    '<label class="f" for="rAs">Vagón y asiento, habitación o franja</label><input type="text" id="rAs" autocomplete="off">' +
    '<div class="row"><div style="flex:2"><label class="f" for="rImp">Importe total</label><input type="number" inputmode="decimal" step="0.01" id="rImp"></div><div style="flex:1"><label class="f" for="rMon">Moneda</label><select id="rMon"><option>EUR</option><option>CNY</option></select></div></div>' +
    '<label class="f" for="rNota">Nota</label><textarea id="rNota"></textarea>' +
    '<div class="acc"><button type="button" class="btn" id="rOk">Guardar</button><button type="button" class="btn ghost" id="rNo">Cerrar</button></div>' +
    (x.t ? '<p class="sm muted" style="margin-top:10px">Último cambio: ' + new Date(x.t).toLocaleString('es-ES') + (x.quien ? ', ' + esc(x.quien) : '') + '</p>' : '');
  $('#rEst').value = est === 'hecho' ? 'comprado' : est; $('#rLoc').value = x.loc || ''; $('#rAs').value = x.asiento || ''; $('#rImp').value = x.importe || ''; $('#rMon').value = x.moneda || 'EUR'; $('#rNota').value = x.nota || '';
  marcaChino($('#hdet'));
  $('#rOk').onclick = function () {
    ponReserva(id, { estado: $('#rEst').value, loc: $('#rLoc').value.trim(), asiento: $('#rAs').value.trim(), importe: $('#rImp').value, moneda: $('#rMon').value, nota: $('#rNota').value.trim() });
    cierraHoja(); toast('Reserva guardada');
  };
  $('#rNo').onclick = cierraHoja;
  abreHoja();
}
var HOJA = null;
function abreHoja() { HOJA = document.activeElement; $('#sheet').classList.add('on'); setTimeout(function () { var f = $('#sheet select, #sheet input'); if (f) f.focus(); }, 30); }
function cierraHoja() { $('#sheet').classList.remove('on'); if (HOJA) HOJA.focus(); }

PANT.plan = function (m) {
  cab('Plan y por hacer');
  var e = estado(), hoy = enChina(ahora()).fecha;
  var h = '<p class="muted sm">Fechas de compra con su hora en España. Las de los trenes se agotan en el primer minuto.</p><p style="margin:12px 0"><a class="btn" href="calendario.ics" download>Añadir todas al calendario, con alarmas</a></p>';
  h += '<div class="card"><ul class="tasks">' + V.tareas.map(function (t) {
    var on = check(t.id);
    return '<li class="' + (on ? 'hecho' : '') + '"><button type="button" class="boxbtn" data-k="' + esc(t.id) + '" aria-pressed="' + on + '" aria-label="Hecho: ' + esc(t.titulo) + '"><i></i></button><div><div class="when">' + esc(t.cuando) +
      (t.fecha && /pekín/i.test(t.cuando) ? ' · ' + horaEs(t.fecha) + ' en España' : '') + '</div><strong>' + esc(t.titulo) + '</strong><p>' + t.texto + '</p></div></li>';
  }).join('') + '</ul></div>';
  h += '<div class="sec"><h2>Vuestra lista</h2><form class="row" id="pform"><input type="text" id="ptexto" placeholder="Añadir algo por hacer" required aria-label="Nueva tarea"><button class="btn">Añadir</button></form>' +
    '<div class="card" style="margin-top:12px"><ul class="tasks">' + ((e.pendientes || []).map(function (x) {
      var k = 'p:' + x.id, on = check(k);
      return '<li class="' + (on ? 'hecho' : '') + '"><button type="button" class="boxbtn" data-k="' + esc(k) + '" aria-pressed="' + on + '" aria-label="Hecho: ' + esc(x.txt) + '"><i></i></button><div><strong>' + esc(x.txt) + '</strong></div><button type="button" class="del" data-p="' + esc(x.id) + '">Quitar</button></li>';
    }).join('') || '<li class="vacio">Aún no hay nada en vuestra lista.</li>') + '</ul></div></div>';
  h += '<div class="sec"><h2>Antes de volar: apps y dinero</h2><div class="stack">' + V.tarjetas.map(function (t) { return '<details class="blk"><summary>' + esc(t.etiqueta) + ': ' + esc(t.titulo) + '</summary><div><p>' + t.texto + '</p></div></details>'; }).join('') + '</div></div>';
  h += '<div class="sec"><h2>Plan antijetlag</h2><div class="card"><ul class="tasks">' + V.jetlag.map(function (t) { return '<li><div><div class="when">' + esc(t.cuando) + '</div><strong>' + esc(t.titulo) + '</strong><p>' + t.texto + '</p></div></li>'; }).join('') + '</ul></div></div>';
  h += ajustesHTML();
  m.innerHTML = h;
  $$('.boxbtn', m).forEach(function (b) { b.onclick = function () { alterna(b.dataset.k); }; });
  $$('.del[data-p]', m).forEach(function (b) { b.onclick = function () { op({ t: 'p-', id: b.dataset.p }); }; });
  $('#pform').onsubmit = function (ev) { ev.preventDefault(); var v = $('#ptexto').value.trim(); if (v) op({ t: 'p+', x: { id: Date.now().toString(36), txt: v } }); };
  conectaAjustes();
};
function ajustesHTML() {
  var c = ST.conf;
  return '<div class="sec"><h2>Ajustes y datos compartidos</h2><div class="card"><div class="offst sm"></div><div class="row" style="margin-top:12px;flex-wrap:wrap"><b>Sincronía</b><span id="syncTxt" class="chip"></span></div>' +
    '<label class="f" for="aQuien">Vuestro nombre</label><input type="text" id="aQuien" value="' + esc(c.quien || '') + '">' +
    '<label class="f" for="aCambio">Yuanes por euro, para el presupuesto</label><input type="number" step="0.01" id="aCambio" value="' + esc(c.cambio || 8.2) + '">' +
    '<details class="blk" style="margin-top:14px"><summary>Emparejar los dos móviles</summary><div>' +
    '<p class="sm">Lo configura uno solo, una vez. Después se genera un enlace de invitación y el otro solo tiene que abrirlo. El enlace contiene la clave: mandadlo solo entre vosotros.</p>' +
    '<label class="f" for="aBack">Dónde se guarda</label><select id="aBack"><option value="gh">GitHub (repositorio china-datos)</option><option value="cf">Servicio propio en Cloudflare</option></select>' +
    '<div id="aGh"><label class="f" for="aTok">Clave de GitHub (fine-grained, solo el repositorio china-datos, Contents: read and write)</label><input type="password" id="aTok" autocomplete="off" placeholder="' + (c.token ? 'Guardada. Escribid otra para cambiarla' : 'github_pat_…') + '"></div>' +
    '<div id="aCf"><label class="f" for="aUrl">Dirección del servicio</label><input type="url" id="aUrl" value="' + esc(c.url || '') + '" placeholder="https://china27.<cuenta>.workers.dev"><label class="f" for="aCod">Código del viaje</label><input type="password" id="aCod" autocomplete="off" placeholder="' + (c.codigo ? 'Guardado' : 'El que dé el servicio al crearlo') + '"></div>' +
    '<label class="f" for="aFrase">Frase del viaje, para cifrar las reservas</label><input type="password" id="aFrase" autocomplete="off" placeholder="' + (c.frase ? 'Guardada' : 'Una frase larga que solo sepáis vosotros') + '">' +
    '<div class="acc"><button type="button" class="btn" id="aOk">Guardar</button><button type="button" class="btn ghost" id="aInv">Copiar enlace de invitación</button></div>' +
    '<button type="button" class="btn ghost sm" id="aOlv" style="margin-top:10px">Olvidar claves de este móvil</button></div></details></div></div>';
}
function conectaAjustes() {
  var vis = function () { var cf = $('#aBack').value === 'cf'; $('#aGh').hidden = cf; $('#aCf').hidden = !cf; };
  $('#aBack').value = ST.conf.backend || 'gh'; vis(); $('#aBack').onchange = vis;
  $('#aQuien').onchange = function () { ST.conf.quien = this.value.trim(); guarda(); };
  $('#aCambio').onchange = function () { ST.conf.cambio = +this.value || 8.2; guarda(); };
  $('#aOk').onclick = function () {
    ST.conf.backend = $('#aBack').value;
    if ($('#aTok').value.trim()) ST.conf.token = $('#aTok').value.trim();
    if ($('#aUrl').value.trim()) ST.conf.url = $('#aUrl').value.trim();
    if ($('#aCod').value.trim()) ST.conf.codigo = $('#aCod').value.trim();
    var fr = $('#aFrase').value.trim();
    if (fr) ST.conf.frase = fr;
    guarda().then(function () { return CIF.prepara(ST.conf.frase); }).then(function () { toast('Guardado'); SYNC.carga().then(SYNC.sube); pinta(); });
  };
  $('#aInv').onclick = function () {
    if (!SYNC.puedeEscribir()) { toast('Primero guardad la clave o el servicio'); return; }
    var u = enlaceInvitacion();
    (navigator.share ? navigator.share({ title: 'China 2027', url: u }) : navigator.clipboard.writeText(u).then(function () { toast('Enlace copiado: mandadlo por WhatsApp a tu compañero'); })).catch(function () {});
  };
  $('#aOlv').onclick = function () { delete ST.conf.token; delete ST.conf.codigo; delete ST.conf.frase; CIF.clave = null; guarda(); toast('Claves olvidadas en este móvil'); pinta(); };
}

PANT.guia = function (m) {
  cab('Guía');
  var h = '<input type="search" id="busca" placeholder="Buscar en la guía: Tianmen, depósito, 12306…" aria-label="Buscar en la guía">';
  h += '<div id="gcont">';
  h += '<div class="sec"><h2>Lo aprendido del viaje real</h2>' + V.extra.map(function (b) {
    return '<details class="blk g"><summary>' + esc(b.titulo) + '</summary><div>' + (b.intro ? '<p class="sm">' + b.intro + '</p>' : '') +
      b.cartas.map(function (c) { return '<div class="g" style="margin-top:12px"><h4>' + c.titulo + '</h4><div class="sm">' + c.texto + '</div></div>'; }).join('') +
      (b.tabla ? '<div class="tw" style="margin-top:12px">' + b.tabla + '</div>' : '') + '</div></details>';
  }).join('') + '</div>';
  h += '<div class="sec"><h2>Trenes: cómo no equivocarse</h2><div class="card sm">' + esc(V.notaTrenes) + '</div></div>';
  h += '<div class="sec"><h2>Vuelos elegidos, por comprar</h2><div>' + V.vuelos.tabla + '</div><p class="sm muted" style="margin-top:10px">' + esc(V.vuelos.nota) + '</p></div>';
  var tips = (V.consejos.map(function (t) { return { c: t.ciudad, txt: t.texto, url: t.url }; })).concat((estado().tips || []).map(function (t) { return { c: t.c, txt: t.txt, url: t.url, id: t.id }; }));
  var ciudades = []; tips.forEach(function (t) { if (ciudades.indexOf(t.c) < 0) ciudades.push(t.c); });
  h += '<div class="sec"><h2>Consejos de vídeos</h2>' + ciudades.map(function (c) {
    return '<details class="blk g"><summary>' + esc(c) + ' · ' + tips.filter(function (t) { return t.c === c; }).length + '</summary><div><ul style="padding-left:18px">' + tips.filter(function (t) { return t.c === c; }).map(function (t) {
      return '<li class="g" style="margin-top:8px">' + esc(t.txt) + (/^https?:\/\//i.test(t.url || '') ? ' <a target="_blank" rel="noopener" href="' + esc(t.url) + '">Ver vídeo</a>' : '') + (t.id ? ' <button type="button" class="del" data-t="' + esc(t.id) + '">Quitar</button>' : '') + '</li>';
    }).join('') + '</ul></div></details>';
  }).join('') +
    '<form class="card" id="vform" style="margin-top:12px"><b>Añadir un consejo</b><label class="f" for="vc">Ciudad</label><select id="vc">' + V.dias.map(function (d) { return d.ciudad; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; }).map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select>' +
    '<label class="f" for="vu">Enlace del vídeo (opcional)</label><input type="url" id="vu"><label class="f" for="vt">El consejo</label><textarea id="vt" required></textarea><p style="margin-top:10px"><button class="btn">Añadir</button></p></form></div>';
  h += '<div class="sec"><h2>Qué se ve en cada sitio</h2>' + V.sitios.map(function (s, i) {
    return '<details class="blk g"><summary>' + esc(s.titulo) + '</summary><div><p class="sm muted">' + esc(s.sub) + '</p><p class="sm" style="margin-top:8px">' + s.texto + '</p><div class="pgrid">' +
      s.fotos.map(function (p, j) { return '<button type="button" data-s="' + i + '" data-j="' + j + '" aria-label="Ver foto: ' + esc(p.pie) + '"><img loading="lazy" alt="" src="' + img(p.k, 's') + '"></button>'; }).join('') + '</div></div></details>';
  }).join('') + '</div>';
  if (V.historia) h += '<div class="sec"><h2>Historia en 20 hitos</h2><p class="sm muted" style="margin-bottom:10px">Para entender lo que veréis: cada hito dice dónde se ve en la ruta.</p>' + V.historia.map(function (x) {
    return '<details class="blk"><summary><span><span class="sm" style="color:var(--brand);font-weight:700;display:block">' + esc(x.f) + '</span>' + esc(x.t) + '</span></summary><div style="padding:0 16px 16px"><p>' + esc(x.x) + '</p><p class="sm" style="margin-top:8px"><b>En el viaje:</b> ' + esc(x.d) + '</p>' + (x.a ? '<p class="sm" style="margin-top:6px;color:var(--warn)"><b>Abierto:</b> ' + esc(x.a) + '</p>' : '') + '</div></details>';
  }).join('') + '</div>';
  h += '<p class="sm muted sec">Fotografías de Wikimedia Commons (el autor y el archivo salen en el visor), vídeo de portada de Pexels, relieve de Natural Earth.</p></div>';
  m.innerHTML = h;
  $$('.pgrid button', m).forEach(function (b) { b.onclick = function () { abreFotos(V.sitios[+b.dataset.s].fotos, +b.dataset.j); }; });
  $$('.del[data-t]', m).forEach(function (b) { b.onclick = function () { op({ t: 't-', id: b.dataset.t }); }; });
  $('#vform').onsubmit = function (ev) {
    ev.preventDefault(); var t = $('#vt').value.trim(), u = $('#vu').value.trim(); if (!t) return;
    op({ t: 't+', x: { id: Date.now().toString(36), c: $('#vc').value, txt: t, url: /^https?:\/\//i.test(u) ? u : '' } });
  };
  $$('.tw table', m).forEach(etiquetaTabla);
  $('#busca').oninput = function () { busca(this.value); };
};
function etiquetaTabla(t) { var cab = $$('thead th', t).map(function (th) { return th.textContent.trim(); }); $$('tbody tr', t).forEach(function (tr) { [].forEach.call(tr.children, function (td, i) { if (i && cab[i]) td.setAttribute('data-l', cab[i]); }); }); }
function busca(q) {
  q = slug(q).replace(/-/g, ' ').trim();
  $$('#gcont details.blk').forEach(function (d) {
    var txt = slug(d.textContent).replace(/-/g, ' '), si = !q || txt.indexOf(q) >= 0;
    d.style.display = si ? '' : 'none'; d.open = !!q && si;
  });
}

/* ================= navegación ================= */
var actual = '';
function pinta() {
  var h = (location.hash || '#hoy').slice(1).split('/'), m = $('main');
  var p = PANT[h[0]] ? h[0] : 'hoy', cambia = (p + '/' + (h[1] || '')) !== actual;
  var y = window.scrollY;
  PANT[p](m, h[1]);
  marcaChino(m); pintaOff(); pintaSync();
  $$('nav.tabs a[data-p]').forEach(function (a) { var t = a.dataset.p; a.setAttribute('aria-current', (t === p || (t === 'dias' && (p === 'dia' || p === 'mapa'))) ? 'page' : 'false'); });
  if (cambia) { ['#taxi', '#viewer', '#sheet'].forEach(function (s) { $(s).classList.remove('on'); }); window.scrollTo(0, 0); actual = p + '/' + (h[1] || ''); var t = m.querySelector('h1,h2'); document.title = $('#cabTit').textContent + ' · China 2027'; }
  else window.scrollTo(0, y);
}
addEventListener('hashchange', function () { leeInvitacion().then(pinta); });
function red() { var n = $('#net'); n.textContent = navigator.onLine ? 'Con conexión' : 'Sin conexión'; n.className = 'net' + (navigator.onLine ? '' : ' off'); }
addEventListener('online', function () { red(); SYNC.sube(); }); addEventListener('offline', red);

/* ================= arranque ================= */
Promise.all([
  fetch('viaje.json').then(function (r) { return r.json(); }),
  fetch('mapa-ruta.json').then(function (r) { return r.json(); }).catch(function () { return null; }),
  fetch('img/indice.json').then(function (r) { return r.json(); }).catch(function () { return null; }),
  DB.abre().then(function () { return Promise.all(['base', 'cola', 'res', 'conf'].map(DB.get)); })
]).then(function (x) {
  V = x[0]; MAPA = x[1]; IDX = x[2];
  var g = x[3]; if (g[0]) ST.base = g[0]; if (g[1]) ST.cola = g[1]; if (g[2]) ST.res = g[2]; if (g[3]) ST.conf = g[3];
  // la guía anterior guardaba en localStorage: se recupera una vez
  try {
    if (!g[3]) { var t = localStorage.getItem('china27-token'), q = localStorage.getItem('china27-quien'); if (t) ST.conf.token = t; if (q) ST.conf.quien = q; ST.conf.backend = 'gh'; }
    if (!g[0]) { var e = localStorage.getItem('china27-estado'); if (e) ST.base = JSON.parse(e); }
  } catch (e) {}
  return CIF.prepara(ST.conf.frase).then(leeInvitacion);
}).then(function () {
  red(); pinta();
  $('#viewer .x').onclick = cierraFotos; $('#viewer .pv').onclick = function () { pasaFoto(-1); }; $('#viewer .nx').onclick = function () { pasaFoto(1); };
  deslizar($('#viewer'), pasaFoto);
  $('#taxiCerrar').onclick = function () { $('#taxi').classList.remove('on'); };
  $('#taxiCopiar').onclick = function () { navigator.clipboard && navigator.clipboard.writeText($('#taxi .zhbig').textContent).then(function () { toast('Copiado'); }); };
  $('#sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') cierraHoja(); });
  SYNC.carga().then(function () { SYNC.sube(); });
  preparaSinConexion();
}).catch(function (e) {
  $('main').innerHTML = '<div class="card"><b>No se ha podido cargar la guía.</b><p class="sm">' + esc(e && e.message || e) + '</p></div>';
});
