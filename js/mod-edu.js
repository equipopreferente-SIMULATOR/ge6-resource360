/* RESOURCE 360° — Cartografía y navegación, Gestión económica, Academia GE6, Evaluación y debriefing, Panel del instructor, Configuración. */
'use strict';
(function (R) {
  const U = R.u, esc = U.esc, C = R.cat, ui = R.ui, E = R.eng;

  /* ---------- CARTOGRAFÍA Y NAVEGACIÓN ---------- */
  R.register({
    id: 'cartografia', n: 'Cartografía y navegación', grp: 'Planificación', mount(el) {
      el.innerHTML = `<div class="maptools"><select id="mIsla"><option>Todas</option>${C.ISLAS.map(i => `<option>${i}</option>`).join('')}</select>
        
        <select id="mOrg"><option value="">Todos los organismos</option>${[...new Set(R.all('bases').map(b => b.organismo).filter(Boolean))].map(o => `<option>${esc(o)}</option>`).join('')}</select>
        <select id="mTipo"><option value="">Todos los tipos</option>${C.VEH_TIPOS.map(t => `<option value="${t.id}">${esc(t.n)}</option>`).join('')}</select>
        <select id="mEst"><option value="">Todos los estados</option>${C.ESTADOS_VEH.map(s => `<option>${s}</option>`).join('')}</select>
        <button id="m3d" class="pri">Activar 3D</button><button id="mGoogle">Vista Google</button><button id="mRuta">Calcular ruta</button><button id="mIso">Isócronas</button></div>
        <div id="mMap" class="map tall"></div><div id="mOut"></div>
        <p class="note">Mapa base: límites municipales oficiales del IGN. Las capas IDECanarias/OSM y Google se cargan solo si el entorno lo permite; si fallan, se avisa. Tiempos de ruta: estimaciones de simulación.</p>`;
      let map = null;
      const $ = s => el.querySelector(s);
      let iso = [], rutaCalc = [];
      const draw = () => { const [f, l, p] = R.feats({ isla: $('#mIsla').value, org: $('#mOrg').value, tipoV: $('#mTipo').value, estado: $('#mEst').value }); map && map.set(f, l.concat(rutaCalc), p.concat(iso)); };
      $('#mIsla').onchange = e => { map?.fit(e.target.value); draw(); };
      ['#mOrg', '#mTipo', '#mEst'].forEach(s => $(s).onchange = draw);
      $('#m3d').onclick = () => { if (!map?.set3D) return ui.toast('El visor 3D necesita WebGL en este navegador.', 'err'); map.set3D(!map.st.d3); $('#m3d').textContent = map.st.d3 ? 'Desactivar 3D' : 'Activar 3D'; };
      $('#mGoogle').onclick = async () => {
        try { const g = await R.map.createGoogle($('#mMap').appendChild(document.createElement('div')), { isla: $('#mIsla').value }); map.destroy?.(); $('#mMap').innerHTML = ''; map = await R.map.createGoogle($('#mMap'), { isla: $('#mIsla').value }); draw(); $('#mOut').innerHTML = '<p class="okc">Google Maps conectado: usa el selector de tipo de mapa (mapa, satélite, híbrido, relieve) y el muñeco de Street View.</p>'; }
        catch (e) { $('#mOut').innerHTML = `<p class="err">Google Maps no disponible: ${esc(e.message)}. ${location.hostname.endsWith('claude.ai') || window.claude ? 'Las páginas publicadas en Claude bloquean scripts externos: usa la instalación propia del paquete.' : ''}</p>`; }
      };
      $('#mRuta').onclick = async () => {
        const v = await ui.editForm('Calcular ruta por carretera', [{ k: 'a', l: 'Origen', t: 'loc', req: 1 }, { k: 'b', l: 'Destino', t: 'loc', req: 1 }, { k: 'p', l: 'Perfil de movilidad', t: 'select', o: Object.entries(C.MOVILIDAD).map(([k, x]) => [k, x.n]), req: 1 }, { k: 'v', l: 'Punto intermedio de paso (opcional)', t: 'loc' }]);
        if (!v) return; $('#mOut').innerHTML = '<i>Calculando…</i>';
        try { const pf = C.MOVILIDAD[v.p]; const r = pf.medio === 'tierra' ? await R.map.route(v.a, v.b, v.p, { cortes: R.all('cortes'), via: U.hasLoc(v.v) ? [v.v] : [] }) : R.map.directLeg(v.a, v.b, v.p); rutaCalc = [{ pts: r.path, color: '#1d5fd6', label: 'Ruta calculada' }]; draw(); $('#mOut').innerHTML = `<p><b>${U.km(r.dist)}</b> · ${U.fmtDur(r.durVeh)} (estimación) · ${esc(r.prov)} ${r.nota ? '<br><small class="warn">' + esc(r.nota) + '</small>' : ''}</p>`; }
        catch (e) { $('#mOut').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
      };
      $('#mIso').onclick = async () => {
        if (!R.map.orsKey()) { $('#mOut').innerHTML = '<p class="err">Las isócronas requieren openrouteservice (red viaria real). No se dibujan círculos como sustituto. Configura la clave en Configuración.</p>'; return; }
        const v = await ui.editForm('Isócronas por red viaria', [{ k: 'b', l: 'Base', t: 'ref', col: 'bases', filter: b => U.hasLoc(b.ubic), req: 1 }, { k: 'p', l: 'Perfil', t: 'select', o: [['driving-car', 'Turismo/ambulancia'], ['driving-hgv', 'Vehículo pesado']], req: 1 }, { k: 'r', l: 'Intervalos (min)', t: 'multi', o: ['5', '10', '15', '20', '30', '45', '60'] }]);
        if (!v) return; try {
          R.quota.take('orsIso'); const b = R.get('bases', v.b); const rng = (v.r.length ? v.r : ['10', '20', '30']).map(x => +x * 60);
          const res = await fetch('https://api.openrouteservice.org/v2/isochrones/' + v.p, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: R.map.orsKey() }, body: JSON.stringify({ locations: [[b.ubic.lng, b.ubic.lat]], range: rng, attributes: ['total_pop', 'area'] }) });
          const j = await res.json(); if (!res.ok) throw new Error(j.error?.message || res.status);
          const cols = ['#1f8a4c', '#7fb800', '#e6b800', '#e07a00', '#d64618', '#a3002b', '#6b0f5a'];
          iso = j.features.reverse().map((f, i) => ({ geo: f, color: cols[i % cols.length], op: 0.18, label: f.properties.value / 60 + ' min' })); draw();
          $('#mOut').innerHTML = ui.table(j.features.map(f => ({ id: f.properties.value, f })), [{ l: 'Intervalo', v: r => r.f.properties.value / 60 + ' min' }, { l: 'Superficie', v: r => U.num(r.f.properties.area / 1e6, 1) + ' km²' }, { l: 'Población estimada', v: r => U.num(r.f.properties.total_pop) }]) + '<p class="note">Población: atributo total_pop de openrouteservice (estimación basada en un ráster de población global; no es padrón oficial).</p>';
        } catch (e) { $('#mOut').innerHTML = `<p class="err">Isócronas no disponibles: ${esc(e.message)}</p>`; }
      };
      R.map.createBest($('#mMap'), { isla: $('#mIsla').value }).then(m => { map = m; R.mapaActual = m; if (map.st) $('#m3d').textContent = map.st.d3 ? 'Desactivar 3D' : 'Activar 3D'; draw(); });
      const off = R.on('tick', U.debounce(() => map && draw(), 50));
      return { refresh: () => map && draw(), destroy: () => { off(); map?.destroy?.(); } };
    }
  });

  /* ---------- GESTIÓN ECONÓMICA ---------- */
  R.register({
    id: 'economia', n: 'Gestión económica', grp: 'Planificación', mount(el) {
      el.innerHTML = '<div id="ek" class="kpis"></div><div id="eb"></div><h3>Gastos</h3><div id="eg"></div><h3>Presupuesto por partidas</h3><div id="ep"></div><p class="note">Las tarifas e importes son de ejercicio (simulados) y configurables; no son precios oficiales.</p>';
      const g = ui.crud(el.querySelector('#eg'), { col: 'gastos', title: 'Gasto', fields: [{ k: 'partida', l: 'Partida', t: 'select', o: ['Personal', 'Medios propios', 'Medios ajenos', 'Combustible', 'Material', 'Mantenimiento', 'Alimentación', 'Alojamiento', 'Otros'], req: 1 }, { k: 'concepto', l: 'Concepto', req: 1 }, { k: 'importe', l: 'Importe (€)', t: 'number', step: 0.01, req: 1 }, { k: 'inc', l: 'Emergencia', t: 'ref', col: 'incidentes', lab: i => i.num }, { k: 'fiab', l: 'Procedencia', t: 'select', o: Object.entries(R.FIAB).map(([k, x]) => [k, x.t]) }], defaults: () => ({ fiab: 'simulado', t: R.clock.now() }), sort: (a, b) => (b.t || 0) - (a.t || 0), cols: [{ l: 'Fecha', v: r => U.fmtT(r.t) }, { l: 'Partida', k: 'partida' }, { l: 'Concepto', k: 'concepto' }, { l: 'Emergencia', v: r => R.get('incidentes', r.inc)?.num || '—' }, { l: 'Importe', v: r => U.eur(r.importe) }, { l: 'Procedencia', h: r => U.fiab(r.fiab) }], tools: '<button class="ecsv">Exportar CSV</button>' });
      const p = ui.crud(el.querySelector('#ep'), { col: 'partidas', title: 'Partida presupuestaria', fields: [{ k: 'nombre', l: 'Partida', t: 'select', o: ['Personal', 'Medios propios', 'Medios ajenos', 'Combustible', 'Material', 'Mantenimiento', 'Alimentación', 'Alojamiento', 'Otros'], req: 1 }, { k: 'importe', l: 'Crédito (€)', t: 'number', req: 1 }], cols: [{ l: 'Partida', k: 'nombre' }, { l: 'Crédito', v: r => U.eur(r.importe) }, { l: 'Ejecutado', v: r => U.eur(U.sum(R.find('gastos', x => x.partida === r.nombre), x => x.importe)) }, { l: '% ejecución', h: r => { const e = U.sum(R.find('gastos', x => x.partida === r.nombre), x => x.importe) / (r.importe || 1) * 100; return `<div class="barw"><i style="width:${Math.min(100, e)}%" class="${e > 100 ? 'over' : ''}"></i></div>${e.toFixed(0)} %`; } }] });
      el.querySelector('.ecsv').onclick = () => R.download('gastos.csv', ui.csv(R.all('gastos'), [{ l: 'Fecha', v: r => U.fmtT(r.t) }, { l: 'Partida', k: 'partida' }, { l: 'Concepto', k: 'concepto' }, { l: 'Importe', k: 'importe' }, { l: 'Emergencia', v: r => R.get('incidentes', r.inc)?.num || '' }]), 'text/csv');
      const sum = () => { const gs = R.all('gastos'); const tot = U.sum(gs, x => x.importe); const by = U.groupBy(gs, x => x.partida); const mx = Math.max(1, ...Object.values(by).map(a => U.sum(a, x => x.importe))); el.querySelector('#ek').innerHTML = ui.kpi(U.eur(tot), 'Gasto total') + ui.kpi(U.eur(U.sum(R.all('partidas'), x => x.importe)), 'Presupuesto') + ui.kpi(R.find('incidentes', i => gs.some(g => g.inc === i.id)).length, 'Emergencias con coste'); el.querySelector('#eb').innerHTML = Object.entries(by).map(([k, a]) => { const s = U.sum(a, x => x.importe); return `<div class="hbar"><span>${esc(k)}</span><div><i style="width:${s / mx * 100}%"></i></div><b>${U.eur(s)}</b></div>`; }).join(''); };
      sum(); return { refresh: () => { g.draw(); p.draw(); sum(); } };
    }
  });

  /* ---------- ACADEMIA GE6 ---------- */
  R.register({
    id: 'academia', n: 'Academia GE6', grp: 'Formación', mount(el) {
      if (R.cfg('modoExamen', false) && !R.cfg('examen', {}).academia) { el.innerHTML = '<p class="empty">Academia desactivada durante el examen.</p>'; return {}; }
      const prog = R.all('curriculo');
      el.innerHTML = `<div class="tabs"><button class="on" data-t="pres">Presentaciones</button><button data-t="cal">Laboratorio de cálculo</button><button data-t="prog">Programación didáctica</button><button data-t="norm">Normativa</button><button data-t="glos">Glosario</button></div><div id="ac"></div>`;
      const T = {
        pres: box => R.pres.mount(box),
        cal: box => {
          box.innerHTML = `<p class="note">Los resultados son orientativos para la formación. No autorizan ni sustituyen los procedimientos del servicio para maniobras reales.</p><div class="cards">${C.CALCS.map(c => `<div class="card calc" data-c="${c.id}"><h4>${esc(c.n)}</h4><p class="f"><code>${esc(c.f)}</code></p><small>${esc(c.u)}</small>${c.vars.map(([k, l, d]) => `<label>${esc(l)}<input type="number" step="any" data-v="${k}" value="${d}"></label>`).join('')}<output></output><p><b>Interpretación:</b> ${esc(c.int)}</p><p><b>Limitaciones:</b> ${esc(c.lim)}</p><small>Base técnica: ${esc(c.src)}</small></div>`).join('')}</div>`;
          box.querySelectorAll('.calc').forEach(card => { const c = C.CALCS.find(x => x.id === card.dataset.c); const run = () => { const x = {}; card.querySelectorAll('[data-v]').forEach(i => x[i.dataset.v] = Number(i.value)); try { const r = c.calc(x); card.querySelector('output').innerHTML = `<b>${U.num(r.r, 2)} ${esc(r.u)}</b><br><small>${esc(r.det)}</small>`; } catch (e) { card.querySelector('output').textContent = 'Revisa los datos.'; } }; card.oninput = run; run(); });
        },
        prog: box => { box.innerHTML = `<p>Los contenidos se organizan según la programación didáctica que facilite el profesorado. ${prog.length ? '' : '<b>No se ha importado ninguna programación:</b> el instructor puede importarla en Panel del instructor › Currículo. No se incluyen resultados de aprendizaje ni criterios de evaluación inventados.'}</p>` + ui.table(prog, [{ l: 'Código', k: 'codigo' }, { l: 'Tipo', k: 'tipo' }, { l: 'Descripción', k: 'texto' }], { empty: 'Sin programación importada.' }); },
        norm: box => { box.innerHTML = `<ul class="links">${R.REF_NORMA.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul><p class="note">Consulta siempre la versión consolidada vigente en el boletín oficial.</p>`; },
        glos: box => { box.innerHTML = `<dl class="dl">${C.GLOSARIO.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`; }
      };
      const go = t => { el.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.t === t)); T[t](el.querySelector('#ac')); };
      el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => go(b.dataset.t)); go('pres'); return {};
    }
  });

  /* ---------- EVALUACIÓN Y DEBRIEFING ---------- */
  R.register({
    id: 'evaluacion', n: 'Evaluación y debriefing', grp: 'Formación', mount(el) {
      el.innerHTML = `<div class="bar"><select id="eInc"><option value="">Todas las emergencias</option>${R.all('incidentes').map(i => `<option value="${i.id}">${esc(i.num)} · ${esc(C.it(i.tipo).n)}</option>`).join('')}</select><button id="ePdf">Informe PDF</button><button id="eCsv">Cronología CSV</button></div><div id="eRes"></div><h3>Reproducción cronológica</h3><div class="replay"><input type="range" id="eT" min="0" max="1000" value="1000" aria-label="Momento"><output id="eTo"></output></div><div id="eLog" class="log"></div>`;
      const $ = s => el.querySelector(s);
      const evs = () => R.all('eventos').filter(e => !$('#eInc').value || e.inc === $('#eInc').value).sort((a, b) => a.sim - b.sim);
      const met = () => {
        const id = $('#eInc').value; const incs = id ? [R.get('incidentes', id)] : R.all('incidentes');
        return incs.filter(Boolean).map(i => { const ms = R.find('movilizaciones', m => m.inc === i.id && m.fase !== 'Cancelada'); const v = E.valorar(i); const prim = ms.sort((a, b) => a.tGestion - b.tGestion)[0]; const llg = ms.filter(m => m.tLlegada).sort((a, b) => a.tLlegada - b.tLlegada)[0]; const dec = R.find('decisiones', d => d.inc === i.id); return { id: i.id, num: i.num, tipo: C.it(i.tipo).n, reaccion: prim ? prim.tGestion - i.tAviso : null, llegada: llg ? llg.tLlegada - i.tAviso : null, n: ms.length, faltan: v.faltan.length, innec: v.innecesarios.length, exceso: v.exceso.length, sinJust: dec.filter(d => d.tipo === 'movilizar' && !String(d.justificacion || '').trim()).length, coste: U.sum(R.find('gastos', g => g.inc === i.id), g => g.importe), pma: !!i.pma, crm: !!i.crm, msgs: R.find('mensajes', m => m.inc === i.id).length }; });
      };
      const draw = () => {
        const rows = met();
        $('#eRes').innerHTML = ui.table(rows, [{ l: 'Emergencia', k: 'num' }, { l: 'Tipo', k: 'tipo' }, { l: 'Tiempo de reacción', v: r => U.fmtDur(r.reaccion) }, { l: 'Primera llegada', v: r => U.fmtDur(r.llegada) }, { l: 'Recursos', k: 'n' }, { l: 'Necesidades sin cubrir', h: r => r.faltan ? `<span class="err">${r.faltan}</span>` : '<span class="okc">0</span>' }, { l: 'Innecesarios / exceso', h: r => (r.innec + r.exceso) ? `<span class="warn">${r.innec}/${r.exceso}</span>` : '0' }, { l: 'Sin justificar', k: 'sinJust' }, { l: 'PMA / CRM', v: r => (r.pma ? 'Sí' : 'No') + ' / ' + (r.crm ? 'Sí' : 'No') }, { l: 'Mensajes', k: 'msgs' }, { l: 'Coste', v: r => U.eur(r.coste) }], { empty: 'Sin emergencias registradas.' }) + `<p class="note">Indicadores automáticos de apoyo. La calificación la valida el profesorado con su rúbrica.</p>`;
        replay();
      };
      const replay = () => { const e = evs(); if (!e.length) { $('#eLog').innerHTML = '<p class="empty">Sin eventos.</p>'; return; } const t0 = e[0].sim, t1 = e.at(-1).sim; const t = t0 + (t1 - t0) * $('#eT').value / 1000; $('#eTo').textContent = U.fmtT(t); $('#eLog').innerHTML = e.filter(x => x.sim <= t).map(x => `<div class="ev ev-${esc(x.tipo)}"><time>${U.fmtT(x.sim)}</time> <b>${esc(x.usuario || '')}</b> ${esc(x.texto)}</div>`).join(''); };
      $('#eT').oninput = replay; $('#eInc').onchange = draw;
      $('#ePdf').onclick = () => { const rows = met(); ui.pdf('informe_evaluacion.pdf', 'Informe de evaluación y debriefing', [{ h: 'Indicadores por emergencia', rows: [['Emergencia', 'Reacción', 'Llegada', 'Recursos', 'Sin cubrir', 'Coste'], ...rows.map(r => [r.num, U.fmtDur(r.reaccion), U.fmtDur(r.llegada), r.n, r.faltan, U.eur(r.coste)])] }, { h: 'Cronología', rows: evs().map(e => [U.fmtT(e.sim), e.usuario, e.texto]) }]); };
      $('#eCsv').onclick = () => R.download('cronologia.csv', ui.csv(evs(), [{ l: 'Hora simulada', v: e => U.fmtT(e.sim) }, { l: 'Hora real', v: e => U.fmtT(e.real) }, { l: 'Usuario', k: 'usuario' }, { l: 'Tipo', k: 'tipo' }, { l: 'Texto', k: 'texto' }]), 'text/csv');
      draw(); return { refresh: draw };
    }
  });

  /* ---------- PANEL DEL INSTRUCTOR ---------- */
  R.register({
    id: 'instructor', n: 'Panel del instructor', grp: 'Formación', soloInstructor: true, mount(el) {
      el.innerHTML = `<div class="tabs"><button class="on" data-t="dat">Datos y ejercicio</button><button data-t="esc">Escenarios e incidencias</button><button data-t="alu">Grupos y alumnado</button><button data-t="cur">Currículo</button><button data-t="cal">Calificaciones</button></div><div id="ip"></div>`;
      let cur; const T = {
        dat: box => {
          box.innerHTML = `<div class="cards"><div class="card"><h4>Datos de referencia documentados</h4><p>${R.REF_BASES.length} instalaciones y organismos con fuente, enlace y nivel de fiabilidad. Las ubicaciones no publicadas quedan pendientes de verificar.</p><button class="pri" id="dRef">Cargar / actualizar referencias</button></div>
            <div class="card"><h4>Inventario policial de Canarias</h4><p>${window.R360_POLICIA ? window.R360_POLICIA.registros.length : 0} dependencias (Policía Nacional, Guardia Civil, Policías Locales y Policía Canaria) con dirección pública y fuente. Entran como <b>no habilitadas para movilización</b> y sin vehículos ni dotación reales.</p><button class="pri" id="dPol">Cargar inventario policial</button><p class="note">Fuente: inventario aportado por el docente (consulta 19/12/2026). Requiere confirmación del instructor.</p></div>
            <div class="card"><h4>Bomberos y extinción (inventario específico)</h4><p>${window.R360_BOM ? window.R360_BOM.registros.length : 0} registros: parques profesionales, retenes, voluntarios, bases forestales, SSEI de Aena y proyectos. Solo se dibujan los que tienen coordenada validada; el resto queda «pendiente de ubicar» hasta que lo fijes con «Ubicar / trasladar».</p><button class="pri" id="dBom">Cargar inventario de bomberos</button><p class="note">Material docente (${window.R360_BOM?.fecha_consulta || ''}). No es un censo oficial ni disponibilidad real.</p></div>
            <div class="card"><h4>Grupos de emergencias (inventario complementario)</h4><p>${window.R360_COMP ? window.R360_COMP.registros.length : 0} registros: bomberos, GES, UAE, forestales, SUC, hospitales, Salvamento Marítimo, UME, GREIM, SAR, SSEI de Aena, CECOES y CECOPIN. Sin vehículos ni dotación reales; no habilitados para movilización.</p><button class="pri" id="dComp">Cargar inventario complementario</button><p class="note">Fuente: inventario aportado por el docente (${window.R360_COMP?.fecha || ''}). Ninguna coordenada verificada; ${window.R360_COMP?.grupos_pendientes?.length || 0} grupos pendientes de completar.</p></div>
            <div class="card"><h4>Protección Civil y voluntariado</h4><p>${window.R360_PC ? window.R360_PC.registros.length : 0} registros (agrupaciones de Protección Civil, voluntariado de emergencias, Cruz Roja y bomberos voluntarios). Entran <b>no habilitados para movilización</b>, sin vehículos ni personal reales.</p><button class="pri" id="dPC">Cargar inventario de Protección Civil</button><p class="note">Fuente: inventario aportado por el docente. No es un censo oficial; requiere confirmación del instructor.</p></div>
            <div class="card"><h4>Localizar bases sin coordenadas</h4><p>Busca cada dirección en CartoCiudad (IGN) y OpenStreetMap y <b>propone</b> un punto dentro de su municipio. Queda marcado como «ubicación propuesta, pendiente de confirmar»: revísalo con «Ubicar / trasladar» en Bases operativas.</p><button class="pri" id="dGeo">Localizar automáticamente</button><p id="dGeoP" class="note"></p></div>
            <div class="card"><h4>Dotación de simulación</h4><p>Crea bases, vehículos, personal ficticio, equipos y almacén <b>marcados como simulados</b>, ubicados en el centro aproximado de municipios (IGN). No representan recursos reales.</p><label>Islas <select id="dIs" multiple size="4">${C.ISLAS.slice(0, 7).map(i => `<option selected>${i}</option>`).join('')}</select></label><button class="pri" id="dSim">Generar dotación de simulación</button></div>
            <div class="card"><h4>Reloj y ejercicio</h4><p>Hora simulada: <b id="dClk"></b></p><label>Fijar hora de inicio <input type="datetime-local" id="dT"></label><button id="dSet">Fijar</button><label>Factor meteorológico <input type="number" step="0.05" id="dMet" value="${E.factores().meteo}"></label><label>Factor tráfico <input type="number" step="0.05" id="dTra" value="${E.factores().trafico}"></label><button id="dFac">Aplicar factores</button></div>
            <div class="card"><h4>Borrar datos del espacio «${esc(R.session.ws)}»</h4><p>Elimina operaciones (emergencias, movilizaciones, eventos) conservando bases, flota y personal.</p><button id="dOps" class="ghost">Reiniciar operaciones</button></div></div>`;
          const clk = () => box.querySelector('#dClk') && (box.querySelector('#dClk').textContent = U.fmtT(R.clock.now())); clk(); const off = R.on('tick', clk);
          box.querySelector('#dRef').onclick = () => { R.mods.admin.cargarRef(); };
          box.querySelector('#dPol').onclick = () => R.mods.admin.cargarPolicia();
          box.querySelector('#dBom').onclick = () => R.mods.admin.cargarBomberos();
          box.querySelector('#dComp').onclick = () => R.mods.admin.cargarPolicia(window.R360_COMP, 'complementario de grupos de emergencias', 'comp-');
          box.querySelector('#dPC').onclick = () => R.mods.admin.cargarPolicia(window.R360_PC, 'de Protección Civil y voluntariado', 'pc-');
          box.querySelector('#dGeo').onclick = e => R.mods.admin.geolocalizar(e.target, box.querySelector('#dGeoP'));
          box.querySelector('#dSim').onclick = () => R.mods.admin.generarSim([...box.querySelector('#dIs').selectedOptions].map(o => o.value));
          box.querySelector('#dSet').onclick = () => { const v = box.querySelector('#dT').value; if (v) { R.clock.reset(new Date(v).getTime()); ui.toast('Hora simulada fijada'); } };
          box.querySelector('#dFac').onclick = () => { R.setCfg('factores', Object.assign(E.factores(), { meteo: +box.querySelector('#dMet').value, trafico: +box.querySelector('#dTra').value })); R.log('instructor', 'Factores de simulación modificados'); ui.toast('Factores aplicados'); };
          box.querySelector('#dOps').onclick = async () => { if (await ui.confirm('¿Borrar emergencias, movilizaciones, mensajes, eventos y gastos? Bases, flota y personal se conservan.')) { ['incidentes', 'movilizaciones', 'mensajes', 'eventos', 'gastos', 'decisiones', 'puntos', 'cortes', 'solicitudesMat'].forEach(c => R.all(c).forEach(x => R.del(c, x.id, { noHist: true }))); R.all('vehiculos').forEach(v => R.put('vehiculos', Object.assign({}, v, { estado: 'Disponible', movAct: null, pos: null }), { noHist: true })); R.all('personal').forEach(p => p.disp === 'En intervención' && R.put('personal', Object.assign({}, p, { disp: 'Disponible', servicioDesde: null }), { noHist: true })); ui.toast('Operaciones reiniciadas'); } };
          return { draw: () => { }, destroy: off };
        },
        esc: box => {
          box.innerHTML = `<div class="bar"><button class="pri" id="iNow">Introducir incidencia ahora</button><button id="iGC1">Crear escenario de prueba: AMV GC-1 Telde</button></div><div id="iEsc"></div>`;
          box.querySelector('#iGC1').onclick = () => { if (R.all('escenarios').some(e => e.plantilla === 'gc1-telde')) return ui.toast('El escenario ya existe.'); R.put('escenarios', { plantilla: 'gc1-telde', nombre: 'AMV en la GC-1 (Telde) — escenario didáctico ficticio', tipo: 'amv', dificultad: 'Intermedio', modalidad: 'Práctica guiada', ubic: null, sinUbicar: true, afectados: 10, carretera: 'GC-1', objetivos: 'Localizar el accidente, valorar, seleccionar y movilizar recursos adecuados, gestionar accesos y cortes, coordinar la llegada.', condiciones: 'Se recibe aviso a través del CECOES 1-1-2 Canarias por una colisión múltiple en la GC-1, a la altura del municipio de Telde, en Gran Canaria. Según las primeras informaciones, existen ocho vehículos implicados y un balance provisional de diez víctimas de diversa consideración, algunas de ellas atrapadas en el interior de los vehículos. Se informa de la presencia de combustible derramado, restos de vehículos sobre la calzada y dificultades de acceso para los servicios de emergencia. Información provisional pendiente de confirmación por los primeros intervinientes.', duracion: 90, inyecciones: [{ min: 15, tipo: 'Información contradictoria', texto: 'Un segundo alertante indica que el accidente está en sentido contrario al comunicado.' }, { min: 25, tipo: 'Aparición de nuevas víctimas', texto: 'Se localizan dos ocupantes más en un vehículo volcado.', n: 2 }], fiab: 'simulado' }); ui.toast('Escenario GC-1 Telde creado. Inícialo y localiza el accidente desde la ficha del incidente.'); };
          box.querySelector('#iNow').onclick = async () => { const v = await ui.editForm('Incidencia dinámica', [{ k: 'tipo', l: 'Incidencia', t: 'select', o: E.LIB_INY, req: 1 }, { k: 'texto', l: 'Texto para el alumnado', t: 'textarea' }, { k: 'inc', l: 'Emergencia afectada', t: 'ref', col: 'incidentes', lab: i => i.num }, { k: 'veh', l: 'Vehículo afectado', t: 'ref', col: 'vehiculos', lab: v => v.indicativo }, { k: 'enlace', l: 'Enlace marítimo', t: 'ref', col: 'enlacesMar' }, { k: 'ubic', l: 'Ubicación (cortes)', t: 'loc' }, { k: 'radio', l: 'Radio (m)', t: 'number' }, { k: 'n', l: 'Nº de nuevas víctimas', t: 'number' }]); if (v) ui.toast('Efecto: ' + E.lanzar(v)); };
          return ui.crud(box.querySelector('#iEsc'), { col: 'escenarios', title: 'Escenario', fields: [{ k: 'nombre', l: 'Nombre', req: 1 }, { k: 'tipo', l: 'Tipología principal', t: 'select', o: C.INC_TIPOS.map(t => [t.id, t.n]) }, { k: 'dificultad', l: 'Dificultad', t: 'select', o: ['Básico', 'Intermedio', 'Avanzado', 'Experto'] }, { k: 'modalidad', l: 'Modalidad', t: 'select', o: ['Demostración', 'Práctica guiada', 'Práctica libre', 'Trabajo individual', 'Trabajo cooperativo', 'Simulación multijugador', 'Evaluación continua'] }, { k: 'ubic', l: 'Ubicación', t: 'loc' }, { k: 'objetivos', l: 'Objetivos', t: 'textarea' }, { k: 'condiciones', l: 'Condiciones iniciales', t: 'textarea' }, { k: 'duracion', l: 'Duración máxima (min)', t: 'number' }, { k: 'criterios', l: 'Criterios de evaluación (vincular a los importados)', t: 'multi', o: () => R.all('curriculo').filter(c => c.tipo === 'CE').map(c => [c.id, c.codigo + ' ' + c.texto.slice(0, 60)]) }, { k: 'inyTxt', l: 'Incidencias programadas: una por línea «minuto | tipo | texto»', t: 'textarea', rows: 5 }], beforeSave: o => { o.inyecciones = (o.inyTxt || '').split('\n').filter(Boolean).map(l => { const [m, t, x] = l.split('|').map(s => (s || '').trim()); return { min: +m || 0, tipo: t, texto: x }; }); }, cols: [{ l: 'Escenario', k: 'nombre' }, { l: 'Dificultad', k: 'dificultad' }, { l: 'Modalidad', k: 'modalidad' }, { l: 'Incidencias', v: r => (r.inyecciones || []).length }, { l: 'Estado', v: r => r.activo ? 'En curso desde ' + U.fmtHM(r.t0) : 'Preparado' }], acts: r => `<button class="sm pri" data-a="ini">${r.activo ? 'Detener' : 'Iniciar'}</button> <button class="sm" data-a="dup">Duplicar</button> <button class="sm" data-a="exp">Exportar</button> `, onAct: async (a, r) => { if (a === 'ini') { if (!r.activo) { const t0 = R.clock.now(); R.put('escenarios', Object.assign({}, r, { activo: true, t0, inyecciones: (r.inyecciones || []).map(i => Object.assign({}, i, { lanzada: null })) })); { const i = R.put('incidentes', { tipo: r.tipo, ubic: U.hasLoc(r.ubic) ? r.ubic : null, afectados: r.afectados ?? null, carretera: r.carretera || '', riesgos: r.tipo === 'amv' ? ['Atrapados', 'Combustible derramado', 'Restos en calzada', 'Dificultad de acceso'] : [], alertante: 'CECOES 1-1-2 Canarias (aviso simulado)', num: 'INC-' + new Date(t0).getFullYear() + '-' + String(R.all('incidentes').length + 1).padStart(4, '0'), tAviso: t0, estado: U.hasLoc(r.ubic) ? 'Abierto' : 'Pendiente de localizar', gravedad: 'Grave', prioridad: '1', descripcion: r.condiciones, plan: C.it(r.tipo).plan, escenario: r.id }); R.log('aviso', 'Escenario iniciado: ' + r.nombre, { inc: i.id }); R.put('mensajes', { de: 'Aviso (escenario)', a: 'Central', canal: 'Aviso', prioridad: 'Urgente', texto: r.condiciones, inc: i.id, sim: t0, entrante: true }, { noHist: true }); R.audio.say('Nuevo aviso. ' + (r.condiciones || C.it(r.tipo).n), 'alta'); } R.clock.play(); } else R.put('escenarios', Object.assign({}, r, { activo: false })); } if (a === 'dup') { const n = U.clone(r); delete n.id; n.nombre += ' (copia)'; n.activo = false; R.put('escenarios', n); } if (a === 'exp') R.download((r.nombre || 'escenario') + '.json', JSON.stringify(r, null, 1), 'application/json'); } });
        },
        alu: box => { box.innerHTML = '<h4>Grupos</h4><div id="ag"></div><h4>Alumnado</h4><div id="aa"></div>'; const a = ui.crud(box.querySelector('#ag'), { col: 'grupos', title: 'Grupo', fields: [{ k: 'nombre', l: 'Grupo', req: 1 }, { k: 'curso', l: 'Curso' }], cols: [{ l: 'Grupo', k: 'nombre' }, { l: 'Curso', k: 'curso' }, { l: 'Alumnado', v: g => R.find('alumnos', x => x.grupo === g.id).length }] }); const b = ui.crud(box.querySelector('#aa'), { col: 'alumnos', title: 'Alumno/a', fields: [{ k: 'nombre', l: 'Nombre', req: 1 }, { k: 'grupo', l: 'Grupo', t: 'ref', col: 'grupos', req: 1 }], cols: [{ l: 'Nombre', k: 'nombre' }, { l: 'Grupo', v: x => R.get('grupos', x.grupo)?.nombre }] }); return { draw: () => { a.draw(); b.draw(); } }; },
        cur: box => { box.innerHTML = `<p>Importa la programación didáctica oficial facilitada por el docente. Formato: una línea por elemento «TIPO;CÓDIGO;TEXTO» (TIPO = RA, CE o UT). No se incorporan resultados ni criterios inventados.</p><textarea id="ct" rows="6" style="width:100%" placeholder="RA;RA1;…&#10;CE;RA1.a;…"></textarea><button class="pri" id="ci">Importar</button><div id="cl"></div>`; const draw = () => box.querySelector('#cl').innerHTML = ui.table(R.all('curriculo'), [{ l: 'Tipo', k: 'tipo' }, { l: 'Código', k: 'codigo' }, { l: 'Texto', k: 'texto' }], { empty: 'Sin elementos importados.' }); box.querySelector('#ci').onclick = () => { const n = box.querySelector('#ct').value.split('\n').map(l => l.split(';')).filter(x => x.length >= 3).map(([t, c, ...x]) => R.put('curriculo', { tipo: t.trim().toUpperCase(), codigo: c.trim(), texto: x.join(';').trim() })).length; ui.toast(n + ' elementos importados'); draw(); }; draw(); return { draw }; },
        cal: box => ui.crud(box, { col: 'calificaciones', title: 'Calificación', fields: [{ k: 'alumno', l: 'Alumno/a', t: 'ref', col: 'alumnos', req: 1 }, { k: 'escenario', l: 'Escenario', t: 'ref', col: 'escenarios' }, { k: 'nota', l: 'Nota (0-10)', t: 'number', step: 0.1, req: 1 }, { k: 'comentarios', l: 'Comentarios individualizados', t: 'textarea' }, { k: 'mejoras', l: 'Propuestas de mejora', t: 'textarea' }, { k: 'justif', l: 'Justificación de la modificación', t: 'textarea' }, { k: 'validada', l: 'Validada por el instructor', t: 'bool' }], cols: [{ l: 'Alumno/a', v: r => R.get('alumnos', r.alumno)?.nombre }, { l: 'Escenario', v: r => R.get('escenarios', r.escenario)?.nombre || '—' }, { l: 'Nota', k: 'nota' }, { l: 'Validada', v: r => r.validada ? 'Sí' : 'No' }], tools: '<button class="xl">Exportar Excel</button>' })
      };
      const go = t => { cur?.destroy?.(); el.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x.dataset.t === t)); cur = T[t](el.querySelector('#ip')); const xl = el.querySelector('.xl'); if (xl) xl.onclick = () => ui.xlsx('calificaciones.xlsx', [{ name: 'Calificaciones', rows: [['Alumno', 'Grupo', 'Escenario', 'Nota', 'Validada', 'Comentarios'], ...R.all('calificaciones').map(r => [R.get('alumnos', r.alumno)?.nombre, R.get('grupos', R.get('alumnos', r.alumno)?.grupo)?.nombre, R.get('escenarios', r.escenario)?.nombre, r.nota, r.validada ? 'Sí' : 'No', r.comentarios])] }]); };
      el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => go(b.dataset.t)); go('dat');
      return { refresh: () => cur?.draw?.(), destroy: () => cur?.destroy?.() };
    }
  });

  /* ---------- CONFIGURACIÓN Y ADMINISTRACIÓN ---------- */
  /* Inventario policial aportado por el docente: bases sin coordenadas, no movilizables hasta que el instructor las confirme */
  const CATORG = { BOM: 'Bomberos', GES: 'Medios aéreos de emergencia', UAE: 'Apoyo a emergencias', FOR: 'Forestal', EIRIF: 'Forestal', BRIF: 'Forestal', SUCA: 'Sanitario', SUC: 'Sanitario', HOSP: 'Sanitario', MAR: 'Salvamento marítimo', MARA: 'Salvamento marítimo', MARLOG: 'Salvamento marítimo', CCS: 'Salvamento marítimo', UME: 'Militar', GREIM: 'Seguridad', UHEL: 'Seguridad', SAR: 'Militar', RCC: 'Militar', SSEI: 'Aeropuerto', CECOES: 'Coordinación', CECOPIN: 'Coordinación' };
  /* Evita duplicar instalaciones ya presentes en las referencias documentadas: mismo municipio y misma familia de servicio */
  const FAM = b => { const t = ((b.organismo || '') + ' ' + (b.nombre || '') + ' ' + (b.tipo || '')).toLowerCase(); return /cecoes|1-1-2/.test(t) ? 'cecoes' : /hospital/.test(t) ? 'hosp' : /salvamento mar|sasemar/.test(t) ? 'mar' : /\bges\b|grupo de emergencias y salvamento/.test(t) ? 'ges' : /\bume\b|militar de emergencias/.test(t) ? 'ume' : /bomber|consorcio de emergencias/.test(t) && /parque|base|retén|reten/.test(t) ? 'bom' : null; };
  const duplicado = (r, cat) => { if (r.categoria_simulador && !['BOM', 'HOSP', 'CCS', 'CECOES', 'GES', 'MAR', 'UME'].includes(r.categoria_simulador)) return null; const f = FAM({ organismo: r.cuerpo, nombre: r.nombre, tipo: r.tipo }); if (!f || !r.municipio) return null; return R.all('bases').find(b => /^ref-/.test(b.id) && b.municipio === r.municipio && FAM(b) === f && (f !== 'bom' || (b.organismo || '').split(' ').slice(0, 3).join(' ') === String(r.cuerpo).split(' ').slice(0, 3).join(' '))) || null; };
  const cargarPolicia = (P = window.R360_POLICIA, etiqueta = 'policial', pref = 'pol-') => {
    if (!P) return ui.toast('No se encuentra el inventario ' + etiqueta + '.', 'err');
    const EST = { direccion_o_recinto_documentado: 'Dirección o recinto documentado', ubicacion_pendiente: 'Ubicación pendiente', localidad_documentada: 'Solo localidad documentada', historico_pendiente_comprobar_solapamiento: 'Histórico: comprobar si sigue activo y si se solapa con otro registro', en_obras_apertura_no_confirmada: 'En obras, apertura no confirmada', anunciada_apertura_no_confirmada: 'Apertura anunciada, no confirmada', contacto_entidad: 'Contacto de la entidad (sin dirección de base)', direccion_pendiente: 'Dirección pendiente', referencia_cartografica: 'Referencia cartográfica', referencia_documental_antigua: 'Referencia documental antigua', contacto_administrativo: 'Contacto administrativo', direccion_entidad: 'Dirección de la entidad', ubicacion_aproximada: 'Ubicación aproximada', existencia_historica: 'Existencia histórica (comprobar si sigue activa)', existencia_pendiente: 'Existencia pendiente de confirmar', domicilio_social: 'Domicilio social', referencia_prensa: 'Referencia de prensa', direccion_oficial: 'Dirección oficial publicada', directorio_oficial_revalidar: 'Directorio oficial (revalidar)', direccion_oficial_revalidar: 'Dirección oficial (revalidar)', referencia_no_oficial_revalidar: 'Referencia no oficial (revalidar)', referencia_cartografica_revalidar: 'Referencia cartográfica (revalidar)', direccion_en_conflicto: 'Dirección en conflicto entre fuentes', apertura_o_disponibilidad_por_confirmar: 'Apertura o disponibilidad por confirmar', ubicacion_pendiente: 'Ubicación pendiente', proyecto_no_habilitar: 'Proyecto: no habilitar' };
    let n = 0, ya = 0;
    P.registros.forEach(r => {
      const id = pref + r.id; if (R.get('bases', id)) { ya++; return; }
      if (pref === 'comp-') { const dup = duplicado(r); if (dup) { if (!dup.idInventario) R.put('bases', Object.assign({}, dup, { idInventario: r.id, direccion: dup.direccion && dup.direccion !== 'Pendiente de verificar' ? dup.direccion : (r.direccion || dup.direccion), fuentesInventario: r.fuentes || [], obs: [dup.obs, 'Coincide con ' + r.id + ' del inventario complementario (no se duplica).'].filter(Boolean).join(' ') }), { motivo: 'Enlace con inventario complementario' }); ya++; return; } }
      const oficial = /^direccion_oficial$/.test(r.estado_verificacion); const pub = r.latitud != null && r.longitud != null;
      R.put('bases', { id, nombre: r.nombre, organismo: r.cuerpo, tipoOrg: pref === 'comp-' ? (CATORG[r.categoria_simulador] || 'Otro') : etiqueta === 'policial' ? 'Seguridad' : 'Protección civil y voluntariado', cat: r.categoria_simulador || null, modoDesplazamiento: r.modo_desplazamiento || null, canalActivacion: r.canal_activacion || null, tipo: etiqueta !== 'policial' ? (r.tipo || r.cuerpo) : r.tipo === 'Jefatura' ? 'Jefatura de Policía Local' : (r.cuerpo === 'Guardia Civil' ? 'Puesto / unidad de Guardia Civil' : 'Dependencia policial'), isla: r.isla, municipio: r.municipio, localidad: r.localidad, direccion: r.direccion || 'Pendiente de verificar', fiab: oficial ? 'oficial' : 'pendiente', verificacion: EST[r.estado_verificacion] || r.estado_verificacion, fuente: 'Inventario ' + etiqueta + ' GE6 (docente, ' + P.fecha + ')', url: (r.fuentes || [])[0] || '', fuentes: r.fuentes || [], googleMaps: r.google_maps_busqueda || '', obs: [r.nota, 'Coordenadas no verificadas. Sin vehículos ni dotación reales asignados.'].filter(Boolean).join(' '), origen: 'inventario-' + (pref === 'comp-' ? 'complementario' : etiqueta === 'policial' ? 'policial' : 'pc'), activa: !/proyecto_no_habilitar|en_obras|anunciada_apertura/.test(r.estado_verificacion), habilitadaMovilizacion: false, requiereConfirmacion: true, ubic: window.R360_UBIC?.[id] ? (u => (w => ({ lat: u[0], lng: u[1], isla: w?.isla || r.isla, municipio: w?.municipio || r.municipio, direccion: r.direccion || '', prov: u[2], precision: u[3] + ' · propuesta automática pendiente de confirmar', validada: false }))(R.map.where(u[0], u[1])))(window.R360_UBIC[id]) : pub ? (w => ({ lat: r.latitud, lng: r.longitud, isla: w?.isla || r.isla, municipio: w?.municipio || r.municipio, direccion: r.direccion || '', prov: 'Coordenadas publicadas en la fuente', precision: 'según la fuente · propuesta pendiente de confirmar', validada: false }))(R.map.where(r.latitud, r.longitud)) : null, competencias: r.competencias ? r.competencias + ' (según el inventario; pendiente de verificar)' : etiqueta === 'policial' ? 'Seguridad ciudadana y funciones del cuerpo según su normativa (no se detallan aquí).' : 'Apoyo a los servicios de emergencia según su normativa y su plan municipal; el voluntariado no realiza tareas que requieran cualificación profesional específica.', capacidades: 'Pendiente de verificar', recursosPublicados: 'No publicados en la fuente consultada' }, { motivo: 'Carga del inventario ' + etiqueta }); n++;
    });
    R.log('admin', `Inventario ${etiqueta}: ${n} registros nuevos (${ya} ya existían). Pendientes de localizar y confirmar.`);
    ui.toast(`Inventario ${etiqueta}: ${n} registros cargados${ya ? `, ${ya} ya estaban` : ''}. Pulsa «Localizar automáticamente» para proponer su ubicación.`);
  };
  /* INVENTARIO DE BOMBEROS: reglas propias del fichero → solo se dibuja con coordenada validada (o fijada por el instructor); nunca centro de municipio ni de aeropuerto */
  const cargarBomberos = (P = window.R360_BOM) => {
    if (!P) return ui.toast('No se encuentra el inventario de bomberos.', 'err');
    const nn = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const famR = r => r.tipo === 'proyecto_no_operativo' ? null : r.tipo === 'voluntario' ? 'vol' : r.tipo === 'forestal' ? 'for' : r.tipo === 'aeroportuario' ? 'ssei' : 'bom';
    const famB = b => b.cat === 'BOM' ? 'bom' : ['FOR', 'EIRIF', 'BRIF'].includes(b.cat) ? 'for' : b.cat === 'SSEI' ? 'ssei' : /^pc-/.test(b.id) && /bomberos voluntarios/i.test((b.nombre || '') + ' ' + (b.organismo || '')) ? 'vol' : /^ref-/.test(b.id) && FAM(b) === 'bom' ? 'bom' : null;
    const pal = t => new Set(nn(t).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !/^(parque|bomberos|base|calle|avenida|de|del|las|los|forestal|voluntarios)$/.test(w)));
    const usados = new Set(); let n = 0, ya = 0, sust = 0, conPunto = 0;
    const CAT = r => r.tipo === 'voluntario' ? 'BOMV' : r.tipo === 'aeroportuario' ? 'SSEI' : r.tipo === 'forestal' ? (/eirif/i.test(r.nombre) ? 'EIRIF' : /brif\b/i.test(r.nombre) && !/brifor/i.test(r.nombre) ? 'BRIF' : 'FOR') : 'BOM';
    const TIPO = { urbano_profesional: 'Parque profesional', reten_profesional: 'Retén profesional', voluntario: 'Bomberos voluntarios', forestal: 'Base forestal', aeroportuario: 'SSEI aeroportuario', insular_intervencion: 'Intervención insular', proyecto_no_operativo: 'Proyecto (no operativo)' };
    P.registros.forEach(r => {
      const id = 'bom-' + r.id; if (R.get('bases', id)) { ya++; return; }
      /* duplicados: misma familia de servicio y mismo municipio en inventarios anteriores */
      const f = famR(r), mun = nn(r.municipio);
      let dup = null, extra = [];
      if (f && mun) {
        const cand = R.all('bases').filter(b => !usados.has(b.id) && b.activa !== false && famB(b) === f && mun.split(' / ').some(m => nn(b.municipio) === m.trim()));
        const pr = pal(r.nombre + ' ' + (r.localidad || '') + ' ' + (r.direccion || ''));
        const sc = b => [...pal(b.nombre + ' ' + (b.localidad || '') + ' ' + (b.direccion || ''))].filter(w => pr.has(w)).length;
        dup = cand.length === 1 ? cand[0] : cand.map(b => [b, sc(b)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
        extra = cand.filter(b => b !== dup && sc(b) >= 2 && !(b.ubic?.validada || b.fiab === 'instructor'));
      }
      if (dup && (dup.ubic?.validada || dup.fiab === 'instructor')) { usados.add(dup.id); R.put('bases', Object.assign({}, dup, { idBomberos: r.id, obs: [dup.obs, 'Coincide con ' + r.id + ' del inventario de bomberos (se conserva esta ficha validada).'].filter(Boolean).join(' ') }), { motivo: 'Enlace con inventario de bomberos' }); ya++; return; }
      const ver = r.coordenadas_verificadas === true && r.latitud != null && r.longitud != null;
      const w = ver ? R.map.where(r.latitud, r.longitud) : null;
      const activa = !/proyecto_no_operativo/.test(r.tipo) && !/no_habilitar|cierre_reportado/.test(r.situacion_operativa_publicada || '');
      R.put('bases', { id, nombre: r.nombre, organismo: r.organismo || r.cuerpo, tipoOrg: 'Bomberos', cat: CAT(r), tipo: TIPO[r.tipo] || r.tipo, isla: r.isla, municipio: r.municipio || 'Pendiente de verificar', localidad: r.localidad, direccion: r.direccion || 'Pendiente de verificar',
        fiab: 'pendiente', verificacion: String(r.estado_verificacion || '').replace(/_/g, ' '), precisionFuente: String(r.precision_ubicacion || '').replace(/_/g, ' '), situacionPublicada: String(r.situacion_operativa_publicada || '').replace(/_/g, ' '),
        fuente: 'Inventario de bomberos GE6 (docente, ' + P.fecha_consulta + ')', url: (r.fuentes || [])[0] || '', fuentes: r.fuentes || [], googleMaps: r.google_maps_busqueda || '',
        obs: [r.nota, ver ? 'Coordenadas publicadas en fuente documental oficial; no comprobación física actual. Revisar acceso rodado.' : 'Sin coordenada validada: no se dibuja en el mapa hasta que el instructor la fije con «Ubicar / trasladar».', 'Sin vehículos ni dotación reales.'].filter(Boolean).join(' '),
        competencias: (r.competencias_orientativas || []).join('; ') + ((r.competencias_orientativas || []).length ? ' (orientativo)' : ''), capacidades: 'Pendiente de verificar', recursosPublicados: 'No publicados en la fuente consultada',
        origen: 'inventario-bomberos', activa, habilitadaMovilizacion: false, requiereConfirmacion: true, requiereCalendario: /reten/.test(r.tipo) && /temporal|estacional/.test(r.situacion_operativa_publicada || ''), soloUbicValidada: true, sustituyeA: dup?.id || null,
        ubic: ver ? { lat: r.latitud, lng: r.longitud, isla: w?.isla || r.isla, municipio: w?.municipio || r.municipio, direccion: r.direccion || '', prov: 'Coordenadas publicadas en fuente documental', precision: 'publicada en la fuente · pendiente de confirmar por el instructor', validada: false } : null }, { motivo: 'Carga del inventario de bomberos' });
      n++; if (ver) conPunto++;
      extra.forEach(b => { usados.add(b.id); R.put('bases', Object.assign({}, b, { activa: false, sustituidoPor: id, obs: [b.obs, 'Sustituida por ' + id + ' (inventario de bomberos). Se oculta para no duplicar.'].filter(Boolean).join(' ') }), { motivo: 'Duplicado sustituido por inventario de bomberos' }); sust++; });
      if (dup) { usados.add(dup.id); R.put('bases', Object.assign({}, dup, { activa: false, sustituidoPor: id, obs: [dup.obs, 'Sustituida por ' + id + ' (inventario de bomberos, más específico). Se oculta para no duplicar.'].filter(Boolean).join(' ') }), { motivo: 'Duplicado sustituido por inventario de bomberos' }); sust++; }
    });
    /* bases de bomberos ya existentes que tenían un punto provisional: se retira (regla del inventario de bomberos) */
    R.log('admin', `Inventario de bomberos: ${n} registros nuevos (${conPunto} con coordenada validada), ${sust} duplicados anteriores ocultados, ${ya} ya existían.`);
    ui.toast(`Bomberos: ${n} registros cargados, ${conPunto} en el mapa con coordenada validada; el resto pendiente de ubicar por el instructor.`);
  };
  /* Carga automática (sin pulsar nada) de las referencias y de los inventarios aportados por el docente; no duplica ni sobrescribe */
  const autoCarga = () => {
    try {
      if (!R.get('bases', 'ref-cecoes')) cargarRef();
      if (window.R360_POLICIA && !R.get('bases', 'pol-' + window.R360_POLICIA.registros[0].id)) cargarPolicia();
      if (window.R360_PC && !R.get('bases', 'pc-' + window.R360_PC.registros[0].id)) cargarPolicia(window.R360_PC, 'de Protección Civil y voluntariado', 'pc-');
      if (window.R360_COMP && !R.cfg('compCargado')) { cargarPolicia(window.R360_COMP, 'complementario de grupos de emergencias', 'comp-'); R.setCfg('compCargado', Date.now()); }
      if (window.R360_BOM && !R.cfg('bomCargado')) { cargarBomberos(); R.setCfg('bomCargado', Date.now()); }
      /* dotación de simulación (ficticia, marcada «simulado») una sola vez si no hay ningún vehículo, para que la búsqueda de recursos funcione */
      if (!R.all('vehiculos').length && !R.cfg('autoSim')) { generarSim(['Gran Canaria', 'Tenerife', 'Lanzarote', 'Fuerteventura', 'La Palma', 'La Gomera', 'El Hierro']); R.setCfg('autoSim', Date.now()); }
      if (!R.cfg('autoSim2')) { ampliarSim(); R.setCfg('autoSim2', Date.now()); }
      /* aplicar ubicaciones propuestas ya calculadas a bases que aún no tienen ninguna */
      if (window.R360_UBIC) R.all('bases').forEach(b => { const u = window.R360_UBIC[b.id]; if (u && !b.soloUbicValidada && (!U.hasLoc(b.ubic) || b.ubic.provisional)) { const w = R.map.where(u[0], u[1]); R.put('bases', Object.assign({}, b, { ubic: { lat: u[0], lng: u[1], isla: w?.isla || b.isla, municipio: w?.municipio || b.municipio, direccion: b.direccion || '', prov: u[2], precision: u[3] + ' · propuesta automática pendiente de confirmar', validada: false } }), { motivo: 'Ubicación propuesta incluida en el simulador' }); } });
      if (!R.cfg('nucleosIGN') && window.R360_TOPO) {
        R.all('bases').forEach(b => { if (b.ubic?.provisional && !b.ubic.validada) R.put('bases', Object.assign({}, b, { ubic: null }), { noHist: true }); });
        const usados = {};
        R.all('bases').filter(b => b.fiab === 'simulado' && b.organismo === 'Servicio de ejercicio (ficticio)' && !b.ubic?.validada).forEach(b => {
          const mun = b.ubic?.municipio || b.municipio, cap = R.map.capitalMunicipio(mun); if (!cap) return;
          const k = usados[mun] = (usados[mun] || 0) + 1, off = 0.0007 * k;
          R.put('bases', Object.assign({}, b, { ubic: Object.assign({}, b.ubic, { lat: cap.lat + off, lng: cap.lng + off, fuente: 'Junto al núcleo de ' + cap.nombre + ' (NGBE-IGN) — ubicación de ejercicio, base ficticia', validada: false }) }), { motivo: 'Base de ejercicio trasladada al núcleo principal del municipio (acceso rodado)' });
        });
        R.setCfg('nucleosIGN', Date.now());
      }
      /* el resto: punto PROVISIONAL en el núcleo aproximado de su municipio, repartidos en espiral para que no se solapen; nunca como ubicación definitiva */
      const nrm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bde gran canaria\b|\bde chasna\b|\bde la palma\b|\bde el hierro\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
      const ms = window.R360_GEO?.municipios || [], cnt = {};
      R.all('bases').forEach(b => {
        if (U.hasLoc(b.ubic) || !b.municipio || b.soloUbicValidada) return;
        const n = nrm(b.municipio); const m = ms.find(x => nrm(x.n) === n) || ms.find(x => nrm(x.n).includes(n) || n.includes(nrm(x.n)));
        if (!m) return;
        const cap = R.map.capitalMunicipio(m.n), c = cap || R.map.centroid(m), k = cnt[m.c] = (cnt[m.c] || 0) + 1, a = k * 2.4, r = 0.0011 * Math.sqrt(k);
        R.put('bases', Object.assign({}, b, { ubic: { lat: c.lat + r * Math.sin(a), lng: c.lng + r * Math.cos(a), isla: window.R360_GEO.islas[m.i], municipio: m.n, direccion: b.direccion || '', prov: cap ? 'Junto al núcleo principal del municipio (' + cap.nombre + ', NGBE-IGN)' : 'Centro aproximado del municipio (IGN)', precision: 'PROVISIONAL: situada en el municipio, no en su dirección · ubicación real pendiente de verificar', validada: false, provisional: true } }), { motivo: 'Ubicación provisional en su municipio' });
      });
    } catch (e) { console.warn('autoCarga', e); }
  };
  const geolocalizar = async (btn, out) => {
    const nn = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const lista = R.all('bases').filter(b => (!U.hasLoc(b.ubic) || b.ubic.provisional) && b.activa !== false && !b.soloUbicValidada && b.direccion && !/pendiente/i.test(b.direccion));
    if (!lista.length) return ui.toast('No hay bases con dirección pendientes de localizar.');
    if (!(await ui.confirm(`Se buscarán ${lista.length} direcciones en CartoCiudad (IGN) y OpenStreetMap, una a una (unos ${Math.ceil(lista.length * 1.4 / 60)} min). Los puntos quedarán como propuesta pendiente de confirmar. ¿Continuar?`))) return;
    const lim = R.cfg('limites', {}); if ((lim.geocode ?? 300) < lista.length + 50) R.setCfg('limites', Object.assign({}, lim, { geocode: lista.length + 300 }));
    btn.disabled = true; let ok = 0, no = 0;
    for (let i = 0; i < lista.length; i++) {
      const b = lista[i]; out.textContent = `Localizando ${i + 1} de ${lista.length}: ${b.nombre}…`;
      try {
        /* variantes de búsqueda, de más precisa a menos: dirección completa, dirección simplificada, solo la vía, nombre de la dependencia */
        const dir = String(b.direccion).replace(/\(.*?\)/g, '');
        const simple = dir.split(/,| esquina | – | — | \/ /i)[0].trim();
        const num = (dir.match(/,\s*(\d+)/) || [])[1];
        const vars = [[dir, b.localidad, b.municipio].filter(Boolean).join(', '), num ? `${simple} ${num}, ${b.municipio}` : null, `${simple}, ${b.localidad && b.localidad !== b.municipio ? b.localidad + ', ' : ''}${b.municipio}`, `${b.nombre}, ${b.municipio}`].filter(Boolean);
        let x = null, nivel = '';
        for (const q of [...new Set(vars)]) {
          const g = await R.map.geocode(q);
          const cand = g.res.filter(c => !/municipio\)/.test(c.nombre) && nn(c.municipio) === nn(b.municipio));
          x = cand.find(c => /CartoCiudad/.test(c.prov) && /portal|exacta/i.test(c.precision || '')) || cand.find(c => /exacta|portal/i.test(c.precision || ''));
          if (x) { nivel = 'portal'; break; }
          const v = cand.find(c => /calle|vial|aproximada|toponimo|poblaci/i.test((c.precision || '') + ' ' + (c.direccion || ''))) || cand[0];
          if (v && !x) { x = v; nivel = 'vía o lugar (aproximada)'; }
          if (x) break;
        }
        if (x && nivel !== 'portal') x = Object.assign({}, x, { precision: nivel });
        if (x) { R.put('bases', Object.assign({}, R.get('bases', b.id), { ubic: { lat: x.lat, lng: x.lng, isla: x.isla, municipio: x.municipio, direccion: x.nombre, prov: x.prov, precision: (x.precision || 'aproximada') + ' · propuesta automática pendiente de confirmar', validada: false } }), { motivo: 'Localización automática (' + x.prov + ')' }); ok++; }
        else no++;
      } catch (e) { no++; }
    }
    btn.disabled = false; out.textContent = `Terminado: ${ok} localizadas (propuesta), ${no} sin resultado fiable. Revisa y confirma cada una en Bases operativas.`;
    { const res = {}; R.all('bases').filter(b => U.hasLoc(b.ubic) && /propuesta/.test(b.ubic.precision || '')).forEach(b => res[b.id] = [+b.ubic.lat.toFixed(6), +b.ubic.lng.toFixed(6), b.ubic.prov || '', (b.ubic.precision || '').split(' · ')[0]]);
      const ta = document.createElement('textarea'); ta.id = 'dGeoOut'; ta.readOnly = true; ta.rows = 4; ta.style.width = '100%'; ta.value = JSON.stringify(res); ta.setAttribute('aria-label', 'Coordenadas propuestas (JSON) para compartir con otros equipos'); out.after(ta); }
    R.log('admin', `Localización automática de bases: ${ok} propuestas, ${no} sin resultado.`); ui.toast(`${ok} bases localizadas (pendientes de confirmar), ${no} sin resultado.`);
  };
  const cargarRef = () => {
    let n = 0, p = 0;
    R.REF_BASES.forEach(b => { const cur = R.get('bases', b.id); if (!cur) { R.put('bases', b, { motivo: 'Carga de referencia' }); n++; } else { const r = R.autoUpdate('bases', b.id, { fuente: b.fuente, url: b.url, fechaComp: b.fechaComp, obs: b.obs }, b.fuente, 'Actualización de referencia'); if (r.estado === 'pendiente') p++; } });
    const orgs = [...new Set(R.REF_BASES.map(b => b.organismo))];
    orgs.forEach(o => { const b = R.REF_BASES.find(x => x.organismo === o); const id = 'org-' + o.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40); const kbKey = b.id === 'ref-ges' ? 'Gobierno de Canarias · GES' : o; const kb = R.ORG_KB[kbKey] || {}; const nuevo = Object.assign({ id, nombre: b.id === 'ref-ges' ? 'GES' : o, tipoOrg: b.tipoOrg, competencias: b.competencias, fuente: b.fuente, url: b.url, fiab: b.fiab === 'oficial' ? 'oficial' : b.fiab }, kb); const cur = R.get('organismos', id); if (!cur) R.put('organismos', nuevo); else if (cur.fiab !== 'instructor' && !cur.hipotesis) R.put('organismos', Object.assign({}, nuevo, { id }), { motivo: 'Actualización desde referencias' }); else R.autoUpdate('organismos', id, kb, b.fuente, 'Actualización de referencias'); });
    { const g = R.REF_BASES.find(x => x.id === 'ref-ges'); const id = 'org-ges'; if (!R.get('organismos', id)) R.put('organismos', Object.assign({ id, nombre: 'GES', tipoOrg: g.tipoOrg, fuente: g.fuente, url: g.url, fiab: 'oficial' }, R.ORG_KB['Gobierno de Canarias · GES'])); }
    R.log('admin', `Referencias cargadas: ${n} nuevas; ${p} propuestas pendientes de revisión.`); ui.toast(`Referencias: ${n} nuevas, ${p} propuestas de actualización.`);
  };
  const generarSim = islas => {
    const nombres = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']; let k = 0;
    const per = (b, cat, habil) => R.put('personal', { nombre: 'Efectivo SIM-' + String(++k).padStart(3, '0'), categoria: cat, habil, base: b.id, disp: 'Disponible', turno: U.pick(['A', 'B', 'C']), fiab: 'simulado' });
    let alm = R.all('almacenes').find(a => a.tipo === 'Almacén central') || R.put('almacenes', { nombre: 'Almacén central (simulado)', tipo: 'Almacén central', fiab: 'simulado' });
    const arts = [['Agua embotellada', 'Hidratación', 'L', 0.4], ['Espumógeno', 'Espumógeno', 'L', 3.5], ['Botella de aire ERA', 'Botellas de aire', 'ud', 0], ['Gasóleo', 'Combustible', 'L', 1.2], ['Mascarilla', 'Material sanitario', 'ud', 0.6], ['Conos', 'Señalización', 'ud', 8], ['Raciones de comida', 'Alimentación', 'ud', 6], ['Baterías TETRA', 'Baterías', 'ud', 45]].map(([n, c, u, co]) => R.all('articulos').find(a => a.nombre === n) || R.put('articulos', { nombre: n, categoria: c, unidad: u, coste: co, fiab: 'simulado' }));
    arts.forEach(a => { if (!R.all('stock').find(s => s.art === a.id && s.alm === alm.id)) R.put('stock', { art: a.id, alm: alm.id, cant: 500, min: 50 }, { noHist: true }); });
    islas.forEach(isla => {
      const ms = R.cat && window.R360_GEO.municipios.filter(m => window.R360_GEO.islas[m.i] === isla);
      const pick = ms.sort((a, b) => b.p[0][0].length - a.p[0][0].length).slice(0, isla === 'Tenerife' || isla === 'Gran Canaria' ? 3 : 1);
      pick.forEach((m, j) => {
        const cap = R.map.capitalMunicipio(m.n); const c = cap ? { lat: cap.lat + 0.0007, lng: cap.lng + 0.0007 } : R.map.centroid(m); const w = R.map.where(c.lat, c.lng);
        const b = R.put('bases', { nombre: `Base de simulación ${isla} ${nombres[j]}`, organismo: 'Servicio de ejercicio (ficticio)', tipoOrg: 'Otro', tipo: 'Base de ejercicio', isla, municipio: w?.municipio || m.n, ubic: { lat: c.lat, lng: c.lng, isla: w?.isla || isla, municipio: w?.municipio || m.n, fuente: 'Centro aproximado del municipio (IGN) — ubicación de ejercicio', validada: false }, fiab: 'simulado', activa: true, fechaComp: U.today(), obs: 'Base ficticia para docencia. No corresponde a ninguna instalación real.' });
        const mk = (tipo, n, extra = {}) => R.put('vehiculos', Object.assign({ indicativo: `${tipo}-${isla.slice(0, 2).toUpperCase()}${j + 1}${n}`, tipo, base: b.id, estado: 'Disponible', fiab: 'simulado', combustible: 100, km: 0, mov: C.vt(tipo).mov, consumo100: 30 }, extra));
        const bup = mk('BUP', '1', { carga: { agua: { cap: 3000, act: 3000 }, espumogeno: { cap: 200, act: 200 }, aire: { cap: 8, act: 8 } }, aguaCap: 3000, espCap: 200 });
        const svb = mk('SVB', '1', { carga: { sanitario: { cap: 10, act: 10 } } });
        const fsv = j === 0 ? mk('FSV', '1') : null;
        const ids1 = [per(b, 'Bombero/a conductor/a', ['Permiso C (camión)', 'Bombero/a', 'Conducción de emergencias']).id, per(b, 'Bombero/a', ['Bombero/a', 'Excarcelación']).id, per(b, 'Bombero/a', ['Bombero/a']).id, per(b, 'Cabo / sargento de bomberos', ['Bombero/a', 'Mando de bomberos']).id];
        R.put('vehiculos', Object.assign({}, R.get('vehiculos', bup.id), { dotacion: ids1 }), { noHist: true });
        R.put('vehiculos', Object.assign({}, R.get('vehiculos', svb.id), { dotacion: [per(b, 'TES', ['TES (técnico en emergencias sanitarias)', 'Conducción de emergencias']).id, per(b, 'TES', ['TES (técnico en emergencias sanitarias)']).id] }), { noHist: true });
        if (fsv) R.put('vehiculos', Object.assign({}, R.get('vehiculos', fsv.id), { dotacion: [per(b, 'Bombero/a', ['Bombero/a', 'Excarcelación']).id, per(b, 'Bombero/a', ['Bombero/a']).id, per(b, 'Bombero/a', ['Bombero/a', 'Rescate en altura / vertical']).id] }), { noHist: true });
        ['eq-era', 'eq-era', 'eq-separador', 'eq-detector4', 'eq-tetra'].forEach((ce, q) => R.put('equipos', { codigo: `EQ-${isla.slice(0, 2).toUpperCase()}${j + 1}-${q + 1}`, catalogo: ce, vehiculo: ce === 'eq-separador' && fsv ? fsv.id : bup.id, estado: 'Operativo', fiab: 'simulado', proxRevision: (d => d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()))(new Date(R.clock.now() + 90 * 864e5)) }));
        per(b, 'Bombero/a', ['Bombero/a']);
      });
    });
    R.log('admin', `Dotación de simulación generada para: ${islas.join(', ')}`); ui.toast('Dotación de simulación creada (marcada como simulada).'); ampliarSim(islas);
  };
  /* Amplía la dotación de simulación: TODOS los tipos de recurso del catálogo en cada isla (ficticios, marcados «simulado»).
     Solo añade los tipos que esa isla aún no tenga; nunca toca recursos reales ni validados. */
  const ampliarSim = (islas = C.ISLAS.filter(i => i !== 'La Graciosa')) => {
    let n = 0, k = R.all('personal').filter(p => /^Efectivo SIM-/.test(p.nombre)).length;
    const CARGA = { BUP: 3000, BUL: 1500, BFP: 3500, BRP: 3500, BFL: 1000, BNP: 10000 };
    islas.forEach(isla => {
      const bs = R.all('bases').filter(b => b.fiab === 'simulado' && b.organismo === 'Servicio de ejercicio (ficticio)' && (b.isla === isla || b.ubic?.isla === isla));
      if (!bs.length) return;
      const tiene = new Set(R.all('vehiculos').filter(v => bs.some(b => b.id === v.base)).map(v => v.tipo));
      const cod = isla.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(La|El) /, '').slice(0, 2).toUpperCase();
      C.VEH_TIPOS.forEach((t, i) => {
        if (tiene.has(t.id)) return;
        if (t.id === 'AVI' && !['Gran Canaria', 'Tenerife'].includes(isla)) return;
        const b = bs[i % bs.length];
        const dot = Object.entries(t.req || {}).flatMap(([h, c]) => Array.from({ length: c }, () => h));
        while (dot.length < (t.dot || 1)) dot.push(t.g === 'Seguridad' ? 'Policía' : t.g === 'Sanitario' ? 'TES (técnico en emergencias sanitarias)' : 'Bombero/a');
        const ids = dot.map(h => R.put('personal', { nombre: 'Efectivo SIM-' + String(++k).padStart(3, '0'), categoria: h, habil: [h, ...(t.mov === 'ambulancia' || t.mov === 'autobomba' ? ['Conducción de emergencias'] : [])], base: b.id, disp: 'Disponible', turno: U.pick(['A', 'B', 'C']), fiab: 'simulado' }).id);
        const agua = CARGA[t.id];
        R.put('vehiculos', Object.assign({ indicativo: `${t.id}-${cod}S${n % 9 + 1}`, tipo: t.id, base: b.id, estado: 'Disponible', fiab: 'simulado', combustible: 100, km: 0, mov: t.mov, consumo100: 30, dotacion: ids,
          obs: 'Recurso ficticio de ejercicio (tipo del catálogo). No representa la flota real de ningún organismo.' + (t.mov === 'embarcacion' ? ' Punto de amarre pendiente de definir por el instructor (Trasladar).' : '') },
          agua ? { carga: { agua: { cap: agua, act: agua }, ...(t.caps.includes('era') ? { aire: { cap: 8, act: 8 } } : {}) }, aguaCap: agua } : {}, /sanitario/.test(t.caps.join()) ? { carga: { sanitario: { cap: 10, act: 10 } } } : {}), { motivo: 'Dotación de simulación ampliada' });
        n++;
      });
    });
    if (n) { R.log('admin', `Dotación de simulación ampliada: ${n} recursos ficticios nuevos (todos los tipos del catálogo por isla).`); ui.toast(`Dotación de simulación ampliada: ${n} recursos ficticios (todos los tipos por isla).`); }
    return n;
  };
  R.register({
    id: 'admin', n: 'Configuración y administración', grp: 'Sistema', cargarRef, generarSim, ampliarSim, cargarPolicia, cargarBomberos, geolocalizar, autoCarga, mount(el) {
      const tar = R.cfg('tarifas', E.T_TAR), tie = Object.assign({}, E.T_DEF, R.cfg('tiempos', {})), rh = R.cfg('rrhh', { maxHoras: 24, aviso: 12 });
      const cov = () => { const bs = R.all('bases'); const by = U.groupBy(bs, b => b.ubic?.isla || b.isla || 'Sin isla'); return ui.table(Object.entries(by).map(([k, a]) => ({ id: k, k, a })), [{ l: 'Isla', k: 'k' }, { l: 'Registros', v: r => r.a.length }, { l: 'Verificados oficialmente', v: r => r.a.filter(b => b.fiab === 'oficial').length }, { l: 'Estimados (medios)', v: r => r.a.filter(b => b.fiab === 'estimado').length }, { l: 'Validados por instructor', v: r => r.a.filter(b => b.fiab === 'instructor' || b.ubic?.validada).length }, { l: 'Pendientes', v: r => r.a.filter(b => b.fiab === 'pendiente').length }, { l: 'Simulados', v: r => r.a.filter(b => b.fiab === 'simulado').length }, { l: 'Con ubicación', v: r => r.a.filter(b => U.hasLoc(b.ubic)).length }], { empty: 'Sin datos. Carga las referencias desde el Panel del instructor.' }); };
      el.innerHTML = `<div class="cards">
        <div class="card" id="vozCard"><h4>Voz de los avisos</h4><label>Voz<select id="vzSel"></select></label><label>Velocidad <input id="vzRate" type="range" min="0.7" max="1.4" step="0.05" value="${R.audio.pref().rate || 1}"></label><div class="bar"><button class="pri" id="vzOk">Guardar</button><button id="vzTry">Probar</button></div><p class="note" id="vzInfo"></p></div>
        <div class="card"><h4>Sesión</h4><label>Nombre<input id="sU" value="${esc(R.session.user)}"></label><label>Perfil<select id="sR"><option value="alumno">Alumno/a</option><option value="instructor">Instructor/a</option></select></label><label>Espacio de trabajo<input id="sW" value="${esc(R.session.ws)}"></label><button class="pri" id="sS">Aplicar</button><p class="note">El perfil es una preferencia de este navegador, no un control de seguridad. La autenticación real y los permisos del modo examen requieren el servidor del paquete instalable (próxima entrega).</p></div>
        <div class="card"><h4>Base de datos</h4><p>Modo: <b>${{ db: 'Base de datos compartida (Claude)', idb: 'IndexedDB de este navegador', mem: 'Memoria (NO persiste)' }[R.db.mode]}</b></p><p>${R.db.err ? '<span class="err">' + esc(R.db.err) + '</span>' : 'Sin errores.'}</p><button id="bExp">Exportar copia JSON</button><label>Importar copia<input type="file" id="bImp" accept="application/json"></label></div>
        <div class="card"><h4>Google Maps Platform</h4><p>Estado: <b>${esc(R.map.status.google)}</b></p><label>Clave de navegador (restringida por dominio)<input id="gK" type="password" autocomplete="off" value="${esc(R.map.gKey())}"></label><p class="note">La clave se guarda solo en este navegador. Restríngela por referente HTTP y API, fija cuotas diarias y alertas de presupuesto en Google Cloud. En las páginas publicadas en Claude, Google Maps no puede cargarse.</p></div>
        <div class="card"><h4>OSRM (rutas por carretera, sin clave)</h4><label class="chk"><input type="checkbox" id="osOn" ${R.map.osrmOn() ? "checked" : ""}> Usar OSRM</label><label>Servidor OSRM<input id="osUrl" value="${esc(R.map.osrmUrl())}"></label><p class="note">Por defecto, el servidor público de demostración de OSRM (perfil de coche, uso ligero según su política, datos © OpenStreetMap). Para una clase completa, instala un servidor OSRM propio con el extracto de Canarias y escribe aquí su dirección. Último cálculo: ${esc(R.map.lastRoute.ok === false ? "error — " + R.map.lastRoute.err : R.map.lastRoute.prov || "sin cálculos todavía")}</p></div>
        <div class="card"><h4>openrouteservice</h4><label>Clave API<input id="oK" type="password" autocomplete="off" value="${esc(R.map.orsKey())}"></label><p class="note">Rutas de vehículos pesados con restricciones, evitación de cortes e isócronas. Datos © OpenStreetMap.</p><button class="pri" id="kS">Guardar claves</button></div>
        <div class="card"><h4>Límites diarios de consumo</h4>${['maps', 'places', 'geocode', 'routes', 'ors', 'orsIso', 'osrm'].map(k => `<label>${k} (hoy ${R.quota.used(k)})<input type="number" data-q="${k}" value="${R.quota.limit(k)}"></label>`).join('')}<button id="qS">Guardar límites</button></div>
        <div class="card"><h4>Tiempos por defecto (min)</h4>${Object.keys(E.T_DEF).map(k => `<label>${k}<input type="number" data-t="${k}" value="${tie[k]}"></label>`).join('')}<button id="tS">Guardar</button></div>
        <div class="card"><h4>Tarifas de ejercicio (€)</h4><label>Litro de combustible<input type="number" step="0.01" id="tc" value="${tar.combustible}"></label><label>Hora de persona<input type="number" id="tp" value="${tar.persona}"></label><label>Hora de vehículo<input type="number" id="tv" value="${tar.vehDef}"></label><label>Máx. horas continuadas<input type="number" id="rm" value="${rh.maxHoras}"></label><label>Aviso de fatiga (h)<input type="number" id="ra" value="${rh.aviso}"></label><button id="tfS">Guardar</button></div>
        <div class="card"><h4>Verificación periódica de fuentes</h4><p>Propuestas pendientes: <b>${R.find('propuestas', p => p.estado === 'pendiente').length}</b></p><button id="pV">Revisar propuestas</button><p class="note">La tarea quincenal se programa en la infraestructura (ver informe de entrega). Esta página no ejecuta tareas en segundo plano.</p></div>
        </div><h3>Informe de cobertura documental</h3>${cov()}`;
      const $ = s => el.querySelector(s); $('#sR').value = R.session.role;
      $('#sS').onclick = async () => { const ws = $('#sW').value.trim() || 'aula'; const ch = ws !== R.session.ws; R.setSession({ user: $('#sU').value.trim(), role: $('#sR').value, ws }); if (ch) await R.dbReinit(); R.app.nav(); ui.toast('Sesión actualizada'); };
      $('#kS').onclick = () => { R.local.set('gmapsKey', $('#gK').value.trim()); R.local.set('orsKey', $('#oK').value.trim()); R.local.set('osrmOn', $('#osOn').checked); R.local.set('osrmUrl', $('#osUrl').value.trim() || 'https://router.project-osrm.org'); R.map._gp = null; ui.toast('Claves guardadas en este navegador'); };
      { /* Voz de los avisos */
        const sel = $('#vzSel'), info = $('#vzInfo');
        const fill = () => { const p = R.audio.pref(), vs = R.audio.voces(); const cur = p.fuente === 'claude' ? 'claude:' + p.claude : 'sis:' + (p.nombre || (R.audio.vozSistema()?.v.name || ''));
          sel.innerHTML = `<optgroup label="Voces de este dispositivo (español)">${vs.length ? vs.map(x => `<option value="sis:${esc(x.v.name)}">${x.masc ? '♂ ' : ''}${esc(x.v.name)} · ${esc(x.v.lang)}${x.natural ? ' · natural' : ''}</option>`).join('') : '<option value="sis:" disabled>Este navegador no ofrece voces en español</option>'}</optgroup><optgroup label="Voces de Claude (solo dentro de Claude)">${['rounded', 'buttery', 'glassy', 'airy'].map(v => `<option value="claude:${v}">Claude · ${v}</option>`).join('')}</optgroup>`;
          sel.value = cur; if (sel.value !== cur && sel.options.length) sel.selectedIndex = 0;
          const m = vs.filter(x => x.masc);
          info.textContent = (m.length ? `Voces masculinas en español en este dispositivo: ${m.length} (marcadas con ♂). ` : 'Este dispositivo no ofrece ninguna voz masculina en español reconocible. ') + 'Las voces dependen del dispositivo y del navegador: las más realistas suelen ser las «Natural» de Microsoft Edge en Windows (por ejemplo, Álvaro). Las voces de Claude solo funcionan dentro de Claude y no se puede elegir su sexo; pruébalas con el botón.'; };
        fill(); R.on('voces', () => { if (document.body.contains(sel)) fill(); }); setTimeout(fill, 600);
        const leer = () => { const [f, n] = sel.value.split(/:(.*)/s); return f === 'claude' ? { fuente: 'claude', claude: n, rate: +$('#vzRate').value } : { fuente: 'sistema', nombre: n, rate: +$('#vzRate').value }; };
        $('#vzOk').onclick = () => { R.audio.setPref(leer()); ui.toast('Voz guardada en este navegador.'); };
        $('#vzTry').onclick = async () => { const r = await R.audio.say('Centro de coordinación. Nuevo aviso: accidente de tráfico en la GC-1, a la altura de Telde. Dos heridos, uno atrapado.', 'media', { forzar: 1, pref: leer() }); if (String(r).startsWith('sistema') && leer().fuente === 'claude') ui.toast('La voz de Claude no está disponible aquí; se ha usado la del dispositivo.', 'warn'); };
      }
      $('#qS').onclick = () => { const o = {}; el.querySelectorAll('[data-q]').forEach(i => o[i.dataset.q] = +i.value); R.setCfg('limites', o); ui.toast('Límites guardados'); };
      $('#tS').onclick = () => { const o = {}; el.querySelectorAll('[data-t]').forEach(i => o[i.dataset.t] = +i.value); R.setCfg('tiempos', o); ui.toast('Tiempos guardados'); };
      $('#tfS').onclick = () => { R.setCfg('tarifas', Object.assign({}, tar, { combustible: +$('#tc').value, persona: +$('#tp').value, vehDef: +$('#tv').value })); R.setCfg('rrhh', { maxHoras: +$('#rm').value, aviso: +$('#ra').value }); ui.toast('Guardado'); };
      $('#bExp').onclick = () => { const o = {}; R.COLS.forEach(c => o[c] = R.all(c)); R.download('resource360_' + R.session.ws + '_' + U.today() + '.json', JSON.stringify({ app: 'RESOURCE 360', v: R.VERSION, ws: R.session.ws, t: Date.now(), data: o }), 'application/json'); };
      $('#bImp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (!j.data) throw new Error('Formato no válido'); if (!(await ui.confirm('¿Importar la copia? Los registros con el mismo identificador se sustituirán.'))) return; let n = 0; Object.entries(j.data).forEach(([c, a]) => R.COLS.includes(c) && a.forEach(x => { R.put(c, x, { noHist: true, silent: true }); n++; })); R.emit('data', { col: '*' }); ui.toast(n + ' registros importados'); } catch (er) { ui.toast('No se pudo importar: ' + er.message, 'err'); } };
      $('#pV').onclick = () => { const box = document.createElement('div'); const draw = () => box.innerHTML = ui.table(R.find('propuestas', p => p.estado === 'pendiente'), [{ l: 'Fecha', v: p => U.fmtT(p.fecha) }, { l: 'Registro', v: p => p.antes?.nombre || p.ref }, { l: 'Dato propuesto', v: p => JSON.stringify(p.propuesto).slice(0, 120) }, { l: 'Fuente', k: 'fuente' }, { l: 'Motivo', k: 'motivo' }], { acts: p => `<button class="sm pri" data-ok="${p.id}">Aceptar</button> <button class="sm ghost" data-no="${p.id}">Rechazar</button>`, empty: 'Sin propuestas pendientes.' }); box.onclick = e => { const a = e.target.dataset.ok, b = e.target.dataset.no; if (a) { const p = R.get('propuestas', a); R.put(p.col, Object.assign({}, R.get(p.col, p.ref), p.propuesto), { motivo: 'Propuesta aceptada: ' + p.motivo }); R.put('propuestas', Object.assign({}, p, { estado: 'aceptada' })); draw(); } if (b) { R.put('propuestas', Object.assign({}, R.get('propuestas', b), { estado: 'rechazada' })); draw(); } }; draw(); ui.modal({ title: 'Propuestas de actualización', body: box, wide: true }); };
      return {};
    }
  });
})(window.R);
