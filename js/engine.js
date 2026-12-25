/* RESOURCE 360° — Motor de simulación: fases temporales de la movilización, desplazamiento por la ruta calculada,
   comprobaciones de dotación y cualificación, capacidad efectiva según equipos, consumos, cortes de carretera,
   cobertura territorial y consecuencias. Todo usa el reloj común R.clock. */
'use strict';
(function (R) {
  const U = R.u, C = R.cat;
  const E = R.eng = {};
  const MIN = 60000;

  /* tiempos por defecto (minutos simulados) — parámetros DIDÁCTICOS configurables por base/organismo/vehículo */
  E.T_DEF = { despliegue: 2, gestion: 2, activacion: 1, preparacion: 2, reposicion: 20, recuperacion: 10, embarque: 20, desembarque: 15 };
  /* Tiempos de activación (acuse) y preparación (salida de base) por tipo de unidad, en minutos. ORIENTATIVOS y editables.
     Referencia: NFPA 1710 fija como objetivo de «turnout time» 60 s (sanitario) y 80 s (incendios) para dotaciones profesionales en el parque;
     aquí se usa un margen mayor (vestirse EPI, revisar material). Medios aéreos, marítimos y maquinaria: valores didácticos, no publicados. */
  E.T_TIPO = {
    BUP: [1, 2], BUL: [1, 2], BFP: [1, 2.5], BRP: [1, 2.5], BFL: [1, 2], BNP: [1, 2.5], AEA: [1, 2], FSV: [1, 2], UMQ: [1, 3], UMJ: [1, 1.5], UCO: [1, 3], REP: [1, 5], LOG: [1, 5],
    SVB: [0.5, 1], SVA: [0.5, 1], SVE: [0.5, 1], POL: [0.5, 0.5], MOT: [0.5, 0.5], TT: [1, 2], PIE: [1, 3],
    HEL: [1, 9], HSA: [1, 9], HEX: [1, 9], AVI: [2, 18], EMB: [1, 9], UAS: [1, 4], MAQ: [5, 25] };
  E.tiempo = (k, veh) => { const b = veh && R.get('bases', veh.base); const tt = E.T_TIPO[veh?.tipo]; const vol = /voluntari/i.test((b?.organismo || '') + ' ' + (b?.nombre || '')) ? 4 : 1;
    return Number(veh?.tiempos?.[k] ?? b?.tiempos?.[k] ?? R.cfg('tiempos', {})[k] ?? (tt && k === 'activacion' ? tt[0] : tt && k === 'preparacion' ? tt[1] * vol : E.T_DEF[k])); };
  E.factores = () => R.cfg('factores', { trafico: 1, meteo: 1, horaPunta: 1.0, carretera: 1 });

  /* ---------- vehículos: base, posición, capacidad efectiva ---------- */
  E.baseLoc = v => { const b = R.get('bases', v.base); return b?.ubic && U.hasLoc(b.ubic) ? (U.hasLoc(b.ubic.acceso) ? b.ubic.acceso : b.ubic) : null; };
  E.equiposDe = v => R.find('equipos', e => e.vehiculo === v.id);
  /* una capacidad se pierde si todos los equipos que la aportan están fuera de servicio */
  E.CAP_EQ = { era: 'eq-era', excarcelacion: 'eq-separador', deteccion_gases: 'eq-detector4', rescate_altura: 'eq-arnes', nrbq: 'eq-trajeNBQ', descontaminacion: 'eq-ducha', iluminacion: 'eq-torreluz', generacion: 'eq-generador', comunicaciones: 'eq-tetra' };
  E.caps = v => {
    const t = C.vt(v.tipo); const eqs = E.equiposDe(v); const out = []; const perdidas = [];
    (v.caps?.length ? v.caps : t.caps).forEach(c => {
      const need = E.CAP_EQ[c]; const tiene = eqs.filter(e => e.catalogo === need);
      if (need && tiene.length && tiene.every(e => e.estado !== 'Operativo')) perdidas.push(c); else out.push(c);
    });
    const ag = E.consumiblesAgotados(v); ag.forEach(k => { const map = { agua: ['agua', 'extincion_urbana', 'extincion_forestal', 'abastecimiento_agua'], aire: ['era'], espumogeno: [] }[k] || []; map.forEach(c => { const i = out.indexOf(c); if (i >= 0) { out.splice(i, 1); perdidas.push(c); } }); });
    return { caps: out, perdidas };
  };
  E.consumiblesAgotados = v => Object.entries(v.carga || {}).filter(([k, x]) => x && x.cap > 0 && x.act <= 0).map(([k]) => k);

  /* ---------- dotación: comprueba personal suficiente y cualificado ---------- */
  E.dotacion = (v, ids, opt = {}) => {
    const t = C.vt(v.tipo); const per = (ids || v.dotacion || []).map(id => R.get('personal', id)).filter(Boolean);
    const errs = [];
    if (per.length < (v.dotMin || t.dot)) errs.push(`Dotación insuficiente: ${per.length} de ${v.dotMin || t.dot} personas.`);
    Object.entries(v.req || t.req).forEach(([q, n]) => { const c = per.filter(p => (p.habil || []).includes(q)).length; if (c < n) errs.push(`Faltan cualificaciones: «${q}» ${c}/${n}.`); });
    per.forEach(p => {
      if (!['Disponible', 'De guardia'].includes(p.disp) && !(opt.enServicio && p.disp === 'En intervención')) errs.push(`${p.nombre}: no disponible (${p.disp}).`);
      const h = E.horasTrabajadas(p); const max = R.cfg('rrhh', { maxHoras: 24 }).maxHoras; if (h >= max) errs.push(`${p.nombre}: supera el máximo configurado de ${max} h continuadas (${h.toFixed(1)} h).`);
      (p.habilCad || []).forEach(hc => { if (hc.cad && U.dateMs(hc.cad) < R.clock.now()) errs.push(`${p.nombre}: habilitación «${hc.h}» caducada.`); });
    });
    return { ok: !errs.length, errs, per };
  };
  E.horasTrabajadas = p => (p.servicioDesde ? (R.clock.now() - p.servicioDesde) / 3600000 : 0);

  /* ---------- AGENTES: cada recurso comunica a la sala lo que le ocurre en el motor ----------
     Los textos se construyen solo con datos del simulador (indicativo, estado, ruta, incidente, consumibles, dotación).
     No generan recursos, ubicaciones ni resultados: reflejan el estado calculado. */
  E.radio = (v, texto, tipo = 'informe', pri = 'Normal', inc = null, voz = true) => {
    const ind = v?.indicativo || v?.nombre || 'Recurso';
    const canal = R.all('canales').find(c => c.inc === inc && c.uso === 'Táctico')?.nombre || R.all('canales').find(c => c.inc === inc)?.nombre || 'Canal de coordinación';
    const caida = R.cfg('comsCaida');
    const m = R.put('mensajes', { de: ind, a: 'Central', canal, modo: caida ? 'Alternativo' : 'TMO', prioridad: pri, texto, inc, sim: R.clock.now(), entrante: true, agente: true, tipoMsg: tipo, veh: v?.id || null }, { noHist: true });
    R.log('comunicacion', `${ind}: ${texto}`, { inc, veh: v?.id });
    if (voz) R.audio.say(`${ind}. ${texto}`, pri === 'Urgente' || pri === 'Alta' ? 'alta' : 'media');
    R.emit('radio', m);
    return m;
  };
  /* comprueba si el recurso puede cumplir la misión: compara capacidades y necesidades del incidente */
  E.aptitud = (v, inc) => {
    const nec = Object.assign({}, C.it(inc.tipo).nec, inc.nec || {}); const c = E.caps(v);
    const utiles = c.caps.filter(x => nec[x]); const avisos = [];
    if (!utiles.length) avisos.push(`no disponemos de capacidades útiles para «${C.it(inc.tipo).n}» (aportamos: ${c.caps.map(x => C.CAPS[x]).join(', ') || 'ninguna'})`);
    c.perdidas.forEach(x => avisos.push(`tenemos mermada la capacidad «${C.CAPS[x]}» por equipos fuera de servicio o consumibles agotados`));
    return { utiles, avisos };
  };

  /* ---------- puede movilizarse ---------- */
  E.check = (v, inc) => {
    const e = [];
    if (!['Disponible', 'Prealertado', 'En espera'].includes(v.estado)) e.push('El vehículo está «' + v.estado + '».');
    if ((v.averias || []).some(a => a.critica && !a.resuelta)) e.push('Tiene una avería crítica sin resolver.');
    const act = R.find('movilizaciones', m => m.veh === v.id && !['Finalizada', 'Cancelada'].includes(m.fase));
    if (act.length) e.push('Ya participa en otra intervención (' + (R.get('incidentes', act[0].inc)?.num || act[0].inc) + ').');
    if (!E.baseLoc(v) && !U.hasLoc(v.pos)) e.push('Sin ubicación de base ni posición actual: ubica la base con el editor geográfico.');
    if (v.combustible != null && v.combustible < 15) e.push('Combustible por debajo del 15 %: requiere repostaje.');
    const d = E.dotacion(v); e.push(...d.errs);
    return e;
  };

  /* ---------- cálculo de llegada (cadena completa, incluida la interinsular) ---------- */
  E.origen = v => U.hasLoc(v.pos) ? v.pos : E.baseLoc(v);
  E.plan = async (v, destino, inc, via) => {
    const t = C.vt(v.tipo); const pf = C.MOVILIDAD[v.mov || t.mov]; const o = E.origen(v);
    if (!o) throw new Error('Sin origen');
    const islaO = R.map.where(o.lat, o.lng)?.isla, islaD = inc?.ubic?.isla || R.map.where(destino.lat, destino.lng)?.isla;
    const f = E.factores(); const fac = (f.trafico || 1) * (f.meteo || 1) * (f.carretera || 1) * (f.horaPunta || 1);
    const legs = [];
    if (pf.medio !== 'tierra') { const l = R.map.directLeg(o, destino, v.mov || t.mov); l.dur *= f.meteo || 1; legs.push(Object.assign(l, { tipo: pf.medio === 'aire' ? 'Vuelo' : 'Navegación' })); }
    else if (islaO && islaD && islaO !== islaD && !(['Lanzarote', 'La Graciosa'].includes(islaO) && ['Lanzarote', 'La Graciosa'].includes(islaD) && false)) {
      const enl = E.enlace(islaO, islaD); if (!enl) throw new Error(`No hay enlace marítimo configurado entre ${islaO} e ${islaD}. Configúralo en Movilización › Enlaces interinsulares.`);
      if (enl.estado !== 'Operativo') throw new Error(`Enlace ${enl.nombre}: ${enl.estado}.`);
      const pO = R.get('bases', enl.puertoO)?.ubic, pD = R.get('bases', enl.puertoD)?.ubic;
      if (!U.hasLoc(pO) || !U.hasLoc(pD)) throw new Error('Los puertos del enlace no tienen ubicación validada.');
      const r1 = await R.map.route(o, pO, v.mov || t.mov, { cortes: R.all('cortes'), veh: v });
      const r2 = await R.map.route(pD, destino, v.mov || t.mov, { cortes: R.all('cortes'), veh: v });
      legs.push(Object.assign(r1, { tipo: 'Terrestre hasta puerto', durVeh: r1.durVeh * fac }));
      const now = R.clock.now() + legs[0].durVeh + E.tiempo('preparacion', v) * MIN;
      const salida = E.proximaSalida(enl, now + E.tiempo('embarque', v) * MIN);
      legs.push({ tipo: 'Espera y embarque', dur: salida - now, durVeh: salida - now, prov: 'Horario configurado (' + (enl.fiab === 'oficial' ? 'oficial' : 'simulado') + ')', path: [pO] });
      legs.push({ tipo: 'Travesía ' + enl.nombre, durVeh: (enl.duracion || 60) * MIN * (f.meteo || 1), dist: U.hav(pO, pD), path: [pO, pD], prov: 'Enlace ' + (enl.fiab === 'oficial' ? 'oficial' : 'simulado'), mar: true });
      legs.push({ tipo: 'Desembarque', durVeh: E.tiempo('desembarque', v) * MIN, path: [pD] });
      legs.push(Object.assign(r2, { tipo: 'Terrestre hasta destino', durVeh: r2.durVeh * fac }));
    } else {
      const r = await R.map.route(o, destino, v.mov || t.mov, { cortes: R.all('cortes'), veh: v, via });
      legs.push(Object.assign(r, { tipo: 'Terrestre', durVeh: r.durVeh * fac }));
    }
    const viaje = U.sum(legs, l => l.durVeh);
    const path = legs.flatMap(l => l.path || []);
    const segDur = legs.length === 1 && legs[0].segDur?.length === path.length - 1 ? legs[0].segDur : null;
    return { legs, viaje, dist: U.sum(legs, l => l.dist || 0), path, segDur, notas: legs.map(l => l.nota).filter(Boolean) };
  };
  E.enlace = (a, b) => R.all('enlacesMar').find(e => (e.islaO === a && e.islaD === b) || (e.islaO === b && e.islaD === a && e.bidireccional));
  E.proximaSalida = (enl, desde) => {
    const hs = (enl.horario || '').split(',').map(s => s.trim()).filter(Boolean).map(s => s.split(':').map(Number));
    if (!hs.length) return desde;
    const d = new Date(desde); for (let k = 0; k < 3; k++) for (const [h, m] of hs) { const c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, h, m).getTime(); if (c >= desde) return c + (enl.retraso || 0) * MIN; }
    return desde;
  };

  /* ---------- MOVILIZACIÓN ----------
     Fases: Aviso → Gestión → Activación → Preparación → Salida → Desplazamiento → Llegada → Intervención → Fin → Regreso → Reposición → Disponible */
  E.FASES = ['Activado', 'Preparación', 'En desplazamiento', 'En intervención', 'Regresando', 'En reposición de material', 'Finalizada'];
  /* Destinos posibles de la ruta: CRM (recepción de medios), PMA y lugar de la emergencia */
  E.destinos = inc => [
    U.hasLoc(inc.crm) && { k: 'crm', n: 'CRM · Centro de recepción de medios', p: inc.crm },
    U.hasLoc(inc.pma) && { k: 'pma', n: 'PMA · Puesto de mando avanzado', p: inc.pma },
    U.hasLoc(inc.asignado) && { k: 'asig', n: 'Lugar asignado' + (inc.asignado.nombre ? ' · ' + inc.asignado.nombre : ''), p: inc.asignado },
    U.hasLoc(inc.ubic) && { k: 'inc', n: 'Lugar de la emergencia', p: inc.ubic }].filter(Boolean);
  /* por defecto: los vehículos de mando van al PMA; el resto al CRM si existe; si no, al PMA; si no, a la emergencia */
  E.destinoDef = (inc, v) => { const d = E.destinos(inc); const mando = v && E.caps(v).caps.some(c => c === 'mando' || c === 'pma'); return (mando && d.find(x => x.k === 'pma')) || d[0] || null; };
  E.movilizar = async (v, inc, opt = {}) => {
    const errs = E.check(v, inc); if (errs.length && !opt.forzar) throw new Error(errs.join(' '));
    const dd = E.destinoDef(inc, v); const dest = U.hasLoc(opt.destino) ? opt.destino : dd?.p; const destTipo = U.hasLoc(opt.destino) ? (opt.destinoTipo || 'otro') : dd?.k;
    if (!U.hasLoc(dest)) throw new Error('El incidente no tiene ubicación.');
    let plan = null, sinRuta = null, acceso = false;
    try { plan = await E.plan(v, dest, inc, opt.via); } catch (e) { sinRuta = e.message; acceso = !!e.acceso; }
    if (acceso) { E.radio(v, `Central, no podemos acceder a la ubicación asignada con nuestro vehículo: ${sinRuta.replace(/^Acceso imposible: /, '')} Solicitamos un punto de acceso alternativo.`, 'dificultad', 'Alta', inc.id); E.decision(inc.id, 'acceso_imposible', { veh: v.id }); throw new Error(sinRuta); }
    if (!plan && !opt.manualMin) { if (R.map.routeProviders().length) E.radio(v, `Central, no encontramos un itinerario transitable hasta el destino (${sinRuta}). Permanecemos en base a la espera de instrucciones.`, 'dificultad', 'Alta', inc.id); E.decision(inc.id, 'sin_ruta', { veh: v.id }); throw new Error('No se puede calcular el desplazamiento: ' + sinRuta); }
    const t0 = R.clock.now();
    const tAct = t0 + E.tiempo('activacion', v) * MIN, tSal = tAct + E.tiempo('preparacion', v) * MIN;
    const viaje = plan ? plan.viaje : opt.manualMin * MIN;
    const m = R.put('movilizaciones', {
      veh: v.id, inc: inc.id, fase: 'Activado', destino: dest, destinoTipo: destTipo, path: plan ? plan.path : null, segDur: plan?.segDur || null, legs: plan ? plan.legs.map(l => ({ tipo: l.tipo, prov: l.prov, dist: l.dist || 0, dur: l.durVeh, nota: l.nota || '' })) : null,
      dist: plan ? plan.dist : null, tAviso: inc.tAviso || t0, tGestion: t0, tActivacion: tAct, tSalida: tSal, tLlegadaPrev: tSal + viaje, viaje,
      manual: !plan, motivoManual: plan ? null : 'Tiempo introducido manualmente: ' + sinRuta, dotacion: v.dotacion || [], justificacion: opt.justificacion || '', usuario: R.session.user, notas: plan?.notas || []
    });
    R.put('vehiculos', Object.assign({}, v, { estado: 'Activado', movAct: m.id }), { motivo: 'Movilización' });
    (v.dotacion || []).forEach(pid => { const p = R.get('personal', pid); if (p) R.put('personal', Object.assign({}, p, { disp: 'En intervención', servicioDesde: p.servicioDesde || t0, incAct: inc.id }), { noHist: true }); });
    R.log('movilizacion', `${v.indicativo || v.nombre} movilizado a ${inc.num}. ETA ${U.fmtHM(m.tLlegadaPrev)}${m.manual ? ' (tiempo manual)' : ''}.`, { inc: inc.id, veh: v.id });
    const apt = E.aptitud(v, inc);
    E.radio(v, `Recibido, Central, aquí ${v.indicativo}. Nos activamos para ${inc.num}${inc.ubic?.municipio ? ' en ' + inc.ubic.municipio : ''}. Saldremos de la base en unos ${Math.max(1, Math.round((m.tSalida - R.clock.now()) / 60000))} minutos.${apt.avisos.length ? ' Atención: ' + apt.avisos.join('; ') + '.' : ''}`, apt.avisos.length ? 'incompatibilidad' : 'confirmacion', apt.avisos.length ? 'Alta' : 'Normal', inc.id);
    if (plan?.notas?.length) plan.notas.filter(n => /no aplica restricciones|no garantiza/.test(n)).forEach(n => E.radio(v, 'Central, aviso de ruta: ' + n, 'dificultad', 'Normal', inc.id, false));
    E.decision(inc.id, 'movilizar', { veh: v.id, justificacion: opt.justificacion });
    return m;
  };
  E.cancelar = (m, motivo = 'Cancelada') => {
    const v = R.get('vehiculos', m.veh); R.put('movilizaciones', Object.assign({}, m, { fase: 'Cancelada', tFin: R.clock.now(), motivo }));
    if (v) { const pos = E.posicion(m); R.put('vehiculos', Object.assign({}, v, { estado: 'Regresando', movAct: null, pos: pos ? { lat: pos.lat, lng: pos.lng } : v.pos, regreso: { t0: R.clock.now(), dur: Math.min(m.viaje || 0, R.clock.now() - (m.tSalida || R.clock.now())) } })); }
    E.liberarDotacion(m); R.log('movilizacion', `Movilización cancelada (${motivo}): ${v?.indicativo}`, { inc: m.inc, veh: m.veh }); E.decision(m.inc, 'cancelar', { veh: m.veh, motivo });
  };
  E.reasignar = async (m, destino, via = []) => {
    const v = R.get('vehiculos', m.veh); const inc = R.get('incidentes', m.inc); const pos = E.posicion(m) || E.origen(v);
    const r = await (C.MOVILIDAD[v.mov || C.vt(v.tipo).mov].medio === 'tierra' ? R.map.route(pos, destino, v.mov || C.vt(v.tipo).mov, { cortes: R.all('cortes'), veh: v, via }) : Promise.resolve(R.map.directLeg(pos, destino, v.mov || C.vt(v.tipo).mov)));
    const f = E.factores(); const dur = r.durVeh * (f.trafico || 1) * (f.meteo || 1); const now = R.clock.now();
    const enRuta = ['En desplazamiento', 'Retenido', 'Detenido', 'Acceso imposible'].includes(m.fase);
    R.put('movilizaciones', Object.assign({}, m, { destino, via, path: [pos, ...r.path], dist: r.dist, viaje: dur, tSalida: enRuta ? now : m.tSalida, tLlegadaPrev: (enRuta ? now : m.tSalida) + dur, fase: enRuta ? 'En desplazamiento' : m.fase, motivo: null, cortesVistos: [], notas: [...(m.notas || []), `Itinerario modificado por la sala (${r.prov})`] }));
    if (enRuta) R.put('vehiculos', Object.assign({}, v, { estado: 'En desplazamiento' }), { noHist: true });
    E.radio(v, `Recibido, Central. Nuevo itinerario aceptado: ${U.km(r.dist)}, llegada estimada ${U.fmtHM((enRuta ? now : m.tSalida) + dur)}.`, 'confirmacion', 'Normal', inc?.id);
    E.decision(m.inc, 'reasignar', { veh: v.id, via: via.length });
  };
  E.liberarDotacion = m => (m.dotacion || []).forEach(pid => { const p = R.get('personal', pid); if (p && p.disp === 'En intervención') R.put('personal', Object.assign({}, p, { disp: 'Disponible', incAct: null, horasAcum: (p.horasAcum || 0) + E.horasTrabajadas(p), servicioDesde: null }), { noHist: true }); });

  /* posición actual interpolada sobre la geometría de la ruta (nunca línea recta para terrestres) */
  /* posición interpolada sobre la geometría real de la ruta (nunca línea recta para terrestres).
     Con duraciones por tramo (OSRM) la velocidad varía según la vía; sin ellas, velocidad media uniforme. */
  const interp = (path, segDur, frac, dist) => {
    const n = path.length; if (n < 2) return Object.assign({}, path[0], { prog: frac });
    const w = segDur && segDur.length === n - 1 ? segDur : null;
    const seg = []; let tot = 0; for (let i = 1; i < n; i++) { const d = w ? Math.max(0, w[i - 1]) : U.hav(path[i - 1], path[i]); seg.push(d); tot += d; }
    if (!tot) return Object.assign({}, path[n - 1], { prog: 1 });
    let target = frac * tot;
    for (let i = 0; i < seg.length; i++) { if (target <= seg[i] || i === seg.length - 1) { const a = path[i], b = path[i + 1], k = seg[i] ? Math.min(1, target / seg[i]) : 0; const dm = U.hav(a, b); const vel = w && seg[i] ? dm / seg[i] * 3.6 : null; return { lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k, heading: U.bearing(a, b), prog: frac, velVia: vel, recorrido: frac * (dist || 0), restante: (1 - frac) * (dist || 0) }; } target -= seg[i]; }
    return Object.assign({}, path[n - 1], { prog: 1 });
  };
  E.posicion = m => {
    const now = R.clock.now(); if (!m || !m.path?.length) return null;
    if (m.fase === 'Regresando' && m.pathRegreso?.length && m.tFinRegreso) {
      const t0 = m.tFinInt || now, frac = Math.max(0, Math.min(1, (now - t0) / Math.max(1, m.tFinRegreso - t0)));
      return Object.assign(interp(m.pathRegreso, m.segDur ? m.segDur.slice().reverse() : null, frac, m.dist), { regreso: true });
    }
    if (now <= m.tSalida) return Object.assign({}, m.path[0], { prog: 0 });
    if (now >= m.tLlegadaPrev || m.fase === 'En intervención') return Object.assign({}, m.path.at(-1), { prog: 1 });
    return interp(m.path, m.segDur, (now - m.tSalida) / (m.tLlegadaPrev - m.tSalida), m.dist);
  };


  /* ---------- decisiones y consecuencias (para evaluación) ---------- */
  E.decision = (inc, tipo, d = {}) => R.put('decisiones', Object.assign({ inc, tipo, sim: R.clock.now(), real: Date.now(), usuario: R.session.user }, d), { noHist: true });
  E.valorar = inc => {
    const tipo = C.it(inc.tipo); const nec = Object.assign({}, tipo.nec, inc.nec || {});
    const movs = R.find('movilizaciones', m => m.inc === inc.id && m.fase !== 'Cancelada');
    const aport = {}; movs.forEach(m => { const v = R.get('vehiculos', m.veh); if (v) E.caps(v).caps.forEach(c => aport[c] = (aport[c] || 0) + 1); });
    const faltan = Object.entries(nec).filter(([c, n]) => (aport[c] || 0) < n).map(([c, n]) => `${C.CAPS[c] || c}: ${aport[c] || 0}/${n}`);
    const innecesarios = movs.filter(m => { const v = R.get('vehiculos', m.veh); return v && !E.caps(v).caps.some(c => nec[c]); }).map(m => R.get('vehiculos', m.veh)?.indicativo);
    const exceso = Object.entries(aport).filter(([c, n]) => nec[c] && n > nec[c] * 2).map(([c, n]) => `${C.CAPS[c] || c}: ${n} (necesarias ${nec[c]})`);
    return { nec, aport, faltan, innecesarios, exceso };
  };
  /* cobertura: islas o bases que se quedan sin recurso disponible de un grupo crítico */
  E.huecos = () => {
    const out = []; const grupos = { 'Extinción': ['BUP', 'BRP', 'BFL'], 'Sanitario': ['SVB', 'SVA', 'SVE'] };
    C.ISLAS.forEach(isla => {
      const vs = R.find('vehiculos', v => (R.get('bases', v.base)?.ubic?.isla || R.get('bases', v.base)?.isla) === isla);
      if (!vs.length) return;
      Object.entries(grupos).forEach(([g, ts]) => { const tot = vs.filter(v => ts.includes(v.tipo)); if (tot.length && !tot.some(v => v.estado === 'Disponible')) out.push(`${isla}: sin recursos de ${g.toLowerCase()} disponibles`); });
    });
    return out;
  };

  /* ---------- tick del motor (solo en el navegador que tiene el testigo) ---------- */
  E.alertasEmitidas = new Set();
  E.alert = (k, txt, pri = 'media') => { if (E.alertasEmitidas.has(k)) return; E.alertasEmitidas.add(k); R.ui.toast(txt, pri === 'alta' ? 'err' : 'warn'); R.audio.say(txt, pri); R.log('alerta', txt); };
  E.tick = () => {
    if (!R.db.ready) return; const lead = R.lease.tick(); const now = R.clock.now();
    R.emit('tick', now);
    if (!lead) return;
    R.all('movilizaciones').forEach(m => {
      const v = R.get('vehiculos', m.veh); if (!v) return; const set = (f, extra = {}, est) => { R.put('movilizaciones', Object.assign({}, m, { fase: f }, extra)); if (est) R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { estado: est }, extra.vehExtra || {}), { noHist: true }); };
      if (m.fase === 'Activado' && now >= m.tActivacion) set('Preparación', {}, 'En movilización');
      else if (m.fase === 'Preparación' && now >= m.tSalida) { set('En desplazamiento', { tSalidaReal: now }, 'En desplazamiento'); E.radio(v, `Central, ${v.indicativo}: ya estamos preparados, saliendo de la base hacia ${({ crm: 'el CRM de ', pma: 'el PMA de ', asig: 'el lugar asignado de ' })[m.destinoTipo] || ''}${R.get('incidentes', m.inc)?.num}. ${m.dist ? U.km(m.dist) + ' por carretera, ' : ''}llegada estimada a las ${U.fmtHM(m.tLlegadaPrev)}.`, 'salida', 'Normal', m.inc); }
      else if (m.fase === 'En desplazamiento') {
        const pfv = C.MOVILIDAD[v.mov || C.vt(v.tipo).mov] || {}; const cortes = R.map.bloqueos(R.all('cortes'), pfv);
        if (!m.manual && cortes.length && !m.recalculando && pfv.medio === 'tierra') {
          const pos = E.posicion(m); const rest = (m.path || []).slice(Math.max(0, Math.floor((pos?.prog || 0) * (m.path.length - 1))));
          const c = R.map.hitsClosure(rest, cortes);
          if (c && !(m.cortesVistos || []).includes(c.id)) {
            R.put('movilizaciones', Object.assign({}, m, { recalculando: true, cortesVistos: [...(m.cortesVistos || []), c.id] }), { noHist: true });
            E.radio(v, `Central, encontramos la vía cortada (${c.tipo || 'corte'}: ${c.nombre}). Imposibilidad de continuar por el itinerario asignado. Calculamos ruta alternativa.`, 'dificultad', 'Alta', m.inc);
            R.map.route(pos, m.destino, v.mov || C.vt(v.tipo).mov, { cortes, veh: v }).then(r => {
              const vf = E.factores(); const dur = r.durVeh * (vf.trafico || 1) * (vf.meteo || 1);
              const now2 = R.clock.now(); R.put('movilizaciones', Object.assign({}, R.get('movilizaciones', m.id), { path: [pos, ...r.path], tSalida: now2, tLlegadaPrev: now2 + dur, viaje: dur, dist: r.dist, recalculando: false, notas: [...(m.notas || []), 'Ruta recalculada por corte (' + r.prov + ')'] }));
              E.radio(v, `Central, continuamos por itinerario alternativo (${U.km(r.dist)}). Nueva llegada estimada ${U.fmtHM(now2 + dur)}.`, 'eta', 'Normal', m.inc);
            }).catch(err => {
              R.put('movilizaciones', Object.assign({}, R.get('movilizaciones', m.id), { fase: 'Acceso imposible', recalculando: false, motivo: err.message, tSalida: now, path: [pos], tLlegadaPrev: now }));
              R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { estado: 'Acceso imposible', pos: { lat: pos.lat, lng: pos.lng } }), { noHist: true });
              E.radio(v, `Central, vía cortada y sin itinerario alternativo transitable. Quedamos detenidos en lugar accesible. Solicitamos instrucciones o un punto de acceso alternativo. (${err.message})`, 'dificultad', 'Urgente', m.inc);
            });
          }
        }
        { const pfr = C.MOVILIDAD[v.mov || C.vt(v.tipo).mov] || {}; const pos = E.posicion(m); const ret = pos && R.map.retenciones(R.all('cortes'), pfr).find(c => U.hav(pos, c.ubic) < (c.radio || 150)); const est = ret ? 'Retenido' : 'En desplazamiento'; if (R.get('vehiculos', v.id).estado !== est && now < m.tLlegadaPrev) { R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { estado: est }), { noHist: true }); if (ret) E.radio(v, `Central, nos encontramos retenidos por «${ret.nombre}» (${ret.tipo}). Demora estimada ${ret.retraso || 10} min.`, 'dificultad', 'Normal', m.inc, false); } }
        if (now >= m.tLlegadaPrev) { set('En el lugar', { tLlegada: now }, 'En el lugar'); R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { pos: m.destino }), { noHist: true }); E.radio(v, `Central, en el lugar de ${R.get('incidentes', m.inc)?.num} a las ${U.fmtHM(now)}.`, 'llegada', 'Normal', m.inc); }
      }
      else if (m.fase === 'En el lugar' && now >= m.tLlegada + E.tiempo('despliegue', v) * MIN) {
        set('En intervención', { tInicioInt: now }, 'En intervención');
        const inc = R.get('incidentes', m.inc); const val = inc ? E.valorar(inc) : null; const apt = inc ? E.aptitud(v, inc) : { avisos: [] };
        const prim = R.find('movilizaciones', x => x.inc === m.inc && x.tLlegada).sort((a, b) => a.tLlegada - b.tLlegada)[0]?.id === m.id;
        let txt = `Central, iniciamos intervención.`;
        if (prim && inc) txt += ` Valoración inicial: ${inc.afectados != null ? inc.afectados + ' personas afectadas según el aviso' : 'número de afectados pendiente de confirmar'}; riesgos: ${(inc.riesgos?.length ? inc.riesgos : C.it(inc.tipo).riesgos).join(', ') || 'sin determinar'}.`;
        if (apt.avisos.length) txt += ' ' + apt.avisos.map(a => a[0].toUpperCase() + a.slice(1)).join('. ') + '.';
        if (prim && val?.faltan.length) txt += ` Solicitamos recursos adicionales: ${val.faltan.join('; ')}.`;
        const d = E.dotacion(v, null, { enServicio: true }); if (!d.ok) txt += ' La dotación disponible es insuficiente: ' + d.errs[0];
        E.radio(v, txt, prim && val?.faltan.length ? 'solicitud' : 'valoracion', prim && val?.faltan.length ? 'Alta' : 'Normal', m.inc);
        if (prim && val?.faltan.length && !R.find('solicitudesApoyo', s => s.inc === m.inc && s.origen === v.id).length) R.put('solicitudesApoyo', { inc: m.inc, origen: v.id, recurso: val.faltan.join('; '), motivo: 'Solicitud del primer recurso en el lugar tras la valoración inicial', estado: 'Solicitada', t: now });
      }
      else if (m.fase === 'En intervención') {
        /* consumo progresivo de consumibles a bordo (tasas didácticas configurables) */
        const last = m.tConsumo || m.tLlegada || now; const h = (now - last) / 3600000;
        if (h > 0.02 && v.carga) {
          const tasas = R.cfg('consumo', { agua: 6000, espumogeno: 60, aire: 4, sanitario: 2 }); const carga = U.clone(v.carga); let cambio = false;
          Object.keys(carga).forEach(k => { if (carga[k]?.cap > 0 && tasas[k]) { carga[k].act = Math.max(0, carga[k].act - tasas[k] * h); cambio = true; if (carga[k].act < carga[k].cap * 0.25 && !E.alertasEmitidas.has('low-' + v.id + k)) { E.alertasEmitidas.add('low-' + v.id + k); E.radio(v, `Central, estamos agotando el suministro de ${k} (${Math.round(carga[k].act / carga[k].cap * 100)} %). Solicitamos abastecimiento.`, 'abastecimiento', 'Alta', m.inc); } if (carga[k].act <= 0) { if (!E.alertasEmitidas.has('out-' + v.id + k)) { E.alertasEmitidas.add('out-' + v.id + k); E.radio(v, `Central, ${k} agotado. Nuestra capacidad operativa queda reducida hasta recibir abastecimiento.`, 'abastecimiento', 'Urgente', m.inc); } if (!R.find('solicitudesMat', s => s.veh === v.id && s.art === k && s.estado !== 'Entregada').length) R.put('solicitudesMat', { veh: v.id, inc: m.inc, art: k, cantidad: carga[k].cap, estado: 'Pendiente', t: now, origen: 'Automática por agotamiento' }); } } });
          if (cambio) { R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { carga, combustible: Math.max(0, (v.combustible ?? 100) - h * (v.consumoH || 3)) }), { noHist: true }); R.put('movilizaciones', Object.assign({}, m, { tConsumo: now }), { noHist: true }); }
        }
      }
      else if (m.fase === 'Regresando' && now >= m.tFinRegreso) { set('En reposición de material', { tBase: now }, 'En reposición de material'); R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { pos: null }), { noHist: true }); }
      else if (m.fase === 'En reposición de material' && now >= m.tBase + E.tiempo('reposicion', v) * MIN) { set('Finalizada', { tDisponible: now }, 'Disponible'); R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { movAct: null }), { noHist: true }); E.liberarDotacion(m); E.radio(v, 'Central, material repuesto. Quedamos disponibles en base.', 'disponible', 'Normal', m.inc); }
      else if (m.fase === 'Regresando' && !m.avisoBase && now >= m.tFinRegreso) { R.put('movilizaciones', Object.assign({}, m, { avisoBase: true }), { noHist: true }); }
    });
    /* fatiga del personal */
    const maxH = R.cfg('rrhh', { maxHoras: 24, aviso: 12 });
    R.find('personal', p => p.disp === 'En intervención').forEach(p => { const h = E.horasTrabajadas(p); const k = 'fat-' + p.id + Math.floor(h / maxH.aviso); if (h >= maxH.aviso && !E.alertasEmitidas.has(k)) { E.alertasEmitidas.add(k); const v = R.all('vehiculos').find(v => (v.dotacion || []).includes(p.id) && v.movAct); if (v) E.radio(v, `Central, ${p.nombre} acumula ${h.toFixed(1)} horas de servicio. Solicitamos relevo.`, 'relevo', 'Alta', R.get('movilizaciones', v.movAct)?.inc); else E.alert(k, `${p.nombre} acumula ${h.toFixed(1)} h en servicio: planifica relevo.`); } });
    /* inyecciones programadas del ejercicio */
    R.all('escenarios').filter(s => s.activo).forEach(s => (s.inyecciones || []).forEach((iy, i) => { if (!iy.lanzada && s.t0 && now >= s.t0 + (iy.min || 0) * MIN) { E.lanzar(iy); const s2 = R.get('escenarios', s.id); s2.inyecciones[i].lanzada = now; R.put('escenarios', s2, { noHist: true }); } }));
    /* caducidades y revisiones */
    { const venc = R.all('equipos').filter(e => (e.caducidad && U.dateMs(e.caducidad) < now && e.estado === 'Operativo') || (e.proxRevision && U.dateMs(e.proxRevision) < now)); if (venc.length) E.alert('venc-' + venc.length, `${venc.length} equipo(s) con caducidad o revisión vencida. Consulta Mantenimiento › Calendario.`); }
    { const bajos = R.all('stock').filter(s => s.min != null && s.cant <= s.min); if (bajos.length) E.alert('stk-' + bajos.map(s => s.id + s.cant).join(), `Stock bajo mínimo: ${bajos.map(s => R.get('articulos', s.art)?.nombre).join(', ')}.`); }
    E.huecos().forEach(h => E.alert('hueco-' + h + Math.floor(now / 600000), 'Cobertura: ' + h, 'alta'));
  };
  E.terminarIntervencion = m => {
    const v = R.get('vehiculos', m.veh); const o = m.destino; const b = E.baseLoc(v);
    let dur = m.viaje || 30 * MIN; const now = R.clock.now();
    R.put('movilizaciones', Object.assign({}, m, { fase: 'Regresando', tFinInt: now, tFinRegreso: now + dur, pathRegreso: m.path ? m.path.slice().reverse() : null }));
    R.put('vehiculos', Object.assign({}, v, { estado: 'Regresando', pos: null }), { noHist: true });
    E.radio(v, `Central, finalizamos la tarea asignada y regresamos a base. Regreso estimado ${U.fmtDur(dur)}.`, 'fin', 'Normal', m.inc);
    const km = (m.dist || 0) * 2 / 1000; const precio = R.cfg('tarifas', T_DEF).combustible;
    const litros = km * (v.consumo100 || 30) / 100; const horas = (now - m.tActivacion + dur) / 3600000;
    R.put('gastos', { inc: m.inc, partida: 'Combustible', concepto: `Combustible ${v.indicativo} (${km.toFixed(1)} km)`, importe: +(litros * precio).toFixed(2), fiab: 'simulado', t: now });
    const tar = R.cfg('tarifas', T_DEF);
    R.put('gastos', { inc: m.inc, partida: 'Medios propios', concepto: `Uso de ${v.indicativo} (${horas.toFixed(1)} h)`, importe: +(horas * (tar.veh[v.tipo] || tar.vehDef)).toFixed(2), fiab: 'simulado', t: now });
    R.put('gastos', { inc: m.inc, partida: 'Personal', concepto: `Dotación ${v.indicativo} (${(m.dotacion || []).length} pers. × ${horas.toFixed(1)} h)`, importe: +((m.dotacion || []).length * horas * tar.persona).toFixed(2), fiab: 'simulado', t: now });
  };
  const T_DEF = { combustible: 1.2, persona: 28, vehDef: 45, veh: {} };
  E.T_TAR = T_DEF;

  /* ---------- inyecciones/incidencias ---------- */
  E.LIB_INY = ['Empeoramiento meteorológico', 'Pérdida de comunicaciones', 'Fallo del repetidor', 'Avería de un vehículo', 'Recurso no disponible', 'Retraso de un helicóptero', 'Imposibilidad de acceso', 'Corte de carretera', 'Desprendimiento', 'Aparición de nuevas víctimas', 'Empeoramiento de una víctima', 'Accidente de un interviniente', 'Agotamiento de recursos', 'Necesidad de relevo', 'Información contradictoria', 'Nuevo avistamiento', 'Cambio de prioridades', 'Riesgo secundario', 'Necesidad de evacuación urgente', 'Cancelación de ferri', 'Mala mar', 'Defecto en equipo'];
  E.lanzar = iy => {
    const now = R.clock.now(); const inc = R.get('incidentes', iy.inc) || R.find('incidentes', i => i.estado !== 'Cerrado')[0];
    let efecto = '';
    switch (iy.tipo) {
      case 'Avería de un vehículo': { const v = R.get('vehiculos', iy.veh) || U.pick(R.find('vehiculos', v => ['Disponible', 'En desplazamiento', 'En intervención'].includes(v.estado)) || [null]); if (v) { R.put('vehiculos', Object.assign({}, v, { averias: [...(v.averias || []), { t: now, desc: iy.texto || 'Avería simulada', critica: true }] })); const m = R.get('movilizaciones', v.movAct); if (m && m.fase === 'En desplazamiento') { const pos = E.posicion(m); R.put('movilizaciones', Object.assign({}, m, { fase: 'Detenido', motivo: 'Avería', path: [pos], tLlegadaPrev: now })); R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { estado: 'Fuera de servicio', pos: { lat: pos.lat, lng: pos.lng } })); } else if (v.estado === 'Disponible') R.put('vehiculos', Object.assign({}, R.get('vehiculos', v.id), { estado: 'Fuera de servicio' })); efecto = 'Vehículo ' + v.indicativo + ' fuera de servicio'; E.radio(v, `Central, sufrimos una avería: ${iy.texto || 'avería mecánica'}. Quedamos fuera de servicio.`, 'averia', 'Urgente', R.get('movilizaciones', v.movAct)?.inc); } break; }
      case 'Recurso no disponible': { const v = R.get('vehiculos', iy.veh) || U.pick(R.find('vehiculos', v => v.estado === 'Disponible') || [null]); if (v) { R.put('vehiculos', Object.assign({}, v, { estado: 'Fuera de servicio' })); efecto = v.indicativo + ' no disponible'; } break; }
      case 'Corte de carretera': case 'Desprendimiento': case 'Imposibilidad de acceso': { if (U.hasLoc(iy.ubic)) { R.put('cortes', { nombre: iy.texto || iy.tipo, tipo: iy.tipo === 'Desprendimiento' ? 'Desprendimiento' : 'Carretera cortada', afecta: 'Todos', origen: 'Instructor (simulado)', ubic: iy.ubic, radio: iy.radio || 200, activo: true, t: now }); efecto = 'Corte activo'; } else efecto = 'Sin ubicación: el corte no se aplica (defínelo sobre el mapa)'; break; }
      case 'Empeoramiento meteorológico': case 'Mala mar': { const f = E.factores(); R.setCfg('factores', Object.assign({}, f, { meteo: +(f.meteo * 1.25).toFixed(2) })); efecto = 'Factor meteorológico ×' + (f.meteo * 1.25).toFixed(2); if (iy.tipo === 'Mala mar') R.all('enlacesMar').forEach(e => R.put('enlacesMar', Object.assign({}, e, { retraso: (e.retraso || 0) + 30 }))); break; }
      case 'Cancelación de ferri': { const e = R.get('enlacesMar', iy.enlace) || R.all('enlacesMar')[0]; if (e) { R.put('enlacesMar', Object.assign({}, e, { estado: 'Cancelado' })); efecto = 'Enlace ' + e.nombre + ' cancelado'; } break; }
      case 'Aparición de nuevas víctimas': if (inc) { R.put('incidentes', Object.assign({}, inc, { afectados: (inc.afectados || 0) + (iy.n || 2) })); efecto = '+' + (iy.n || 2) + ' afectados en ' + inc.num; } break;
      case 'Pérdida de comunicaciones': case 'Fallo del repetidor': R.setCfg('comsCaida', { t: now, texto: iy.texto || iy.tipo }); efecto = 'Comunicaciones degradadas'; break;
      case 'Defecto en equipo': { const e = U.pick(R.all('equipos').filter(e => e.estado === 'Operativo') || [null]); if (e) { E.defecto(e); efecto = 'Defecto oculto introducido en un equipo'; } break; }
      default: efecto = 'Información trasladada al alumnado';
    }
    const msg = `${iy.tipo}${iy.texto ? ': ' + iy.texto : ''}`;
    R.put('mensajes', { de: 'Instructor / evento', a: 'Sala de coordinación', canal: 'Aviso', prioridad: 'Alta', texto: msg, inc: inc?.id, sim: now, iny: true });
    R.log('inyeccion', msg + ' → ' + efecto, { inc: inc?.id });
    R.audio.say('Atención. ' + msg, 'alta');
    return efecto;
  };
  /* defectos ocultos en equipos (el alumno debe detectarlos en la comprobación) */
  E.defecto = e => {
    const cat = C.ce(e.catalogo); if (!cat) return;
    const items = cat.ck.map((c, i) => [c, i]); const n = Math.random() < 0.3 ? 2 : 1; const est = {};
    for (let k = 0; k < n; k++) { const [c, i] = U.pick(items); est[i] = U.pick(c.defs); }
    R.put('equipos', Object.assign({}, e, { oculto: est }), { motivo: 'Defecto introducido en ejercicio', noHist: true });
  };
  E.verdad = e => { const cat = C.ce(e.catalogo); const est = e.oculto || {}; const crit = Object.keys(est).some(i => cat?.ck[i]?.crit); return Object.keys(est).length ? (crit ? 'Retirar del servicio' : 'Requiere mantenimiento') : 'Operativo'; };

  setInterval(() => { try { E.tick(); } catch (e) { console.error('[R360] tick', e); } }, 1000);
})(window.R);
