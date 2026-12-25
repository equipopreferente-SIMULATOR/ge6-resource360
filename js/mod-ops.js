/* RESOURCE 360° — Módulos operativos: Centro de coordinación, Intervenciones, Movilización, Comunicaciones, Coordinación interinstitucional. */
'use strict';
(function (R) {
  const U = R.u, esc = U.esc, C = R.cat, ui = R.ui, E = R.eng;

  /* rasgos de mapa comunes */
  /* Iconos de base según organismo/tipo (SVG propios, sin logotipos oficiales) */
  const SV = {
    escudo: '<path d="M12 2l8 3v6c0 5.2-3.4 9.3-8 11-4.6-1.7-8-5.8-8-11V5z"/>',
    estrella: '<path d="M12 3l2.6 5.6 6 .6-4.5 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L3.4 9.2l6-.6z"/>',
    llama: '<path d="M12 2c.8 3.6 5.5 5.3 5.5 11a5.5 5.5 0 0 1-11 0c0-3.2 2-4.6 2.4-7.4 1.3 1.1 2.1 2.5 2.4 4.1 1.4-2 1.3-4.9.7-7.7z"/>',
    cruz: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    ancla: '<path d="M11 2h2v3.2a3 3 0 1 1-2 0zm1 1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM11 9h2v11a6 6 0 0 0 5.6-4.3l-1.8.6 2.6-4.3 1.6 4.8-1.8-.6A8 8 0 0 1 12 22a8 8 0 0 1-7.2-5.8l-1.8.6 1.6-4.8 2.6 4.3-1.8-.6A6 6 0 0 0 11 20z"/>',
    avion: '<path d="M21 15.5v-2L13.5 9V4a1.5 1.5 0 0 0-3 0v5L3 13.5v2l7.5-2.2v4.9L8.5 19.6V21l3.5-1 3.5 1v-1.4l-2-1.4v-4.9z"/>',
    heli: '<path d="M3 4h18v1.6h-8.2v2.2c3.6.4 6.2 2.6 6.2 5.4 0 2.4-1.9 4.3-4.3 4.3H8.4L7 19h10v1.6H5.4l1.5-3.2A4.6 4.6 0 0 1 5 13.6V12H2V9.4l4.4 1.3c.9-1.5 2.6-2.6 4.6-2.9V5.6H3z"/>',
    antena: '<path d="M11 10.3a2 2 0 1 1 2 0V22h-2zM6.3 5.3l1.4 1.4a6 6 0 0 0 0 8.6l-1.4 1.4a8 8 0 0 1 0-11.4zm11.4 0a8 8 0 0 1 0 11.4l-1.4-1.4a6 6 0 0 0 0-8.6zM3.5 2.5l1.4 1.4a10 10 0 0 0 0 14.2l-1.4 1.4a12 12 0 0 1 0-17zm17 0a12 12 0 0 1 0 17l-1.4-1.4a10 10 0 0 0 0-14.2z"/>',
    edificio: '<path d="M4 21V5l8-3 8 3v16h-6v-5h-4v5zm4-13v2h2V8zm6 0v2h2V8zm-6 4v2h2v-2zm6 0v2h2v-2z"/>',
    hoja: '<path d="M20 3C9 3 4 8 4 15c0 2 .6 3.8 1.5 5.3L4 22h2l1-1.4c1.4.9 3 1.4 5 1.4 7 0 8-9 8-19zM8 18c2-4 5-7 9-9-3 3-5.5 6-7 10z"/>'
  };
  R.baseIcon = b => {
    const t = ((b.organismo || '') + ' ' + (b.nombre || '') + ' ' + (b.tipo || '') + ' ' + (b.tipoOrg || '')).toLowerCase();
    const CI = { BOM: ['llama', '#c62828', 'Bomberos'], BOMV: ['llama', '#ef5350', 'Bomberos voluntarios'], GES: ['heli', '#ef6c00', 'GES (medios aéreos)'], UAE: ['estrella', '#ff8f00', 'UAE'], FOR: ['hoja', '#2e7d32', 'Forestal'], EIRIF: ['hoja', '#1b5e20', 'EIRIF'], BRIF: ['hoja', '#1b5e20', 'BRIF'], SUCA: ['heli', '#d32f2f', 'SUC aéreo'], SUC: ['cruz', '#d32f2f', 'SUC'], HOSP: ['cruz', '#b71c1c', 'Hospital'], MAR: ['ancla', '#e65100', 'Salvamento Marítimo'], MARA: ['avion', '#e65100', 'Salvamento Marítimo (aéreo)'], MARLOG: ['ancla', '#bf360c', 'Salvamento Marítimo (logística)'], CCS: ['antena', '#e65100', 'Centro de Coordinación de Salvamento'], UME: ['escudo', '#5d4037', 'UME'], GREIM: ['escudo', '#1e6b3a', 'GREIM'], UHEL: ['heli', '#1e6b3a', 'Helicópteros Guardia Civil'], SAR: ['heli', '#1565c0', 'SAR Ejército del Aire'], RCC: ['antena', '#1565c0', 'ARCC'], SSEI: ['avion', '#455a64', 'SSEI Aena'], CECOES: ['antena', '#6a1b9a', 'CECOES 1-1-2'], CECOPIN: ['antena', '#8e24aa', 'CECOPIN'] };
    const k = CI[b.cat] ? CI[b.cat] : /policía nacional|policia nacional/.test(t) ? ['estrella', '#1a3c8c', 'Policía Nacional']
      : /guardia civil/.test(t) ? ['escudo', '#1e6b3a', 'Guardia Civil']
      : /policía canaria|policia canaria/.test(t) ? ['escudo', '#0a7d8c', 'Policía Canaria']
      : /policía local|policia local/.test(t) ? ['escudo', '#2a6fd6', 'Policía Local']
      : /cruz roja/.test(t) ? ['cruz', '#c8102e', 'Cruz Roja']
      : /protección civil|proteccion civil/.test(t) ? ['estrella', '#f57c00', 'Protección Civil']
      : /bomberos voluntarios/.test(t) ? ['llama', '#ef5350', 'Bomberos voluntarios']
      : /voluntari/.test(t) ? ['estrella', '#8e24aa', 'Voluntariado de emergencias']
      : /salvamento marítimo|salvamento maritimo|sasemar|ccs /.test(t) ? ['ancla', '#e65100', 'Salvamento Marítimo']
      : /aeropuerto|aena/.test(t) ? ['avion', '#455a64', 'Aeropuerto']
      : /puerto|portuari/.test(t) ? ['ancla', '#1d3557', 'Puerto']
      : /helicóptero|helicoptero|ges\b|bhelma|grupo de emergencias/.test(t) ? ['heli', '#ef6c00', 'Rescate / medios aéreos']
      : /bomber|consorcio|parque|extinción|extincion/.test(t) ? ['llama', '#c62828', 'Bomberos']
      : /forestal|medio ambiente|brifor/.test(t) ? ['hoja', '#2e7d32', 'Forestal']
      : /hospital|suc\b|sanit|salud|urgencias|ambulanc/.test(t) ? ['cruz', '#d32f2f', 'Sanitario']
      : /cecoes|coordinación|coordinacion|1-1-2|cecop/.test(t) ? ['antena', '#6a1b9a', 'Coordinación']
      : ['edificio', b.fiab === 'simulado' ? '#7a4fc0' : '#546e7a', 'Instalación'];
    return { svg: `<svg viewBox="0 0 24 24" aria-hidden="true">${SV[k[0]]}</svg>`, color: k[1], grupo: k[2] };
  };
  R.feats = (o = {}) => {
    const f = [], lines = [], polys = [];
    const isla = o.isla && o.isla !== 'Todas' ? o.isla : null;
    const inIsla = u => !isla || (u && (u.isla === isla));
    if (o.bases !== false) R.all('bases').filter(b => b.activa !== false && U.hasLoc(b.ubic) && inIsla(b.ubic) && (!o.org || b.organismo === o.org)).forEach(b => { const ic = R.baseIcon(b); f.push({ id: b.id, lat: b.ubic.lat, lng: b.ubic.lng, kind: 'base', cls: (b.fiab === 'simulado' ? 'sim ' : '') + (b.ubic.validada ? 'val' : ''), svg: ic.svg, color: ic.color, pend: !b.ubic.validada, label: b.nombre + ' · ' + ic.grupo + (!b.ubic.validada && /propuesta/.test(b.ubic.precision || '') ? ' · ubicación pendiente de confirmar' : ''), glyph: 'B', info: () => `<b>${esc(b.nombre)}</b><br>${esc(b.organismo || '')}<br>${esc(b.ubic.municipio || '')} · ${esc(b.ubic.isla || '')}<br>${U.fiab(b.fiab)}<br>Vehículos: ${R.find('vehiculos', v => v.base === b.id).length}${b.direccion ? `<br>${esc(b.direccion)}` : ''}${b.verificacion ? `<br><i>${esc(b.verificacion)}</i>` : ''}${b.ubic.validada ? '<br><b style="color:#1e6b3a">✔ Ubicación validada' + (b.ubic.validadaPor ? ' por ' + esc(b.ubic.validadaPor) : '') + '</b>' : b.ubic.provisional ? '<br><b style="color:#b26a00">Ubicación PROVISIONAL (en su municipio, no en su dirección)</b>' : /propuesta|publicada/.test(b.ubic.precision || '') ? '<br><b style="color:#b26a00">Ubicación propuesta: pendiente de confirmar</b>' : ''}<div class="bar" style="margin-top:6px"><button class="sm pri" data-reub="${esc(b.id)}">Reubicar</button></div>` }); });
    if (o.veh !== false) R.all('vehiculos').forEach(v => {
      if (o.estado && v.estado !== o.estado) return; if (o.tipoV && v.tipo !== o.tipoV) return;
      const m = R.get('movilizaciones', v.movAct); let p = m ? E.posicion(m) : null;
      if (!p) p = U.hasLoc(v.pos) ? v.pos : E.baseLoc(v); if (!p || !inIsla(R.map.where(p.lat, p.lng))) return;
      f.push({ id: v.id, lat: p.lat, lng: p.lng, kind: 'veh', heading: p.heading, noCluster: !!m, color: { ok: '#1f8a4c', act: '#d64618', warn: '#c98a00', err: '#8a1c1c' }[C.ESTADO_CLASE[v.estado]] || '#555', label: v.indicativo + ' · ' + v.estado, glyph: (v.tipo || '').slice(0, 3),
        info: () => R.trackHtml(v.id) });
      if (m?.path && o.rutas !== false && ['En desplazamiento', 'Activado', 'Preparación'].includes(m.fase)) lines.push({ pts: m.path, color: '#d64618', label: v.indicativo });
    });
    if (o.inc !== false) R.find('incidentes', i => i.estado !== 'Cerrado' && U.hasLoc(i.ubic) && inIsla(i.ubic)).forEach(i => {
      f.push({ id: i.id, lat: i.ubic.lat, lng: i.ubic.lng, kind: 'inc', noCluster: true, label: i.num + ' · ' + C.it(i.tipo).n, glyph: '!', info: () => `<b>${esc(i.num)}</b> ${esc(C.it(i.tipo).n)}<br>${esc(i.ubic.municipio || '')}<br>Gravedad: ${esc(i.gravedad)} · Prioridad ${esc(i.prioridad)}<br>${esc(i.descripcion || '').slice(0, 160)}` });
      ['pma', 'crm', 'asignado'].forEach(k => U.hasLoc(i[k]) && f.push({ lat: i[k].lat, lng: i[k].lng, kind: k === 'asignado' ? 'pma' : k, noCluster: true, label: (k === 'asignado' ? 'Lugar asignado' : k.toUpperCase()) + ' ' + i.num, glyph: k === 'asignado' ? 'LA' : k.toUpperCase() }));
    });
    if (o.puntos !== false) R.all('puntos').filter(p => U.hasLoc(p.ubic) && inIsla(p.ubic)).forEach(p => f.push({ id: p.id, lat: p.ubic.lat, lng: p.ubic.lng, kind: 'pto', label: p.tipo + ': ' + p.nombre, glyph: p.tipo.slice(0, 2).toUpperCase(), info: `<b>${esc(p.tipo)}</b><br>${esc(p.nombre)}` }));
    R.all('cortes').filter(c => c.activo && U.hasLoc(c.ubic)).forEach(c => polys.push({ circle: c.ubic, r: c.radio || 150, color: '#b00020', label: 'Corte: ' + c.nombre }));
    return [f, lines, polys];
  };

  /* ficha de seguimiento del recurso (se usa en el mapa y en la sala) */
  /* ---------- Cámara de seguimiento en tercera persona (≈100 m por detrás y 50 m por encima de la unidad) ---------- */
  R.seguir = async id => {
    const v0 = R.get('vehiculos', id); if (!v0) return;
    const box = document.createElement('div'); box.className = 'segbox';
    box.innerHTML = `<div class="segmap"></div><div class="seghud"></div>`;
    let vivo = true, inst = null, mk = null, hd = null;
    ui.modal({ title: 'Seguimiento · ' + v0.indicativo, wide: true, body: box, actions: [{ t: 'Cerrar', v: null }] }).then(() => { vivo = false; try { inst?.destroy(); } catch (e) { } });
    try { inst = await R.map.createGL(box.querySelector('.segmap'), { d3: true }); } catch (e) { box.querySelector('.segmap').innerHTML = `<p class="empty err">La vista 3D necesita WebGL: ${esc(e.message)}</p>`; return; }
    const map = inst.map, gl = window.maplibregl;
    const el = document.createElement('div'); el.className = 'mkw'; el.innerHTML = `<div class="mk mk-veh seg" style="--c:#d64618">${esc((v0.tipo || '').slice(0, 3))}</div>`;
    const off = (p, brg, d) => { const R0 = 6371000, a = brg * Math.PI / 180, la = p.lat * Math.PI / 180, lo = p.lng * Math.PI / 180, dr = d / R0; const la2 = Math.asin(Math.sin(la) * Math.cos(dr) + Math.cos(la) * Math.sin(dr) * Math.cos(a)); const lo2 = lo + Math.atan2(Math.sin(a) * Math.sin(dr) * Math.cos(la), Math.cos(dr) - Math.sin(la) * Math.sin(la2)); return { lat: la2 * 180 / Math.PI, lng: lo2 * 180 / Math.PI }; };
    const paso = () => {
      if (!vivo || !document.body.contains(box)) return;
      const v = R.get('vehiculos', id), m = R.get('movilizaciones', v?.movAct);
      const p = (m && E.posicion(m)) || (U.hasLoc(v?.pos) ? v.pos : E.baseLoc(v));
      if (p) {
        if (p.heading != null) hd = hd == null ? p.heading : hd + ((((p.heading - hd) % 360) + 540) % 360 - 180) * 0.15;
        const h = hd ?? 0;
        if (!mk) mk = new gl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map); else mk.setLngLat([p.lng, p.lat]);
        let z0 = 0; try { z0 = map.queryTerrainElevation([p.lng, p.lat]) || 0; } catch (e) { }
        const cam = off(p, h + 180, 100);
        try { const o = map.calculateCameraOptionsFromTo(new gl.LngLat(cam.lng, cam.lat), z0 + 50, new gl.LngLat(p.lng, p.lat), z0); map.jumpTo(o); } catch (e) { map.jumpTo({ center: [p.lng, p.lat], zoom: 18, pitch: 63, bearing: h }); }
        const fase = m?.fase || v?.estado;
        box.querySelector('.seghud').innerHTML = `<b>${esc(v.indicativo)}</b> · ${esc(C.vt(v.tipo).n)}<br>${ui.statusTag(fase)}${p.velVia ? ` · ${Math.round(p.velVia)} km/h en este tramo` : ''}${m?.dist && p.prog != null ? ` · ${p.regreso ? 'regreso' : 'recorrido'} ${Math.round(p.prog * 100)} %` : ''}${m?.tLlegadaPrev && fase === 'En desplazamiento' ? ` · llegada ${U.fmtHM(m.tLlegadaPrev)}` : ''}${fase === 'Preparación' || fase === 'Activado' ? ` · sale de la base a las ${U.fmtHM(m.tSalida)}` : ''}<br><small>Cámara a ≈100 m por detrás y 50 m por encima de la unidad. ${R.tiles?.live === false ? 'Dentro de Claude la ortofoto llega a su detalle máximo incluido; en la versión web se ve con más detalle.' : ''}</small>`;
        if (m?.path?.length > 1 && !map.getSource('segruta') && map.isStyleLoaded()) { map.addSource('segruta', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: (p.regreso ? m.pathRegreso : m.path).map(q => [q.lng, q.lat]) } } }); map.addLayer({ id: 'segruta', type: 'line', source: 'segruta', paint: { 'line-color': '#ff6d00', 'line-width': 6, 'line-opacity': 0.85 } }); }
      }
      setTimeout(paso, 200);
    };
    map.once('load', () => { inst.set3D(true, true); setTimeout(paso, 300); });
  };
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-seguir]'); if (b) { e.preventDefault(); R.seguir(b.dataset.seguir); } }, true);
  R.trackHtml = id => {
    const v = R.get('vehiculos', id); if (!v) return ''; const m = R.get('movilizaciones', v.movAct); const p = m ? E.posicion(m) : null; const b = R.get('bases', v.base);
    const vel = m && m.fase === 'En desplazamiento' && m.dist && m.viaje ? (m.dist / 1000) / (m.viaje / 3600000) : 0;
    const ult = R.find('mensajes', x => x.veh === id).sort((a, c) => c.sim - a.sim)[0];
    const pos = p || (U.hasLoc(v.pos) ? v.pos : E.baseLoc(v));
    return `<div class="trk"><b>${esc(v.indicativo)}</b> · ${esc(C.vt(v.tipo).n)}<br>${ui.statusTag(v.estado)}
      <dl class="dl"><dt>Organismo</dt><dd>${esc(v.organismo || b?.organismo || '—')}</dd><dt>Base</dt><dd>${esc(b?.nombre || '—')}</dd><dt>Posición</dt><dd>${pos ? pos.lat.toFixed(5) + ', ' + pos.lng.toFixed(5) : '—'}</dd>
      ${m ? `<dt>Destino</dt><dd>${esc(R.get('incidentes', m.inc)?.num || '')}</dd><dt>Velocidad simulada</dt><dd>${vel ? vel.toFixed(0) + ' km/h (media de ruta)' : '—'}</dd><dt>Distancia total</dt><dd>${U.km(m.dist)}</dd><dt>Distancia pendiente</dt><dd>${p?.restante != null ? U.km(p.restante) : '—'}</dd><dt>Llegada estimada</dt><dd>${U.fmtHM(m.tLlegadaPrev)} (${U.fmtDur(Math.max(0, m.tLlegadaPrev - R.clock.now()))})</dd><dt>Ruta</dt><dd>${esc((m.legs || []).map(l => l.tipo + ': ' + l.prov).join(' → ') || (m.manual ? 'Tiempo manual (sin motor de rutas)' : '—'))}</dd><dt>Incidencias</dt><dd>${esc([...(m.notas || []), m.motivo].filter(Boolean).join(' · ') || 'Ninguna')}</dd>` : ''}
      <dt>Último mensaje</dt><dd>${ult ? U.fmtHM(ult.sim) + ' ' + esc(ult.texto) : '—'}</dd></dl>
      ${m && !['Finalizada', 'Cancelada'].includes(m.fase) ? `<div class="bar"><button class="sm" data-trk="dest" data-m="${m.id}">Cambiar destino</button><button class="sm" data-trk="via" data-m="${m.id}">Punto de paso</button><button class="sm ghost" data-trk="can" data-m="${m.id}">Cancelar</button></div>` : ''}</div><div class="bar" style="margin-top:6px"><button class="sm pri" data-seguir="${esc(v.id)}">🎥 Seguir unidad (3ª persona)</button></div>`;
  };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-trk]'); if (!b) return; const m = R.get('movilizaciones', b.dataset.m); if (!m) return;
    try {
      if (b.dataset.trk === 'dest') { const u = await R.map.picker({ titulo: 'Nuevo destino / punto de acceso para ' + R.get('vehiculos', m.veh)?.indicativo, actual: m.destino, centro: R.get('incidentes', m.inc)?.ubic }); if (u) await E.reasignar(m, { lat: u.lat, lng: u.lng }, m.via || []); }
      if (b.dataset.trk === 'via') { const u = await R.map.picker({ titulo: 'Punto intermedio de paso', centro: m.destino || R.get('incidentes', m.inc)?.ubic }); if (u) await E.reasignar(m, m.destino, [...(m.via || []), { lat: u.lat, lng: u.lng }]); }
      if (b.dataset.trk === 'can') { const mot = await ui.prompt('Motivo de la cancelación'); if (mot != null) E.cancelar(m, mot || 'Sin motivo'); }
    } catch (er) { ui.modal({ title: 'No se ha podido aplicar', body: `<p class="err">${esc(er.message)}</p>` }); }
  });

  /* ---------- SALA DE COORDINACIÓN (Centro de coordinación) ----------
     Inspirada funcionalmente en salas de coordinación; no reproduce la organización ni los protocolos del CECOES 1-1-2 Canarias.
     Los puestos filtran información y acciones en la interfaz (función didáctica; no es un control de seguridad). */
  const PUESTOS = {
    recepcion: { n: 'Recepción de llamadas', grupos: null, perm: ['aviso', 'comunicar'] },
    clasificacion: { n: 'Clasificación de incidentes', grupos: null, perm: ['aviso', 'clasificar', 'comunicar'] },
    multisectorial: { n: 'Coordinación multisectorial', grupos: null, perm: ['aviso', 'clasificar', 'movilizar', 'solicitudes', 'comunicar', 'viario'] },
    sanitaria: { n: 'Coordinación sanitaria', grupos: ['Sanitario', 'Aéreo'], perm: ['movilizar', 'solicitudes', 'comunicar'] },
    extincion: { n: 'Coordinación de extinción y salvamento', grupos: ['Extinción', 'Extinción y rescate', 'Rescate', 'Mando y comunicaciones', 'Aéreo'], perm: ['movilizar', 'solicitudes', 'comunicar'] },
    seguridad: { n: 'Coordinación de seguridad', grupos: ['Seguridad', 'Apoyo'], perm: ['movilizar', 'solicitudes', 'comunicar', 'viario'] },
    pcivil: { n: 'Coordinación de protección civil', grupos: ['Apoyo', 'Logística', 'Mando y comunicaciones'], perm: ['movilizar', 'solicitudes', 'comunicar'] },
    forestal: { n: 'Coordinación forestal', grupos: ['Extinción', 'Aéreo', 'Apoyo'], perm: ['movilizar', 'solicitudes', 'comunicar'] },
    maritima: { n: 'Coordinación marítima', grupos: ['Marítimo', 'Aéreo'], perm: ['movilizar', 'solicitudes', 'comunicar'] },
    logistica: { n: 'Apoyo logístico', grupos: ['Logística', 'Apoyo'], perm: ['movilizar', 'solicitudes', 'comunicar', 'abastecimiento'] },
    supervision: { n: 'Supervisión de sala', grupos: null, perm: ['aviso', 'clasificar', 'movilizar', 'solicitudes', 'comunicar', 'viario', 'abastecimiento', 'supervisar'] }
  };
  R.PUESTOS = PUESTOS;
  R.puesto = () => PUESTOS[R.local.get('puesto', 'multisectorial')] || PUESTOS.multisectorial;
  R.puede = p => R.puesto().perm.includes(p);
  const vehDelPuesto = v => { const g = R.puesto().grupos; return !g || g.includes(C.vt(v.tipo).g); };
  R.register({
    id: 'centro', n: 'Centro de coordinación', grp: 'Operaciones', mount(el) {
      el.innerHTML = `<div class="sala-top"><label>Puesto <select id="sPuesto">${Object.entries(PUESTOS).map(([k, p]) => `<option value="${k}">${esc(p.n)}</option>`).join('')}</select></label>
        <div id="sMeteo" class="chipbox"></div><div id="sVias" class="chipbox"></div><div id="sCob" class="chipbox"></div></div>
        <div class="cc"><section class="cc-map"><div class="maptools"><select id="ccIsla" aria-label="Isla"><option>Todas</option>${C.ISLAS.map(i => `<option>${i}</option>`).join('')}</select><button class="pri" id="ccAviso">Recibir aviso</button><button class="pri" id="ccAvisoR" title="Genera una emergencia ficticia al azar (tipo, lugar, personas y relato)">Recibir aviso aleatorio</button><button id="cc3d">Activar 3D</button><button id="ccOrg">Organismos</button></div><div id="ccMap" class="map"></div></section>
        <aside class="cc-side"><div id="ccKpi" class="kpis"></div>
          <details open><summary>Avisos pendientes <b id="nAv"></b></summary><div id="sAv"></div></details>
          <details open><summary>Incidentes activos <b id="nInc"></b></summary><div id="ccInc"></div></details>
          <details open><summary>Comunicaciones entrantes <b id="nIn"></b></summary><div id="sIn" class="log"></div></details>
          <details><summary>Comunicaciones salientes</summary><div class="bar"><select id="sDest" aria-label="Destinatario"></select><input id="sTxt" placeholder="Orden o mensaje a la unidad"><button id="sEnv" class="pri sm">Enviar</button></div><div id="sOut" class="log"></div></details>
          <details open><summary>Solicitudes de apoyo <b id="nSol"></b></summary><div id="sSol"></div></details>
          <details><summary>Recursos movilizados <b id="nMov"></b></summary><div id="sMov"></div></details>
          <details><summary>Recursos disponibles del puesto <b id="nDisp"></b></summary><div id="sDisp"></div></details>
          <details><summary>Alertas operativas</summary><div id="sAl" class="log"></div></details>
          <details><summary>Cronología</summary><div id="ccLog" class="log"></div></details>
        </aside></div>
        <p class="note">Sala de coordinación inspirada funcionalmente en centros de gestión de incidentes. No es una réplica ni representa procedimientos oficiales del CECOES 1-1-2 Canarias. Los puestos organizan la información y las acciones con fines didácticos.</p>`;
      const $ = s => el.querySelector(s);
      $('#sPuesto').value = R.local.get('puesto', 'multisectorial');
      $('#sPuesto').onchange = e => { R.local.set('puesto', e.target.value); R.log('sala', `${R.session.user || 'Usuario'} ocupa el puesto «${PUESTOS[e.target.value].n}»`); refresh(); };
      let map = null;
      R.map.createBest($('#ccMap')).then(m => { map = m; if (!$('#cc3d')) return; $('#cc3d').textContent = map.st?.d3 ? 'Desactivar 3D' : 'Activar 3D'; refresh(); });
      $('#cc3d').onclick = e => { if (!map?.set3D) return ui.toast('El visor 3D necesita WebGL en este navegador.', 'err'); map.set3D(!map.st.d3); e.target.textContent = map.st.d3 ? 'Desactivar 3D' : 'Activar 3D'; };
      $('#ccIsla').onchange = e => { map?.fit(e.target.value); refresh(); };
      $('#ccAviso').onclick = () => R.puede('aviso') ? R.mods.intervenciones.nuevo() : ui.toast('Este puesto no recibe avisos. Cambia de puesto o deriva a Recepción de llamadas.', 'err');
      $('#ccAvisoR').onclick = () => R.puede('aviso') ? R.mods.intervenciones.aleatorio($('#ccIsla').value) : ui.toast('Este puesto no recibe avisos. Cambia de puesto o deriva a Recepción de llamadas.', 'err');
      $('#ccOrg').onclick = () => R.org.lista();
      $('#sEnv').onclick = () => {
        if (!R.puede('comunicar')) return ui.toast('Este puesto no tiene permiso para comunicar.', 'err');
        const v = R.get('vehiculos', $('#sDest').value), t = $('#sTxt').value.trim(); if (!v || !t) return ui.toast('Elige destinatario y escribe el mensaje.', 'err');
        const m = R.get('movilizaciones', v.movAct);
        R.put('mensajes', { de: 'Central (' + R.puesto().n + ')', a: v.indicativo, canal: 'Canal de coordinación', modo: 'TMO', prioridad: 'Normal', texto: t, inc: m?.inc || null, sim: R.clock.now(), entrante: false, veh: v.id }, { noHist: true });
        R.log('comunicacion', `Central → ${v.indicativo}: ${t}`, { inc: m?.inc });
        if (R.cfg('comsCaida')) setTimeout(() => ui.toast(`${v.indicativo}: sin acuse de recibo (comunicaciones degradadas). Usa un medio alternativo.`, 'err'), 1500);
        else setTimeout(() => E.radio(v, 'Recibido, Central.', 'acuse', 'Normal', m?.inc || null, false), 1200);
        $('#sTxt').value = '';
      };
      const solResp = async (s, acepta) => {
        if (!R.puede('solicitudes')) return ui.toast('Este puesto no gestiona solicitudes.', 'err');
        let org = R.get('organismos', s.a);
        if (acepta && !org) { const v = await ui.editForm('Asignar organismo a la solicitud', [{ k: 'a', l: 'Organismo al que se solicita', t: 'ref', col: 'organismos', req: 1 }]); if (!v) return; org = R.get('organismos', v.a); s = R.put('solicitudesApoyo', Object.assign({}, s, { a: v.a }), { noHist: true }); }
        if (acepta) { const r = R.org.valida(org, s.recurso); s = R.put('solicitudesApoyo', Object.assign({}, s, { estado: r.ok === false ? 'Denegada' : 'Aceptada', respuesta: r.texto, tResp: R.clock.now() })); R.put('mensajes', { de: org?.nombre || 'Organismo', a: 'Central', canal: 'Coordinación interinstitucional', prioridad: 'Normal', texto: r.texto, inc: s.inc, sim: R.clock.now(), entrante: true }, { noHist: true }); R.log('solicitud', `Solicitud a ${org?.nombre}: ${r.texto}`, { inc: s.inc }); }
        else { R.put('solicitudesApoyo', Object.assign({}, s, { estado: 'Denegada', respuesta: 'Denegada por la sala', tResp: R.clock.now() })); R.log('solicitud', 'Solicitud denegada por la sala: ' + s.recurso, { inc: s.inc }); }
        E.decision(s.inc, acepta ? 'solicitud_aceptada' : 'solicitud_denegada', { recurso: s.recurso });
      };
      const refresh = () => {
        const isla = $('#ccIsla').value; const [f, l, p] = R.feats({ isla }); map && map.set(f, l, p);
        const vs = R.all('vehiculos'); const mios = vs.filter(vehDelPuesto);
        const incs = R.find('incidentes', i => i.estado !== 'Cerrado').sort((a, b) => (a.prioridad || 9) - (b.prioridad || 9));
        const pend = incs.filter(i => i.estado === 'Pendiente de localizar' || !R.find('movilizaciones', m => m.inc === i.id && m.fase !== 'Cancelada').length);
        const movs = R.find('movilizaciones', m => !['Finalizada', 'Cancelada'].includes(m.fase));
        const ent = R.find('mensajes', m => m.entrante).sort((a, b) => b.sim - a.sim), sal = R.find('mensajes', m => m.entrante === false).sort((a, b) => b.sim - a.sim);
        const sols = R.all('solicitudesApoyo').filter(s => s.estado === 'Solicitada');
        $('#ccKpi').innerHTML = ui.kpi(incs.length, 'Incidentes activos', 'k-act') + ui.kpi(mios.filter(v => v.estado === 'Disponible').length + '/' + mios.length, 'Disponibles del puesto') + ui.kpi(movs.length, 'Recursos movilizados') + ui.kpi(sols.length, 'Solicitudes pendientes', sols.length ? 'k-err' : '') + ui.kpi(E.huecos().length, 'Huecos de cobertura', E.huecos().length ? 'k-err' : '');
        const met = R.cfg('meteo', null); $('#sMeteo').innerHTML = met ? `<b>Meteorología</b> <span class="tag ${met.fuente === 'Real' ? 't-ok' : 't-sim'}">${met.fuente === 'Real' ? 'Dato real' : 'Simulada por el instructor'}</span> ${esc([met.estado, met.viento && 'viento ' + met.viento, met.visibilidad && 'visibilidad ' + met.visibilidad, met.temp && met.temp + ' °C', met.mar && 'mar ' + met.mar, met.avisos].filter(Boolean).join(' · '))} · factor ×${E.factores().meteo}` : `<b>Meteorología</b> sin datos configurados${R.session.role === 'instructor' ? ' <button class="sm" id="mEdit">Configurar</button>' : ''}`;
        if (R.session.role === 'instructor') { const b = $('#sMeteo'); b.onclick = async e => { if (!e.target.closest('#mEdit') && !met) return; if (met && !e.target.closest('b')) return; const v = await ui.editForm('Meteorología del ejercicio', [{ k: 'fuente', l: 'Procedencia', t: 'select', o: [['Simulada', 'Simulada por el instructor'], ['Real', 'Dato real (indica la fuente en avisos)']], req: 1 }, { k: 'estado', l: 'Estado del cielo / fenómeno' }, { k: 'viento', l: 'Viento' }, { k: 'visibilidad', l: 'Visibilidad' }, { k: 'temp', l: 'Temperatura (°C)', t: 'number' }, { k: 'mar', l: 'Estado del mar' }, { k: 'avisos', l: 'Avisos / fuente' }], met || { fuente: 'Simulada' }); if (v) { R.setCfg('meteo', v); R.log('meteo', 'Meteorología actualizada (' + v.fuente + ')'); } }; }
        const cortes = R.all('cortes').filter(c => c.activo); $('#sVias').innerHTML = `<b>Carreteras</b> ${cortes.length ? cortes.map(c => `<span class="tag ${C.INC_VIA_RETRASO.includes(c.tipo) ? 't-warn' : 's-err'}" title="${esc(c.origen || '')}">${esc(c.tipo || 'Corte')}: ${esc(c.nombre)}</span>`).join(' ') : 'sin incidencias registradas en el ejercicio'}`;
        const h = E.huecos(); $('#sCob').innerHTML = `<b>Cobertura</b> ${h.length ? h.map(x => `<span class="tag s-err">${esc(x)}</span>`).join(' ') : 'sin huecos detectados en islas con recursos'}`;
        $('#nAv').textContent = pend.length; $('#sAv').innerHTML = pend.length ? pend.map(i => `<div class="incc p${i.prioridad}"><b>${esc(i.num)}</b> ${esc(C.it(i.tipo).n)} · ${esc(i.estado)}<br><small>${U.fmtHM(i.tAviso)} · ${esc(i.ubic?.municipio || 'sin localizar')}</small> <button class="sm" data-go="${i.id}">Gestionar</button></div>`).join('') : '<p class="empty">Sin avisos pendientes.</p>';
        $('#nInc').textContent = incs.length; $('#ccInc').innerHTML = incs.length ? incs.map(i => { const v = E.valorar(i); return `<div class="incc p${i.prioridad}"><b>${esc(i.num)}</b> ${esc(C.it(i.tipo).n)} · ${esc(i.ubic?.municipio || 'sin ubicación')}<br><small>${esc(i.estado)} · P${esc(i.prioridad)} · ${R.find('movilizaciones', m => m.inc === i.id && m.fase !== 'Cancelada').length} recursos</small>${v.faltan.length ? `<br><small class="err">Faltan: ${esc(v.faltan.join('; '))}</small>` : '<br><small class="okc">Necesidades orientativas cubiertas</small>'}<br><button class="sm" data-go="${i.id}">Abrir</button></div>`; }).join('') : '<p class="empty">Sin incidentes activos.</p>';
        el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => R.mods.intervenciones.abrir(b.dataset.go));
        $('#nIn').textContent = ent.length; $('#sIn').innerHTML = ent.slice(0, 40).map(m => `<div class="ev ${/Urgente|Alta/.test(m.prioridad) ? 'ev-alerta' : ''}"><time>${U.fmtHM(m.sim)}</time> <b>${esc(m.de)}</b>: ${esc(m.texto)}${m.veh ? ` <button class="sm ghost" data-ver="${m.veh}">Ver</button>` : ''}</div>`).join('') || '<p class="empty">Sin comunicaciones.</p>';
        el.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => ui.modal({ title: 'Seguimiento', body: R.trackHtml(b.dataset.ver) }));
        const dest = $('#sDest'), sel = dest.value; dest.innerHTML = vs.filter(v => v.movAct).map(v => `<option value="${v.id}">${esc(v.indicativo)} · ${esc(v.estado)}</option>`).join('') || '<option value="">Sin unidades movilizadas</option>'; if (sel) dest.value = sel;
        $('#sOut').innerHTML = sal.slice(0, 30).map(m => `<div class="ev"><time>${U.fmtHM(m.sim)}</time> → <b>${esc(m.a)}</b>: ${esc(m.texto)}</div>`).join('') || '<p class="empty">Sin mensajes enviados.</p>';
        $('#nSol').textContent = sols.length; $('#sSol').innerHTML = sols.length ? sols.map(s => `<div class="incc"><b>${esc(R.get('incidentes', s.inc)?.num || '')}</b> ${esc(R.get('vehiculos', s.origen)?.indicativo || R.get('organismos', s.a)?.nombre || '')}<br><small>${esc(s.recurso || '')} · ${esc(s.motivo || '')}</small><div class="bar"><button class="sm pri" data-sa="${s.id}">Tramitar</button><button class="sm ghost" data-sd="${s.id}">Denegar</button></div></div>`).join('') : '<p class="empty">Sin solicitudes pendientes.</p>';
        el.querySelectorAll('[data-sa]').forEach(b => b.onclick = () => solResp(R.get('solicitudesApoyo', b.dataset.sa), true));
        el.querySelectorAll('[data-sd]').forEach(b => b.onclick = () => solResp(R.get('solicitudesApoyo', b.dataset.sd), false));
        $('#nMov').textContent = movs.length; $('#sMov').innerHTML = ui.table(movs, [{ l: 'Recurso', v: m => R.get('vehiculos', m.veh)?.indicativo }, { l: 'Estado', h: m => ui.statusTag(R.get('vehiculos', m.veh)?.estado) }, { l: 'Destino', v: m => R.get('incidentes', m.inc)?.num }, { l: 'ETA', v: m => U.fmtHM(m.tLlegadaPrev) }], { empty: 'Ninguno.' });
        const disp = mios.filter(v => v.estado === 'Disponible'); $('#nDisp').textContent = disp.length; $('#sDisp').innerHTML = ui.table(disp, [{ l: 'Recurso', v: v => v.indicativo }, { l: 'Tipo', v: v => C.vt(v.tipo).n }, { l: 'Base', v: v => R.get('bases', v.base)?.nombre }], { empty: 'Ninguno.' });
        $('#sAl').innerHTML = R.find('eventos', e => ['alerta', 'inyeccion', 'corte'].includes(e.tipo)).sort((a, b) => b.real - a.real).slice(0, 30).map(e => `<div class="ev ev-alerta"><time>${U.fmtHM(e.sim)}</time> ${esc(e.texto)}</div>`).join('') || '<p class="empty">Sin alertas.</p>';
        $('#ccLog').innerHTML = R.all('eventos').sort((a, b) => b.real - a.real).slice(0, 60).map(e => `<div class="ev ev-${esc(e.tipo)}"><time>${U.fmtHM(e.sim)}</time> ${esc(e.texto)}</div>`).join('');
      };
      refresh(); const off = R.on('tick', U.debounce(() => { const [f, l, p] = R.feats({ isla: $('#ccIsla').value }); map && map.set(f, l, p); }, 50));
      return { refresh, destroy: () => { off(); map && map.destroy(); } };
    }
  });

  /* ---------- GESTIÓN DE INTERVENCIONES ---------- */
  const incFields = () => [
    { k: 'tipo', l: 'Tipología', t: 'select', o: C.INC_TIPOS.map(t => [t.id, t.n]), req: 1 },
    { k: 'ubic', l: 'Ubicación (búsqueda por dirección, carretera y PK, lugar o coordenadas)', t: 'loc', full: 1, help: 'Si aún no se conoce con precisión, puede dejarse pendiente: el incidente no podrá recibir recursos hasta ubicarlo.' },
    { k: 'alertante', l: 'Alertante', sug: C.OPC_ALERTANTE, help: 'Elige de la lista o escribe un rol o nombre ficticio (no introducir datos personales reales).' },
    { k: 'canal', l: 'Vía de entrada del aviso', t: 'select', o: ['Llamada simulada', ...C.OPC_CANAL] },
    { k: 'gravedad', l: 'Gravedad', t: 'select', o: ['Leve', 'Moderada', 'Grave', 'Muy grave'], req: 1 },
    { k: 'prioridad', l: 'Prioridad (1 = máxima)', t: 'select', o: ['1', '2', '3', '4'], req: 1 },
    { k: 'afectados', l: 'Personas afectadas', t: 'number' },
    { k: 'riesgos', l: 'Riesgos identificados y posibles', t: 'tags', sug: v => [{ g: 'Propios de la tipología' + (v.tipo ? ': ' + C.it(v.tipo).n : ''), o: v.tipo ? (C.it(v.tipo).riesgos || []) : ['(elige primero la tipología)'] }, ...C.OPC_RIESGOS], help: 'Al elegir la tipología se proponen sus riesgos; añade o quita los que correspondan.' },
    { k: 'responsable', l: 'Responsable / mando', sug: C.OPC_RESPONSABLE, help: 'Figuras según PLATECA y los planes aplicables; solo se constituyen las que la emergencia requiera.' },
    { k: 'plan', l: 'Plan aplicable', sug: C.OPC_PLAN, help: 'Se sugiere según la tipología; revisa el ámbito y la gravedad antes de decidir.' },
    { k: 'carretera', l: 'Carretera afectada (accidentes de tráfico)', sug: C.OPC_CARRETERAS, help: 'Principales vías de cada isla; puedes escribir otra.' }, { k: 'pk', l: 'Punto kilométrico', t: 'number', step: '0.1' }, { k: 'sentido', l: 'Sentido de circulación', t: 'select', o: ['', 'Creciente', 'Decreciente', 'Ambos'] },
    { k: 'calzada', l: 'Calzada afectada', t: 'select', o: ['', 'Izquierda', 'Derecha', 'Ambas', 'Única'] }, { k: 'carriles', l: 'Carriles bloqueados', t: 'number' },
    { k: 'accesosDisp', l: 'Accesos disponibles', t: 'textarea', rows: 2, sug: C.OPC_ACCESOS }, { k: 'accesosAfect', l: 'Accesos afectados', t: 'textarea', rows: 2, sug: C.OPC_ACCESOS },
    { k: 'descripcion', l: 'Descripción del aviso', t: 'textarea', sug: C.OPC_DESCRIPCION },
    { k: 'valoracion', l: 'Valoración inicial del operador', t: 'textarea', sug: C.OPC_VALORACION }
  ];
  const abrirInc = id => {
    const i = R.get('incidentes', id); if (!i) return;
    const box = document.createElement('div');
    const render = () => {
      const x = R.get('incidentes', id); const v = E.valorar(x);
      const movs = R.find('movilizaciones', m => m.inc === id);
      box.innerHTML = `<div class="incd"><div><dl class="dl"><dt>Número</dt><dd>${esc(x.num)}</dd><dt>Fecha y hora</dt><dd>${U.fmtT(x.tAviso)}</dd><dt>Tipología</dt><dd>${esc(C.it(x.tipo).n)}</dd><dt>Ubicación</dt><dd>${ui.locTxt(x.ubic)} <button class="sm" data-a="loc">${U.hasLoc(x.ubic) ? 'Corregir' : 'Localizar'}</button></dd>${x.carretera ? `<dt>Vía</dt><dd>${esc(x.carretera)} PK ${esc(x.pk || '?')} · sentido ${esc(x.sentido || '—')} · calzada ${esc(x.calzada || '—')} · ${esc(x.carriles ?? '—')} carriles bloqueados</dd><dt>Accesos</dt><dd>Disponibles: ${esc(x.accesosDisp || '—')}<br>Afectados: ${esc(x.accesosAfect || '—')}</dd>` : ''}<dt>Alertante</dt><dd>${esc(x.alertante || '—')}</dd><dt>Gravedad / prioridad</dt><dd>${esc(x.gravedad)} · P${esc(x.prioridad)}</dd><dt>Afectados</dt><dd>${esc(x.afectados ?? '—')}</dd><dt>Riesgos</dt><dd>${esc((x.riesgos || []).join(', ') || '—')}</dd><dt>Plan</dt><dd>${esc(x.plan || C.it(x.tipo).plan)}</dd><dt>Responsable</dt><dd>${esc(x.responsable || '—')}</dd><dt>Estado</dt><dd>${esc(x.estado)}</dd></dl>
        <h4>Necesidades orientativas</h4><p>${Object.entries(v.nec).map(([c, n]) => `${esc(C.CAPS[c] || c)} ×${n} (${v.aport[c] || 0})`).join(' · ') || '—'}</p>${v.faltan.length ? `<p class="err">Sin cubrir: ${esc(v.faltan.join('; '))}</p>` : ''}${v.innecesarios.length ? `<p class="warn">Recursos sin función en esta tipología: ${esc(v.innecesarios.join(', '))}</p>` : ''}${v.exceso.length ? `<p class="warn">Posible exceso: ${esc(v.exceso.join('; '))}</p>` : ''}
        <div class="bar"><button class="pri" data-a="buscar">Buscar recursos</button><button data-a="repetir" title="Vuelve a mostrar y leer en voz alta el aviso recibido">Repetir aviso</button>${U.hasLoc(x.ubic) ? `<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=map&center=${x.ubic.lat},${x.ubic.lng}&zoom=20&basemap=satellite" title="Abre Google Maps en satélite a máximo detalle en una pestaña nueva">Satélite máximo detalle ↗</a><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${x.ubic.lat},${x.ubic.lng}" title="Abre Street View en el punto, si hay imágenes">Street View ↗</a>` : ''}<button data-a="pma">Ubicar PMA</button><button data-a="crm">Ubicar CRM</button><button data-a="punto">Añadir elemento operativo</button><button data-a="editar">Editar</button><button data-a="cerrar" class="ghost">Cerrar emergencia</button></div></div>
        <div><h4>Recursos movilizados</h4>${ui.table(movs, [{ l: 'Recurso', v: m => R.get('vehiculos', m.veh)?.indicativo }, { l: 'Fase', h: m => ui.statusTag(m.fase) }, { l: 'Destino', v: m => ({ crm: 'CRM', pma: 'PMA', asig: 'Lugar asignado', inc: 'Emergencia' })[m.destinoTipo] || (U.hasLoc(m.destino) ? 'Punto asignado' : '—') }, { l: 'Salida', v: m => U.fmtHM(m.tSalida) }, { l: 'ETA', v: m => U.fmtHM(m.tLlegadaPrev) }, { l: 'Distancia', v: m => U.km(m.dist) }], { empty: 'Ninguno.' })}
        <h4>Cronología</h4><div class="log">${R.find('eventos', e => e.inc === id).sort((a, b) => a.sim - b.sim).map(e => `<div class="ev"><time>${U.fmtT(e.sim)}</time> ${esc(e.texto)}</div>`).join('') || '<p class="empty">Sin eventos.</p>'}</div></div></div>`;
      box.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
        const a = b.dataset.a;
        if (a === 'loc') { const r = await R.map.picker({ titulo: 'Ubicación de ' + x.num, actual: x.ubic, nombre: x.num }); if (r) { R.put('incidentes', Object.assign({}, R.get('incidentes', id), { ubic: r, estado: x.estado === 'Pendiente de localizar' ? 'Abierto' : x.estado }), { motivo: 'Ubicación del incidente' }); R.log('decision', `Ubicación de ${x.num} fijada en ${r.municipio || ''} (${r.lat.toFixed(5)}, ${r.lng.toFixed(5)})`, { inc: id }); E.decision(id, 'ubicar'); render(); } }
        if (a === 'repetir') { const y = R.get('incidentes', id); const ll = R.find('mensajes', m => m.inc === id && m.entrante && m.tipoMsg === 'llamada').sort((p, q) => p.sim - q.sim)[0];
          const relato = ll?.texto || y.descripcion || 'Sin relato registrado.';
          const txt = `Aviso ${y.num}. ${C.it(y.tipo).n} en ${y.ubic?.municipio || 'ubicación pendiente'}${y.ubic?.isla ? ', ' + y.ubic.isla : ''}. Gravedad ${y.gravedad || 'sin valorar'}. ${y.afectados != null ? y.afectados + ' personas afectadas. ' : ''}${relato}`;
          ui.modal({ title: 'Aviso recibido · ' + y.num, body: `<dl class="dl"><dt>Hora</dt><dd>${U.fmtT(y.tAviso)}</dd><dt>Vía de entrada</dt><dd>${esc(y.canal || '—')}</dd><dt>Alertante</dt><dd>${esc(y.alertante || '—')}</dd><dt>Tipología</dt><dd>${esc(C.it(y.tipo).n)}</dd><dt>Lugar</dt><dd>${ui.locTxt(y.ubic)}</dd><dt>Gravedad / prioridad</dt><dd>${esc(y.gravedad || '—')} · P${esc(y.prioridad || '—')}</dd><dt>Personas afectadas</dt><dd>${esc(y.afectados ?? '—')}</dd></dl><p><b>Relato del alertante:</b> ${esc(relato)}</p>${y.aleatorio ? '<p class="note">Aviso generado al azar: datos ficticios.</p>' : ''}` });
          R.audio.say(txt, y.prioridad === '1' ? 'alta' : 'media'); R.log('aviso', `Se repite el aviso ${y.num}.`, { inc: id }); return; }
        if (a === 'buscar') { if (!U.hasLoc(R.get('incidentes', id).ubic)) return ui.toast('Localiza primero el incidente.', 'err'); buscar(R.get('incidentes', id)); }
        if (a === 'pma' || a === 'crm') { const r = await R.map.picker({ titulo: 'Ubicar ' + a.toUpperCase(), actual: x[a], centro: x.ubic, isla: x.ubic?.isla, nombre: a.toUpperCase() + ' ' + x.num }); if (r) { R.put('incidentes', Object.assign({}, R.get('incidentes', id), { [a]: r })); R.log('decision', `${a.toUpperCase()} establecido para ${x.num} en ${r.municipio || ''}`, { inc: id }); E.decision(id, a); render(); } }
        if (a === 'punto') { const v2 = await ui.editForm('Elemento operativo', [{ k: 'tipo', l: 'Tipo', t: 'select', o: C.PUNTOS, req: 1 }, { k: 'nombre', l: 'Nombre', req: 1 }, { k: 'ubic', l: 'Ubicación', t: 'loc', req: 1 }, { k: 'obs', l: 'Observaciones', t: 'textarea' }]); if (v2) { R.put('puntos', Object.assign(v2, { inc: id })); R.log('decision', `${v2.tipo} «${v2.nombre}» establecido`, { inc: id }); E.decision(id, 'punto', { tipo: v2.tipo }); } }
        if (a === 'editar') { const v2 = await ui.editForm('Editar ' + x.num, incFields(), x); if (v2) { R.put('incidentes', Object.assign({}, x, v2)); R.log('incidente', 'Actualizado ' + x.num, { inc: id }); render(); } }
        if (a === 'cerrar') { if (await ui.confirm('¿Cerrar la emergencia? Se finalizarán las intervenciones activas y los recursos regresarán a base.')) { R.find('movilizaciones', m => m.inc === id).forEach(m => { if (m.fase === 'En intervención') E.terminarIntervencion(m); else if (['Activado', 'Preparación', 'En desplazamiento', 'Detenido'].includes(m.fase)) E.cancelar(m, 'Cierre de la emergencia'); }); R.put('incidentes', Object.assign({}, R.get('incidentes', id), { estado: 'Cerrado', tCierre: R.clock.now() })); R.log('incidente', 'Emergencia cerrada ' + x.num, { inc: id }); render(); } }
      });
    };
    render(); const off = R.on('data', U.debounce(() => document.body.contains(box) && render(), 300));
    ui.modal({ title: 'Emergencia ' + i.num, body: box, wide: true }).then(off);
  };
  /* BUSCAR RECURSOS: compatibles, con distancia y ETA reales (o aviso si no hay motor) y ordenación múltiple */
  /* Destinos configurables en el mapa: PMA, CRM y lugar asignado (se guardan en la emergencia) */
  const DEST_N = { pma: 'PMA · Puesto de mando avanzado', crm: 'CRM · Centro de recepción de medios', asig: 'Lugar asignado', inc: 'Lugar de la emergencia' };
  const DEST_CAMPO = { pma: 'pma', crm: 'crm', asig: 'asignado' };
  const opDestinos = (inc, sel) => ['pma', 'crm', 'asig', 'inc'].map(k => { const p = k === 'inc' ? inc.ubic : inc[DEST_CAMPO[k]]; return `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(DEST_N[k])}${k === 'asig' && p?.nombre ? ' · ' + esc(p.nombre) : ''}${U.hasLoc(p) ? '' : ' — sin ubicar (se fija en el mapa)'}</option>`; }).join('');
  const fijarDestino = async (incId, k) => {
    const x = R.get('incidentes', incId); if (!x || k === 'inc') return x;
    const campo = DEST_CAMPO[k];
    const r = await R.map.picker({ titulo: 'Ubicar ' + DEST_N[k] + ' · ' + x.num, actual: x[campo], centro: x.ubic, isla: x.ubic?.isla, nombre: DEST_N[k] + ' ' + x.num });
    if (!r) return null;
    R.put('incidentes', Object.assign({}, R.get('incidentes', incId), { [campo]: r }));
    R.log('decision', `${DEST_N[k]} establecido para ${x.num}${r.municipio ? ' en ' + r.municipio : ''}`, { inc: incId }); E.decision(incId, campo);
    return R.get('incidentes', incId);
  };
  const buscar = async inc => {
    const nec = Object.assign({}, C.it(inc.tipo).nec, inc.nec || {});
    const islaInc = inc.ubic?.isla || inc.isla || (U.hasLoc(inc.ubic) ? R.map.where(inc.ubic.lat, inc.ubic.lng)?.isla : null) || 'Gran Canaria';
    const islaDe = v => { const b = R.get('bases', v.base); return b?.ubic?.isla || b?.isla || '—'; };
    const GRUPOS = [...new Set(C.VEH_TIPOS.map(t => t.g))];
    const box = document.createElement('div');
    const mkRows = () => R.all('vehiculos').map(v => { const o = E.origen(v); const c = E.caps(v); const util = c.caps.filter(x => nec[x]).length; return { v, isla: islaDe(v), g: C.vt(v.tipo).g || 'Otros', d: o && U.hasLoc(inc.ubic) ? U.hav(o, inc.ubic) : null, util, errs: E.check(v, inc), eta: null, etaErr: null }; });
    let rows = mkRows();
    const cuenta = i => rows.filter(r => r.isla === i).length;
    const opIslas = () => C.ISLAS.map(i => `<option value="${esc(i)}">${esc(i)}${i === islaInc ? ' — isla de la emergencia' : ''} (${cuenta(i)})</option>`).join('') + `<option value="*">Todas las islas (${rows.length})</option>`;
    box.innerHTML = `<div class="bar bfiltros">
        <label>Isla <select id="bIsla">${opIslas()}</select></label>
        <label>Tipo de recurso <select id="bGrp"><option value="*">Todos</option>${GRUPOS.map(g => `<option>${esc(g)}</option>`).join('')}</select></label>
        <label>Ordenar por <select id="bOrd"><option value="cap">Adecuación a la emergencia</option><option value="eta">Tiempo de llegada</option><option value="dist">Proximidad (línea recta, solo referencia)</option><option value="org">Base</option><option value="disp">Disponibilidad</option></select></label>
        <label>Destino de la ruta <select id="bDest">${opDestinos(inc, E.destinoDef(inc)?.k)}</select></label><button id="bDestMap" title="Fijar o cambiar en el mapa el punto del destino elegido">📍 Ubicar en el mapa</button>
        <label class="chk"><input type="checkbox" id="bSolo"> Solo compatibles con «${esc(C.it(inc.tipo).n)}»</label>
        <button id="bEta">Calcular ETA reales</button></div>
      <p class="note" id="bNota"></p><div id="bRes"></div>`;
    box.querySelector('#bIsla').value = islaInc;
    const dSel = () => E.destinos(inc).find(d => d.k === box.querySelector('#bDest').value) || E.destinoDef(inc);
    let destPrev = box.querySelector('#bDest').value;
    const aplicarDest = async (forzarMapa) => {
      const sel = box.querySelector('#bDest'), k = sel.value;
      if (k !== 'inc' && (forzarMapa || !U.hasLoc(inc[DEST_CAMPO[k]]))) { const nx = await fijarDestino(inc.id, k); if (nx) inc = nx; else if (!U.hasLoc(inc[DEST_CAMPO[k]])) { sel.value = destPrev; } }
      if (forzarMapa && k === 'inc') ui.toast('El lugar de la emergencia se corrige con «Corregir» en la ficha de la emergencia.', 'warn');
      sel.innerHTML = opDestinos(inc, sel.value); destPrev = sel.value; recalcDist(); draw();
    };
    const recalcDist = () => { const d = dSel()?.p; rows.forEach(r => { const o = E.origen(r.v); r.d = o && U.hasLoc(d) ? U.hav(o, d) : null; r.eta = null; r.etaErr = null; }); };
    const draw = () => {
      const isla = box.querySelector('#bIsla').value, grp = box.querySelector('#bGrp').value, ord = box.querySelector('#bOrd').value, solo = box.querySelector('#bSolo').checked;
      box.querySelector('#bNota').innerHTML = `<b>Ruta hasta: ${esc(dSel()?.n || '—')}</b>. ` + (isla !== islaInc ? `<b>Recursos de ${isla === '*' ? 'todas las islas' : esc(isla)}:</b> la emergencia está en <b>${esc(islaInc)}</b>. Los medios terrestres de otra isla necesitan traslado marítimo o aéreo y coordinación interinsular (se tiene en cuenta al calcular la llegada). ` : `Recursos de <b>${esc(islaInc)}</b>, la isla de la emergencia. Para pedir recursos a otra isla, cámbiala en el desplegable «Isla». `) + 'El recurso más cercano no es necesariamente el más adecuado: valora capacidad, dotación, cobertura de la zona de origen y tiempos.';
      let rs = rows.filter(r => (isla === '*' || r.isla === isla) && (grp === '*' || r.g === grp) && (!solo || r.util > 0));
      rs.sort((a, b) => ord === 'eta' ? (a.eta ?? 1e15) - (b.eta ?? 1e15) : ord === 'dist' ? (a.d ?? 1e15) - (b.d ?? 1e15) : ord === 'org' ? String(R.get('bases', a.v.base)?.nombre).localeCompare(R.get('bases', b.v.base)?.nombre) : ord === 'disp' ? (a.errs.length - b.errs.length) : (b.util - a.util) || (a.errs.length - b.errs.length) || ((a.d ?? 1e15) - (b.d ?? 1e15)));
      if (!rows.length || !rs.length) {
        const ins = R.session.role === 'instructor';
        box.querySelector('#bRes').innerHTML = `<div class="note"><b>${rows.length ? 'No hay recursos con estos filtros' : 'No hay vehículos dados de alta'}</b><br>${rows.length ? 'Cambia la isla o el tipo de recurso, o desmarca «Solo compatibles».' : 'Los inventarios de bases se cargan sin vehículos reales porque su flota no está publicada. Para practicar se usa la dotación de simulación (vehículos y personal ficticios, marcados como simulados).'}</div>${!rows.length ? `<div class="bar">${ins ? '<button class="pri" id="bGenSim">Generar dotación de simulación (todas las islas)</button>' : '<small>Pide al instructor que genere la dotación de simulación (Panel del instructor → Datos y ejercicio).</small>'}</div>` : ''}`;
        const gs = box.querySelector('#bGenSim'); if (gs) gs.onclick = () => { R.mods.admin.generarSim(['Gran Canaria', 'Tenerife', 'Lanzarote', 'Fuerteventura', 'La Palma', 'La Gomera', 'El Hierro']); R.setCfg('autoSim', Date.now()); R.setCfg('autoSim2', Date.now()); rows = mkRows(); box.querySelector('#bIsla').innerHTML = opIslas(); box.querySelector('#bIsla').value = islaInc; draw(); };
        return;
      }
      const cols = [
        { l: 'Recurso', h: r => `<b>${esc(r.v.indicativo)}</b><br><small>${esc(C.vt(r.v.tipo).n)}</small>${r.v.fiab === 'simulado' ? '<br><small class="tag">simulado</small>' : ''}` },
        { l: 'Base', h: r => `${esc(R.get('bases', r.v.base)?.nombre || '—')}<br><small>${esc(R.get('bases', r.v.base)?.ubic?.municipio || R.get('bases', r.v.base)?.municipio || '')}${isla === '*' ? ' · ' + esc(r.isla) : ''}</small>` },
        { l: 'Estado', h: r => ui.statusTag(r.v.estado) },
        { l: 'Adecuación', h: r => r.util ? `<small class="okc">${esc(E.caps(r.v).caps.filter(x => nec[x]).map(x => C.CAPS[x]).join(', '))}</small>` : '<small>No específico para esta emergencia</small>' },
        { l: 'Distancia recta', v: r => U.km(r.d) }, { l: 'ETA (ruta real)', h: r => r.eta ? `${U.fmtDur(r.eta)}<br><small>${esc(r.prov || '')}</small>` : `<small>${esc(r.etaErr || 'sin calcular')}</small>` },
        { l: 'Impedimentos', h: r => r.errs.length ? `<small class="err">${esc(r.errs.join(' '))}</small>` : '<small class="okc">Ninguno</small>' }];
      const porG = U.groupBy(rs, r => r.g);
      box.querySelector('#bRes').innerHTML = GRUPOS.filter(g => porG[g]).map(g => `<details class="bgrp" open><summary><b>${esc(g)}</b> · ${porG[g].length} recurso${porG[g].length > 1 ? 's' : ''}${porG[g].some(r => r.util) ? ` · <span class="okc">${porG[g].filter(r => r.util).length} adecuados</span>` : ''}</summary>${ui.table(porG[g].map(r => Object.assign({ id: r.v.id }, r)), cols, { acts: r => `<button class="sm pri" data-mov="${r.v.id}">Activar</button>` })}</details>`).join('');
      box.querySelectorAll('[data-mov]').forEach(b => b.onclick = () => activar(R.get('vehiculos', b.dataset.mov), inc, box.querySelector('#bDest').value));
    };
    ['#bIsla', '#bGrp', '#bOrd', '#bSolo'].forEach(q => box.querySelector(q).onchange = draw);
    box.querySelector('#bDest').onchange = () => aplicarDest(false);
    box.querySelector('#bDestMap').onclick = () => aplicarDest(true);
    recalcDist();
    box.querySelector('#bEta').onclick = async () => {
      if (!R.map.routeProviders().length) { ui.toast('No hay motor de rutas configurado. Configura Google Routes u openrouteservice en Configuración.', 'err'); return; }
      if (R.tiles && R.tiles.live === false && !R.map.gReady()) { ui.modal({ title: 'No se pueden calcular rutas aquí', body: '<p>Las rutas por carretera las calcula un servidor externo (OSRM, openrouteservice o Google). <b>Dentro de Claude la página no puede conectarse a servidores externos</b>, igual que pasa con la ortofoto en directo.</p><p>Opciones:</p><ul><li>Abrir la <b>versión web</b> del simulador (GitHub Pages): ahí las rutas y la ETA se calculan con carreteras reales.</li><li>Seguir aquí y, al pulsar <b>Activar</b>, introducir el <b>tiempo de desplazamiento manual</b> (queda registrado como manual, no calculado).</li></ul><p class="note">Los medios aéreos sí tienen ETA aquí: vuelan en trayectoria directa y no necesitan servidor.</p>', actions: [{ t: 'Entendido', k: 'pri', v: true }] }); }
      const isla = box.querySelector('#bIsla').value, grp = box.querySelector('#bGrp').value;
      const cand = rows.filter(r => (isla === '*' || r.isla === isla) && (grp === '*' || r.g === grp) && !r.errs.length).sort((a, b) => (b.util - a.util) || ((a.d ?? 1e15) - (b.d ?? 1e15))).slice(0, 40);
      box.querySelector('#bEta').disabled = true; box.querySelector('#bEta').textContent = 'Calculando…';
      for (const r of cand) { try { const p = await E.plan(r.v, dSel().p, inc); r.eta = E.tiempo('activacion', r.v) * 6e4 + E.tiempo('preparacion', r.v) * 6e4 + p.viaje; r.prov = p.legs.map(l => l.prov).filter(Boolean)[0]; } catch (e) { r.etaErr = /fetch|network|NetworkError|Failed/i.test(e.message) ? 'Sin conexión con el servidor de rutas' + (R.tiles?.live === false ? ' (dentro de Claude no se permite; usa la versión web o tiempo manual)' : '') : e.message; } draw(); }
      box.querySelector('#bEta').disabled = false; box.querySelector('#bEta').textContent = 'Calcular ETA reales';
    };
    draw(); ui.modal({ title: 'Buscar recursos · ' + inc.num, body: box, wide: true });
  };
  const activar = async (v, inc, destK) => {
    inc = R.get('incidentes', inc.id) || inc; const dDef = (destK && E.destinos(inc).find(d => d.k === destK)) || E.destinoDef(inc, v);
    const per = R.find('personal', p => p.base === v.base);
    const r = await ui.modal({
      title: 'Activar ' + v.indicativo, wide: true, body: `<p>${esc(C.vt(v.tipo).n)} · ${ui.statusTag(v.estado)}</p><label>Dotación asignada</label><div class="multi" id="dot">${per.map(p => `<label class="chk"><input type="checkbox" value="${p.id}" ${(v.dotacion || []).includes(p.id) ? 'checked' : ''}> ${esc(p.nombre)} <small>(${esc(p.categoria)} · ${esc(p.disp)} · ${esc((p.habil || []).join(', '))})</small></label>`).join('') || '<i>Sin personal en esta base.</i>'}</div>
        <label>Destino de la ruta</label><select id="dst">${opDestinos(inc, dDef?.k)}</select><small>Si eliges un destino sin ubicar, se abrirá el mapa para fijarlo al pulsar «Activar».</small>
        <label>Justificación de la decisión *</label><textarea id="just" rows="2" placeholder="¿Por qué este recurso?"></textarea>
        <details><summary>Sin motor de rutas: introducir tiempo de desplazamiento manual</summary><input id="man" type="number" placeholder="minutos"><small>Quedará registrado como tiempo manual, no calculado.</small></details><div id="chk"></div>`,
      actions: [{ t: 'Cancelar', v: null }, { t: 'Activar', k: 'pri', v: m => ({ dst: m.querySelector('#dst')?.value, dot: ui.$$('#dot input:checked', m).map(i => i.value), just: m.querySelector('#just').value, man: Number(m.querySelector('#man').value) || null }), check: m => { if (!m.querySelector('#just').value.trim()) { ui.toast('Justifica la decisión.', 'err'); return false; } return true; } }]
    });
    if (!r) return;
    if (r.dst && r.dst !== 'inc' && !U.hasLoc(inc[DEST_CAMPO[r.dst]])) { const nx = await fijarDestino(inc.id, r.dst); if (!nx) { ui.toast('Activación cancelada: el destino no está ubicado.', 'warn'); return; } inc = nx; }
    const v2 = R.put('vehiculos', Object.assign({}, v, { dotacion: r.dot }), { noHist: true });
    try { const m = await E.movilizar(v2, inc, { justificacion: r.just, manualMin: r.man, destino: E.destinos(inc).find(d => d.k === r.dst)?.p, destinoTipo: r.dst }); ui.toast(`${v.indicativo} activado. ETA ${U.fmtHM(m.tLlegadaPrev)}`); m.notas?.forEach(n => ui.toast(n, 'warn')); }
    catch (e) { ui.modal({ title: 'No se puede movilizar', body: `<p class="err">${esc(e.message)}</p>` }); E.decision(inc.id, 'movilizacion_rechazada', { veh: v.id, motivo: e.message }); }
  };
  let incCount = () => R.all('incidentes').length + 1;
  const nuevoInc = async () => {
    const v = await ui.editForm('Nuevo aviso', incFields(), { canal: 'Llamada simulada', prioridad: '2', gravedad: 'Moderada' }, { ok: 'Registrar aviso' });
    if (!v) return; const t = R.clock.now(); const n = 'INC-' + new Date(t).getFullYear() + '-' + String(incCount()).padStart(4, '0');
    const i = R.put('incidentes', Object.assign(v, { num: n, tAviso: t, estado: U.hasLoc(v.ubic) ? 'Abierto' : 'Pendiente de localizar', plan: v.plan || C.it(v.tipo).plan }));
    R.log('aviso', `Aviso ${n}: ${C.it(v.tipo).n} en ${v.ubic?.municipio || 'ubicación pendiente'} (${v.gravedad}).`, { inc: i.id });
    R.audio.say(`Nuevo aviso. ${C.it(v.tipo).n} en ${v.ubic?.municipio || 'ubicación pendiente'}. Gravedad ${v.gravedad}.`, v.prioridad === '1' ? 'alta' : 'media');
    abrirInc(i.id);
  };
  R.register({
    id: 'intervenciones', n: 'Gestión de intervenciones', grp: 'Operaciones', abrir: abrirInc, nuevo: nuevoInc, aleatorio: isla => { const i = R.avisoAleatorio({ isla }); ui.toast(`Aviso aleatorio ${i.num} recibido (datos ficticios).`); abrirInc(i.id); }, buscar, mount(el) {
      el.innerHTML = '<div id="crud"></div>';
      const c = ui.crud(el.querySelector('#crud'), {
        col: 'incidentes', title: 'Emergencia', newT: 'Nuevo aviso', noEdit: true, fields: incFields(), sort: (a, b) => b.tAviso - a.tAviso,
        filters: () => `<select data-f="est"><option value="">Todas</option><option>Abierto</option><option>En curso</option><option>Cerrado</option></select>`, filter: (r, el) => { const f = el.querySelector('[data-f=est]').value; return !f || r.estado === f; },
        cols: [{ l: 'Número', k: 'num' }, { l: 'Fecha', v: r => U.fmtT(r.tAviso) }, { l: 'Tipología', v: r => C.it(r.tipo).n }, { l: 'Municipio', v: r => r.ubic?.municipio || '—' }, { l: 'Isla', v: r => r.ubic?.isla || '—' }, { l: 'Gravedad', k: 'gravedad' }, { l: 'P', k: 'prioridad' }, { l: 'Estado', k: 'estado' }, { l: 'Recursos', v: r => R.find('movilizaciones', m => m.inc === r.id && m.fase !== 'Cancelada').length }],
        acts: () => `<button class="sm pri" data-a="abrir">Abrir</button> `, onAct: (a, r) => a === 'abrir' && abrirInc(r.id)
      });
      el.querySelector('.nw').onclick = nuevoInc;
      { const b = document.createElement('button'); b.className = 'pri'; b.textContent = 'Recibir aviso aleatorio'; b.title = 'Genera una emergencia ficticia al azar'; b.onclick = () => R.mods.intervenciones.aleatorio(); el.querySelector('.nw').after(b); }
      return { refresh: c.draw };
    }
  });

  /* ---------- MOVILIZACIÓN DE RECURSOS ---------- */
  R.register({
    id: 'movilizacion', n: 'Movilización de recursos', grp: 'Operaciones', mount(el) {
      el.innerHTML = `<div class="tabs"><button class="on" data-t="act">Movilizaciones</button><button data-t="enl">Enlaces interinsulares</button><button data-t="cor">Incidencias viarias</button></div><div id="mv"></div>`;
      const tabs = { act: drawAct, enl: drawEnl, cor: drawCor }; let cur = 'act', crud = null;
      el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { el.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); cur = b.dataset.t; crud = tabs[cur](el.querySelector('#mv')); });
      function drawAct(box) {
        const rows = R.all('movilizaciones').sort((a, b) => b.tGestion - a.tGestion);
        box.innerHTML = `<p class="note">Fases temporales: aviso → gestión → activación → preparación → salida → desplazamiento → llegada → intervención → fin → regreso → reposición → disponibilidad. Los tiempos de navegación son estimaciones de simulación, no tiempos oficiales de respuesta.</p>` + ui.table(rows, [
          { l: 'Recurso', v: m => R.get('vehiculos', m.veh)?.indicativo }, { l: 'Emergencia', v: m => R.get('incidentes', m.inc)?.num }, { l: 'Fase', h: m => ui.statusTag(m.fase) },
          { l: 'Activación', v: m => U.fmtHM(m.tActivacion) }, { l: 'Salida', v: m => U.fmtHM(m.tSalida) }, { l: 'ETA', v: m => U.fmtHM(m.tLlegadaPrev) },
          { l: 'Restante', v: m => m.fase === 'En desplazamiento' ? U.fmtDur(m.tLlegadaPrev - R.clock.now()) + ' · ' + U.km(E.posicion(m)?.restante) : '—' },
          { l: 'Ruta', h: m => m.manual ? `<small class="warn">${esc(m.motivoManual)}</small>` : `<small>${esc((m.legs || []).map(l => l.tipo + ': ' + l.prov).join(' → '))}</small>` }
        ], { acts: m => ['Activado', 'Preparación', 'En desplazamiento', 'Detenido', 'Acceso imposible'].includes(m.fase) ? `<button class="sm" data-trk="dest" data-m="${m.id}">Cambiar destino</button> <button class="sm" data-trk="via" data-m="${m.id}">Punto de paso</button> <button class="sm" data-a="lleg" data-id="${m.id}">Confirmar llegada</button> <button class="sm ghost" data-a="can" data-id="${m.id}">Cancelar</button>` : ['En intervención', 'En el lugar'].includes(m.fase) ? `<button class="sm pri" data-a="fin" data-id="${m.id}">Finalizar intervención</button>` : '', empty: 'Sin movilizaciones.' });
        box.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { const m = R.get('movilizaciones', b.dataset.id); if (b.dataset.a === 'can') { const mot = await ui.prompt('Motivo de la cancelación'); if (mot != null) E.cancelar(m, mot || 'Sin motivo'); } if (b.dataset.a === 'fin') E.terminarIntervencion(m);
        if (!b.dataset.a) return; if (b.dataset.a === 'lleg') { R.put('movilizaciones', Object.assign({}, m, { tLlegadaPrev: R.clock.now(), notas: [...(m.notas || []), 'Llegada confirmada manualmente'] })); } });
        return { draw: () => drawAct(box) };
      }
      function drawEnl(box) {
        return ui.crud(box, {
          col: 'enlacesMar', title: 'Enlace interinsular', fields: [{ k: 'nombre', l: 'Nombre', req: 1 }, { k: 'islaO', l: 'Isla de origen', t: 'select', o: C.ISLAS, req: 1 }, { k: 'islaD', l: 'Isla de destino', t: 'select', o: C.ISLAS, req: 1 }, { k: 'puertoO', l: 'Puerto de origen', t: 'ref', col: 'bases', filter: b => b.tipo === 'Puerto' }, { k: 'puertoD', l: 'Puerto de destino', t: 'ref', col: 'bases', filter: b => b.tipo === 'Puerto' }, { k: 'medio', l: 'Medio', t: 'select', o: ['Ferri', 'Buque', 'Embarcación', 'Helicóptero', 'Avión'] }, { k: 'horario', l: 'Horario de salidas (HH:MM separadas por comas)' }, { k: 'duracion', l: 'Duración de travesía (min)', t: 'number' }, { k: 'capVeh', l: 'Capacidad de vehículos', t: 'number' }, { k: 'altMax', l: 'Altura máxima de vehículo (m)', t: 'number' }, { k: 'pesoMax', l: 'Peso máximo (t)', t: 'number' }, { k: 'estado', l: 'Estado', t: 'select', o: ['Operativo', 'Retrasado', 'Cancelado'] }, { k: 'retraso', l: 'Retraso (min)', t: 'number' }, { k: 'bidireccional', l: 'Bidireccional', t: 'bool' }, { k: 'fiab', l: 'Procedencia del horario', t: 'select', o: Object.entries(R.FIAB).map(([k, x]) => [k, x.t]), req: 1 }, { k: 'fuente', l: 'Fuente (si es oficial)' }],
          defaults: () => ({ fiab: 'simulado', estado: 'Operativo', bidireccional: true }),
          cols: [{ l: 'Enlace', k: 'nombre' }, { l: 'Origen', k: 'islaO' }, { l: 'Destino', k: 'islaD' }, { l: 'Medio', k: 'medio' }, { l: 'Salidas', k: 'horario' }, { l: 'Duración', v: r => r.duracion + ' min' }, { l: 'Estado', k: 'estado' }, { l: 'Procedencia', h: r => U.fiab(r.fiab) }],
          empty: 'No hay enlaces. Sin enlace configurado, ningún vehículo terrestre puede cambiar de isla.'
        });
      }
      function drawCor(box) {
        return ui.crud(box, { col: 'cortes', title: 'Incidencia viaria', newT: 'Nueva incidencia viaria', fields: [{ k: 'tipo', l: 'Tipo', t: 'select', o: C.INC_VIA, req: 1 }, { k: 'nombre', l: 'Descripción (vía, PK…)', req: 1 }, { k: 'ubic', l: 'Ubicación', t: 'loc', req: 1 }, { k: 'radio', l: 'Radio afectado (m)', t: 'number' }, { k: 'afecta', l: 'Afecta a', t: 'select', o: ['Todos', 'Vehículos pesados', 'Vehículos ligeros', 'Pistas forestales'] }, { k: 'retraso', l: 'Demora si es retención o carril bloqueado (min)', t: 'number' }, { k: 'origen', l: 'Procedencia', t: 'select', o: ['Instructor (simulado)', 'Información real de tráfico'] }, { k: 'activo', l: 'Activa', t: 'bool' }],
          defaults: () => ({ activo: true, radio: 150, tipo: 'Carretera cortada', afecta: 'Todos', origen: 'Instructor (simulado)', retraso: 10 }),
          afterSave: c => { R.log('corte', `Incidencia viaria «${c.nombre}» (${c.tipo}, ${c.origen}) ${c.activo ? 'activa' : 'desactivada'}`); R.audio.say(`Incidencia viaria: ${c.tipo}. ${c.nombre}`, 'media'); },
          cols: [{ l: 'Tipo', k: 'tipo' }, { l: 'Descripción', k: 'nombre' }, { l: 'Municipio', v: r => r.ubic?.municipio }, { l: 'Radio', v: r => r.radio + ' m' }, { l: 'Afecta a', k: 'afecta' }, { l: 'Efecto', v: r => C.INC_VIA_RETRASO.includes(r.tipo) ? 'Demora ' + (r.retraso || 10) + ' min' : 'Bloquea el paso' }, { l: 'Procedencia', h: r => `<span class="tag ${r.origen?.startsWith('Información real') ? 't-ok' : 't-sim'}">${esc(r.origen || 'Instructor (simulado)')}</span>` }, { l: 'Activa', v: r => r.activo ? 'Sí' : 'No' }] });
      }
      crud = drawAct(el.querySelector('#mv'));
      const off = R.on('tick', U.debounce(() => cur === 'act' && crud.draw(), 900));
      return { refresh: () => crud.draw(), destroy: off };
    }
  });

  /* ---------- COMUNICACIONES ---------- */
  R.register({
    id: 'comunicaciones', n: 'Comunicaciones', grp: 'Operaciones', mount(el) {
      el.innerHTML = `<div class="tabs"><button class="on" data-t="msg">Mensajes</button><button data-t="can">Plan de canales (TETRA)</button><button data-t="ter">Terminales e indicativos</button></div><div id="cm"></div>
      <p class="note">Coberturas: no se asigna cobertura real de redes sin datos verificables. El cálculo de cobertura estimada por relieve requiere un modelo digital del terreno (pendiente de integrar).</p>`;
      let cur;
      const T = {
        msg: box => {
          box.innerHTML = `<div class="bar"><button class="pri" id="nm">Nuevo mensaje</button><button id="meth">Mensaje METHANE</button></div><div id="ml"></div>`;
          const draw = () => box.querySelector('#ml').innerHTML = ui.table(R.all('mensajes').sort((a, b) => b.sim - a.sim), [{ l: 'Hora', v: m => U.fmtHM(m.sim) }, { l: 'De', k: 'de' }, { l: 'A', k: 'a' }, { l: 'Canal', k: 'canal' }, { l: 'Modo', k: 'modo' }, { l: 'Prioridad', k: 'prioridad' }, { l: 'Emergencia', v: m => R.get('incidentes', m.inc)?.num || '—' }, { l: 'Mensaje', k: 'texto' }, { l: 'Valoración', v: m => m.eval ? `C${m.eval.claridad}/O${m.eval.oportunidad}/A${m.eval.adecuacion}` : '—' }], { acts: m => R.session.role === 'instructor' ? `<button class="sm" data-ev="${m.id}">Valorar</button>` : '', empty: 'Sin mensajes.' });
          const nuevo = async (tpl) => { const v = await ui.editForm('Mensaje operativo', [{ k: 'de', l: 'Emisor (indicativo)', req: 1 }, { k: 'a', l: 'Receptor', req: 1 }, { k: 'canal', l: 'Canal / grupo', t: 'select', o: () => ['Teléfono', 'Satélite', 'Mensajería', ...R.all('canales').map(c => c.nombre)] }, { k: 'modo', l: 'Modo', t: 'select', o: ['TMO', 'DMO', 'Telefonía', 'Alternativo'] }, { k: 'prioridad', l: 'Prioridad', t: 'select', o: ['Normal', 'Urgente', 'Alta', 'Socorro'] }, { k: 'inc', l: 'Emergencia', t: 'ref', col: 'incidentes', lab: i => i.num }, { k: 'texto', l: 'Mensaje', t: 'textarea', rows: 6, req: 1 }], { texto: tpl || '', prioridad: 'Normal' }); if (v) { const caida = R.cfg('comsCaida'); if (caida && v.modo === 'TMO') { ui.toast('Red TMO degradada por incidencia: el mensaje queda sin acuse. Usa un medio alternativo.', 'err'); v.sinAcuse = true; } R.put('mensajes', Object.assign(v, { sim: R.clock.now() })); R.log('comunicacion', `${v.de} → ${v.a}: ${v.texto.slice(0, 80)}`, { inc: v.inc }); } };
          box.querySelector('#nm').onclick = () => nuevo(); box.querySelector('#meth').onclick = () => nuevo('M (incidente mayor): \nE (localización exacta): \nT (tipo): \nH (peligros): \nA (accesos): \nN (número y tipo de víctimas): \nE (servicios presentes y necesarios): ');
          box.addEventListener('click', async e => { const id = e.target.dataset.ev; if (!id) return; const m = R.get('mensajes', id); const v = await ui.editForm('Valorar comunicación', [{ k: 'claridad', l: 'Claridad (0-5)', t: 'number' }, { k: 'oportunidad', l: 'Oportunidad (0-5)', t: 'number' }, { k: 'adecuacion', l: 'Adecuación operativa (0-5)', t: 'number' }, { k: 'com', l: 'Comentario', t: 'textarea' }], m.eval || {}); if (v) R.put('mensajes', Object.assign({}, m, { eval: v }), { noHist: true }); });
          draw(); return { draw };
        },
        can: box => ui.crud(box, { col: 'canales', title: 'Canal / grupo', fields: [{ k: 'nombre', l: 'Nombre del grupo', req: 1 }, { k: 'modo', l: 'Modo', t: 'select', o: ['TMO', 'DMO'] }, { k: 'uso', l: 'Uso', t: 'select', o: ['Mando', 'Táctico', 'Coordinación interinstitucional', 'Sanitario', 'Logística', 'Aéreo', 'Emergencia'] }, { k: 'inc', l: 'Emergencia', t: 'ref', col: 'incidentes', lab: i => i.num }, { k: 'organismos', l: 'Organismos en el grupo', t: 'tags' }, { k: 'obs', l: 'Observaciones', t: 'textarea' }], defaults: () => ({ modo: 'TMO' }), cols: [{ l: 'Grupo', k: 'nombre' }, { l: 'Modo', k: 'modo' }, { l: 'Uso', k: 'uso' }, { l: 'Emergencia', v: r => R.get('incidentes', r.inc)?.num || '—' }, { l: 'Organismos', v: r => (r.organismos || []).join(', ') }], empty: 'Sin plan de canales. Los nombres de grupos son del ejercicio; no reproducen la programación real de ninguna red.' }),
        ter: box => ui.crud(box, { col: 'terminales', title: 'Terminal', fields: [{ k: 'indicativo', l: 'Indicativo', req: 1 }, { k: 'tipo', l: 'Tipo', t: 'select', o: ['Portátil TETRA', 'Móvil TETRA (vehículo)', 'Satélite', 'Telefonía'] }, { k: 'veh', l: 'Vehículo', t: 'ref', col: 'vehiculos', lab: v => v.indicativo }, { k: 'persona', l: 'Asignado a', t: 'ref', col: 'personal' }, { k: 'grupos', l: 'Grupos programados', t: 'tags' }, { k: 'estado', l: 'Estado', t: 'select', o: ['Operativo', 'Sin batería', 'Averiado'] }], cols: [{ l: 'Indicativo', k: 'indicativo' }, { l: 'Tipo', k: 'tipo' }, { l: 'Vehículo', v: r => R.get('vehiculos', r.veh)?.indicativo || '—' }, { l: 'Grupos', v: r => (r.grupos || []).join(', ') }, { l: 'Estado', k: 'estado' }] })
      };
      const go = t => { el.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.t === t)); cur = T[t](el.querySelector('#cm')); };
      el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => go(b.dataset.t)); go('msg');
      return { refresh: () => cur?.draw?.() };
    }
  });

  /* ---------- BASE DE CONOCIMIENTO DE ORGANISMOS (consultable desde cualquier pantalla) ---------- */
  const ORGF = [
    { k: 'nombre', l: 'Nombre corto', req: 1 }, { k: 'nombreOf', l: 'Denominación oficial' }, { k: 'tipoOrg', l: 'Tipo', t: 'select', o: C.TIPOS_ORG },
    { k: 'dependencia', l: 'Dependencia administrativa', t: 'textarea', rows: 2 }, { k: 'naturaleza', l: 'Naturaleza jurídica', t: 'textarea', rows: 2 }, { k: 'ambito', l: 'Ámbito territorial' },
    { k: 'competencias', l: 'Competencia legal', t: 'textarea', rows: 2 }, { k: 'funciones', l: 'Funciones', t: 'textarea', rows: 2 }, { k: 'especialidades', l: 'Especialidades' },
    { k: 'capTecnica', l: 'Capacidad técnica (descripción)', t: 'textarea', rows: 2 }, { k: 'capDoc', l: 'Capacidades operativas que el motor considera documentadas', t: 'multi', o: () => Object.entries(C.CAPS) },
    { k: 'tiposInt', l: 'Tipos de intervenciones' }, { k: 'direccion', l: 'Responsabilidad de dirección', t: 'textarea', rows: 2 }, { k: 'apoyo', l: 'Apoyo operativo', t: 'textarea', rows: 2 },
    { k: 'disponibilidad', l: 'Disponibilidad' }, { k: 'rrhh', l: 'Recursos humanos (publicados)' }, { k: 'materiales', l: 'Recursos materiales (publicados)', t: 'textarea', rows: 2 },
    { k: 'activacion', l: 'Procedimiento de activación', t: 'textarea', rows: 2 }, { k: 'autoridades', l: 'Autoridades competentes' }, { k: 'depOperativa', l: 'Dependencia operativa' },
    { k: 'coordinacion', l: 'Coordinación con otros organismos', t: 'textarea', rows: 2 }, { k: 'limitaciones', l: 'Limitaciones', t: 'textarea', rows: 2 }, { k: 'normativa', l: 'Normativa aplicable', t: 'textarea', rows: 2 },
    { k: 'fuente', l: 'Fuente principal' }, { k: 'url', l: 'Enlace a la fuente' }, { k: 'fiab', l: 'Fiabilidad', t: 'select', o: Object.entries(R.FIAB).map(([k, x]) => [k, x.t]) },
    { k: 'hipotesis', l: 'Contiene hipótesis didácticas configuradas por el instructor (no documentadas)', t: 'bool' }
  ];
  R.org = {
    ficha: id => {
      const o = R.get('organismos', id); if (!o) return;
      const caps = o.capDoc || []; const pend = v => !v || /^Pendiente/.test(v);
      const row = (l, v, tipo) => `<dt>${esc(l)}</dt><dd>${pend(v) ? '<span class="tag t-pend">Pendiente de verificar</span>' : esc(v)}${tipo ? ` <small class="note">(${tipo})</small>` : ''}</dd>`;
      ui.modal({ title: o.nombreOf || o.nombre, wide: true, body: `${o.hipotesis ? '<p class="tag t-warn">Incluye hipótesis didácticas del instructor: no proceden de documentación oficial.</p>' : ''}<p>${U.fiab(o.fiab)}</p><dl class="dl">${row('Dependencia administrativa', o.dependencia)}${row('Naturaleza jurídica', o.naturaleza)}${row('Ámbito territorial', o.ambito)}${row('Competencia legal', o.competencias, 'qué le atribuye la norma')}${row('Funciones', o.funciones)}${row('Especialidades', o.especialidades)}${row('Capacidad técnica', o.capTecnica, 'qué puede hacer con sus medios')}<dt>Capacidades operativas documentadas</dt><dd>${caps.length ? caps.map(c => `<span class="tag t-ok">${esc(C.CAPS[c] || c)}</span>`).join(' ') : '<span class="tag t-pend">Sin capacidades documentadas en el simulador</span>'}</dd><dt>Fuera de lo documentado</dt><dd><small>${caps.length ? esc(Object.keys(C.CAPS).filter(c => !caps.includes(c)).map(c => C.CAPS[c]).join(', ')) : 'No se puede determinar sin documentación.'}</small></dd>${row('Responsabilidad de dirección', o.direccion)}${row('Apoyo operativo', o.apoyo)}${row('Disponibilidad', o.disponibilidad)}${row('Tipos de intervenciones', o.tiposInt)}${row('Recursos humanos', o.rrhh)}${row('Recursos materiales', o.materiales)}${row('Procedimiento de activación', o.activacion)}${row('Autoridades competentes', o.autoridades)}${row('Dependencia operativa', o.depOperativa)}${row('Coordinación con otros organismos', o.coordinacion)}${row('Limitaciones', o.limitaciones)}${row('Normativa aplicable', o.normativa)}<dt>Fuentes</dt><dd>${(o.fuentes || []).concat(o.url ? [{ t: o.fuente, u: o.url }] : []).filter((x, i, a) => x.u && a.findIndex(y => y.u === x.u) === i).map(f => /^https:\/\//.test(f.u) ? `<a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.t || f.u)}</a>` : esc(f.t)).join('<br>') || '—'}</dd></dl><p class="note">Las competencias pueden ser compartidas o concurrentes: el simulador no asigna una intervención en exclusiva a un organismo.</p>` });
    },
    lista: () => {
      const box = document.createElement('div');
      box.innerHTML = `<input class="q" placeholder="Buscar organismo…" style="width:100%"><div class="tb"></div>`;
      const draw = () => { const t = box.querySelector('.q').value.toLowerCase(); box.querySelector('.tb').innerHTML = ui.table(R.all('organismos').filter(o => !t || JSON.stringify(o).toLowerCase().includes(t)), [{ l: 'Organismo', h: o => `<b>${esc(o.nombreOf || o.nombre)}</b>` }, { l: 'Tipo', k: 'tipoOrg' }, { l: 'Capacidades documentadas', v: o => (o.capDoc || []).map(c => C.CAPS[c]).join(', ') || '—' }, { l: 'Fiabilidad', h: o => U.fiab(o.fiab) }], { acts: o => `<button class="sm pri" data-f="${o.id}">Ficha</button>`, empty: 'Sin organismos. El instructor puede cargar las referencias en Panel del instructor.' }); box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => R.org.ficha(b.dataset.f)); };
      box.querySelector('.q').oninput = draw; draw(); ui.modal({ title: 'Organismos y competencias', body: box, wide: true });
    },
    /* valida una petición de recurso contra las capacidades documentadas del organismo */
    valida: (o, recurso) => {
      if (!o) return { ok: null, texto: 'Organismo no identificado.' };
      const pedidas = Object.entries(C.CAPS).filter(([k, l]) => String(recurso || '').toLowerCase().includes(l.toLowerCase())).map(([k]) => k);
      const caps = o.capDoc || [];
      if (!caps.length) return { ok: null, texto: `${o.nombre}: no hay capacidades documentadas en el simulador para validar la petición. Decisión del instructor (hipótesis didáctica).` };
      if (!pedidas.length) return { ok: null, texto: `${o.nombre}: petición recibida; no se ha podido relacionar con una capacidad concreta. Requiere aclaración.` };
      const no = pedidas.filter(c => !caps.includes(c)), si = pedidas.filter(c => caps.includes(c));
      if (no.length && !si.length) return { ok: false, texto: `${o.nombre}: no consta que disponga de ${no.map(c => C.CAPS[c]).join(', ')}. Petición no compatible con sus capacidades documentadas; valore solicitarla a otro organismo.` };
      return { ok: true, texto: `${o.nombre}: aceptamos aportar ${si.map(c => C.CAPS[c]).join(', ')}${no.length ? '. No consta que dispongamos de ' + no.map(c => C.CAPS[c]).join(', ') : ''}. La disponibilidad real depende de la configuración del ejercicio.` };
    }
  };

  /* ---------- COORDINACIÓN INTERINSTITUCIONAL ---------- */
  R.register({
    id: 'coordinacion', n: 'Coordinación interinstitucional', grp: 'Operaciones', mount(el) {
      el.innerHTML = `<div class="tabs"><button class="on" data-t="org">Organismos</button><button data-t="sol">Solicitudes de apoyo</button></div><div id="co"></div>`;
      let cur; const T = {
        org: box => ui.crud(box, { col: 'organismos', title: 'Organismo', fields: ORGF, acts: () => '<button class="sm pri" data-a="ficha">Ficha</button> ', onAct: (a, r) => a === 'ficha' && R.org.ficha(r.id), cols: [{ l: 'Organismo', k: 'nombre' }, { l: 'Tipo', k: 'tipoOrg' }, { l: 'Competencias', v: r => (r.competencias || '').slice(0, 90) }, { l: 'Fiabilidad', h: r => U.fiab(r.fiab) }, { l: 'Fuente', h: r => r.url && /^https:\/\//.test(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc((r.fuente || 'Enlace').slice(0, 50))}</a>` : esc(r.fuente || '—') }] }),
        sol: box => ui.crud(box, { col: 'solicitudesApoyo', title: 'Solicitud de apoyo', fields: [{ k: 'inc', l: 'Emergencia', t: 'ref', col: 'incidentes', lab: i => i.num, req: 1 }, { k: 'a', l: 'Organismo solicitado', t: 'ref', col: 'organismos', req: 1 }, { k: 'recurso', l: 'Recurso / capacidad solicitada', t: 'select', o: Object.values(C.CAPS) }, { k: 'motivo', l: 'Motivo / justificación', t: 'textarea', req: 1 }, { k: 'estado', l: 'Estado', t: 'select', o: ['Solicitada', 'Aceptada', 'Denegada', 'En camino', 'Finalizada'] }], defaults: () => ({ estado: 'Solicitada' }), afterSave: (s, prev) => { E.decision(s.inc, 'solicitud_apoyo', { a: s.a }); if (!prev.id) { const r = R.org.valida(R.get('organismos', s.a), s.recurso); R.put('mensajes', { de: R.get('organismos', s.a)?.nombre || 'Organismo', a: 'Central', canal: 'Coordinación interinstitucional', prioridad: 'Normal', texto: r.texto, inc: s.inc, sim: R.clock.now(), entrante: true }, { noHist: true }); if (r.ok === false) R.put('solicitudesApoyo', Object.assign({}, s, { estado: 'Denegada', respuesta: r.texto }), { noHist: true }); ui.toast(r.texto, r.ok === false ? 'err' : 'ok'); } }, cols: [{ l: 'Emergencia', v: r => R.get('incidentes', r.inc)?.num }, { l: 'Organismo', v: r => R.get('organismos', r.a)?.nombre }, { l: 'Recurso', k: 'recurso' }, { l: 'Estado', k: 'estado' }, { l: 'Motivo', k: 'motivo' }] })
      };
      const go = t => { el.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.t === t)); cur = T[t](el.querySelector('#co')); };
      el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => go(b.dataset.t)); go('org');
      return { refresh: () => cur?.draw?.() };
    }
  });
})(window.R);

/* Al elegir la tipología en el formulario de aviso: proponer sus riesgos y su plan, y actualizar la lista de riesgos propios */
document.addEventListener('change', e => {
  if (e.target.id !== 'f_tipo') return; const C = R.cat, T = C.it(e.target.value), root = e.target.closest('.fgrid') || document;
  const rg = root.querySelector('#f_riesgos'), pl = root.querySelector('#f_plan');
  if (rg && !rg.value.trim() && T.riesgos?.length) rg.value = T.riesgos.join(', ');
  if (pl && !pl.value.trim() && T.plan && T.plan !== '—') pl.value = T.plan;
  const og = root.querySelector('select.sugsel[data-for="f_riesgos"] optgroup');
  if (og) { og.label = 'Propios de la tipología: ' + T.n; og.innerHTML = (T.riesgos || []).map(r => `<option value="${R.u.esc(r)}">${R.u.esc(r)}</option>`).join(''); }
});
