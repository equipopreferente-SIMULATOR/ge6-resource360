/* RESOURCE 360° — Núcleo: utilidades, base de datos común, historial, reloj de simulación, avisos sonoros.
   Desarrollado por Luis Efrén Álvarez Ramos. Arquitectura: scripts clásicos que registran módulos en window.R. */
'use strict';
window.R = window.R || {};
(function (R) {
  R.VERSION = '1.0.0';
  R.modules = [];
  R.register = m => R.modules.push(m);

  /* ---------- utilidades ---------- */
  const U = R.u = {};
  U.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.id = (p = 'x') => p + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  U.clone = o => JSON.parse(JSON.stringify(o ?? null));
  U.pad = n => String(n).padStart(2, '0');
  U.fmtT = ms => { if (ms == null || isNaN(ms)) return '—'; const d = new Date(ms); return U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()) + ':' + U.pad(d.getSeconds()); };
  U.fmtHM = ms => { if (ms == null || isNaN(ms)) return '—'; const d = new Date(ms); return U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); };
  U.fmtDur = ms => { if (ms == null || isNaN(ms)) return '—'; const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ' h ' : '') + U.pad(m) + ' min' + (h ? '' : ' ' + U.pad(ss) + ' s'); };
  U.km = m => m == null ? '—' : (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km';
  U.eur = v => (Number(v) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
  U.num = (v, d = 0) => (Number(v) || 0).toLocaleString('es-ES', { maximumFractionDigits: d });
  U.today = () => { const d = new Date(); return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()); };
  U.dateMs = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  U.sum = (a, f = x => x) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  U.groupBy = (a, f) => a.reduce((o, x) => ((o[f(x)] = o[f(x)] || []).push(x), o), {});
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.pick = a => a[Math.floor(Math.random() * a.length)];
  U.debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
  U.hav = (a, b) => { if (!a || !b) return null; const R0 = 6371000, t = x => x * Math.PI / 180; const dLa = t(b.lat - a.lat), dLo = t(b.lng - a.lng); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R0 * Math.asin(Math.sqrt(h)); };
  U.bearing = (a, b) => { const t = x => x * Math.PI / 180; const y = Math.sin(t(b.lng - a.lng)) * Math.cos(t(b.lat)); const x = Math.cos(t(a.lat)) * Math.sin(t(b.lat)) - Math.sin(t(a.lat)) * Math.cos(t(b.lat)) * Math.cos(t(b.lng - a.lng)); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
  U.hasLoc = o => o && typeof o.lat === 'number' && typeof o.lng === 'number' && !isNaN(o.lat);

  /* ---------- etiquetas de fiabilidad (obligatorias en todos los datos) ---------- */
  R.FIAB = {
    oficial: { t: 'Verificado oficialmente', c: 'ok' },
    instructor: { t: 'Validado por el instructor', c: 'ok2' },
    estimado: { t: 'Estimado', c: 'warn' },
    simulado: { t: 'Simulado (solo ejercicio)', c: 'sim' },
    pendiente: { t: 'Pendiente de verificar', c: 'pend' }
  };
  U.fiab = f => { const x = R.FIAB[f] || R.FIAB.pendiente; return `<span class="tag t-${x.c}" title="Procedencia del dato">${x.t}</span>`; };

  /* ---------- bus de eventos ---------- */
  const subs = {};
  R.on = (ev, f) => ((subs[ev] = subs[ev] || []).push(f), () => subs[ev] = subs[ev].filter(x => x !== f));
  R.emit = (ev, d) => (subs[ev] || []).slice().forEach(f => { try { f(d); } catch (e) { console.error('[R360] handler', ev, e); } });

  /* ---------- sesión local (rol y nombre: preferencia de este navegador) ---------- */
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('r360.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('r360.' + k, JSON.stringify(v)); } catch { } }
  };
  R.local = LS;
  R.session = { clientId: LS.get('clientId') || (LS.set('clientId', U.id('cli')), LS.get('clientId')), user: LS.get('user', ''), role: LS.get('role', 'alumno'), ws: LS.get('ws', 'aula') };
  R.setSession = p => { Object.assign(R.session, p); for (const k of ['user', 'role', 'ws']) LS.set(k, R.session[k]); R.emit('session'); };

  /* ---------- BASE DE DATOS COMÚN ----------
     Una sola API para todos los módulos. Dos adaptadores reales:
     - 'db'  : base de datos compartida de la página publicada en Claude (persistente y común a todos los usuarios con acceso).
     - 'idb' : IndexedDB del navegador (instalación propia sin servidor: persistente en ese equipo).
     Si ninguno está disponible se usa memoria y se avisa claramente (no persiste). */
  R.COLS = ['bases', 'organismos', 'vehiculos', 'personal', 'turnos', 'catalogo', 'equipos', 'inspecciones', 'ordenes', 'almacenes', 'articulos', 'stock', 'movimientos',
    'pedidos', 'proveedores', 'solicitudesMat', 'incidentes', 'movilizaciones', 'puntos', 'cortes', 'mensajes', 'canales', 'terminales', 'solicitudesApoyo',
    'partidas', 'gastos', 'escenarios', 'practicas', 'grupos', 'alumnos', 'curriculo', 'rubricas', 'calificaciones', 'decisiones', 'eventos', 'enlacesMar',
    'historial', 'propuestas', 'config', 'snapshots', 'calcEjercicios', 'academia', 'ref'];
  const DB = R.db = { mode: 'mem', ready: false, cache: {}, err: null };
  R.COLS.forEach(c => DB.cache[c] = new Map());
  let adapter = null;
  const path = c => 'r360/' + R.session.ws.replace(/[^a-z0-9_-]/gi, '') + '/' + c;

  const idbAdapter = () => new Promise((res, rej) => {
    if (!('indexedDB' in window)) return rej(new Error('IndexedDB no disponible'));
    const rq = indexedDB.open('resource360', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('docs');
    rq.onerror = () => rej(rq.error);
    rq.onsuccess = () => {
      const idb = rq.result;
      const tx = m => idb.transaction('docs', m).objectStore('docs');
      res({
        name: 'idb',
        loadAll: () => new Promise((ok, ko) => {
          const out = []; const pre = path('');
          const c = tx('readonly').openCursor();
          c.onsuccess = () => { const cur = c.result; if (cur) { if (String(cur.key).startsWith(pre)) out.push([String(cur.key).slice(pre.length), cur.value]); cur.continue(); } else ok(out); };
          c.onerror = () => ko(c.error);
        }),
        put: (col, id, v) => new Promise((ok, ko) => { const r = tx('readwrite').put(v, path(col) + '/' + id); r.onsuccess = ok; r.onerror = () => ko(r.error); }),
        del: (col, id) => new Promise((ok, ko) => { const r = tx('readwrite').delete(path(col) + '/' + id); r.onsuccess = ok; r.onerror = () => ko(r.error); }),
        subscribe: () => { }
      });
    };
  });

  const cloudAdapter = db => ({
    name: 'db',
    loadAll: async () => [],
    put: (col, id, v) => db.doc(path(col) + '/' + id).set(v),
    del: (col, id) => db.doc(path(col) + '/' + id).delete(),
    subscribe: () => {
      R.COLS.forEach(col => {
        db.collection(path(col)).onSnapshot(snap => {
          const m = new Map();
          snap.docs.forEach(d => { const v = d.data(); if (v && v.id) m.set(v.id, v); });
          DB.cache[col] = m; DB.loaded = DB.loaded || new Set(); DB.loaded.add(col);
          R.emit('data', { col, remote: true });
        }, e => { DB.err = String(e && e.message || e); R.emit('dberror', DB.err); });
      });
    }
  });

  R.dbInit = async () => {
    let cloud = null;
    if (window.claude && typeof window.claude.use === 'function') {
      R.emit('boot', 'Conectando con la base de datos compartida…');
      cloud = await Promise.race([window.claude.use('db').catch(() => null), new Promise(r => setTimeout(() => r(null), 20000))]);
    }
    try {
      if (cloud) { adapter = cloudAdapter(cloud); DB.mode = 'db'; }
      else { adapter = await idbAdapter(); DB.mode = 'idb'; }
    } catch (e) { adapter = null; DB.mode = 'mem'; DB.err = String(e.message || e); }
    if (adapter) {
      const rows = await adapter.loadAll();
      rows.forEach(([k, v]) => { const [col] = k.split('/'); if (DB.cache[col] && v && v.id) DB.cache[col].set(v.id, v); });
      adapter.subscribe();
    }
    DB.ready = true;
    R.emit('data', { col: '*' });
  };
  R.dbReinit = async () => { R.COLS.forEach(c => DB.cache[c] = new Map()); await R.dbInit(); };

  R.all = col => Array.from((DB.cache[col] || new Map()).values());
  R.get = (col, id) => id ? (DB.cache[col] || new Map()).get(id) : undefined;
  R.find = (col, f) => R.all(col).filter(f);
  R.cfg = (k, d) => { const c = R.get('config', k); return c ? c.v : d; };
  R.setCfg = (k, v) => R.put('config', { id: k, v }, { silent: true, noHist: true });

  const writeQ = new Map(); let flushing = false;
  async function flush() {
    if (flushing || !adapter) return; flushing = true;
    try {
      while (writeQ.size) {
        const [key, op] = writeQ.entries().next().value; writeQ.delete(key);
        const [col, id] = key.split('|');
        try { op ? await adapter.put(col, id, op) : await adapter.del(col, id); }
        catch (e) { DB.err = 'Error al guardar ' + col + ': ' + (e.message || e); R.emit('dberror', DB.err); console.error(e); }
      }
    } finally { flushing = false; }
  }
  /* put: guarda y registra versión anterior en el historial (salvo colecciones técnicas). */
  R.put = (col, obj, opt = {}) => {
    if (!DB.cache[col]) throw new Error('Colección desconocida: ' + col);
    const o = U.clone(obj); o.id = o.id || U.id(col.slice(0, 3));
    const prev = DB.cache[col].get(o.id);
    o._ts = Date.now(); o._by = R.session.user || R.session.clientId;
    if (!o._creado) o._creado = prev?._creado || o._ts;
    DB.cache[col].set(o.id, o);
    if (!opt.noHist && !['historial', 'eventos', 'config', 'decisiones', 'mensajes', 'movimientos', 'snapshots'].includes(col) && prev) {
      const h = { id: U.id('h'), col, ref: o.id, antes: prev, despues: o, fecha: Date.now(), usuario: o._by, motivo: opt.motivo || 'Edición' };
      DB.cache.historial.set(h.id, h); writeQ.set('historial|' + h.id, h);
    }
    writeQ.set(col + '|' + o.id, o); flush();
    if (!opt.silent) R.emit('data', { col, id: o.id });
    return o;
  };
  R.del = (col, id, opt = {}) => {
    const prev = DB.cache[col].get(id); if (!prev) return;
    DB.cache[col].delete(id);
    if (!opt.noHist) { const h = { id: U.id('h'), col, ref: id, antes: prev, despues: null, fecha: Date.now(), usuario: R.session.user, motivo: opt.motivo || 'Eliminación' }; DB.cache.historial.set(h.id, h); writeQ.set('historial|' + h.id, h); }
    writeQ.set(col + '|' + id, null); flush(); R.emit('data', { col, id });
  };
  R.pendingWrites = () => writeQ.size + (flushing ? 1 : 0);

  /* Regla de protección: un dato validado por el instructor no puede ser sobrescrito por procesos automáticos.
     Los procesos automáticos llaman a R.autoUpdate, que crea una propuesta en lugar de escribir. */
  R.autoUpdate = (col, id, cambios, fuente, motivo) => {
    const cur = R.get(col, id);
    if (cur && (cur.fiab === 'instructor' || cur.ubic?.validada)) {
      return R.put('propuestas', { col, ref: id, antes: cur, propuesto: cambios, fuente, motivo, fecha: Date.now(), estado: 'pendiente' });
    }
    return R.put(col, Object.assign({}, cur || { id }, cambios), { motivo: 'Actualización automática: ' + motivo });
  };

  /* ---------- registro de eventos (cronología común) ---------- */
  R.log = (tipo, texto, ref = {}) => R.put('eventos', { tipo, texto, sim: R.clock.now(), real: Date.now(), usuario: R.session.user || 'sin nombre', ...ref }, { noHist: true });

  /* ---------- RELOJ DE SIMULACIÓN COMÚN ----------
     Todos los procesos leen R.clock.now(). La velocidad acelera la ejecución, pero las duraciones operativas
     se expresan siempre en tiempo simulado, por lo que no cambian con la velocidad. */
  R.SPEEDS = [1, 2, 5, 10, 15, 30, 60];
  R.clock = {
    st: () => R.cfg('reloj', { running: false, speed: 1, baseReal: Date.now(), baseSim: Date.now() }),
    now() { const s = this.st(); return s.baseSim + (s.running ? (Date.now() - s.baseReal) * s.speed : 0); },
    set(p) { const s = this.st(); const n = this.now(); R.setCfg('reloj', Object.assign({}, s, { baseSim: n, baseReal: Date.now() }, p)); R.emit('clock'); },
    play() { this.set({ running: true }); R.log('reloj', 'Simulación reanudada'); },
    pause() { this.set({ running: false }); R.log('reloj', 'Simulación pausada'); },
    speed(x) { if (!R.SPEEDS.includes(x)) return; this.set({ speed: x }); R.log('reloj', 'Velocidad ×' + x); },
    reset(ms) { R.setCfg('reloj', { running: false, speed: 1, baseReal: Date.now(), baseSim: ms || Date.now() }); R.emit('clock'); }
  };

  /* ---------- testigo del motor: solo un navegador ejecuta el motor para evitar duplicados ---------- */
  R.lease = {
    mine() { const l = R.cfg('motor'); return l && l.cli === R.session.clientId && Date.now() - l.t < 15000; },
    tick() {
      const l = R.cfg('motor');
      if (!l || l.cli === R.session.clientId || Date.now() - l.t > 15000) {
        if (!l || l.cli !== R.session.clientId || Date.now() - l.t > 4000) R.setCfg('motor', { cli: R.session.clientId, t: Date.now(), user: R.session.user });
        return true;
      }
      return false;
    }
  };

  /* ---------- avisos sonoros ----------
     Voz: capacidad tts de la página publicada (si está declarada) o síntesis de voz del navegador. Tono: Web Audio. */
  const A = R.audio = { on: LS.get('audio', true), tts: null, queue: [] };
  A.toggle = v => { A.on = v; LS.set('audio', v); };
  A.beep = (pri = 'media') => {
    if (!A.on) return; try {
      const ctx = A.ctx || (A.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const seq = pri === 'alta' ? [880, 660, 880, 660] : [740, 880];
      seq.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination); const t = ctx.currentTime + i * 0.18; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.start(t); o.stop(t + 0.17); });
    } catch (e) { }
  };
  /* Voz de los avisos. Preferencia guardada en este navegador: { fuente: 'sistema' | 'claude', nombre, claude, rate }.
     Por defecto: voz masculina en español del sistema (las «Natural» de Microsoft Edge son las más realistas). */
  const MASC = /(alvaro|álvaro|jorge|pablo|raul|raúl|diego|juan|carlos|enrique|gerardo|liberto|luciano|pedro|saul|saúl|tristan|tristán|yago|emilio|andres|andrés|gonzalo|ramon|ramón|tomas|tomás|lorenzo|arnau|dario|darío|alonso|mateo|sergio|federico|manuel|javier|male|hombre|masculin)/i;
  const FEM = /(elvira|helena|laura|lucia|lucía|monica|mónica|paulina|dalia|sabina|elena|paloma|marisol|ximena|abril|esperanza|irene|estrella|lia|lía|vera|triana|female|mujer|google español)/i;
  A.esMasc = v => MASC.test(v.name) && !FEM.test(v.name);
  A.voces = () => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter(v => /^es/i.test(v.lang))
    .map(v => ({ v, masc: A.esMasc(v), natural: /natural|online|neural|premium|enhanced|mejorada/i.test(v.name), es: /es-ES/i.test(v.lang) }))
    .sort((a, b) => (b.masc - a.masc) || (b.natural - a.natural) || (b.es - a.es) || a.v.name.localeCompare(b.v.name));
  A.pref = () => LS.get('voz', { fuente: 'sistema', nombre: '', claude: 'rounded', rate: 1 });
  A.setPref = p => LS.set('voz', Object.assign(A.pref(), p));
  A.vozSistema = () => { const p = A.pref(), vs = A.voces(); return (p.nombre && vs.find(x => x.v.name === p.nombre)) || vs.find(x => x.masc) || null; };
  if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.addEventListener?.('voiceschanged', () => R.emit('voces')); }
  A.say = async (txt, pri, opt = {}) => {
    if (!A.on && !opt.forzar) return; if (!opt.sinPitido) A.beep(pri);
    const p = Object.assign(A.pref(), opt.pref || {});
    if (p.fuente === 'claude') {
      try {
        if (A.tts === null && window.claude?.use) A.tts = await Promise.race([window.claude.use('tts').catch(() => false), new Promise(r => setTimeout(() => r(false), 3000))]);
        if (A.tts && A.tts.speak) { await A.tts.speak(String(txt).slice(0, 2000), { voice: p.claude, rate: Math.min(1.5, Math.max(0.7, p.rate || 1)), language: 'es' }); return 'claude'; }
      } catch (e) { if (e?.code === 'not_granted') A.tts = false; }
    }
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'es-ES'; u.rate = p.rate || 1; u.pitch = 0.95;
      const x = A.vozSistema(); if (x) { u.voice = x.v; u.lang = x.v.lang; }
      speechSynthesis.speak(u); return x ? (x.masc ? 'sistema-masc' : 'sistema') : 'sistema-sin-voz-masc';
    }
    return 'sin-voz';
  };

  /* ---------- control de consumo de APIs externas (límites diarios configurables) ---------- */
  R.quota = {
    key: () => 'quota.' + U.today(),
    used(api) { return (LS.get(this.key(), {})[api]) || 0; },
    limit(api) { return (R.cfg('limites', {})[api]) ?? ({ maps: 500, places: 200, geocode: 300, routes: 400, matrix: 50, elevation: 100, streetview: 100, ors: 300, orsIso: 40, osrm: 600 }[api] ?? 100); },
    take(api, n = 1) {
      const k = this.key(), q = LS.get(k, {}); q[api] = (q[api] || 0) + n;
      if (q[api] > this.limit(api)) { R.emit('toast', { t: `Límite diario de ${api} alcanzado (${this.limit(api)}). Ajusta el límite en Configuración.`, k: 'err' }); throw new Error('Límite diario alcanzado: ' + api); }
      LS.set(k, q); return true;
    }
  };

  /* ---------- descarga de archivos (capacidad «downloads» en Claude o enlace en instalación propia) ---------- */
  R.download = async (filename, data, mime = 'application/octet-stream') => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    try {
      if (window.claude?.use) { const d = await window.claude.use('downloads'); if (d) { await d.save({ filename, data: blob }); R.emit('toast', { t: 'Archivo preparado: ' + filename }); return true; } }
    } catch (e) { R.emit('toast', { t: 'Descarga cancelada o no permitida: ' + (e.message || e), k: 'err' }); return false; }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); return true; }
    catch (e) { R.emit('toast', { t: 'Este entorno no permite descargas. Usa «Copiar».', k: 'err' }); return false; }
  };

  window.addEventListener('error', e => { (R.errors = R.errors || []).push(String(e.message)); });
  window.addEventListener('unhandledrejection', e => { (R.errors = R.errors || []).push('Promesa: ' + String(e.reason && e.reason.message || e.reason)); });
})(window.R);
