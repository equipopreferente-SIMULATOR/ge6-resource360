/* RESOURCE 360° — Recursos: Bases operativas, Gestión de flotas, Recursos humanos, Recursos materiales, Mantenimiento, Almacén y logística. */
'use strict';
(function (R) {
  const U = R.u, esc = U.esc, C = R.cat, ui = R.ui, E = R.eng;
  const fiabOpts = () => Object.entries(R.FIAB).map(([k, x]) => [k, x.t]);
  const tabs = (el, defs, first) => {
    el.innerHTML = `<div class="tabs">${Object.entries(defs).map(([k, d], i) => `<button data-t="${k}" class="${k === first ? 'on' : ''}">${esc(d.n)}</button>`).join('')}</div><div class="tabc"></div>`;
    let cur; const go = t => { el.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.t === t)); cur = defs[t].f(el.querySelector('.tabc')); };
    el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => go(b.dataset.t)); go(first);
    return { refresh: () => cur?.draw?.() };
  };

  /* ---------- BASES OPERATIVAS + editor geográfico ---------- */
  const baseFields = [
    { k: 'nombre', l: 'Nombre oficial o de ejercicio', req: 1 }, { k: 'organismo', l: 'Organismo responsable', req: 1 }, { k: 'tipoOrg', l: 'Tipo de organismo', t: 'select', o: C.TIPOS_ORG },
    { k: 'tipo', l: 'Tipo de instalación', t: 'select', o: ['Base operativa', 'Parque profesional', 'Parque de voluntarios', 'Parque municipal', 'Base sanitaria', 'Base aérea / helipuerto', 'Comisaría / cuartel', 'Centro de coordinación', 'Hospital', 'Puerto', 'Aeropuerto', 'Almacén', 'Sede', 'Base de ejercicio'] },
    { k: 'ubic', l: 'Ubicación (edificio y acceso de vehículos)', t: 'loc', full: 1 }, { k: 'isla', l: 'Isla', t: 'select', o: C.ISLAS }, { k: 'municipio', l: 'Municipio' }, { k: 'direccion', l: 'Dirección' },
    { k: 'ambito', l: 'Ámbito territorial' }, { k: 'competencias', l: 'Competencias', t: 'textarea' }, { k: 'capacidades', l: 'Capacidades operativas', t: 'textarea' }, { k: 'recursosPublicados', l: 'Recursos publicados', t: 'textarea' },
    { k: 'fuente', l: 'Fuente documental' }, { k: 'url', l: 'Enlace a la fuente' }, { k: 'fechaComp', l: 'Fecha de comprobación', t: 'date' }, { k: 'fiab', l: 'Nivel de fiabilidad', t: 'select', o: fiabOpts, req: 1 }, { k: 'obs', l: 'Observaciones', t: 'textarea' },
    { k: 'tiempos', l: '', t: 'hidden' }
  ].filter(f => f.t !== 'hidden');
  const historialBase = b => {
    const hs = R.find('historial', h => h.ref === b.id).sort((a, x) => x.fecha - a.fecha);
    const box = document.createElement('div');
    box.innerHTML = ui.table(hs, [{ l: 'Fecha', v: h => U.fmtT(h.fecha) }, { l: 'Usuario', k: 'usuario' }, { l: 'Motivo', k: 'motivo' }, { l: 'Ubicación anterior', h: h => ui.locTxt(h.antes?.ubic) }, { l: 'Ubicación nueva', h: h => ui.locTxt(h.despues?.ubic) }], { acts: h => U.hasLoc(h.antes?.ubic) ? `<button class="sm" data-r="${h.id}">Restaurar ubicación anterior</button>` : '', empty: 'Sin modificaciones registradas.' });
    box.onclick = async e => { const id = e.target.dataset.r; if (!id) return; const h = R.get('historial', id); if (await ui.confirm('¿Restaurar la ubicación anterior?')) { R.put('bases', Object.assign({}, R.get('bases', b.id), { ubic: h.antes.ubic }), { motivo: 'Restaurar ubicación anterior' }); ui.toast('Ubicación restaurada'); recalcular(b.id); } };
    ui.modal({ title: 'Historial · ' + b.nombre, body: box, wide: true });
  };
  /* tras mover una base: recalcula rutas activas que parten de ella e informa */
  const recalcular = async id => {
    const vs = R.find('vehiculos', v => v.base === id); const movs = R.find('movilizaciones', m => vs.some(v => v.id === m.veh) && ['Activado', 'Preparación'].includes(m.fase));
    for (const m of movs) { try { const v = R.get('vehiculos', m.veh); const p = await E.plan(v, m.destino, R.get('incidentes', m.inc)); R.put('movilizaciones', Object.assign({}, m, { path: p.path, viaje: p.viaje, dist: p.dist, tLlegadaPrev: m.tSalida + p.viaje })); } catch (e) { ui.toast('No se pudo recalcular una ruta: ' + e.message, 'err'); } }
    R.log('base', `Ubicación de base modificada: ${R.get('bases', id)?.nombre}. ${vs.length} vehículos afectados; ${movs.length} rutas recalculadas. Recalcula las coberturas en Cartografía.`);
  };
  R.register({
    id: 'bases', n: 'Bases operativas', grp: 'Recursos', mount(el) {
      el.innerHTML = `<div class="split"><div id="bl"></div><div><div id="bm" class="map sm"></div><p class="note">Arrastra un marcador para trasladar la base (se pedirá confirmación). Ubicaciones validadas por el instructor: ninguna actualización automática puede sobrescribirlas.</p></div></div>`;
      const map = R.map.create(el.querySelector('#bm'));
      const drawMap = () => map && map.set(R.all('bases').filter(b => U.hasLoc(b.ubic)).map(b => ({ id: b.id, lat: b.ubic.lat, lng: b.ubic.lng, kind: 'base', cls: (b.fiab === 'simulado' ? 'sim ' : '') + (b.ubic.validada ? 'val' : ''), glyph: 'B', label: b.nombre, info: `<b>${esc(b.nombre)}</b><br>${U.fiab(b.fiab)}${b.ubic.validada ? '<br><b style="color:#1e6b3a">✔ Ubicación validada</b>' : '<br><b style="color:#b26a00">Ubicación pendiente de confirmar</b>'}<div class="bar" style="margin-top:6px"><button class="sm pri" data-reub="${esc(b.id)}">Reubicar</button></div>`, drag: async p => { if (await ui.confirm(`¿Trasladar «${b.nombre}» a ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}?`)) { const w = R.map.where(p.lat, p.lng); R.put('bases', Object.assign({}, b, { ubic: Object.assign({}, b.ubic, { lat: p.lat, lng: p.lng, isla: w?.isla, municipio: w?.municipio, validada: false, fuente: 'Arrastre de marcador', fecha: Date.now() }) }), { motivo: 'Traslado por arrastre' }); recalcular(b.id); } else drawMap(); } })));
      const c = ui.crud(el.querySelector('#bl'), {
        col: 'bases', title: 'Base', newT: 'Crear nueva base', fields: baseFields, defaults: () => ({ fiab: 'simulado', fechaComp: U.today(), activa: true }),
        filters: () => `<select data-f="i"><option value="">Todas las islas</option>${C.ISLAS.map(i => `<option>${i}</option>`).join('')}</select><select data-f="f"><option value="">Toda procedencia</option>${fiabOpts().map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select>`,
        filter: (r, el) => { const i = el.querySelector('[data-f=i]').value, f = el.querySelector('[data-f=f]').value; return (!i || (r.ubic?.isla || r.isla) === i) && (!f || r.fiab === f); },
        beforeSave: o => { if (U.hasLoc(o.ubic)) { o.isla = o.ubic.isla || o.isla; o.municipio = o.ubic.municipio || o.municipio; if (o.ubic.direccion && (!o.direccion || o.direccion === 'Pendiente de verificar')) o.direccion = o.ubic.direccion; } },
        afterSave: (s, r) => { if (r.id && JSON.stringify(r.ubic) !== JSON.stringify(s.ubic)) recalcular(s.id); },
        cols: [{ l: 'Nombre', h: r => `<b>${esc(r.nombre)}</b>${r.activa === false ? ' <span class="tag t-pend">Desactivada</span>' : ''}<br><small>${esc(r.tipo || '')}</small>` }, { l: 'Organismo', k: 'organismo' }, { l: 'Isla', v: r => r.ubic?.isla || r.isla }, { l: 'Municipio', v: r => r.ubic?.municipio || r.municipio }, { l: 'Ubicación', h: r => ui.locTxt(r.ubic) }, { l: 'Procedencia', h: r => U.fiab(r.fiab) }, { l: 'Fuente', h: r => r.url && /^https:\/\//.test(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">Fuente</a>` : '—' }],
        acts: r => `<button class="sm" data-a="ubic">${U.hasLoc(r.ubic) ? 'Trasladar' : 'Ubicar'}</button> <button class="sm" data-a="val">${r.ubic?.validada ? 'Quitar validación' : 'Validar ubicación'}</button> <button class="sm" data-a="dup">Duplicar</button> <button class="sm" data-a="act">${r.activa === false ? 'Activar' : 'Desactivar'}</button> <button class="sm" data-a="his">Historial</button> `,
        onAct: async (a, r) => {
          if (a === 'ubic') { const u = await R.map.picker({ actual: r.ubic, titulo: 'Ubicación de ' + r.nombre, nombre: r.nombre, isla: r.isla }); if (u && R.session.role === 'instructor') Object.assign(u, { validada: true, prov: 'Fijada manualmente en el mapa', precision: 'validada por el instructor/a', validadaPor: R.session.user, validadaEn: new Date().toISOString() }); if (u) { R.put('bases', Object.assign({}, r, { ubic: u, isla: u.isla || r.isla, municipio: u.municipio || r.municipio }), { motivo: U.hasLoc(r.ubic) ? 'Traslado de base' : 'Ubicación inicial' }); recalcular(r.id); } }
          if (a === 'val') { if (!U.hasLoc(r.ubic)) return ui.toast('Primero ubica la base.', 'err'); R.put('bases', Object.assign({}, r, { ubic: Object.assign({}, r.ubic, { validada: !r.ubic.validada, validadaPor: R.session.user, validadaFecha: Date.now() }), fiab: !r.ubic.validada && r.fiab !== 'oficial' && r.fiab !== 'simulado' ? 'instructor' : r.fiab }), { motivo: r.ubic.validada ? 'Retirada de validación' : 'Validación de ubicación por el instructor' }); }
          if (a === 'dup') { const n = U.clone(r); delete n.id; n.nombre += ' (copia)'; n.origen = 'manual'; if (n.ubic) n.ubic.validada = false; R.put('bases', n, { motivo: 'Duplicado' }); }
          if (a === 'act') R.put('bases', Object.assign({}, r, { activa: r.activa === false }), { motivo: r.activa === false ? 'Activación' : 'Desactivación' });
          if (a === 'his') historialBase(r);
        }
      });
      drawMap(); return { refresh: () => { c.draw(); drawMap(); }, destroy: () => map && map.destroy() };
    }
  });

  /* ---------- GESTIÓN DE FLOTAS ---------- */
  const vehFields = [
    { k: 'indicativo', l: 'Identificador / indicativo', req: 1 }, { k: 'tipo', l: 'Tipo', t: 'select', o: C.VEH_TIPOS.map(t => [t.id, t.n]), req: 1 }, { k: 'base', l: 'Base', t: 'ref', col: 'bases', req: 1 },
    { k: 'organismo', l: 'Organismo' }, { k: 'marca', l: 'Marca y modelo (solo si está documentado)' }, { k: 'estado', l: 'Estado operativo', t: 'select', o: C.ESTADOS_VEH, req: 1 },
    { k: 'dotMin', l: 'Dotación mínima (vacío = la del tipo)', t: 'number' }, { k: 'dotacion', l: 'Personal asignado', t: 'multi', o: () => R.all('personal').map(p => [p.id, p.nombre + ' (' + p.categoria + ')']) },
    { k: 'combustible', l: 'Combustible (%)', t: 'number' }, { k: 'km', l: 'Kilometraje', t: 'number' }, { k: 'consumo100', l: 'Consumo (L/100 km)', t: 'number' },
    { k: 'longitud', l: 'Longitud (m)', t: 'number', step: 0.01 }, { k: 'anchura', l: 'Anchura (m)', t: 'number', step: 0.01 }, { k: 'altura', l: 'Altura (m)', t: 'number', step: 0.01 }, { k: 'peso', l: 'Peso (t)', t: 'number', step: 0.1 },
    { k: 'aguaCap', l: 'Capacidad de agua (L)', t: 'number' }, { k: 'espCap', l: 'Capacidad de espumógeno (L)', t: 'number' }, { k: 'autonomia', l: 'Autonomía (h o km)' },
    { k: 'limitaciones', l: 'Limitaciones', t: 'textarea' }, { k: 'fiab', l: 'Procedencia de los datos', t: 'select', o: fiabOpts, req: 1 }
  ];
  const fichaVeh = v => {
    const t = C.vt(v.tipo); const c = E.caps(v); const d = E.dotacion(v); const movs = R.find('movilizaciones', m => m.veh === v.id).sort((a, b) => b.tGestion - a.tGestion);
    ui.modal({ title: 'Ficha · ' + v.indicativo, wide: true, body: `<div class="incd"><div><dl class="dl"><dt>Tipo</dt><dd>${esc(t.n)} <small>(modelo representativo de categoría)</small></dd><dt>Base</dt><dd>${esc(R.get('bases', v.base)?.nombre || '—')}</dd><dt>Estado</dt><dd>${ui.statusTag(v.estado)}</dd><dt>Marca / modelo</dt><dd>${esc(v.marca || 'Pendiente de verificar')}</dd><dt>Dimensiones</dt><dd>${[v.longitud, v.anchura, v.altura].some(x => x) ? `${v.longitud || '?'} × ${v.anchura || '?'} × ${v.altura || '?'} m · ${v.peso || '?'} t` : 'Pendiente de verificar'}</dd><dt>Combustible</dt><dd>${v.combustible ?? '—'} %</dd><dt>Kilometraje</dt><dd>${U.num(v.km)} km</dd><dt>Capacidades efectivas</dt><dd>${esc(c.caps.map(x => C.CAPS[x]).join(', '))}${c.perdidas.length ? `<br><span class="err">Perdidas por equipos fuera de servicio o consumibles agotados: ${esc(c.perdidas.map(x => C.CAPS[x]).join(', '))}</span>` : ''}</dd><dt>Dotación</dt><dd>${d.per.map(p => esc(p.nombre)).join(', ') || '—'}${d.errs.length ? `<br><span class="err">${esc(d.errs.join(' '))}</span>` : '<br><span class="okc">Dotación conforme</span>'}</dd><dt>Consumibles a bordo</dt><dd>${Object.entries(v.carga || {}).map(([k, x]) => `${esc(k)}: ${U.num(x.act)}/${U.num(x.cap)}`).join(' · ') || '—'}</dd><dt>Averías</dt><dd>${(v.averias || []).map(a => `${U.fmtT(a.t)} ${esc(a.desc)}${a.critica ? ' (crítica)' : ''}${a.resuelta ? ' — resuelta' : ''}`).join('<br>') || '—'}</dd><dt>Procedencia</dt><dd>${U.fiab(v.fiab)}</dd></dl></div>
      <div><h4>Equipamiento transportado</h4>${ui.table(E.equiposDe(v), [{ l: 'Código', k: 'codigo' }, { l: 'Equipo', v: e => C.ce(e.catalogo)?.n }, { l: 'Estado', k: 'estado' }], { empty: 'Sin equipos asignados.' })}<h4>Historial de utilización</h4>${ui.table(movs, [{ l: 'Fecha', v: m => U.fmtT(m.tGestion) }, { l: 'Emergencia', v: m => R.get('incidentes', m.inc)?.num }, { l: 'Fase', k: 'fase' }, { l: 'Distancia', v: m => U.km(m.dist) }], { empty: 'Sin utilización.' })}</div></div>` });
  };
  R.register({
    id: 'flotas', n: 'Gestión de flotas', grp: 'Recursos', mount(el) {
      return tabs(el, {
        veh: {
          n: 'Vehículos', f: box => ui.crud(box, {
            col: 'vehiculos', title: 'Vehículo', fields: vehFields, defaults: () => ({ estado: 'Disponible', fiab: 'simulado', combustible: 100, km: 0 }),
            beforeSave: o => { const t = C.vt(o.tipo); o.mov = t.mov; o.carga = Object.assign({}, o.carga || {}); if (o.aguaCap) o.carga.agua = { cap: o.aguaCap, act: o.carga.agua?.act ?? o.aguaCap }; if (o.espCap) o.carga.espumogeno = { cap: o.espCap, act: o.carga.espumogeno?.act ?? o.espCap }; },
            filters: () => `<select data-f="e"><option value="">Todos los estados</option>${C.ESTADOS_VEH.map(s => `<option>${s}</option>`).join('')}</select>`, filter: (r, el) => { const e = el.querySelector('[data-f=e]').value; return !e || r.estado === e; },
            cols: [{ l: 'Indicativo', k: 'indicativo' }, { l: 'Tipo', v: r => C.vt(r.tipo).n }, { l: 'Base', v: r => R.get('bases', r.base)?.nombre }, { l: 'Estado', h: r => ui.statusTag(r.estado) }, { l: 'Dotación', h: r => { const d = E.dotacion(r); return d.ok ? '<span class="okc">Conforme</span>' : `<span class="err" title="${esc(d.errs.join(' '))}">Incompleta</span>`; } }, { l: 'Comb.', v: r => (r.combustible ?? '—') + ' %' }, { l: 'Procedencia', h: r => U.fiab(r.fiab) }],
            acts: r => `<button class="sm" data-a="ficha">Ficha</button> <button class="sm" data-a="tras">Trasladar</button> <button class="sm" data-a="prev">Posicionamiento preventivo</button> <button class="sm" data-a="rep">Repostar</button> <button class="sm" data-a="av">Registrar avería</button> `,
            onAct: async (a, r) => {
              if (a === 'ficha') fichaVeh(r);
              if (a === 'tras') { const v = await ui.editForm('Trasladar ' + r.indicativo + ' a otra base', [{ k: 'base', l: 'Nueva base', t: 'ref', col: 'bases', req: 1 }, { k: 'mot', l: 'Motivo', req: 1 }]); if (v) { R.put('vehiculos', Object.assign({}, r, { base: v.base, pos: null }), { motivo: 'Traslado entre bases: ' + v.mot }); R.log('flota', `${r.indicativo} trasladado a ${R.get('bases', v.base)?.nombre}: ${v.mot}`); } }
              if (a === 'prev') { const u = await R.map.picker({ titulo: 'Posicionamiento preventivo de ' + r.indicativo, nombre: r.indicativo }); if (u) { R.put('vehiculos', Object.assign({}, r, { pos: { lat: u.lat, lng: u.lng }, preventivo: u }), { motivo: 'Posicionamiento preventivo' }); R.put('puntos', { tipo: 'Ubicación preventiva', nombre: r.indicativo, ubic: u }); R.log('flota', `${r.indicativo} en posicionamiento preventivo (${u.municipio || ''})`); } }
              if (a === 'rep') { R.put('vehiculos', Object.assign({}, r, { combustible: 100, carga: Object.fromEntries(Object.entries(r.carga || {}).map(([k, x]) => [k, { cap: x.cap, act: x.cap }])) }), { motivo: 'Repostaje y reposición' }); R.put('gastos', { partida: 'Combustible', concepto: 'Repostaje ' + r.indicativo, importe: +(((100 - (r.combustible ?? 100)) / 100) * 200 * (R.cfg('tarifas', E.T_TAR).combustible)).toFixed(2), fiab: 'simulado', t: R.clock.now() }); R.log('flota', r.indicativo + ' repostado y repuesto'); }
              if (a === 'av') { const v = await ui.editForm('Avería · ' + r.indicativo, [{ k: 'desc', l: 'Descripción', req: 1 }, { k: 'critica', l: 'Avería crítica (inmoviliza)', t: 'bool' }]); if (v) { R.put('vehiculos', Object.assign({}, r, { averias: [...(r.averias || []), { t: R.clock.now(), desc: v.desc, critica: v.critica }], estado: v.critica ? 'Fuera de servicio' : r.estado }), { motivo: 'Avería' }); R.put('ordenes', { tipo: 'Correctivo', objeto: 'veh:' + r.id, desc: v.desc, estado: 'Abierta', tAbre: R.clock.now() }); R.log('flota', `Avería en ${r.indicativo}: ${v.desc}`); } }
            }
          })
        },
        cat: { n: 'Catálogo de tipos', f: box => { box.innerHTML = ui.table(C.VEH_TIPOS, [{ l: 'Código', k: 'id' }, { l: 'Tipo', k: 'n' }, { l: 'Grupo', k: 'g' }, { l: 'Movilidad', v: t => C.MOVILIDAD[t.mov].n }, { l: 'Dotación mín.', k: 'dot' }, { l: 'Cualificaciones exigidas', v: t => Object.entries(t.req).map(([q, n]) => q + ' ×' + n).join('; ') }, { l: 'Capacidades', v: t => t.caps.map(c => C.CAPS[c]).join(', ') }]) + '<p class="note">Dotaciones y cualificaciones son parámetros didácticos editables por vehículo; no reproducen la normativa interna de ningún servicio.</p>'; return {}; } }
      }, 'veh');
    }
  });

  /* ---------- RECURSOS HUMANOS ---------- */
  const perFields = [
    { k: 'nombre', l: 'Nombre (perfil ficticio)', req: 1, help: 'Usa perfiles ficticios salvo autorización para datos reales.' }, { k: 'idInt', l: 'Identificador' }, { k: 'organismo', l: 'Organismo' },
    { k: 'categoria', l: 'Categoría profesional', t: 'select', o: C.CATEG_PERSONAL, req: 1 }, { k: 'especialidad', l: 'Especialidad' }, { k: 'formacion', l: 'Formación', t: 'tags' },
    { k: 'habil', l: 'Habilitaciones', t: 'multi', o: C.HABIL }, { k: 'base', l: 'Base asignada', t: 'ref', col: 'bases' }, { k: 'turno', l: 'Turno', t: 'select', o: ['A', 'B', 'C', 'D', 'E', 'Mañana', 'Tarde', 'Noche', '24 h'] },
    { k: 'horario', l: 'Horario' }, { k: 'disp', l: 'Disponibilidad', t: 'select', o: C.DISPON, req: 1 }, { k: 'limitaciones', l: 'Limitaciones operativas', t: 'textarea' }
  ];
  R.register({
    id: 'rrhh', n: 'Recursos humanos', grp: 'Recursos', mount(el) {
      return tabs(el, {
        per: {
          n: 'Personal', f: box => ui.crud(box, {
            col: 'personal', title: 'Profesional', fields: perFields, defaults: () => ({ disp: 'Disponible' }),
            filters: () => `<select data-f="d"><option value="">Toda disponibilidad</option>${C.DISPON.map(s => `<option>${s}</option>`).join('')}</select>`, filter: (r, el) => { const d = el.querySelector('[data-f=d]').value; return !d || r.disp === d; },
            cols: [{ l: 'Nombre', k: 'nombre' }, { l: 'Categoría', k: 'categoria' }, { l: 'Base', v: r => R.get('bases', r.base)?.nombre }, { l: 'Turno', k: 'turno' }, { l: 'Disponibilidad', k: 'disp' }, { l: 'Horas en servicio', v: r => E.horasTrabajadas(r).toFixed(1) }, { l: 'Habilitaciones', v: r => (r.habil || []).join(', ') }],
            acts: r => `<button class="sm" data-a="tras">Trasladar</button> <button class="sm" data-a="rel">Relevo</button> `,
            onAct: async (a, r) => {
              if (a === 'tras') { const v = await ui.editForm('Trasladar a ' + r.nombre, [{ k: 'base', l: 'Nueva base', t: 'ref', col: 'bases', req: 1 }]); if (v) { R.put('personal', Object.assign({}, r, { base: v.base }), { motivo: 'Traslado entre bases' }); R.log('rrhh', `${r.nombre} trasladado a ${R.get('bases', v.base)?.nombre}`); } }
              if (a === 'rel') { R.put('personal', Object.assign({}, r, { disp: 'Descanso obligatorio', horasAcum: (r.horasAcum || 0) + E.horasTrabajadas(r), servicioDesde: null, incAct: null }), { motivo: 'Relevo' }); R.put('turnos', { persona: r.id, tipo: 'Relevo', inicio: R.clock.now() }); R.log('rrhh', `Relevo de ${r.nombre}`); }
            }
          })
        },
        cua: { n: 'Cuadrantes y ausencias', f: box => ui.crud(box, { col: 'turnos', title: 'Turno / ausencia', fields: [{ k: 'persona', l: 'Profesional', t: 'ref', col: 'personal', req: 1 }, { k: 'tipo', l: 'Tipo', t: 'select', o: ['Turno', 'Guardia', 'Vacaciones', 'Baja', 'Permiso', 'Relevo', 'Formación'], req: 1 }, { k: 'inicio', l: 'Inicio', t: 'datetime', req: 1 }, { k: 'fin', l: 'Fin', t: 'datetime' }, { k: 'obs', l: 'Observaciones' }], afterSave: t => { const p = R.get('personal', t.persona); const map = { Vacaciones: 'Vacaciones', Baja: 'Baja', Permiso: 'Permiso', Formación: 'Formación', Guardia: 'De guardia' }; if (p && map[t.tipo] && t.inicio <= R.clock.now() && (!t.fin || t.fin > R.clock.now())) R.put('personal', Object.assign({}, p, { disp: map[t.tipo] }), { motivo: 'Cuadrante: ' + t.tipo }); }, cols: [{ l: 'Profesional', v: r => R.get('personal', r.persona)?.nombre }, { l: 'Tipo', k: 'tipo' }, { l: 'Inicio', v: r => U.fmtT(r.inicio) }, { l: 'Fin', v: r => U.fmtT(r.fin) }, { l: 'Obs.', k: 'obs' }] }) },
        cob: { n: 'Cobertura de bases', f: box => { const draw = () => { box.innerHTML = ui.table(R.all('bases').filter(b => R.find('vehiculos', v => v.base === b.id).length), [{ l: 'Base', k: 'nombre' }, { l: 'Personal disponible', v: b => R.find('personal', p => p.base === b.id && ['Disponible', 'De guardia'].includes(p.disp)).length }, { l: 'En intervención', v: b => R.find('personal', p => p.base === b.id && p.disp === 'En intervención').length }, { l: 'Vehículos disponibles', v: b => R.find('vehiculos', v => v.base === b.id && v.estado === 'Disponible').length }, { l: 'Vehículos con dotación conforme', h: b => { const vs = R.find('vehiculos', v => v.base === b.id && v.estado === 'Disponible'); const ok = vs.filter(v => E.dotacion(v).ok).length; return `<span class="${ok ? 'okc' : 'err'}">${ok}/${vs.length}</span>`; } }], { empty: 'Sin bases con vehículos.' }) + (E.huecos().length ? `<p class="err">${esc(E.huecos().join(' · '))}</p>` : ''); }; draw(); return { draw }; } }
      }, 'per');
    }
  });

  /* ---------- RECURSOS MATERIALES: catálogo, equipos y comprobación con defectos ---------- */
  const inspeccionar = e => {
    const cat = C.ce(e.catalogo); if (!cat) return;
    const exam = R.cfg('modoExamen', false);
    const body = `<p>${esc(cat.n)} · ${esc(e.codigo)} · ${R.session.role === 'instructor' ? 'estado real oculto: <b>' + esc(E.verdad(e)) + '</b>' : 'Inspecciona cada punto y anota los defectos observados.'}</p>
      ${ui.table(cat.ck.map((c, i) => Object.assign({ id: i }, c)), [{ l: 'Categoría', k: 'cat' }, { l: 'Comprobación', h: c => esc(c.t) + (c.crit ? ' <small class="err">(crítico)</small>' : '') }, { l: 'Observación del alumno', h: c => `<select data-i="${c.id}"><option value="">Sin comprobar</option><option value="ok">Correcto</option><option value="def">Defecto</option></select> <input data-n="${c.id}" placeholder="describe el defecto">` }, { l: 'Hallazgo', h: c => `<button class="sm ghost" data-rev="${c.id}" type="button">Examinar</button><span data-o="${c.id}"></span>` }])}
      <label>Decisión *</label><select id="dec"><option value="">—</option><option>Operativo</option><option>Requiere mantenimiento</option><option>Retirar del servicio</option></select><label>Justificación *</label><textarea id="jus"></textarea>`;
    ui.modal({
      title: 'Comprobación operativa · ' + cat.n, wide: true, body, onOpen: m => m.querySelectorAll('[data-rev]').forEach(b => b.onclick = () => { const i = b.dataset.rev; m.querySelector(`[data-o="${i}"]`).textContent = e.oculto?.[i] ? ' ⚠ ' + e.oculto[i] : ' Sin anomalías visibles'; b.disabled = true; }),
      actions: [{ t: 'Cancelar', v: null }, {
        t: 'Registrar inspección', k: 'pri', v: m => {
          const marks = cat.ck.map((c, i) => ({ i, v: m.querySelector(`[data-i="${i}"]`).value, nota: m.querySelector(`[data-n="${i}"]`).value }));
          const dec = m.querySelector('#dec').value, jus = m.querySelector('#jus').value, verdad = E.verdad(e);
          const aciertos = marks.filter(k => (k.v === 'def') === !!e.oculto?.[k.i] && k.v).length, sinComprobar = marks.filter(k => !k.v).length;
          const correcta = dec === verdad; const grave = !correcta && dec === 'Operativo' && verdad === 'Retirar del servicio';
          R.put('inspecciones', { equipo: e.id, t: R.clock.now(), marks, dec, jus, verdad, correcta, grave, aciertos, sinComprobar, usuario: R.session.user });
          const est = dec === 'Operativo' ? 'Operativo' : dec === 'Requiere mantenimiento' ? 'En mantenimiento' : 'Fuera de servicio';
          R.put('equipos', Object.assign({}, e, { estado: est, ultInsp: U.today() }), { motivo: 'Inspección: ' + dec });
          if (est !== 'Operativo') R.put('ordenes', { tipo: 'Correctivo', objeto: 'eq:' + e.id, desc: marks.filter(k => k.v === 'def').map(k => cat.ck[k.i].t + ': ' + k.nota).join('; ') || jus, estado: 'Abierta', tAbre: R.clock.now() });
          R.log('mantenimiento', `Inspección de ${e.codigo}: ${dec}${exam ? '' : correcta ? ' (decisión coherente con el estado real)' : ' (decisión NO coherente con el estado real)'}`);
          if (!exam) ui.toast(correcta ? 'Decisión correcta.' : `Decisión incorrecta: el estado real era «${verdad}».`, correcta ? 'ok' : 'err');
          return true;
        }, check: m => { if (!m.querySelector('#dec').value || !m.querySelector('#jus').value.trim()) { ui.toast('Indica la decisión y justifícala.', 'err'); return false; } if (m.querySelectorAll('select[data-i]').length && [...m.querySelectorAll('select[data-i]')].every(s => s.value === 'ok') && m.querySelector('#dec').value === 'Operativo' && false) return false; return true; }
      }]
    });
  };
  R.register({
    id: 'materiales', n: 'Recursos materiales', grp: 'Recursos', mount(el) {
      return tabs(el, {
        eq: {
          n: 'Equipos (inventario)', f: box => ui.crud(box, {
            col: 'equipos', title: 'Equipo', fields: [{ k: 'codigo', l: 'Código', req: 1 }, { k: 'catalogo', l: 'Tipo (catálogo)', t: 'select', o: () => [...C.CATALOGO, ...R.all('catalogo')].map(c => [c.id, c.fam + ' · ' + c.n]), req: 1 }, { k: 'vehiculo', l: 'Vehículo', t: 'ref', col: 'vehiculos', lab: v => v.indicativo }, { k: 'base', l: 'Base / almacén', t: 'ref', col: 'bases' }, { k: 'estado', l: 'Estado', t: 'select', o: ['Operativo', 'En mantenimiento', 'Fuera de servicio', 'Baja'], req: 1 }, { k: 'caducidad', l: 'Caducidad', t: 'date' }, { k: 'calibracion', l: 'Próxima calibración', t: 'date' }, { k: 'proxRevision', l: 'Próxima revisión periódica', t: 'date' }, { k: 'fabricante', l: 'Fabricante y modelo (documentado)' }, { k: 'manual', l: 'Enlace al manual del fabricante' }],
            defaults: () => ({ estado: 'Operativo' }), cols: [{ l: 'Código', k: 'codigo' }, { l: 'Equipo', v: r => C.ce(r.catalogo)?.n }, { l: 'Asignado a', v: r => R.get('vehiculos', r.vehiculo)?.indicativo || R.get('bases', r.base)?.nombre || '—' }, { l: 'Estado', k: 'estado' }, { l: 'Caducidad', k: 'caducidad' }, { l: 'Próx. revisión', k: 'proxRevision' }, { l: 'Última inspección', k: 'ultInsp' }],
            acts: r => `<button class="sm pri" data-a="insp">Comprobar</button> ${R.session.role === 'instructor' ? '<button class="sm" data-a="def">Introducir defecto</button> ' : ''}`, onAct: (a, r) => { if (a === 'insp') inspeccionar(r); if (a === 'def') { E.defecto(r); ui.toast('Defecto oculto introducido.'); } }
          })
        },
        cat: {
          n: 'Catálogo técnico', f: box => {
            const all = () => [...C.CATALOGO.map(c => Object.assign({ base: true }, c)), ...R.all('catalogo')];
            const draw = () => { if (R.cfg('modoExamen', false) && !R.cfg('examen', {}).fichas) { box.innerHTML = '<p class="empty">Consulta del catálogo desactivada por el instructor (modo examen).</p>'; return; } box.innerHTML = `<div class="bar"><select id="fam"><option value="">Todas las familias</option>${C.FAMILIAS.map(f => `<option>${f}</option>`).join('')}</select><button id="ncat">Añadir equipo al catálogo</button></div><div class="cards">${all().filter(c => !box.querySelector?.('#fam')?.value || c.fam === box.querySelector('#fam').value).map(c => `<details class="card"><summary><b>${esc(c.n)}</b><br><small>${esc(c.fam)}</small></summary><dl class="dl"><dt>Función</dt><dd>${esc(c.fn)}</dd><dt>Aplicaciones</dt><dd>${esc(c.ap)}</dd><dt>Principio de funcionamiento</dt><dd>${esc(c.pr)}</dd><dt>Componentes</dt><dd>${esc(c.comp)}</dd><dt>Características técnicas</dt><dd>Pendiente de verificar: consultar ficha técnica del fabricante.</dd><dt>Limitaciones</dt><dd>${esc(c.lim)}</dd><dt>Riesgos</dt><dd>${esc(c.ries)}</dd><dt>EPI necesarios</dt><dd>${esc(c.epi)}</dd><dt>Compatibilidades</dt><dd>${esc(c.compat)}</dd><dt>Mantenimiento</dt><dd>${esc(c.mant)}</dd><dt>Almacenamiento</dt><dd>${esc(c.alm)}</dd><dt>Inspecciones</dt><dd>${esc(c.insp)}</dd><dt>Normativa</dt><dd>${esc(c.norma)}</dd><dt>Manual del fabricante</dt><dd>No incorporado (añádelo al dar de alta un equipo concreto).</dd><dt>Fotografía</dt><dd>No incluida: sin imagen con licencia verificada.</dd><dt>Checklist (${c.ck.length} puntos)</dt><dd>${c.ck.map(k => `[${esc(k.cat)}] ${esc(k.t)}${k.crit ? ' — crítico' : ''}`).join('<br>')}</dd></dl></details>`).join('')}</div>`; box.querySelector('#fam').onchange = draw; box.querySelector('#ncat').onclick = async () => { const v = await ui.editForm('Nuevo equipo de catálogo', [{ k: 'n', l: 'Denominación', req: 1 }, { k: 'fam', l: 'Familia', t: 'select', o: C.FAMILIAS, req: 1 }, { k: 'fn', l: 'Función', t: 'textarea' }, { k: 'ap', l: 'Aplicaciones' }, { k: 'pr', l: 'Principio de funcionamiento', t: 'textarea' }, { k: 'comp', l: 'Componentes' }, { k: 'lim', l: 'Limitaciones', t: 'textarea' }, { k: 'ries', l: 'Riesgos' }, { k: 'epi', l: 'EPI' }, { k: 'compat', l: 'Compatibilidades' }, { k: 'mant', l: 'Mantenimiento' }, { k: 'alm', l: 'Almacenamiento' }, { k: 'insp', l: 'Inspecciones' }, { k: 'norma', l: 'Normativa' }, { k: 'ckTxt', l: 'Checklist: una línea por punto «Categoría | comprobación | crítico(s/n) | defecto1; defecto2»', t: 'textarea', rows: 6 }]); if (v) { v.ck = (v.ckTxt || '').split('\n').filter(Boolean).map(l => { const [cat, t, cr, d] = l.split('|').map(s => (s || '').trim()); return { cat, t, crit: /^s/i.test(cr), defs: (d || 'Defecto').split(';').map(s => s.trim()) }; }); R.put('catalogo', v); } }; };
            draw(); return { draw };
          }
        },
        ins: { n: 'Inspecciones realizadas', f: box => { const draw = () => box.innerHTML = ui.table(R.all('inspecciones').sort((a, b) => b.t - a.t), [{ l: 'Fecha', v: r => U.fmtT(r.t) }, { l: 'Equipo', v: r => R.get('equipos', r.equipo)?.codigo }, { l: 'Usuario', k: 'usuario' }, { l: 'Decisión', k: 'dec' }, ...(R.session.role === 'instructor' ? [{ l: 'Estado real', k: 'verdad' }, { l: 'Resultado', h: r => r.correcta ? '<span class="okc">Correcta</span>' : `<span class="err">${r.grave ? 'Error crítico' : 'Incorrecta'}</span>` }] : []), { l: 'Puntos sin comprobar', k: 'sinComprobar' }, { l: 'Justificación', k: 'jus' }], { empty: 'Sin inspecciones.' }); draw(); return { draw }; } }
      }, 'eq');
    }
  });

  /* ---------- MANTENIMIENTO DE EQUIPOS ---------- */
  R.register({
    id: 'mantenimiento', n: 'Mantenimiento de equipos', grp: 'Recursos', mount(el) {
      return tabs(el, {
        ot: {
          n: 'Órdenes de trabajo', f: box => ui.crud(box, {
            col: 'ordenes', title: 'Orden de trabajo', fields: [{ k: 'tipo', l: 'Tipo', t: 'select', o: ['Preventivo', 'Correctivo', 'Calibración', 'Inspección periódica', 'Reposición'], req: 1 }, { k: 'objeto', l: 'Objeto', t: 'select', o: () => [...R.all('equipos').map(e => ['eq:' + e.id, 'Equipo ' + e.codigo]), ...R.all('vehiculos').map(v => ['veh:' + v.id, 'Vehículo ' + v.indicativo])], req: 1 }, { k: 'desc', l: 'Descripción', t: 'textarea', req: 1 }, { k: 'estado', l: 'Estado', t: 'select', o: ['Abierta', 'En curso', 'Cerrada'] }, { k: 'horas', l: 'Horas de trabajo', t: 'number' }, { k: 'coste', l: 'Coste mano de obra (€)', t: 'number' }, { k: 'repuestos', l: 'Repuestos (artículo:cantidad, separados por comas)' }, { k: 'resultado', l: 'Resultado', t: 'select', o: ['', 'Operativo', 'Fuera de servicio', 'Baja'] }],
            defaults: () => ({ estado: 'Abierta' }),
            beforeSave: (o, prev) => { if (o.estado === 'Cerrada' && prev.estado !== 'Cerrada') { if (!o.resultado) { ui.toast('Indica el resultado para cerrar la orden.', 'err'); return false; } o.tCierre = R.clock.now(); const [k, id] = o.objeto.split(':'); if (k === 'eq') { const e = R.get('equipos', id); if (e) R.put('equipos', Object.assign({}, e, { estado: o.resultado, oculto: o.resultado === 'Operativo' ? null : e.oculto }), { motivo: 'Cierre de OT' }); } else { const v = R.get('vehiculos', id); if (v) R.put('vehiculos', Object.assign({}, v, { estado: o.resultado === 'Operativo' ? 'Disponible' : 'Fuera de servicio', averias: (v.averias || []).map(a => Object.assign(a, { resuelta: o.resultado === 'Operativo' })) }), { motivo: 'Cierre de OT' }); } (o.repuestos || '').split(',').filter(Boolean).forEach(s => { const [n, q] = s.split(':').map(x => x.trim()); const a = R.all('articulos').find(a => a.nombre === n || a.codigo === n); if (a) R.mods.almacen.mover({ tipo: 'Salida', art: a.id, cant: Number(q) || 1, motivo: 'Repuesto OT' }); }); R.put('gastos', { partida: 'Mantenimiento', concepto: 'OT ' + o.tipo + ' · ' + o.desc.slice(0, 40), importe: Number(o.coste) || 0, fiab: 'simulado', t: R.clock.now() }); } },
            cols: [{ l: 'Tipo', k: 'tipo' }, { l: 'Objeto', v: r => { const [k, id] = (r.objeto || ':').split(':'); return k === 'eq' ? 'Equipo ' + (R.get('equipos', id)?.codigo || '') : 'Vehículo ' + (R.get('vehiculos', id)?.indicativo || ''); } }, { l: 'Descripción', k: 'desc' }, { l: 'Estado', k: 'estado' }, { l: 'Apertura', v: r => U.fmtT(r.tAbre || r._creado) }, { l: 'Coste', v: r => U.eur(r.coste) }],
            tools: '<button class="pdfot">Informe PDF</button>'
          })
        },
        cal: { n: 'Calendario y caducidades', f: box => { const draw = () => { const now = R.clock.now(); const rows = R.all('equipos').flatMap(e => [['Caducidad', e.caducidad], ['Calibración', e.calibracion], ['Revisión', e.proxRevision]].filter(x => x[1]).map(([t, d]) => ({ id: e.id + t, e, t, d, venc: U.dateMs(d) < now }))).sort((a, b) => a.d.localeCompare(b.d)); box.innerHTML = ui.table(rows, [{ l: 'Fecha', k: 'd' }, { l: 'Tipo', k: 't' }, { l: 'Equipo', v: r => r.e.codigo + ' · ' + (C.ce(r.e.catalogo)?.n || '') }, { l: 'Situación', h: r => r.venc ? '<span class="err">Vencida</span>' : '<span class="okc">En plazo</span>' }], { empty: 'Sin fechas registradas.' }); }; draw(); return { draw }; } },
        hist: { n: 'Historial de averías', f: box => { const draw = () => box.innerHTML = ui.table(R.all('vehiculos').flatMap(v => (v.averias || []).map((a, i) => ({ id: v.id + i, v, a }))), [{ l: 'Fecha', v: r => U.fmtT(r.a.t) }, { l: 'Vehículo', v: r => r.v.indicativo }, { l: 'Avería', v: r => r.a.desc }, { l: 'Crítica', v: r => r.a.critica ? 'Sí' : 'No' }, { l: 'Resuelta', v: r => r.a.resuelta ? 'Sí' : 'No' }], { empty: 'Sin averías.' }); draw(); return { draw }; } }
      }, 'ot');
    }
  });

  /* ---------- ALMACÉN Y LOGÍSTICA ---------- */
  const mover = ({ tipo, art, alm, almD, cant, motivo, inc }) => {
    const sk = (a, al) => R.all('stock').find(s => s.art === a && s.alm === al);
    const al = alm || R.all('almacenes')[0]?.id; if (!al) { ui.toast('Crea primero un almacén.', 'err'); return false; }
    const s = sk(art, al) || { art, alm: al, cant: 0, min: 0 };
    const sign = ['Entrada', 'Recepción', 'Devolución'].includes(tipo) ? 1 : -1;
    if (sign < 0 && s.cant < cant) { ui.toast('Existencias insuficientes en ' + R.get('almacenes', al)?.nombre, 'err'); return false; }
    R.put('stock', Object.assign({}, s, { cant: s.cant + sign * cant }), { noHist: true });
    if (tipo === 'Transferencia' && almD) { const d = sk(art, almD) || { art, alm: almD, cant: 0, min: 0 }; R.put('stock', Object.assign({}, d, { cant: d.cant + cant }), { noHist: true }); }
    const a = R.get('articulos', art);
    R.put('movimientos', { tipo, art, alm: al, almD, cant, motivo, inc, sim: R.clock.now(), usuario: R.session.user });
    if (sign < 0 && tipo !== 'Transferencia' && a?.coste) R.put('gastos', { inc, partida: 'Material', concepto: `${tipo}: ${cant} ${a.unidad || 'ud'} ${a.nombre}`, importe: +(cant * a.coste).toFixed(2), fiab: 'simulado', t: R.clock.now() });
    R.log('almacen', `${tipo}: ${cant} ${a?.unidad || 'ud'} de ${a?.nombre}${almD ? ' → ' + R.get('almacenes', almD)?.nombre : ''}`, { inc });
    return true;
  };
  const docPDF = (titulo, rows, cols) => ui.pdf(titulo.replace(/\W+/g, '_') + '.pdf', titulo, [{ rows: [cols.map(c => c.l), ...rows.map(r => cols.map(c => typeof c.v === 'function' ? c.v(r) : r[c.k]))] }]);
  R.register({
    id: 'almacen', n: 'Almacén y logística', grp: 'Recursos', mover, mount(el) {
      return tabs(el, {
        st: { n: 'Existencias', f: box => { const draw = () => { const rows = R.all('stock'); const cols = [{ l: 'Almacén', v: s => R.get('almacenes', s.alm)?.nombre }, { l: 'Artículo', v: s => R.get('articulos', s.art)?.nombre }, { l: 'Categoría', v: s => R.get('articulos', s.art)?.categoria }, { l: 'Cantidad', v: s => U.num(s.cant, 1) + ' ' + (R.get('articulos', s.art)?.unidad || '') }, { l: 'Mínimo', k: 'min' }]; box.innerHTML = `<div class="bar"><button class="pri" id="mv">Registrar movimiento</button><button id="inv">Inventario PDF</button><button id="minS">Fijar mínimo</button></div>` + ui.table(rows.map(s => Object.assign({}, s)), [...cols.slice(0, 4), { l: 'Mínimo', h: s => s.cant <= (s.min || 0) ? `<span class="err">${s.min} — bajo mínimo</span>` : esc(s.min) }], { empty: 'Sin existencias.' }); box.querySelector('#mv').onclick = async () => { const v = await ui.editForm('Movimiento de material', [{ k: 'tipo', l: 'Tipo', t: 'select', o: ['Entrada', 'Salida', 'Consumo', 'Transferencia', 'Recepción', 'Devolución', 'Ajuste negativo'], req: 1 }, { k: 'art', l: 'Artículo', t: 'ref', col: 'articulos', req: 1 }, { k: 'alm', l: 'Almacén', t: 'ref', col: 'almacenes', req: 1 }, { k: 'almD', l: 'Destino (transferencia)', t: 'ref', col: 'almacenes' }, { k: 'cant', l: 'Cantidad', t: 'number', req: 1 }, { k: 'inc', l: 'Emergencia', t: 'ref', col: 'incidentes', lab: i => i.num }, { k: 'motivo', l: 'Motivo' }]); if (v) mover(v); }; box.querySelector('#inv').onclick = () => docPDF('Inventario de almacén', rows, cols); box.querySelector('#minS').onclick = async () => { const v = await ui.editForm('Nivel mínimo', [{ k: 's', l: 'Existencia', t: 'select', o: () => rows.map(s => [s.id, R.get('almacenes', s.alm)?.nombre + ' · ' + R.get('articulos', s.art)?.nombre]), req: 1 }, { k: 'min', l: 'Mínimo', t: 'number', req: 1 }]); if (v) R.put('stock', Object.assign({}, R.get('stock', v.s), { min: v.min })); }; }; draw(); return { draw }; } },
        mov: { n: 'Movimientos', f: box => { const draw = () => { const rows = R.all('movimientos').sort((a, b) => b.sim - a.sim); const cols = [{ l: 'Fecha', v: m => U.fmtT(m.sim) }, { l: 'Tipo', k: 'tipo' }, { l: 'Artículo', v: m => R.get('articulos', m.art)?.nombre }, { l: 'Cantidad', k: 'cant' }, { l: 'Almacén', v: m => R.get('almacenes', m.alm)?.nombre }, { l: 'Destino', v: m => R.get('almacenes', m.almD)?.nombre || '' }, { l: 'Motivo', k: 'motivo' }]; box.innerHTML = '<div class="bar"><button id="alb">Albarán del último movimiento (PDF)</button><button id="pc">Parte de consumo (PDF)</button><button id="csv">CSV</button></div>' + ui.table(rows, cols, { empty: 'Sin movimientos.' }); box.querySelector('#alb').onclick = () => rows[0] && docPDF('Albarán ' + U.fmtT(rows[0].sim), [rows[0]], cols); box.querySelector('#pc').onclick = () => docPDF('Parte de consumo', rows.filter(r => r.tipo === 'Consumo'), cols); box.querySelector('#csv').onclick = () => R.download('movimientos.csv', ui.csv(rows, cols), 'text/csv'); }; draw(); return { draw }; } },
        art: { n: 'Artículos', f: box => ui.crud(box, { col: 'articulos', title: 'Artículo', fields: [{ k: 'codigo', l: 'Código' }, { k: 'nombre', l: 'Nombre', req: 1 }, { k: 'categoria', l: 'Categoría', t: 'select', o: ['Material consumible', 'Equipo reutilizable', 'Combustible', 'Agua', 'Espumógeno', 'Botellas de aire', 'Material sanitario', 'Alimentación', 'Hidratación', 'Baterías', 'Repuestos', 'Señalización', 'Equipos de protección', 'Alojamiento', 'Generadores', 'Iluminación'], req: 1 }, { k: 'unidad', l: 'Unidad' }, { k: 'coste', l: 'Coste unitario de ejercicio (€)', t: 'number', step: 0.01 }, { k: 'prov', l: 'Proveedor', t: 'ref', col: 'proveedores' }], cols: [{ l: 'Código', k: 'codigo' }, { l: 'Artículo', k: 'nombre' }, { l: 'Categoría', k: 'categoria' }, { l: 'Unidad', k: 'unidad' }, { l: 'Coste (ejercicio)', v: r => U.eur(r.coste) }] }) },
        alm: { n: 'Almacenes y puntos', f: box => ui.crud(box, { col: 'almacenes', title: 'Almacén / punto de abastecimiento', fields: [{ k: 'nombre', l: 'Nombre', req: 1 }, { k: 'tipo', l: 'Tipo', t: 'select', o: ['Almacén central', 'Almacén insular', 'Base operativa', 'Vehículo', 'Punto de abastecimiento desplegado'], req: 1 }, { k: 'ubic', l: 'Ubicación', t: 'loc' }, { k: 'base', l: 'Base asociada', t: 'ref', col: 'bases' }], cols: [{ l: 'Nombre', k: 'nombre' }, { l: 'Tipo', k: 'tipo' }, { l: 'Ubicación', h: r => ui.locTxt(r.ubic) }] }) },
        sol: { n: 'Solicitudes de material', f: box => ui.crud(box, { col: 'solicitudesMat', title: 'Solicitud de material', fields: [{ k: 'veh', l: 'Recurso solicitante', t: 'ref', col: 'vehiculos', lab: v => v.indicativo }, { k: 'inc', l: 'Emergencia', t: 'ref', col: 'incidentes', lab: i => i.num }, { k: 'art', l: 'Material' }, { k: 'cantidad', l: 'Cantidad', t: 'number' }, { k: 'estado', l: 'Estado', t: 'select', o: ['Pendiente', 'En preparación', 'En ruta', 'Entregada', 'Denegada'] }], defaults: () => ({ estado: 'Pendiente' }), beforeSave: (o, p) => { if (o.estado === 'Entregada' && p.estado !== 'Entregada' && o.veh) { const v = R.get('vehiculos', o.veh); if (v?.carga?.[o.art]) { const c = U.clone(v.carga); c[o.art].act = Math.min(c[o.art].cap, c[o.art].act + (Number(o.cantidad) || c[o.art].cap)); R.put('vehiculos', Object.assign({}, v, { carga: c }), { motivo: 'Abastecimiento' }); R.log('almacen', `Abastecimiento entregado a ${v.indicativo}: ${o.art}`, { inc: o.inc }); } } }, cols: [{ l: 'Recurso', v: r => R.get('vehiculos', r.veh)?.indicativo }, { l: 'Emergencia', v: r => R.get('incidentes', r.inc)?.num }, { l: 'Material', k: 'art' }, { l: 'Cantidad', k: 'cantidad' }, { l: 'Estado', k: 'estado' }, { l: 'Origen', k: 'origen' }] }) },
        ped: { n: 'Pedidos y proveedores', f: box => { box.innerHTML = '<h4>Proveedores (de ejercicio)</h4><div id="pv"></div><h4>Pedidos</h4><div id="pd"></div>'; const a = ui.crud(box.querySelector('#pv'), { col: 'proveedores', title: 'Proveedor', fields: [{ k: 'nombre', l: 'Nombre', req: 1 }, { k: 'tipo', l: 'Suministro' }, { k: 'plazo', l: 'Plazo de entrega (h)', t: 'number' }, { k: 'fiab', l: 'Procedencia', t: 'select', o: fiabOpts }], defaults: () => ({ fiab: 'simulado' }), cols: [{ l: 'Proveedor', k: 'nombre' }, { l: 'Suministro', k: 'tipo' }, { l: 'Plazo', v: r => r.plazo + ' h' }, { l: 'Procedencia', h: r => U.fiab(r.fiab) }] }); const b = ui.crud(box.querySelector('#pd'), { col: 'pedidos', title: 'Pedido', fields: [{ k: 'prov', l: 'Proveedor', t: 'ref', col: 'proveedores', req: 1 }, { k: 'art', l: 'Artículo', t: 'ref', col: 'articulos', req: 1 }, { k: 'cant', l: 'Cantidad', t: 'number', req: 1 }, { k: 'alm', l: 'Almacén de destino', t: 'ref', col: 'almacenes', req: 1 }, { k: 'estado', l: 'Estado', t: 'select', o: ['Solicitado', 'Recibido', 'Devuelto'] }], defaults: () => ({ estado: 'Solicitado' }), beforeSave: (o, p) => { if (o.estado === 'Recibido' && p.estado !== 'Recibido') mover({ tipo: 'Recepción', art: o.art, alm: o.alm, cant: o.cant, motivo: 'Recepción de pedido' }); }, cols: [{ l: 'Proveedor', v: r => R.get('proveedores', r.prov)?.nombre }, { l: 'Artículo', v: r => R.get('articulos', r.art)?.nombre }, { l: 'Cantidad', k: 'cant' }, { l: 'Estado', k: 'estado' }] }); return { draw: () => { a.draw(); b.draw(); } }; } }
      }, 'st');
    }
  });
})(window.R);
