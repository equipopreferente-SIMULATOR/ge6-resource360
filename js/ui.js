/* RESOURCE 360° — Interfaz común: diálogos, formularios, tablas CRUD, avisos, exportación. */
'use strict';
(function (R) {
  const U = R.u, esc = U.esc;
  const ui = R.ui = {};
  ui.$ = (s, el = document) => el.querySelector(s);
  ui.$$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* avisos breves */
  R.on('toast', ({ t, k }) => ui.toast(t, k));
  ui.toast = (t, k = 'ok') => {
    const box = ui.$('#toasts'); if (!box) return;
    while (box.children.length >= 4) box.firstChild.remove(); const d = document.createElement('div'); d.className = 'toast ' + k; d.textContent = t; box.appendChild(d);
    setTimeout(() => d.remove(), k === 'err' ? 7000 : 4000);
  };

  /* diálogo modal (no usa alert/confirm, bloqueados en la página publicada) */
  ui.modal = ({ title, body, actions = [{ t: 'Cerrar', v: null }], wide, onOpen }) => new Promise(res => {
    const w = document.createElement('div'); w.className = 'mwrap';
    w.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button class="x" aria-label="Cerrar">×</button></header><div class="mbody"></div><footer></footer></div>`;
    const mb = w.querySelector('.mbody'); if (typeof body === 'string') mb.innerHTML = body; else if (body) mb.appendChild(body);
    const ft = w.querySelector('footer');
    const close = v => { w.remove(); res(v); };
    actions.forEach(a => { const b = document.createElement('button'); b.textContent = a.t; b.className = a.k || (a.v ? 'pri' : ''); b.onclick = async () => { if (a.check && !(await a.check(mb))) return; close(typeof a.v === 'function' ? a.v(mb) : a.v); }; ft.appendChild(b); });
    w.querySelector('.x').onclick = () => close(null);
    w.addEventListener('keydown', e => { if (e.key === 'Escape') close(null); });
    document.body.appendChild(w); onOpen && onOpen(mb, close);
    setTimeout(() => (mb.querySelector('input,select,textarea') || ft.querySelector('button'))?.focus(), 30);
  });
  ui.confirm = (t, txt = 'Confirmar') => ui.modal({ title: 'Confirmación', body: `<p>${esc(t)}</p>`, actions: [{ t: 'Cancelar', v: false }, { t: txt, v: true, k: 'pri' }] });
  ui.prompt = (t, def = '') => ui.modal({ title: t, body: `<input id="pp" value="${esc(def)}" style="width:100%">`, actions: [{ t: 'Cancelar', v: null }, { t: 'Aceptar', v: m => m.querySelector('#pp').value }] });

  /* formularios declarativos: [{k,l,t:'text|number|select|multi|textarea|date|datetime|bool|ref|loc|tags',o:[] o fn,req,help,step}] */
  const opts = f => typeof f.o === 'function' ? f.o() : (f.o || []);
  const optPair = o => Array.isArray(o) ? o : [o, o];
  ui.form = (fields, v = {}) => `<div class="fgrid">${fields.map(f => {
    const val = v[f.k] ?? f.d ?? ''; const id = 'f_' + f.k; const lab = `<label for="${id}">${esc(f.l)}${f.req ? ' *' : ''}</label>`;
    const help = f.help ? `<small>${esc(f.help)}</small>` : '';
    let inp;
    switch (f.t) {
      case 'select': case 'ref': {
        const os = f.t === 'ref' ? R.all(f.col).filter(f.filter || (() => true)).map(x => [x.id, (f.lab ? f.lab(x) : x.nombre || x.n || x.id)]) : opts(f).map(optPair);
        inp = `<select id="${id}" data-k="${f.k}"><option value="">—</option>${os.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(val) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`; break;
      }
      case 'multi': { const sel = new Set(Array.isArray(val) ? val : []); inp = `<div class="multi" id="${id}" data-k="${f.k}" data-t="multi">${opts(f).map(optPair).map(([a, b]) => `<label class="chk"><input type="checkbox" value="${esc(a)}" ${sel.has(a) ? 'checked' : ''}> ${esc(b)}</label>`).join('')}</div>`; break; }
      case 'textarea': inp = `<textarea id="${id}" data-k="${f.k}" rows="${f.rows || 3}">${esc(val)}</textarea>`; break;
      case 'bool': inp = `<label class="chk"><input id="${id}" data-k="${f.k}" type="checkbox" ${val ? 'checked' : ''}> ${esc(f.l2 || 'Sí')}</label>`; break;
      case 'loc': inp = `<div class="locf" id="${id}" data-k="${f.k}" data-t="loc" data-v='${esc(JSON.stringify(val || null))}'><span class="locv">${ui.locTxt(val)}</span> <button type="button" class="sm" data-pick="${f.k}">Seleccionar en el mapa</button></div>`; break;
      case 'tags': inp = `<input id="${id}" data-k="${f.k}" data-t="tags" value="${esc((val || []).join(', '))}" placeholder="separados por comas">`; break;
      default: inp = `<input id="${id}" data-k="${f.k}" type="${f.t === 'datetime' ? 'datetime-local' : f.t || 'text'}" ${f.step ? `step="${f.step}"` : ''} value="${esc(f.t === 'datetime' && val ? new Date(val - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : val)}">`;
    }
    if (f.sug) { /* desplegable de opciones: rellena el campo (texto) o añade (etiquetas / texto largo); se puede escribir otra cosa */
      const sg = typeof f.sug === 'function' ? f.sug(v) : f.sug; const mode = (f.t === 'tags' || f.t === 'textarea') ? 'add' : 'set';
      const optH = o => `<option value="${esc(o)}">${esc(o)}</option>`;
      inp = `<select class="sugsel" data-for="${id}" data-mode="${mode}" aria-label="Opciones para ${esc(f.l)}"><option value="">${mode === 'add' ? 'Añadir de la lista…' : 'Elegir de la lista…'}</option>${sg.map(o => typeof o === 'string' ? optH(o) : `<optgroup label="${esc(o.g)}">${o.o.map(optH).join('')}</optgroup>`).join('')}</select>` + inp;
    }
    return `<div class="fld ${f.full || f.t === 'textarea' || f.t === 'multi' ? 'full' : ''}">${lab}${inp}${help}</div>`;
  }).join('')}</div>`;
  ui.locTxt = v => U.hasLoc(v) ? `${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}${v.municipio ? ' · ' + esc(v.municipio) : ''}${v.validada ? ' · <b>validada</b>' : ''}` : '<i>Sin ubicación (pendiente)</i>';
  ui.read = (root, fields) => {
    const o = {};
    fields.forEach(f => {
      const el = root.querySelector('#f_' + f.k); if (!el) return;
      if (f.t === 'multi') o[f.k] = ui.$$('input:checked', el).map(i => i.value);
      else if (f.t === 'bool') o[f.k] = el.checked;
      else if (f.t === 'number') o[f.k] = el.value === '' ? null : Number(el.value);
      else if (f.t === 'loc') o[f.k] = JSON.parse(el.dataset.v || 'null');
      else if (f.t === 'tags') o[f.k] = el.value.split(',').map(s => s.trim()).filter(Boolean);
      else if (f.t === 'datetime') o[f.k] = el.value ? new Date(el.value).getTime() : null;
      else o[f.k] = el.value;
    });
    return o;
  };
  ui.bindLoc = (root, ctx = {}) => ui.$$('[data-pick]', root).forEach(b => b.onclick = async () => {
    const box = b.closest('.locf'); const cur = JSON.parse(box.dataset.v || 'null');
    const r = await R.map.picker({ actual: cur, titulo: ctx.titulo || 'Seleccionar ubicación', nombre: ctx.nombre?.() });
    if (r) { box.dataset.v = JSON.stringify(r); box.querySelector('.locv').innerHTML = ui.locTxt(r); }
  });
  ui.editForm = async (title, fields, v = {}, opt = {}) => {
    const r = await ui.modal({
      title, wide: opt.wide !== false, body: ui.form(fields, v) + (opt.extra || ''), onOpen: m => { ui.bindLoc(m, opt); opt.onOpen && opt.onOpen(m); },
      actions: [{ t: 'Cancelar', v: null }, { t: opt.ok || 'Guardar', k: 'pri', v: m => ui.read(m, fields), check: m => { const miss = fields.filter(f => f.req && !String(ui.read(m, [f])[f.k] ?? '').trim()); if (miss.length) { ui.toast('Faltan campos obligatorios: ' + miss.map(f => f.l).join(', '), 'err'); return false; } return true; } }]
    });
    return r;
  };

  /* tabla genérica */
  ui.table = (rows, cols, opt = {}) => rows.length ? `<div class="scroll"><table class="${opt.cls || ''}"><thead><tr>${cols.map(c => `<th>${esc(c.l)}</th>`).join('')}${opt.acts ? '<th>Acciones</th>' : ''}</tr></thead><tbody>${rows.map(r => `<tr data-id="${esc(r.id)}">${cols.map(c => `<td>${c.h ? c.h(r) : esc(typeof c.v === 'function' ? c.v(r) : r[c.k] ?? '')}</td>`).join('')}${opt.acts ? `<td class="acts">${opt.acts(r)}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : `<p class="empty">${esc(opt.empty || 'Sin registros.')}</p>`;

  /* CRUD reutilizable: el contenedor se monta una vez; solo se refresca la tabla al cambiar los datos */
  ui.crud = (el, c) => {
    el.innerHTML = `<div class="bar"><input class="q" placeholder="Buscar…" aria-label="Buscar"> ${c.filters ? c.filters() : ''} ${c.noNew ? '' : `<button class="pri nw">${esc(c.newT || 'Nuevo')}</button>`} ${c.tools || ''}</div><div class="tb"></div>`;
    const q = el.querySelector('.q');
    const draw = () => {
      const t = q.value.toLowerCase();
      let rows = R.all(c.col).filter(r => !t || JSON.stringify(r).toLowerCase().includes(t));
      if (c.filter) rows = rows.filter(r => c.filter(r, el)); if (c.sort) rows.sort(c.sort);
      el.querySelector('.tb').innerHTML = ui.table(rows, c.cols, { acts: r => (c.acts ? c.acts(r) : '') + (c.noEdit ? '' : `<button class="sm" data-a="ed">Editar</button>`) + (c.noDel ? '' : ` <button class="sm ghost" data-a="del">Eliminar</button>`), empty: c.empty });
    };
    q.oninput = draw; el.querySelectorAll('.bar select').forEach(s => s.onchange = draw);
    const edit = async (r = {}) => {
      const v = await ui.editForm((r.id ? 'Editar · ' : 'Nuevo · ') + c.title, typeof c.fields === 'function' ? c.fields(r) : c.fields, Object.assign({}, c.defaults ? c.defaults() : {}, r), { nombre: () => r.nombre });
      if (!v) return; const o = Object.assign({}, r, v); if (c.beforeSave && (await c.beforeSave(o, r)) === false) return;
      const s = R.put(c.col, o, { motivo: r.id ? 'Edición manual' : 'Alta' }); R.log(c.col, (r.id ? 'Editado ' : 'Creado ') + c.title + ': ' + (s.nombre || s.id), { ref: s.id }); c.afterSave && c.afterSave(s, r);
    };
    const nw = el.querySelector('.nw'); if (nw) nw.onclick = () => edit();
    el.querySelector('.tb').addEventListener('click', async e => {
      const b = e.target.closest('button[data-a]'); if (!b) return; const id = b.closest('tr').dataset.id; const r = R.get(c.col, id);
      if (b.dataset.a === 'ed') edit(r);
      else if (b.dataset.a === 'del') { if (await ui.confirm('¿Eliminar este registro? Quedará constancia en el historial.')) { R.del(c.col, id); R.log(c.col, 'Eliminado ' + c.title + ': ' + (r.nombre || id)); } }
      else c.onAct && c.onAct(b.dataset.a, r, b);
    });
    draw(); return { draw, edit };
  };

  /* exportaciones */
  ui.csv = (rows, cols) => '\ufeff' + [cols.map(c => c.l).join(';'), ...rows.map(r => cols.map(c => '"' + String(typeof c.v === 'function' ? c.v(r) : r[c.k] ?? '').replace(/"/g, '""') + '"').join(';'))].join('\r\n');
  ui.xlsx = async (name, sheets) => {
    if (!window.XLSX) { ui.toast('La librería de Excel no se ha cargado.', 'err'); return; }
    const wb = XLSX.utils.book_new(); sheets.forEach(s => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.rows), s.name.slice(0, 31)));
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }); return R.download(name, new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  };
  /* PDF con jsPDF: título, metadatos y bloques de texto/tabla */
  ui.pdf = async (name, title, blocks) => {
    const J = window.jspdf && window.jspdf.jsPDF; if (!J) { ui.toast('La librería PDF no se ha cargado.', 'err'); return; }
    const doc = new J({ unit: 'mm', format: 'a4' }); let y = 18; const W = 180;
    const line = (t, sz = 10, bold) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(sz); doc.splitTextToSize(String(t), W).forEach(l => { if (y > 280) { doc.addPage(); y = 18; } doc.text(l, 15, y); y += sz * 0.45; }); };
    doc.setFillColor(214, 70, 24); doc.rect(0, 0, 210, 8, 'F');
    line('GE6 RESOURCE 360° · ' + title, 15, true); y += 2; line('Generado: ' + U.fmtT(Date.now()) + ' · Hora simulada: ' + U.fmtT(R.clock.now()) + ' · Espacio: ' + R.session.ws, 8); y += 3;
    blocks.forEach(b => { if (b.h) { y += 2; line(b.h, 12, true); } if (b.p) line(b.p, 10); if (b.rows) { b.rows.forEach(r => line(r.map(x => String(x ?? '')).join('  ·  '), 9)); } y += 2; });
    line('GE6 RESOURCE 360° — Desarrollado por Luis Efrén Álvarez Ramos. Documentación de simulación y formación: no es un documento oficial.', 7);
    return R.download(name, doc.output('blob'), 'application/pdf');
  };
  ui.copy = async t => { try { await navigator.clipboard.writeText(t); ui.toast('Copiado al portapapeles'); } catch { ui.toast('No se pudo copiar', 'err'); } };
  ui.statusTag = e => `<span class="tag s-${R.cat.ESTADO_CLASE[e] || 'pend'}">${esc(e || '—')}</span>`;
  ui.kpi = (n, l, k = '') => `<div class="kpi ${k}"><b>${n}</b><span>${esc(l)}</span></div>`;
})(window.R);

/* Opciones de los campos: al elegir, rellenan o añaden al campo asociado */
document.addEventListener('change', e => {
  const s = e.target; if (!s.classList?.contains('sugsel') || !s.value) return;
  const f = document.getElementById(s.dataset.for); if (!f) return;
  if (s.dataset.mode === 'add') {
    if (f.dataset.t === 'tags') { const a = f.value.split(',').map(x => x.trim()).filter(Boolean); if (!a.includes(s.value)) a.push(s.value); f.value = a.join(', '); }
    else f.value = (f.value.trim() ? f.value.trim() + (/[.:;]$/.test(f.value.trim()) ? ' ' : '. ') : '') + s.value;
  } else f.value = s.value;
  f.dispatchEvent(new Event('input', { bubbles: true })); s.value = '';
});
