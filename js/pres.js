/* GE6 RESOURCE 360° — Visor de presentaciones del docente (Academia › Presentaciones).
   Las diapositivas son imágenes WebP convertidas del PDF que aporta el profesorado; docs/presentaciones.json lista
   cada presentación con el título de cada diapositiva (para el índice y el buscador). */
'use strict';
(function (R) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const P = R.pres = {};
  P.data = null;
  P.load = () => P._p || (P._p = window.R360_PRES ? Promise.resolve(P.data = window.R360_PRES) : fetch('docs/presentaciones.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(d => (P.data = d)).catch(e => { P._p = null; throw e; }));
  const img = (pr, i, thumb) => `${pr.dir}/${thumb ? 't' : 'd'}${String(i + 1).padStart(3, '0')}.webp`;

  /* Busca diapositivas cuyo título contenga el texto (para enlazar desde otros módulos) */
  P.buscar = async q => { const d = await P.load(); const k = norm(q); const out = []; d.presentaciones.forEach(pr => pr.titulos.forEach((t, i) => { if (norm(t).includes(k)) out.push({ pr: pr.id, i, t }); })); return out; };

  P.mount = box => {
    box.innerHTML = '<p class="empty">Cargando presentaciones…</p>';
    P.load().then(d => {
      const prs = d.presentaciones;
      box.innerHTML = `<div class="bar"><select id="prSel" aria-label="Presentación">${prs.map(p => `<option value="${p.id}">${esc(p.t)} · ${p.n} diapositivas</option>`).join('')}</select><input id="prQ" type="search" placeholder="Buscar en los títulos (ERA, TETRA, mangueras…)" style="flex:1 1 260px"></div>
        <p class="note" id="prInfo"></p><div id="prGrid" class="prgrid"></div>`;
      const sel = box.querySelector('#prSel'), q = box.querySelector('#prQ'), grid = box.querySelector('#prGrid');
      const draw = () => {
        const pr = prs.find(p => p.id === sel.value); const k = norm(q.value);
        box.querySelector('#prInfo').textContent = `Autoría: ${pr.autor}. Origen: ${pr.origen}. Material formativo: no sustituye los manuales de los fabricantes ni los procedimientos de cada servicio.`;
        const re = k ? new RegExp('(^|[^a-z0-9])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : null;
        const items = pr.titulos.map((t, i) => ({ t, i })).filter(x => !re || re.test(norm(x.t)));
        grid.innerHTML = items.length ? items.map(x => `<button class="prth" data-i="${x.i}" title="${esc(x.t)}"><i class="prmini" style="background-image:url(${pr.dir}/miniaturas.webp);background-position:${(x.i % 10) * 100 / 9}% ${Math.floor(x.i / 10) * 100 / (Math.ceil(pr.n / 10) - 1)}%"></i><span><b>${x.i + 1}</b> ${esc(x.t)}</span></button>`).join('') : '<p class="empty">Ninguna diapositiva coincide con la búsqueda.</p>';
        grid.querySelectorAll('.prth').forEach(b => b.onclick = () => P.abrir(pr.id, +b.dataset.i));
      };
      sel.onchange = draw; q.oninput = draw; draw();
    }).catch(e => { box.innerHTML = `<p class="empty">No se han podido cargar las presentaciones (${esc(e.message)}).</p>`; });
  };

  P.abrir = async (id, i = 0) => {
    const d = await P.load(); const pr = d.presentaciones.find(p => p.id === id); if (!pr) return;
    let cur = Math.max(0, Math.min(pr.n - 1, i));
    const ov = document.createElement('div'); ov.className = 'prview'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', pr.t);
    ov.innerHTML = `<div class="prtop"><b class="prt"></b><span class="prn"></span><button class="prfs">Pantalla completa</button><button class="prx" aria-label="Cerrar">Cerrar ✕</button></div>
      <div class="prstage"><button class="prprev" aria-label="Anterior">‹</button><img class="primg" alt=""><button class="prnext" aria-label="Siguiente">›</button></div>`;
    document.body.appendChild(ov);
    const $ = s => ov.querySelector(s), im = $('.primg');
    const show = () => { im.src = img(pr, cur); im.alt = pr.titulos[cur]; $('.prt').textContent = pr.titulos[cur]; $('.prn').textContent = `${cur + 1} / ${pr.n}`; if (cur + 1 < pr.n) new Image().src = img(pr, cur + 1); };
    const mv = k => { cur = Math.max(0, Math.min(pr.n - 1, cur + k)); show(); };
    const close = () => { document.removeEventListener('keydown', key); if (document.fullscreenElement === ov) document.exitFullscreen().catch(() => {}); ov.remove(); };
    const key = e => { if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); mv(1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); mv(-1); } else if (e.key === 'Escape' && !document.fullscreenElement) close(); else if (e.key === 'Home') { cur = 0; show(); } else if (e.key === 'End') { cur = pr.n - 1; show(); } };
    document.addEventListener('keydown', key);
    $('.prprev').onclick = () => mv(-1); $('.prnext').onclick = () => mv(1); $('.prx').onclick = close;
    $('.prfs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else (ov.requestFullscreen || ov.webkitRequestFullscreen)?.call(ov)?.catch?.(() => R.ui?.toast?.('El navegador no ha permitido la pantalla completa.')); };
    let x0 = null; const st = $('.prstage');
    st.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    st.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) mv(dx < 0 ? 1 : -1); x0 = null; });
    show();
  };
})(window.R);
