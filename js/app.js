/* RESOURCE 360° — Arranque, navegación entre módulos, barra de reloj y estado. */
'use strict';
(function (R) {
  const U = R.u, esc = U.esc, ui = R.ui;
  R.mods = {}; R.modules.forEach(m => R.mods[m.id] = m);
  const ORDER = ['centro', 'intervenciones', 'movilizacion', 'comunicaciones', 'coordinacion', 'cartografia', 'economia', 'bases', 'flotas', 'rrhh', 'materiales', 'mantenimiento', 'almacen', 'academia', 'evaluacion', 'instructor', 'admin'];
  const app = R.app = { cur: null, inst: null };
  const $ = s => document.querySelector(s);

  const navHtml = () => { let g = ''; return ORDER.map(id => R.mods[id]).filter(m => m && (!m.soloInstructor || R.session.role === 'instructor')).map(m => { const h = m.grp !== g ? `<div class="g">${esc(m.grp)}</div>` : ''; g = m.grp; return h + `<a href="#${m.id}" data-m="${m.id}">${esc(m.n)}</a>`; }).join(''); };
  app.nav = () => {
    $('#side nav').innerHTML = navHtml();
    let id = location.hash.slice(1); if (!R.mods[id] || (R.mods[id].soloInstructor && R.session.role !== 'instructor')) id = 'centro';
    document.querySelectorAll('#side a').forEach(a => a.classList.toggle('on', a.dataset.m === id));
    try { app.inst?.destroy?.(); } catch (e) { }
    app.cur = id; $('#top h2').textContent = R.mods[id].n; const v = $('#view'); v.innerHTML = ''; v.scrollTop = 0;
    try { app.inst = R.mods[id].mount(v) || {}; } catch (e) { console.error(e); v.innerHTML = `<p class="err">Error al cargar el módulo: ${esc(e.message)}</p>`; app.inst = {}; }
    $('#side').classList.remove('open'); status();
  };
  const refresh = U.debounce(() => { if (document.querySelector('.mwrap')) { refresh(); return; } try { app.inst?.refresh?.(); } catch (e) { console.error(e); } status(); }, 250);
  R.on('data', refresh);
  const status = () => {
    const w = $('#who'); if (w) w.textContent = `${R.session.user || 'Sin nombre'} · ${R.session.role === 'instructor' ? 'Instructor/a' : 'Alumno/a'} · espacio «${R.session.ws}» · ${{ db: 'BD compartida', idb: 'BD local', mem: 'SIN persistencia' }[R.db.mode]}${R.lease.mine() ? ' · motor activo' : ''}`;
    const st = R.clock.st(); document.querySelectorAll('#spd button[data-s]').forEach(b => b.classList.toggle('on', +b.dataset.s === st.speed)); const p = $('#play'); if (p) p.textContent = st.running ? 'Pausar' : 'Reanudar';
    const bn = $('#banner'); if (bn) { const msg = R.db.mode === 'mem' ? ['err', 'Sin base de datos persistente: los cambios se perderán al cerrar. ' + (R.db.err || '')] : R.db.err ? ['err', R.db.err] : !R.all('bases').length ? ['', 'Base de datos vacía. El instructor puede cargar las referencias documentadas y una dotación de simulación en Panel del instructor › Datos y ejercicio.'] : null; bn.className = 'banner ' + (msg ? msg[0] : ''); bn.hidden = !msg; if (msg) bn.textContent = msg[1]; }
  };
  R.on('session', () => app.nav());
  setInterval(() => { const c = $('#clk'); if (c) c.textContent = U.fmtT(R.clock.now()); }, 500);

  const start = async () => {
    $('#splash .boot').textContent = 'Preparando la base de datos…';
    R.on('boot', t => $('#splash .boot').textContent = t);
    await R.dbInit();
    $('#splash .boot').textContent = 'Cargando cartografía…'; await R.tiles.ready;
    if (!R.get('config', 'reloj')) R.clock.reset(Date.now());
    $('#splash .boot').textContent = 'Cargando bases e inventarios…'; R.mods.admin?.autoCarga?.();
    $('#splash .boot').textContent = 'Listo. ' + ({ db: 'Base de datos compartida y persistente.', idb: 'Base de datos persistente en este navegador.', mem: 'Atención: sin persistencia.' }[R.db.mode]);
    const enter = $('#enter'); enter.disabled = false; enter.focus();
  };
  document.addEventListener('DOMContentLoaded', () => {
    $('#suser').value = R.session.user; $('#srole').value = R.session.role;
    $('#enter').onclick = () => { R.setSession({ user: $('#suser').value.trim() || 'Usuario', role: $('#srole').value }); $('#splash').remove(); $('#app').hidden = false; R.audio.beep('baja'); if (!location.hash) location.hash = 'centro'; app.nav(); };
    window.addEventListener('hashchange', () => !$('#splash') && app.nav());
    $('#play').onclick = () => R.clock.st().running ? R.clock.pause() : R.clock.play();
    $('#spd').innerHTML = R.SPEEDS.map(s => `<button class="sm" data-s="${s}" aria-label="Velocidad ×${s}">×${s}</button>`).join('');
    $('#spd').onclick = e => { const s = +e.target.dataset.s; if (s) R.clock.speed(s); };
    $('#snd').onclick = () => { R.audio.toggle(!R.audio.on); $('#snd').textContent = R.audio.on ? 'Sonido: sí' : 'Sonido: no'; if (R.audio.on) R.audio.say('Avisos sonoros activados'); };
    $('#snd').textContent = R.audio.on ? 'Sonido: sí' : 'Sonido: no';
    const fsTxt = () => { const on = !!(document.fullscreenElement || document.webkitFullscreenElement); ['#fs', '#fs0'].forEach(s => { const b = $(s); if (b) b.textContent = on ? 'Salir de pantalla completa' : 'Pantalla completa'; }); $('#fsf span').textContent = on ? 'Salir' : 'Pantalla completa'; $('#fsf').classList.toggle('on', on); };
    const fsToggle = async () => {
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement) await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen());
        else { const el = document.documentElement; await (el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen()); }
      } catch (e) { ui.toast('Esta vista no permite la pantalla completa (por ejemplo, el panel lateral de Claude). Abre la página en su propia pestaña con el botón de abrir del panel y vuelve a pulsar.', 'err'); }
    };
    ['#fs0', '#fsf'].forEach(s => $(s).onclick = fsToggle);
    document.addEventListener('keydown', e => { if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,textarea,select,[contenteditable]')) fsToggle(); });
    document.addEventListener('webkitfullscreenchange', fsTxt);
    document.addEventListener('fullscreenchange', () => { fsTxt(); setTimeout(() => window.dispatchEvent(new Event('resize')), 200); });
    /* modo táctil: automático en pantallas táctiles (puntero grueso), conmutable a mano y recordado en este navegador */
    const coarse = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    const setTouch = on => { document.documentElement.classList.toggle('touch', on); const b = $('#tch'); b.setAttribute('aria-pressed', on); b.textContent = on ? 'Táctil: sí' : 'Táctil: no'; R.local.set('touch', on); setTimeout(() => window.dispatchEvent(new Event('resize')), 100); };
    setTouch(R.local.get('touch', coarse));
    $('#tch').onclick = () => setTouch(!document.documentElement.classList.contains('touch'));
    /* menú lateral por gesto: deslizar desde el borde izquierdo abre, hacia la izquierda cierra; tocar fuera cierra */
    const side = $('#side'), scrim = $('#scrim');
    const openMenu = o => { side.classList.toggle('open', o); scrim.hidden = !o || getComputedStyle($('#menuBtn')).display === 'none'; };
    $('#menuBtn').onclick = () => openMenu(!side.classList.contains('open'));
    scrim.onclick = () => openMenu(false);
    let tx = null, ty = 0;
    document.addEventListener('touchstart', e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; }, { passive: true });
    document.addEventListener('touchend', e => {
      if (tx == null) return; const t = e.changedTouches[0], dx = t.clientX - tx, dy = Math.abs(t.clientY - ty);
      if (dy < 60 && getComputedStyle($('#menuBtn')).display !== 'none' && !e.target.closest('.leaflet-container,.map,.pmap')) { if (tx < 28 && dx > 70) openMenu(true); else if (side.classList.contains('open') && dx < -70) openMenu(false); }
      tx = null;
    }, { passive: true });
    side.addEventListener('click', e => { if (e.target.closest('a')) openMenu(false); });
    const setTheme = t => { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; $('#thm').textContent = (t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark' ? 'Modo claro' : 'Modo oscuro'; R.local.set('theme', t || ''); };
    setTheme(R.local.get('theme', ''));
    $('#thm').onclick = () => { const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); setTheme(cur === 'dark' ? 'light' : 'dark'); };
    $('#orgB').onclick = () => R.org.lista();
    R.on('clock', status);
    start().catch(e => { $('#splash .boot').textContent = 'Error al iniciar: ' + e.message; });
  });
})(window.R);
