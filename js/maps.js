/* RESOURCE 360° — Cartografía: visor Leaflet (límites IGN + capas WMS de IDECanarias/OSM cuando el entorno lo permite),
   proveedor Google Maps Platform (cuando hay clave configurada y el entorno permite cargarlo), editor geográfico de ubicaciones
   y motores de ruta (Google Routes u openrouteservice). Nunca se simula una conexión: si un servicio falla, se informa. */
'use strict';
(function (R) {
  const U = R.u, esc = U.esc, G = window.R360_GEO;
  const M = R.map = { status: { leaflet: !!window.L, google: 'no configurado', ors: 'no configurado' } };
  const ISL_N = G.islas;
  const ISL_BB = {};
  /* geometría local: municipio e isla de un punto (datos IGN) */
  const inRing = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) c = !c; } return c; };
  G.municipios.forEach(m => { let a = [99, 99, -99, -99]; m.p.forEach(p => p[0].forEach(([x, y]) => { a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; })); m.bb = a; const k = m.i; const b = ISL_BB[k] || [99, 99, -99, -99]; ISL_BB[k] = [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], a[2]), Math.max(b[3], a[3])]; });
  M.where = (lat, lng) => {
    const pt = [lng, lat];
    for (const m of G.municipios) { if (lng < m.bb[0] || lng > m.bb[2] || lat < m.bb[1] || lat > m.bb[3]) continue; for (const p of m.p) if (inRing(pt, p[0]) && !p.slice(1).some(h => inRing(pt, h))) { let isla = ISL_N[m.i]; if (m.c === '35024' && lat > 29.2) isla = 'La Graciosa'; return { municipio: m.n, isla, ine: m.c }; } }
    return null;
  };
  M.islandBounds = name => { const k = Object.keys(ISL_N).find(k => ISL_N[k] === name); if (name === 'La Graciosa') return [[29.21, -13.56], [29.30, -13.45]]; const b = k && ISL_BB[k]; return b ? [[b[1], b[0]], [b[3], b[2]]] : [[27.6, -18.2], [29.45, -13.3]]; };
  M.centroid = m => { let sx = 0, sy = 0, n = 0; m.p[0][0].forEach(([x, y]) => { sx += x; sy += y; n++; }); let c = { lat: sy / n, lng: sx / n }; if (!M.where(c.lat, c.lng)) { const [x, y] = m.p[0][0][Math.floor(m.p[0][0].length / 3)]; c = { lat: (c.lat + y) / 2, lng: (c.lng + x) / 2 }; } return c; };

  /* enlaces de Google Maps: extrae coordenadas sin consultar ningún servicio */
  M.parseLink = s => {
    s = String(s || '').trim();
    let m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/) || s.match(/^\s*(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)\s*$/);
    if (m) return { lat: +m[1], lng: +m[2] };
    if (/maps\.app\.goo\.gl|goo\.gl\/maps/.test(s)) return { error: 'Los enlaces cortos de Google Maps no contienen coordenadas y no pueden expandirse desde el navegador. Abre el enlace y copia la URL completa de la barra de direcciones.' };
    const pl = s.match(/\/place\/([^/@]+)/); if (pl) return { search: decodeURIComponent(pl[1].replace(/\+/g, ' ')) };
    return { error: 'No se han encontrado coordenadas en el enlace.' };
  };

  /* ---------------- Google Maps Platform ---------------- */
  M.gKey = () => R.local.get('gmapsKey', '');
  M.loadGoogle = () => {
    if (M._gp) return M._gp;
    const key = M.gKey(); if (!key) { M.status.google = 'Sin clave API configurada'; return Promise.reject(new Error(M.status.google)); }
    M._gp = new Promise((res, rej) => {
      window.__r360g = () => { M.status.google = 'Conectado'; res(window.google); };
      window.gm_authFailure = () => { M.status.google = 'Clave rechazada por Google (gm_authFailure): revisa restricciones, facturación y APIs habilitadas'; R.emit('toast', { t: M.status.google, k: 'err' }); };
      const s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&v=weekly&libraries=places,geometry&loading=async&language=es&region=ES&callback=__r360g';
      s.onerror = () => { M.status.google = 'No se pudo cargar Maps JavaScript API (bloqueado por el entorno o sin red)'; M._gp = null; rej(new Error(M.status.google)); };
      document.head.appendChild(s);
      setTimeout(() => { if (M.status.google !== 'Conectado') { M.status.google = 'Tiempo de espera agotado al cargar Google Maps'; rej(new Error(M.status.google)); } }, 12000);
    });
    try { R.quota.take('maps'); } catch (e) { return Promise.reject(e); }
    return M._gp;
  };
  M.gReady = () => M.status.google === 'Conectado' && window.google?.maps;

  /* ---------------- Visor de mapa (Leaflet) ----------------
     Fondo por defecto: límites municipales IGN dibujados como vectores (funciona sin conexión externa).
     Capas raster opcionales (requieren que el navegador pueda cargar imágenes de esos servidores). */
  M.BASES = {
    pnoa: { loc: 'pnoa', n: 'Satélite · Ortofoto PNOA (IGN)', url: 'https://www.ign.es/wmts/pnoa-ma?request=GetTile&service=WMTS&VERSION=1.0.0&Layer=OI.OrthoimageCoverage&Style=default&Format=image/jpeg&TileMatrixSet=GoogleMapsCompatible&TileMatrix={z}&TileRow={y}&TileCol={x}', attr: 'Ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0)', sat: true },
    hib: { loc: 'pnoa', overLoc: 'vias', n: 'Satélite con carreteras, pistas y nombres (PNOA + IGN)', url: 'https://www.ign.es/wmts/pnoa-ma?request=GetTile&service=WMTS&VERSION=1.0.0&Layer=OI.OrthoimageCoverage&Style=default&Format=image/jpeg&TileMatrixSet=GoogleMapsCompatible&TileMatrix={z}&TileRow={y}&TileCol={x}', over: 'https://www.ign.es/wmts/ign-base?service=WMTS&request=GetTile&version=1.0.0&Format=image/png&layer=IGNBaseOrto&style=default&tilematrixset=GoogleMapsCompatible&TileMatrix={z}&TileRow={y}&TileCol={x}', attr: 'Ortofoto PNOA y cartografía base © Instituto Geográfico Nacional (CC BY 4.0, scne.es)', sat: true },
    top: { loc: 'top', n: 'Topográfico · Mapa Topográfico Nacional (IGN)', url: 'https://www.ign.es/wmts/mapa-raster?request=getTile&layer=MTN&TileMatrixSet=GoogleMapsCompatible&format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}', attr: 'Mapa Topográfico Nacional © Instituto Geográfico Nacional (CC BY 4.0)' },
    callejero: { loc: 'callejero', n: 'Callejero · Cartografía base con relieve (IGN Base)', url: 'https://www.ign.es/wmts/ign-base?service=WMTS&request=GetTile&version=1.0.0&Format=image/png&layer=IGNBaseTodo-nofondo&style=default&tilematrixset=GoogleMapsCompatible&TileMatrix={z}&TileRow={y}&TileCol={x}', attr: 'IGN Base © Instituto Geográfico Nacional (CC BY 4.0, scne.es)' },
    gris: { n: 'Callejero en gris (IGN Base)', url: 'https://www.ign.es/wmts/ign-base?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=IGNBase-gris&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}', attr: 'IGN Base © Instituto Geográfico Nacional (CC BY 4.0)' },
    ign: { n: 'Límites municipales IGN (sin fondo)', url: null },
    osm: { n: 'Callejero · OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attr: '© colaboradores de OpenStreetMap' },
    orto: { n: 'Ortofoto · IDECanarias OrtoExpress (GRAFCAN) — nombre de capa por confirmar', wms: () => R.cfg('wmsOrto', { url: 'https://idecan1.grafcan.es/ServicioWMS/OrtoExpress', layers: 'ortoexpress' }), attr: '© GRAFCAN — IDECanarias' },
    mti: { n: 'Topográfico · IDECanarias MTI (GRAFCAN) — nombre de capa por confirmar', wms: () => R.cfg('wmsMTI', { url: 'https://idecan1.grafcan.es/ServicioWMS/MTI', layers: 'WMS_MTI' }), attr: '© GRAFCAN — IDECanarias' }
  };
  /* Barra flotante de reubicación: arrastrar el icono y confirmar */
  M.barraReubicar = (cont, nombre, pos, fin) => {
    cont.querySelector('.reubar')?.remove();
    const b = document.createElement('div'); b.className = 'reubar';
    b.innerHTML = `<span><b>Reubicando:</b> ${U.esc ? U.esc(nombre) : nombre}<br><small>Arrastra el icono hasta su ubicación exacta (acerca el zoom para afinar).</small> <small class="rpos"></small></span><button class="pri" data-k="ok">Confirmar ubicación</button><button data-k="no">Cancelar</button>`;
    cont.appendChild(b);
    const t = setInterval(() => { const p = pos(); const e = b.querySelector('.rpos'); if (e && p) e.textContent = (p.lat).toFixed(6) + ', ' + (p.lng).toFixed(6); }, 300);
    const end = ok => { clearInterval(t); b.remove(); document.removeEventListener('keydown', esc); fin(ok); };
    const esc = e => { if (e.key === 'Escape') end(false); };
    document.addEventListener('keydown', esc);
    b.querySelector('[data-k=ok]').onclick = () => end(true); b.querySelector('[data-k=no]').onclick = () => end(false);
    ['mousedown', 'touchstart', 'dblclick', 'wheel', 'click'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation()));
  };
  /* botón «Reubicar» de los popups de bases */
  document.addEventListener('click', e => {
    const btn = e.target.closest?.('[data-reub]'); if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    const cont = btn.closest('.leaflet-container, .maplibregl-map'); const inst = cont?._r360;
    const id = btn.dataset.reub, b = R.get('bases', id);
    if (!b) return;
    if (R.session.role !== 'instructor') return R.emit('toast', { t: 'Reubicar bases está reservado al perfil instructor/a (Configuración → Sesión → Perfil).', k: 'err' });
    if (!inst?.editar || !inst.editar('base:' + id, b.nombre, async p => {
      const w = M.where(p.lat, p.lng);
      if (!w && !(await R.ui.confirm('El punto queda fuera de los municipios de Canarias (¿en el mar?). ¿Guardarlo igualmente?'))) return false;
      const ant = b.ubic ? `${(+b.ubic.lat).toFixed(5)}, ${(+b.ubic.lng).toFixed(5)}` : 'sin ubicación';
      R.put('bases', Object.assign({}, R.get('bases', id), { ubic: { lat: p.lat, lng: p.lng, isla: w?.isla || b.ubic?.isla || b.isla, municipio: w?.municipio || b.ubic?.municipio || b.municipio, direccion: b.direccion || '', prov: 'Fijada manualmente en el mapa', precision: 'validada por el instructor/a', validada: true, validadaPor: R.session.user, validadaEn: new Date().toISOString() } }), { motivo: 'Reubicación manual confirmada' });
      R.log('admin', `Base «${b.nombre}» reubicada por ${R.session.user}: ${ant} → ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)} (ubicación validada).`);
      R.emit('toast', { t: `Ubicación de «${b.nombre}» confirmada y marcada como validada.` });
      return true;
    })) R.emit('toast', { t: 'No se puede mover el icono en este mapa. Usa «Ubicar / trasladar» en Bases operativas.', k: 'err' });
  }, true);
  const iconHtml = (f) => f.svg ? `<div class="mk mk-${f.kind} ico ${f.cls || ''}" style="--c:${f.color || '#1d5fd6'}" title="${esc(f.label)}">${f.svg}${f.pend ? '<b class="pend">?</b>' : ''}</div>` : `<div class="mk mk-${f.kind} ${f.cls || ''}" style="${f.color ? `--c:${f.color};` : ''}${f.heading != null ? `--h:${f.heading}deg;` : ''}" title="${esc(f.label)}">${f.glyph || ''}${f.heading != null ? '<i class="arrow"></i>' : ''}</div>`;
  M.create = (el, opt = {}) => {
    if (!window.L) { el.innerHTML = '<p class="empty err">No se ha podido cargar la librería de mapas (Leaflet). Comprueba la conexión.</p>'; return null; }
    const map = L.map(el, { fadeAnimation: false, zoomControl: true, maxZoom: 21, minZoom: 6, preferCanvas: false, attributionControl: true }).fitBounds(M.islandBounds(opt.isla || 'Todas'));
    map.attributionControl.setPrefix('Leaflet');
    const muniLayer = L.geoJSON({ type: 'FeatureCollection', features: G.municipios.map(m => ({ type: 'Feature', properties: { n: m.n, i: m.i }, geometry: { type: 'MultiPolygon', coordinates: m.p } })) }, { style: f => ({ color: '#7d8b99', weight: 0.8, fillColor: { GC: '#f1d9b5', TF: '#e6e0c8', LZ: '#f3dcc4', FV: '#f2e2c0', LP: '#dce8cf', LG: '#d9e6cb', EH: '#e3e2cf' }[f.properties.i], fillOpacity: 0.9 }), onEachFeature: (f, l) => l.bindTooltip(f.properties.n, { sticky: true, direction: 'top', opacity: 0.85 }) }).addTo(map);
    map.attributionControl.addAttribution('Límites municipales © Instituto Geográfico Nacional (CC BY 4.0)');
    let base = null;
    const inst = {
      map, el, opt, cluster: window.L.markerClusterGroup ? L.markerClusterGroup({ maxClusterRadius: 45, showCoverageOnHover: false }) : L.layerGroup(), free: L.layerGroup(), lines: L.layerGroup(),
      setBase(k, auto) {
        if (base) { map.removeLayer(base); base = null; } if (inst.over) { map.removeLayer(inst.over); inst.over = null; }
        const b = M.BASES[k] || M.BASES.ign; muniLayer.setStyle(b.sat ? { fillOpacity: 0, color: '#ffffff', weight: 0.9, opacity: 0.7 } : { fillOpacity: b.url || b.wms ? 0.05 : 0.9, color: '#7d8b99', weight: 0.8, opacity: 1 });
        if (b.loc && R.tiles?.ok) { base = R.tiles.leaflet(b.loc, { attribution: b.attr }); if (b.overLoc) { inst.over = R.tiles.leaflet(b.overLoc, { pane: 'overlayPane' }).addTo(map); } }
        else if (b.url) { base = L.tileLayer(b.url, { maxZoom: 21, maxNativeZoom: 20, attribution: b.attr }); if (b.over) { if (inst.over) map.removeLayer(inst.over); inst.over = L.tileLayer(b.over, { maxZoom: 21, maxNativeZoom: 20, opacity: 0.95, pane: 'overlayPane' }).addTo(map); } }
        else if (b.wms) { const w = b.wms(); base = L.tileLayer.wms(w.url, { layers: w.layers, format: 'image/jpeg', transparent: false, version: '1.3.0', attribution: b.attr, maxZoom: 20 }); }
        if (base && !(b.loc && R.tiles?.ok)) { let errs = 0, oks = 0; base.on('tileload', () => oks++); base.on('tileerror', () => { if (++errs === 6 && !oks) { if (!M._satWarned) R.emit('toast', { t: 'La capa «' + b.n + '» no carga en esta vista (las páginas abiertas dentro de Claude no permiten imágenes de servidores externos). Se muestran los límites municipales IGN. En la instalación propia sí se verá.', k: 'err' }); M._satWarned = true; M.satBlocked = true; inst.setBase('ign', true); } }); base.addTo(map).bringToBack(); }
        else if (base) base.addTo(map).bringToBack();
        if (!auto) R.local.set('mapBase3', k); inst.baseKey = k;
      },
      fit(isla) { map.fitBounds(M.islandBounds(isla)); },
      set(features = [], lines = [], polys = []) {
        /* actualización incremental: no se recrean los iconos que no cambian (mantiene popups abiertos y la reubicación en curso) */
        inst.lines.clearLayers(); const old = inst.mk || new Map(); inst.mk = new Map();
        features.forEach(f => {
          if (!U.hasLoc(f)) return;
          const k = (f.kind || '') + ':' + (f.id || f.label), html = iconHtml(f) + (f.noCluster ? '|nc' : '') + (f.drag ? '|d' : '');
          let m = old.get(k);
          if (m && (m._reub || m._h === html)) { m._f = f; if (!m._reub) { const p = m.getLatLng(); if (p.lat !== f.lat || p.lng !== f.lng) m.setLatLng([f.lat, f.lng]); } inst.mk.set(k, m); old.delete(k); return; }
          if (m) { inst.cluster.removeLayer(m); inst.free.removeLayer(m); old.delete(k); }
          m = L.marker([f.lat, f.lng], { icon: L.divIcon({ className: 'mkw', html: iconHtml(f), iconSize: [26, 26], iconAnchor: [13, 13] }), draggable: !!f.drag, title: f.label, keyboard: true });
          m._f = f; m._h = html; inst.mk.set(k, m);
          if (f.info) m.bindPopup(() => { const g = m._f; return typeof g.info === 'function' ? g.info() : g.info; }, { maxWidth: 340 });
          if (f.drag) m.on('dragend', e => !m._reub && m._f.drag && m._f.drag(e.target.getLatLng()));
          if (f.onClick) m.on('click', () => m._f.onClick && m._f.onClick(m._f));
          (f.noCluster ? inst.free : inst.cluster).addLayer(m);
        });
        old.forEach(m => { if (m._reub) { inst.mk.set('__reub', m); return; } inst.cluster.removeLayer(m); inst.free.removeLayer(m); });
        lines.forEach(l => { if (l.pts?.length > 1) L.polyline(l.pts.map(p => [p.lat, p.lng]), { color: l.color || '#d64618', weight: l.w || 4, opacity: 0.85, dashArray: l.dash }).addTo(inst.lines).bindTooltip(l.label || ''); });
        polys.forEach(p => { if (p.circle) L.circle([p.circle.lat, p.circle.lng], { radius: p.r, color: p.color || '#b00020', fillOpacity: 0.15, weight: 2 }).addTo(inst.lines).bindTooltip(p.label || ''); else if (p.geo) L.geoJSON(p.geo, { style: { color: p.color, weight: 1, fillOpacity: p.op ?? 0.25 } }).addTo(inst.lines).bindTooltip(p.label || ''); });
      },
      onClick(cb) { map.on('click', e => cb({ lat: e.latlng.lat, lng: e.latlng.lng })); },
      destroy() { inst.dead = true; try { map.stop(); map.off(); map.remove(); } catch (e) { } }
    };
    inst.cluster.addTo(map); inst.free.addTo(map); inst.lines.addTo(map);
    /* el mapa ocupa siempre toda su ventana: se recalcula al cambiar de tamaño el contenedor */
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!inst.dead && document.body.contains(el)) map.invalidateSize(); }); ro.observe(el); }
    if (!el.closest('.picker')) map.on('moveend', () => { const c = map.getCenter(); M.lastView = { lat: c.lat, lng: c.lng, zoom: map.getZoom() }; });
    inst.setBase(opt.base || (M.satBlocked && !R.tiles?.ok ? 'ign' : 'hib'), M.satBlocked && !R.tiles?.ok);
    setTimeout(() => { if (document.body.contains(el) && !inst.dead) map.invalidateSize(); }, 60);
    if (!el.closest('.picker')) M.cajaBuscar(el, x => map.setView([x.lat, x.lng], /núcleo/.test(x.precision) ? 16 : 15));
    inst.editar = (k, nombre, onOk) => {
      const m = inst.mk?.get(k); if (!m) return false;
      map.closePopup(); const p0 = m.getLatLng();
      if (inst.cluster.hasLayer(m)) { inst.cluster.removeLayer(m); inst.free.addLayer(m); }
      m._reub = true; const wasDrag = m.dragging?.enabled(); m.dragging?.enable(); m.getElement()?.classList.add('mk-mov');
      el._reubSet = p => m.setLatLng([p.lat, p.lng]);
      M.barraReubicar(el, nombre, () => m.getLatLng(), async ok => { el._reubSet = null; if (!wasDrag) m.dragging?.disable(); setTimeout(() => { m._reub = false; m._h = ''; }, 50); m.getElement()?.classList.remove('mk-mov'); if (!ok || !(await onOk(m.getLatLng()))) m.setLatLng(p0); });
      return true;
    };
    el._r360 = inst;
    return inst;
  };

  /* Vista Google: mapa convencional, satélite, híbrido, relieve y Street View. */
  M.createGoogle = async (el, opt = {}) => {
    const g = await M.loadGoogle();
    const b = M.islandBounds(opt.isla || 'Todas');
    const map = new g.maps.Map(el, { mapTypeId: opt.type || 'hybrid', mapTypeControl: true, streetViewControl: true, fullscreenControl: true, gestureHandling: 'greedy', mapTypeControlOptions: { mapTypeIds: ['roadmap', 'satellite', 'hybrid', 'terrain'] } });
    map.fitBounds({ south: b[0][0], west: b[0][1], north: b[1][0], east: b[1][1] });
    let markers = [], lines = [], clusterer = null; const iw = new g.maps.InfoWindow();
    const inst = {
      map, google: true,
      fit(isla) { const b = M.islandBounds(isla); map.fitBounds({ south: b[0][0], west: b[0][1], north: b[1][0], east: b[1][1] }); },
      set(features = [], ls = [], polys = []) {
        markers.forEach(m => m.setMap(null)); lines.forEach(l => l.setMap(null)); clusterer && clusterer.clearMarkers(); markers = []; lines = [];
        features.filter(f => U.hasLoc(f)).forEach(f => {
          const m = new g.maps.Marker({ position: { lat: f.lat, lng: f.lng }, title: f.label, draggable: !!f.drag, icon: { path: f.heading != null ? g.maps.SymbolPath.FORWARD_CLOSED_ARROW : g.maps.SymbolPath.CIRCLE, scale: f.heading != null ? 5 : 8, rotation: f.heading || 0, fillColor: f.color || '#d64618', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } });
          if (f.info) m.addListener('click', () => { iw.setContent(typeof f.info === 'function' ? f.info() : f.info); iw.open({ map, anchor: m }); });
          if (f.drag) m.addListener('dragend', e => f.drag({ lat: e.latLng.lat(), lng: e.latLng.lng() }));
          markers.push(m);
        });
        if (window.markerClusterer) clusterer = new markerClusterer.MarkerClusterer({ map, markers }); else markers.forEach(m => m.setMap(map));
        ls.forEach(l => { if (l.pts?.length > 1) lines.push(new g.maps.Polyline({ path: l.pts, strokeColor: l.color || '#d64618', strokeWeight: l.w || 4, map })); });
        polys.forEach(p => { if (p.circle) lines.push(new g.maps.Circle({ center: p.circle, radius: p.r, strokeColor: p.color || '#b00020', fillOpacity: 0.15, map })); });
      },
      onClick(cb) { map.addListener('click', e => cb({ lat: e.latLng.lat(), lng: e.latLng.lng() })); },
      streetView(pt) { return new Promise(res => new g.maps.StreetViewService().getPanorama({ location: pt, radius: 80 }, (d, st) => { if (st === 'OK') { const p = map.getStreetView(); p.setPosition(d.location.latLng); p.setVisible(true); res(true); } else res(false); })); },
      traffic(on) { inst._tl = inst._tl || new g.maps.TrafficLayer(); inst._tl.setMap(on ? map : null); },
      addWMS(k) {
        const b = M.BASES[k]; const w = b.wms(); const t = 256;
        const proj = (x, y, z) => { const n = 2 ** z, lon = x / n * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI; return [lon, lat]; };
        const merc = ([lon, lat]) => [lon * 20037508.34 / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * 6378137];
        const lay = new g.maps.ImageMapType({ tileSize: new g.maps.Size(t, t), opacity: 0.85, name: b.n, getTileUrl: (c, z) => { const a = merc(proj(c.x, c.y + 1, z)), bb = merc(proj(c.x + 1, c.y, z)); return `${w.url}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${encodeURIComponent(w.layers)}&STYLES=&CRS=EPSG:3857&BBOX=${a[0]},${a[1]},${bb[0]},${bb[1]}&WIDTH=${t}&HEIGHT=${t}&FORMAT=image/png&TRANSPARENT=true`; } });
        map.overlayMapTypes.clear(); if (k) map.overlayMapTypes.push(lay);
      }
    };
    return inst;
  };

  /* ---------------- VISOR 3D (MapLibre GL, libre y gratuito) ----------------
     Ortofoto PNOA + cartografía IGN Base + relieve real a partir del modelo de elevaciones público «Terrain Tiles» (AWS Open Data,
     formato Terrarium). Inclinación y giro de cámara, relieve exagerable, sombreado. Requiere que el navegador pueda cargar teselas externas. */
  M.loadGL = () => M._gl || (M._gl = new Promise((res, rej) => { if (window.maplibregl) return res(window.maplibregl); const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'lib/maplibre-gl.css'; document.head.appendChild(css); const s = document.createElement('script'); s.src = 'lib/maplibre-gl.js'; s.onload = () => res(window.maplibregl); s.onerror = () => { M._gl = null; rej(new Error('No se pudo cargar el motor 3D')); }; document.head.appendChild(s); }));
  /* Visor cartográfico único (2D y 3D en el mismo mapa): al cambiar de capa o de modo se conservan posición, zoom,
     orientación y todos los elementos operativos, porque nunca se recrea el mapa. */
  M.BASE3 = ['hib', 'pnoa', 'top', 'callejero', 'gris', 'osm', 'orto', 'mti', 'ign'];
  const tileUrl = b => { if (b.loc && R.tiles?.ok) return `r360t://${b.loc}/{z}/{x}/{y}`; if (b.url) return b.url; if (b.wms) { const w = b.wms(); return `${w.url}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=${encodeURIComponent(w.layers)}&STYLES=&SRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=256&HEIGHT=256&FORMAT=image/jpeg`; } return null; };
  M.createGL = async (el, opt = {}) => {
    const gl = await M.loadGL(); await R.tiles?.ready; if (R.tiles?.ok) R.tiles.registerGL(gl);
    const loc = !!R.tiles?.ok;
    const st = R.local.get('glState', { base: 'hib', vias: false, relieve: true, d3: false, exag: 1.4 });
    st.base = opt.base || 'hib'; st.relieve = false; /* el sombreado de relieve oscurece el mar; se activa en Capas si se quiere */ /* al abrir cualquier mapa: siempre ortofoto con carreteras (lo pidió el docente) */
    if (opt.d3 != null) st.d3 = opt.d3;
    const b0 = M.islandBounds(opt.isla || 'Todas');
    el.innerHTML = '';
    const baseUrl = tileUrl(M.BASES[st.base] || M.BASES.hib) || M.BASES.hib.url;
    const map = new gl.Map({
      container: el, bounds: [[b0[0][1], b0[0][0]], [b0[1][1], b0[1][0]]], pitch: st.d3 ? 55 : 0, bearing: st.d3 ? -15 : 0, maxPitch: 85, maxZoom: 21, attributionControl: { compact: false },
      style: { version: 8, sources: {
        base: { type: 'raster', tileSize: 256, maxzoom: loc ? (R.tiles.max('pnoa') || 14) : 20, tiles: [baseUrl], attribution: 'Cartografía © Instituto Geográfico Nacional (CC BY 4.0) y fuentes indicadas en Capas' },
        vias: { type: 'raster', tileSize: 256, maxzoom: loc ? (R.tiles.max('pnoa') || 14) : 20, tiles: [loc ? 'r360t://vias/{z}/{x}/{y}' : M.BASES.hib.over], attribution: 'Red viaria: IGN Base © IGN (CC BY 4.0)' },
        muni: { type: 'geojson', data: { type: 'FeatureCollection', features: G.municipios.map(m => ({ type: 'Feature', properties: { n: m.n }, geometry: { type: 'MultiPolygon', coordinates: m.p } })) }, attribution: 'Límites municipales © IGN (CC BY 4.0)' },
        dem: { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: loc ? 12 : 15, tiles: [loc ? 'r360t://dem/{z}/{x}/{y}' : 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], attribution: 'Elevaciones: Terrain Tiles (AWS Open Data / Mapzen; fuentes SRTM y otras)' }
      }, layers: [
        { id: 'fondo', type: 'background', paint: { 'background-color': '#9cc0d8' } },
        { id: 'tierra', type: 'fill', source: 'muni', paint: { 'fill-color': '#e9dfc4' } },
        { id: 'base', type: 'raster', source: 'base' },
        { id: 'relieve', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': 0.45, 'hillshade-shadow-color': '#2b2b2b' } },
        { id: 'vias', type: 'raster', source: 'vias', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.95 } },
        { id: 'limites', type: 'line', source: 'muni', paint: { 'line-color': '#ffffff', 'line-width': 0.8, 'line-opacity': 0.6 } }
      ], sky: {} }
    });
    map.addControl(new gl.NavigationControl({ visualizePitch: true }), 'top-left');
    map.addControl(new gl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    let fails = 0, oks = 0;
    map.on('data', e => { if (e.dataType === 'source' && e.tile) oks++; }); map.on('sourcedata', e => { if (e.tile) oks++; });
    map.on('error', e => { if (/Sin tesela/.test(e?.error?.message || '')) return; if (++fails === 8 && !oks && !loc) { M.satBlocked = true; const n = document.createElement('div'); n.className = 'gl-msg'; n.innerHTML = '<b>Cartografía sin imágenes en esta vista</b><br>No se pueden descargar teselas de los servidores públicos (dentro de Claude las páginas no cargan imágenes externas). Se muestran los límites municipales IGN. Abre el paquete instalado para ver las capas.'; n.onclick = () => n.remove(); el.appendChild(n); } });

    /* panel de capas */
    const pan = document.createElement('div'); pan.className = 'glpanel';
    pan.innerHTML = `<button type="button" class="gltog" aria-expanded="false">Capas</button><div class="glbody" hidden>
      <fieldset><legend>Mapa base</legend>${M.BASE3.map(k => `<label class="chk"><input type="radio" name="glb${el.id}" value="${k}"> ${esc(M.BASES[k].n)}</label>`).join('')}</fieldset>
      <fieldset><legend>Capas superpuestas</legend><label class="chk"><input type="checkbox" data-o="vias"> Red de carreteras, calles y pistas (IGN)</label><label class="chk"><input type="checkbox" data-o="relieve"> Relieve sombreado (modelo de elevaciones)</label><label class="chk"><input type="checkbox" data-o="limites"> Límites municipales (IGN)</label></fieldset>
      <fieldset><legend>Relieve 3D</legend><label class="chk"><input type="checkbox" data-o="d3"> Terreno tridimensional</label><label>Exageración del relieve <input type="range" min="1" max="3" step="0.1" data-o="exag"></label></fieldset></div>`;
    el.appendChild(pan);
    const $p = s => pan.querySelector(s);
    $p('.gltog').onclick = () => { const b = $p('.glbody'); b.hidden = !b.hidden; $p('.gltog').setAttribute('aria-expanded', !b.hidden); };
    if (loc) { const n = document.createElement('div'); n.className = 'gl-detalle'; n.textContent = 'Dentro de Claude el detalle llega al zoom de la cartografía incluida. Para máximo detalle: abre el simulador en Edge o Chrome fuera de Claude (IGN en directo hasta zoom 19) o usa «Satélite máximo detalle» en la ficha de la emergencia.'; el.appendChild(n); map.on('zoomend', () => { n.style.display = map.getZoom() > (R.tiles.max('pnoa') || 14) - 0.5 ? '' : 'none'; }); n.style.display = 'none'; }
    { const bx = document.createElement('button'); bx.type = 'button'; bx.className = 'mapmax'; bx.textContent = '⛶ Ampliar mapa'; el.appendChild(bx);
      const tog = on => { el.classList.toggle('map-max', on); bx.textContent = on ? '✕ Reducir mapa' : '⛶ Ampliar mapa'; [60, 250, 600].forEach(t => setTimeout(() => map.resize(), t)); };
      bx.onclick = () => tog(!el.classList.contains('map-max'));
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && el.classList.contains('map-max')) tog(false); }); }
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { try { map.resize(); } catch (e) { } }); ro.observe(el); }
    map.on('moveend', () => { const c = map.getCenter(); M.lastView = { lat: c.lat, lng: c.lng, zoom: Math.min(19, map.getZoom() + 1) }; });
    const save = () => R.local.set('glState', st);
    const applyAll = () => {
      inst.setBase(st.base, true);
      map.setLayoutProperty('vias', 'visibility', st.vias || (M.BASES[st.base]?.over) ? 'visible' : 'none');
      map.setLayoutProperty('relieve', 'visibility', st.relieve ? 'visible' : 'none');
      map.setLayoutProperty('limites', 'visibility', st.limites === false ? 'none' : 'visible');
      inst.set3D(st.d3, true);
      pan.querySelectorAll('input[type=radio]').forEach(r => r.checked = r.value === st.base);
      $p('[data-o=vias]').checked = !!st.vias || !!M.BASES[st.base]?.over; $p('[data-o=vias]').disabled = !!M.BASES[st.base]?.over;
      $p('[data-o=relieve]').checked = !!st.relieve; $p('[data-o=limites]').checked = st.limites !== false; $p('[data-o=d3]').checked = !!st.d3; $p('[data-o=exag]').value = st.exag;
    };
    pan.addEventListener('change', e => {
      const t = e.target;
      if (t.type === 'radio') st.base = t.value;
      else if (t.dataset.o === 'exag') st.exag = +t.value;
      else st[t.dataset.o] = t.checked;
      save(); applyAll();
    });
    let markers = [], lineIds = [], polyIds = [];
    const inst = {
      map, gl: true, st,
      setBase(k, quiet) {
        const b = M.BASES[k] || M.BASES.hib; const url = tileUrl(b);
        if (url) { map.getSource('base').setTiles([url]); map.setLayoutProperty('base', 'visibility', 'visible'); } else map.setLayoutProperty('base', 'visibility', 'none');
        st.base = k; if (!quiet) { save(); applyAll(); }
        R.local.set('mapBase3', k);
        const at = el.querySelector('.maplibregl-ctrl-attrib-inner'); if (at && b.attr && !at.textContent.includes(b.attr)) at.textContent = b.attr + (at.textContent ? ' | ' + at.textContent : '');
      },
      set3D(on, quiet) {
        st.d3 = !!on;
        if (on) { map.setTerrain({ source: 'dem', exaggeration: st.exag }); if (map.getPitch() < 20) map.easeTo({ pitch: 55, bearing: map.getBearing() || -15, duration: 800 }); }
        else { map.setTerrain(null); map.easeTo({ pitch: 0, bearing: 0, duration: 600 }); }
        if (!quiet) { save(); applyAll(); }
      },
      fit(isla) { const b = M.islandBounds(isla); map.fitBounds([[b[0][1], b[0][0]], [b[1][1], b[1][0]]], { pitch: st.d3 ? 55 : 0, padding: 30 }); },
      set(features = [], lines = [], polys = []) {
        const apply = () => {
          const keep = new Map(markers.map(m => [m._k, m])); const used = new Set();
          features.filter(f => U.hasLoc(f)).forEach(f => {
            const k = (f.kind || '') + ':' + (f.id || f.label); used.add(k); const html = iconHtml(f);
            let m = keep.get(k);
            if (m && m._reub) return;
            if (m && m._html === html && !f.drag) { m.setLngLat([f.lng, f.lat]); return; }
            if (m) { m.remove(); markers = markers.filter(x => x !== m); }
            const d = document.createElement('div'); d.className = 'mkw'; d.innerHTML = html;
            m = new gl.Marker({ element: d, draggable: !!f.drag }).setLngLat([f.lng, f.lat]); m._k = k; m._html = html;
            if (f.info) m.setPopup(new gl.Popup({ offset: 16, maxWidth: '320px' }).setHTML(typeof f.info === 'function' ? f.info() : f.info));
            if (f.drag) m.on('dragend', () => { if (m._reub) return; const p = m.getLngLat(); f.drag({ lat: p.lat, lng: p.lng }); });
            m.addTo(map); markers.push(m);
          });
          markers = markers.filter(m => { if (!used.has(m._k)) { m.remove(); return false; } return true; });
          const up = (id, data, layer) => { const src = map.getSource(id); if (src) src.setData(data); else { map.addSource(id, { type: 'geojson', data }); map.addLayer(Object.assign({ id, source: id }, layer)); } return id; };
          const nl = [], np = [];
          lines.forEach((l, i) => { if (!(l.pts?.length > 1)) return; nl.push(up('ruta' + nl.length, { type: 'Feature', geometry: { type: 'LineString', coordinates: l.pts.map(p => [p.lng, p.lat]) } }, { type: 'line', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': l.color || '#d64618', 'line-width': 5, 'line-opacity': 0.9 } })); if (map.getLayer(nl.at(-1))) map.setPaintProperty(nl.at(-1), 'line-color', l.color || '#d64618'); });
          polys.forEach(p => { let geo = p.geo; if (p.circle) geo = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [Array.from({ length: 33 }, (_, j) => { const a = j / 32 * 2 * Math.PI; return [p.circle.lng + p.r / 111320 / Math.cos(p.circle.lat * Math.PI / 180) * Math.cos(a), p.circle.lat + p.r / 110540 * Math.sin(a)]; })] } }; if (!geo) return; const id = up('pol' + np.length, geo, { type: 'fill', paint: { 'fill-color': p.color || '#b00020', 'fill-opacity': p.op ?? 0.25 } }); map.setPaintProperty(id, 'fill-color', p.color || '#b00020'); np.push(id); });
          [...lineIds.filter(x => !nl.includes(x)), ...polyIds.filter(x => !np.includes(x))].forEach(id => { if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); });
          lineIds = nl; polyIds = np;
        };
        map.isStyleLoaded() ? apply() : map.once('load', apply);
      },
      onClick(cb) { map.on('click', e => cb({ lat: e.lngLat.lat, lng: e.lngLat.lng })); },
      flyTo(p, z = 16) { map.flyTo({ center: [p.lng, p.lat], zoom: z, pitch: st.d3 ? 65 : 0, speed: 0.9 }); },
      destroy() { try { markers.forEach(m => m.remove()); map.remove(); } catch (e) { } }
    };
    map.once('load', applyAll);
    M.cajaBuscar(el, x => map.flyTo({ center: [x.lng, x.lat], zoom: /núcleo/.test(x.precision) ? 16 : 15, speed: 1.4 }));
    inst.editar = (k, nombre, onOk) => {
      const m = markers.find(x => x._k === k); if (!m) return false;
      m.getPopup()?.remove(); const p0 = m.getLngLat(); m._reub = true; const wasDrag = m.isDraggable(); m.setDraggable(true); m.getElement().classList.add('mk-mov');
      map.getContainer()._reubSet = p => m.setLngLat([p.lng, p.lat]);
      M.barraReubicar(map.getContainer(), nombre, () => m.getLngLat(), async ok => { map.getContainer()._reubSet = null; m.setDraggable(wasDrag); setTimeout(() => m._reub = false, 50); m.getElement().classList.remove('mk-mov'); if (!ok || !(await onOk(m.getLngLat()))) m.setLngLat(p0); });
      return true;
    };
    el._r360 = inst;
    return inst;
  };
  M.create3D = (el, opt = {}) => M.createGL(el, Object.assign({ d3: true }, opt));
  /* crea el visor preferente (único 2D/3D) y, si el navegador no admite WebGL, recurre al visor 2D clásico */
  M.createBest = async (el, opt = {}) => { try { return await M.createGL(el, opt); } catch (e) { console.warn('[R360] WebGL no disponible, visor 2D clásico', e); return M.create(el, opt); } };

  /* Búsqueda de lugares y dirección: Google Places (New) / Geocoder si están conectados; si no, búsqueda de municipios IGN. */
  M.search = async (q, near) => {
    if (M.gReady()) {
      R.quota.take('places');
      const { Place } = await google.maps.importLibrary('places');
      const { places } = await Place.searchByText({ textQuery: q, fields: ['displayName', 'location', 'formattedAddress', 'photos', 'id'], locationBias: near || { lat: 28.3, lng: -15.8 }, language: 'es', maxResultCount: 8 });
      return (places || []).map(p => ({ nombre: p.displayName, direccion: p.formattedAddress, lat: p.location.lat(), lng: p.location.lng(), placeId: p.id, foto: p.photos?.[0] ? { url: p.photos[0].getURI({ maxWidth: 400 }), attr: (p.photos[0].authorAttributions || []).map(a => a.displayName).join(', ') } : null, prov: 'Google Places' }));
    }
    const t = q.toLowerCase();
    return G.municipios.filter(m => m.n.toLowerCase().includes(t)).slice(0, 8).map(m => Object.assign({ nombre: m.n + ' (municipio)', direccion: ISL_N[m.i], prov: 'IGN (centro aproximado del municipio)' }, M.centroid(m)));
  };
  M.reverse = async pt => {
    if (!M.gReady()) return { direccion: null, nota: 'Dirección no disponible: Google Maps no está conectado.' };
    R.quota.take('geocode');
    try { const r = await new google.maps.Geocoder().geocode({ location: pt, language: 'es' }); return { direccion: r.results?.[0]?.formatted_address || null, placeId: r.results?.[0]?.place_id }; }
    catch (e) { return { direccion: null, nota: 'Geocodificación fallida: ' + e.message }; }
  };

  /* -------- EDITOR GEOGRÁFICO: selección de ubicación con confirmación -------- */
  M.picker = (o = {}) => new Promise(async resolve => {
    const cur = o.actual && U.hasLoc(o.actual) ? U.clone(o.actual) : null;
    let sel = cur ? { lat: cur.lat, lng: cur.lng } : null, acc = cur?.acceso || null, modo = 'edif', meta = {};
    const box = document.createElement('div'); box.className = 'picker';
    box.innerHTML = `<div class="pbar"><input class="pq" placeholder="Isla, municipio, calle y número, carretera y PK (GC-1 km 10), lugar o coordenadas" aria-label="Buscar lugar"><button class="sm pqb">Buscar</button>
      <input class="pl" placeholder="Pegar enlace de Google Maps o «lat, lng»" aria-label="Enlace"><button class="sm plb">Usar enlace</button>
      <select class="pisla" aria-label="Isla"><option>Todas</option>${R.cat.ISLAS.map(i => `<option>${i}</option>`).join('')}</select>
      <label class="chk"><input type="radio" name="pm" value="edif" checked> Edificio / punto</label><label class="chk"><input type="radio" name="pm" value="acc"> Acceso / salida de vehículos</label></div>
      <div class="pres"></div><div class="pbody"><div class="pmap"></div><div class="pinfo"></div></div>
      <p class="note">Pulsa sobre el mapa, arrastra el marcador o elige un resultado. ${M.gReady() ? 'Google Maps conectado.' : 'Google Maps no está conectado: se usan los límites oficiales del IGN y la búsqueda por municipio; la dirección postal y la fotografía no están disponibles.'}</p>`;
    const done = v => { try { inst?.destroy(); } catch { } resolve(v); };
    const promise = R.ui.modal({ title: o.titulo || 'Seleccionar ubicación', wide: true, body: box, actions: [{ t: 'Cancelar', v: null }, { t: 'Confirmar ubicación', k: 'pri', v: () => 'ok', check: () => { if (!sel) { R.ui.toast('Selecciona primero un punto.', 'err'); return false; } return true; } }] });
    let inst = null;
    try { inst = M.gKey() ? await M.createGoogle(box.querySelector('.pmap'), { isla: o.isla }).catch(() => null) : null; } catch { inst = null; }
    if (!inst) inst = M.create(box.querySelector('.pmap'), { isla: o.isla });
    /* el selector ocupa casi toda la pantalla: recalcular tamaño y acercar a la ubicación actual */
    [120, 450].forEach(t => setTimeout(() => { try { inst?.map?.invalidateSize?.(); if (t === 450 && inst?.map?.setView) { const c = cur || (o.centro && U.hasLoc(o.centro) ? o.centro : null); if (c) inst.map.setView([c.lat, c.lng], cur ? 17 : 16); else if (M.lastView) inst.map.setView([M.lastView.lat, M.lastView.lng], M.lastView.zoom); } } catch (e) { } }, t));
    const info = box.querySelector('.pinfo');
    const draw = () => inst && inst.set([sel && Object.assign({ kind: 'sel', label: 'Ubicación seleccionada', drag: p => setPt(p, 'edif') }, sel), acc && Object.assign({ kind: 'acc', label: 'Acceso / salida de vehículos', drag: p => setPt(p, 'acc') }, acc)].filter(Boolean));
    const setPt = async (p, m = modo) => {
      if (m === 'acc') acc = { lat: p.lat, lng: p.lng }; else { sel = { lat: p.lat, lng: p.lng }; meta = Object.assign({}, meta, { foto: p.foto || null, placeId: p.placeId || null, nombreLugar: p.nombre || null, direccion: p.direccion || null }); }
      draw();
      const w = M.where(sel?.lat, sel?.lng);
      if (sel && !meta.direccion) { const r = await M.reverse(sel); meta.direccion = r.direccion; meta.nota = r.nota; meta.placeId = meta.placeId || r.placeId; }
      info.innerHTML = sel ? `<dl class="dl"><dt>Nombre del recurso</dt><dd>${esc(o.nombre || '—')}</dd><dt>Coordenadas</dt><dd>${sel.lat.toFixed(6)}, ${sel.lng.toFixed(6)}</dd><dt>Isla</dt><dd>${esc(w?.isla || 'Fuera de los límites municipales (¿mar?)')}</dd><dt>Municipio (IGN)</dt><dd>${esc(w?.municipio || '—')}</dd><dt>Dirección</dt><dd>${esc(meta.direccion || meta.nota || 'No disponible')}</dd>${meta.nombreLugar ? `<dt>Lugar (Google)</dt><dd>${esc(meta.nombreLugar)}</dd>` : ''}<dt>Acceso de vehículos</dt><dd>${acc ? acc.lat.toFixed(6) + ', ' + acc.lng.toFixed(6) : 'Sin definir (se usará el punto principal)'}</dd></dl>${meta.foto ? `<figure><img src="${esc(meta.foto.url)}" alt="Fotografía del lugar"><figcaption>Foto: ${esc(meta.foto.attr || 'Google')}</figcaption></figure>` : ''}` : '';
    };
    inst && inst.onClick(p => setPt(p));
    box.querySelectorAll('[name=pm]').forEach(r => r.onchange = () => modo = r.value);
    box.querySelector('.pisla').onchange = e => inst && inst.fit(e.target.value);
    const runSearch = async q => {
      const res = box.querySelector('.pres'); res.innerHTML = '<i>Buscando…</i>';
      try { const g = await M.geocode(q); const r = g.res; if (g.avisos.length) R.ui.toast(g.avisos.join(' '), 'warn'); res.innerHTML = r.length ? r.map((x, i) => `<button class="sm ghost" data-i="${i}">${esc(x.nombre)}<small> · ${esc(x.direccion || '')} · ${esc(x.prov)} · precisión ${esc(x.precision || '—')}</small></button>`).join('') : '<i>Sin resultados.</i>'; res.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const x = r[+b.dataset.i]; meta.direccion = x.direccion; setPt(x, 'edif'); inst.map.setView ? inst.map.setView([x.lat, x.lng], 15) : inst.map.setCenter({ lat: x.lat, lng: x.lng }); }); }
      catch (e) { res.innerHTML = `<span class="err">Búsqueda no disponible: ${esc(e.message)}</span>`; }
    };
    box.querySelector('.pqb').onclick = () => runSearch(box.querySelector('.pq').value);
    box.querySelector('.pq').onkeydown = e => { if (e.key === 'Enter') runSearch(e.target.value); };
    box.querySelector('.plb').onclick = () => { const r = M.parseLink(box.querySelector('.pl').value); if (r.error) R.ui.toast(r.error, 'err'); else if (r.search) { box.querySelector('.pq').value = r.search; runSearch(r.search); } else { setPt(r, 'edif'); inst.map.setView ? inst.map.setView([r.lat, r.lng], 16) : inst.map.setCenter(r); } };
    if (sel) setPt(sel); draw();
    const v = await promise;
    if (v !== 'ok') return done(null);
    const w = M.where(sel.lat, sel.lng);
    done({ lat: sel.lat, lng: sel.lng, acceso: acc, isla: w?.isla || null, municipio: w?.municipio || null, direccion: meta.direccion || null, placeId: meta.placeId || null, direccionFecha: meta.direccion ? Date.now() : null, fuente: M.gReady() ? 'Seleccionada en Google Maps' : 'Seleccionada sobre límites IGN', fecha: Date.now(), usuario: R.session.user, validada: !!cur?.validada && cur.lat === sel.lat && cur.lng === sel.lng });
  });

  /* ---------------- MOTORES DE RUTA ----------------
     Rutas terrestres SOLO por red viaria real (Google Routes u openrouteservice). Si no hay motor disponible, se informa y
     el vehículo terrestre no se desplaza automáticamente (nunca en línea recta). */
  const decodePoly = s => { let i = 0, lat = 0, lng = 0, out = []; while (i < s.length) { let b, sh = 0, r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lat += r & 1 ? ~(r >> 1) : r >> 1; sh = r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lng += r & 1 ? ~(r >> 1) : r >> 1; out.push({ lat: lat / 1e5, lng: lng / 1e5 }); } return out; };
  M.orsKey = () => R.local.get('orsKey', '');
  /* OSRM: por defecto el servidor público de demostración (solo perfil de coche, uso ligero según su política);
     se puede sustituir por un servidor OSRM propio del centro en Configuración. */
  M.osrmUrl = () => R.local.get('osrmUrl', 'https://router.project-osrm.org');
  M.osrmOn = () => R.local.get('osrmOn', true);
  M.routeProviders = () => [M.gKey() ? 'google' : null, M.orsKey() ? 'ors' : null, M.osrmOn() ? 'osrm' : null].filter(Boolean);
  const circlePoly = (c, r) => { const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * 2 * Math.PI; pts.push([c.lng + r / 111320 / Math.cos(c.lat * Math.PI / 180) * Math.cos(a), c.lat + r / 110540 * Math.sin(a)]); } return pts; };
  /* incidencias viarias: las de bloqueo impiden el paso; las de retención solo añaden demora */
  M.afecta = (c, pf) => !c.afecta || c.afecta === 'Todos' || (c.afecta === 'Vehículos pesados' && pf.pesado) || (c.afecta === 'Vehículos ligeros' && !pf.pesado) || (c.afecta === 'Pistas forestales' && pf.pistas);
  M.bloqueos = (cortes, pf) => cortes.filter(c => c.activo && U.hasLoc(c.ubic) && !R.cat.INC_VIA_RETRASO.includes(c.tipo) && M.afecta(c, pf || {}));
  M.retenciones = (cortes, pf) => cortes.filter(c => c.activo && U.hasLoc(c.ubic) && R.cat.INC_VIA_RETRASO.includes(c.tipo) && M.afecta(c, pf || {}));
  M.hitsClosure = (path, cortes) => cortes.find(c => path.some(p => U.hav(p, c.ubic) < (c.radio || 150)));
  M.lastRoute = {};
  M.route = async (from, to, perfil, opt = {}) => {
    const pf = R.cat.MOVILIDAD[perfil] || R.cat.MOVILIDAD.turismo;
    if (pf.medio !== 'tierra') throw new Error('Perfil no terrestre');
    const todos = opt.cortes || [];
    const cortes = M.bloqueos(todos, pf);
    const via = (opt.via || []).filter(U.hasLoc);
    const pts = [from, ...via, to];
    let provs = opt.prov ? [opt.prov] : (pf.soloOrs ? ['ors'] : pf.pesado ? ['ors', 'google', 'osrm'] : ['google', 'ors', 'osrm']).filter(p => M.routeProviders().includes(p));
    if (!provs.length) throw new Error(pf.soloOrs ? 'Los desplazamientos a pie por senderos requieren openrouteservice (perfil de senderismo). Configura su clave.' : 'No hay motor de rutas disponible (Google Routes, openrouteservice u OSRM). Sin motor no se calculan rutas terrestres y el vehículo no se desplaza.');
    let lastErr; const motivos = [];
    for (const p of provs) {
      try {
        let cands = [];
        if (p === 'ors') {
          R.quota.take('ors');
          const body = { coordinates: pts.map(x => [x.lng, x.lat]), instructions: false, elevation: false };
          const o = {}; if (cortes.length) o.avoid_polygons = { type: 'MultiPolygon', coordinates: cortes.map(c => [circlePoly(c.ubic, c.radio || 150)]) };
          if (pf.ors === 'driving-hgv' && opt.veh) { const rs = {}; ['height', 'width', 'weight', 'length'].forEach(k => { const v = opt.veh[{ height: 'altura', width: 'anchura', weight: 'peso', length: 'longitud' }[k]]; if (v) rs[k] = v; }); if (Object.keys(rs).length) { o.vehicle_type = 'hgv'; o.profile_params = { restrictions: rs }; } }
          if (Object.keys(o).length) body.options = o;
          const res = await fetch('https://api.openrouteservice.org/v2/directions/' + pf.ors + '/geojson', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: M.orsKey() }, body: JSON.stringify(body) });
          const j = await res.json(); if (!res.ok) throw new Error('openrouteservice: ' + (j.error?.message || res.status));
          cands = j.features.map(f => ({ prov: 'openrouteservice (' + pf.ors + ')', dist: f.properties.summary.distance, dur: f.properties.summary.duration * 1000, path: f.geometry.coordinates.map(([x, y]) => ({ lat: y, lng: x })), nota: pf.ors === 'driving-hgv' ? 'Perfil de vehículo pesado: aplica restricciones de altura, anchura y peso cuando están informadas en el vehículo y en OpenStreetMap.' : pf.pistas ? 'Perfil de coche de openrouteservice: no garantiza el uso de pistas forestales; revisa el acceso.' : '' }));
        } else if (p === 'osrm') {
          R.quota.take('osrm');
          const u = `${M.osrmUrl().replace(/\/$/, '')}/route/v1/driving/${pts.map(x => x.lng.toFixed(6) + ',' + x.lat.toFixed(6)).join(';')}?overview=full&geometries=geojson&alternatives=${pts.length === 2 ? 3 : 'false'}&steps=false&annotations=duration`;
          const res = await fetch(u); const j = await res.json();
          if (!res.ok || j.code !== 'Ok') throw new Error('OSRM: ' + (j.message || j.code || res.status));
          cands = j.routes.map(x => ({ prov: 'OSRM (' + (M.osrmUrl().includes('project-osrm.org') ? 'servidor público de demostración' : 'servidor propio') + ', datos OpenStreetMap)', dist: x.distance, dur: x.duration * 1000, path: x.geometry.coordinates.map(([a, b]) => ({ lat: b, lng: a })), segDur: x.legs.flatMap(l => l.annotation?.duration || []), nota: pf.pesado ? 'OSRM (perfil de coche) no aplica restricciones de vehículos pesados: limitación del motor.' : '' }));
        } else {
          R.quota.take('routes');
          const ll = x => ({ location: { latLng: { latitude: x.lat, longitude: x.lng } } });
          const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': M.gKey(), 'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline' }, body: JSON.stringify({ origin: ll(from), destination: ll(to), intermediates: via.map(ll), travelMode: pf.google === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'DRIVE', routingPreference: 'TRAFFIC_AWARE', computeAlternativeRoutes: !via.length, languageCode: 'es-ES' }) });
          const j = await res.json(); if (!res.ok) throw new Error('Google Routes: ' + (j.error?.message || res.status));
          cands = (j.routes || []).map(x => ({ prov: 'Google Routes API', dist: x.distanceMeters, dur: parseFloat(x.duration) * 1000, path: decodePoly(x.polyline.encodedPolyline), nota: pf.pesado ? 'Google Routes no aplica restricciones de vehículos pesados: limitación del proveedor.' : '' }));
        }
        if (!cands.length) throw new Error(p + ': sin ruta');
        /* llegada real a la red viaria: si el destino queda lejos del último punto de la ruta, el acceso no es viable */
        const okC = cands.filter(r => !M.hitsClosure(r.path, cortes));
        if (!okC.length) { motivos.push(p + ': todas sus alternativas atraviesan una vía cortada'); throw new Error('Todas las alternativas de ' + p + ' atraviesan una vía cortada' + (p !== 'ors' ? ' (este motor no permite excluir zonas)' : '')); }
        const r = okC[0]; r.alternativas = okC.length;
        const gapFin = U.hav(r.path.at(-1), to), gapIni = U.hav(r.path[0], from);
        r.gapFin = gapFin; r.gapIni = gapIni;
        if (gapFin > (opt.maxGap || 300)) { const e = new Error(`Acceso imposible: la vía transitable más cercana al destino queda a ${Math.round(gapFin)} m. Asigna un punto de acceso alternativo.`); e.acceso = true; throw e; }
        /* retenciones simuladas por el instructor: añaden demora si la ruta pasa por ellas */
        const ret = M.retenciones(todos, pf).filter(c => r.path.some(x => U.hav(x, c.ubic) < (c.radio || 150)));
        r.retenciones = ret.map(c => c.nombre); r.demoraRet = U.sum(ret, c => c.retraso || 10) * 60000;
        r.durVeh = r.dur * (opt.factor ?? pf.factor ?? 1) + r.demoraRet;
        if (ret.length) r.nota = [r.nota, 'Retención simulada en ruta: ' + r.retenciones.join(', ')].filter(Boolean).join(' ');
        M.lastRoute = { prov: p, t: Date.now(), ok: true };
        return r;
      } catch (e) { lastErr = e; if (e.acceso) throw e; }
    }
    M.lastRoute = { ok: false, t: Date.now(), err: lastErr?.message };
    throw lastErr;
  };

  /* ---------------- GEOCODIFICACIÓN REAL ----------------
     1) Coordenadas escritas por el usuario (sin consultar nada).
     2) CartoCiudad (IGN/CNIG): direcciones, portales, carreteras y puntos kilométricos oficiales (petición JSONP).
     3) Nominatim (OpenStreetMap): lugares, localidades y puntos de interés (máximo 1 consulta/s según su política).
     4) Google Places/Geocoding si está conectado. Nunca se inventan coordenadas: sin resultados se informa. */
  const jsonp = (url, ms = 9000) => new Promise((res, rej) => { const cb = '__r360cb' + Math.random().toString(36).slice(2); const s = document.createElement('script'); const t = setTimeout(() => { delete window[cb]; s.remove(); rej(new Error('Sin respuesta')); }, ms); window[cb] = d => { clearTimeout(t); delete window[cb]; s.remove(); res(d); }; s.onerror = () => { clearTimeout(t); delete window[cb]; s.remove(); rej(new Error('Servicio no accesible desde esta vista')); }; s.src = url + (url.includes('?') ? '&' : '?') + 'callback=' + cb; document.head.appendChild(s); });
  let lastNomi = 0;
  /* ---------- Buscador de topónimos local (NGBE-IGN, sin conexión) ---------- */
  const nrmT = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
  let TOPO = null;
  M.topoBuscar = (q, max = 12) => {
    const T = window.R360_TOPO; if (!T) return [];
    if (!TOPO) TOPO = T.p.map(r => ({ n: r[0], k: nrmT(r[0]), t: T.tipos[r[1]], ti: r[1], lat: r[2], lng: r[3] }));
    const qn = nrmT(q); if (qn.length < 2) return [];
    const ws = qn.split(' ');
    const res = [];
    for (const x of TOPO) {
      if (!ws.every(w => x.k.includes(w))) continue;
      const sc = (x.k === qn ? 0 : x.k.startsWith(qn) ? 1 : (' ' + x.k).includes(' ' + ws[0]) ? 2 : 3) * 100 + x.ti;
      res.push([sc, x]);
    }
    return res.sort((a, b) => a[0] - b[0]).slice(0, max).map(([, x]) => { const w = M.where(x.lat, x.lng); return { nombre: x.n, tipo: x.t, lat: x.lat, lng: x.lng, isla: w?.isla || '', municipio: w?.municipio || '', direccion: [x.t, w?.municipio, w?.isla].filter(Boolean).join(' · '), prov: 'Nomenclátor IGN (NGBE)', precision: /Capital|Núcleo|Entidad|Barrio/.test(x.t) ? 'núcleo de población' : 'topónimo' }; });
  };
  /* Capital (núcleo principal) de cada municipio según el NGBE: punto con acceso rodado, mejor que el centro geométrico */
  let CAPS = null;
  M.capitalMunicipio = mun => {
    const T = window.R360_TOPO; if (!T) return null;
    if (!CAPS) { CAPS = {}; const ti = T.tipos.indexOf('Capital de municipio'); T.p.filter(r => r[1] === ti).forEach(r => { const w = M.where(r[2], r[3]); if (w && !CAPS[w.municipio]) CAPS[w.municipio] = { lat: r[2], lng: r[3], nombre: r[0] }; }); }
    return CAPS[mun] || null;
  };
  /* Caja de búsqueda flotante sobre un mapa: centra el mapa y, si hay una reubicación en curso, lleva allí el icono */
  M.cajaBuscar = (cont, irA) => {
    const d = document.createElement('div'); d.className = 'mapsearch';
    d.innerHTML = '<input type="search" placeholder="Buscar pueblo, barrio, barranco, playa…" aria-label="Buscar lugar en el mapa"><div class="msres" hidden></div>';
    cont.appendChild(d);
    const inp = d.querySelector('input'), res = d.querySelector('.msres'); let lista = [], sel = -1;
    const pinta = () => { res.hidden = !lista.length; res.innerHTML = lista.map((x, i) => `<button type="button" data-i="${i}" class="${i === sel ? 'on' : ''}"><b>${esc(x.nombre)}</b><small>${esc(x.direccion)}</small></button>`).join('') + (lista.length ? '<p class="msfuente">Nomenclátor Geográfico Básico © IGN</p>' : ''); };
    const elegir = x => { if (!x) return; res.hidden = true; inp.value = x.nombre; irA(x); if (cont._reubSet) { cont._reubSet(x); R.emit('toast', { t: `Icono llevado a «${x.nombre}». Ajústalo arrastrándolo hasta un punto con acceso rodado y pulsa «Confirmar ubicación».` }); } };
    inp.addEventListener('input', () => { lista = inp.value.trim().length >= 2 ? M.topoBuscar(inp.value) : []; sel = -1; pinta(); if (!lista.length && inp.value.trim().length >= 3) { res.hidden = false; res.innerHTML = '<p class="msfuente">Sin resultados en el nomenclátor.</p>'; } });
    inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { sel = Math.min(lista.length - 1, sel + 1); pinta(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); pinta(); e.preventDefault(); } else if (e.key === 'Enter') { elegir(lista[sel >= 0 ? sel : 0]); e.preventDefault(); } else if (e.key === 'Escape') { res.hidden = true; } e.stopPropagation(); });
    res.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) elegir(lista[+b.dataset.i]); });
    ['mousedown', 'touchstart', 'dblclick', 'wheel', 'click', 'keydown'].forEach(ev => d.addEventListener(ev, e => e.stopPropagation()));
    document.addEventListener('click', e => { if (!d.contains(e.target)) res.hidden = true; });
    return d;
  };
  M.geocode = async q => {
    q = String(q || '').trim(); if (!q) return { res: [], avisos: [] };
    const out = [], avisos = [];
    const c = M.parseLink(q); if (U.hasLoc(c)) { const w = M.where(c.lat, c.lng); return { res: [{ nombre: 'Coordenadas introducidas', direccion: `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}`, lat: c.lat, lng: c.lng, prov: 'Coordenadas', precision: 'exacta', isla: w?.isla, municipio: w?.municipio }], avisos: w ? [] : ['Las coordenadas quedan fuera de los límites municipales de Canarias.'] }; }
    M.topoBuscar(q, 8).forEach(x => out.push(x));
    const pk = q.match(/\b(GC|TF|LZ|FV|LP|LG|EH|HI|GM)\s*-?\s*(\d+[A-Z]?)\b.*?(?:km|pk|p\.k\.|kilómetro|kilometro)\s*([\d.,]+)/i);
    try {
      R.quota.take('geocode');
      const qq = pk ? `${pk[1].toUpperCase()}-${pk[2]} ${pk[3].replace(',', '.')}` : q;
      const d = await jsonp('https://www.cartociudad.es/geocoder/api/geocoder/candidatesJsonp?limit=8&q=' + encodeURIComponent(qq));
      (Array.isArray(d) ? d : []).forEach(x => { if (x.lat && x.lng && M.where(+x.lat, +x.lng)) out.push({ nombre: x.address || x.id, direccion: [x.type, x.muni, x.province].filter(Boolean).join(' · '), lat: +x.lat, lng: +x.lng, prov: 'CartoCiudad (IGN)', precision: x.type === 'portal' || x.type === 'Punto Kilométrico' ? 'exacta' : 'aproximada', tipo: x.type }); });
    } catch (e) { avisos.push('CartoCiudad no disponible: ' + e.message); }
    try {
      const w = Math.max(0, 1100 - (Date.now() - lastNomi)); if (w) await new Promise(r => setTimeout(r, w)); lastNomi = Date.now();
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&countrycodes=es&accept-language=es&viewbox=-18.4,29.5,-13.2,27.5&bounded=1&q=' + encodeURIComponent(q));
      const j = await r.json(); j.forEach(x => out.push({ nombre: x.name || x.display_name.split(',')[0], direccion: x.display_name, lat: +x.lat, lng: +x.lon, prov: 'Nominatim (OpenStreetMap)', precision: ['house', 'building', 'amenity'].includes(x.addresstype) ? 'exacta' : 'aproximada', tipo: x.addresstype }));
    } catch (e) { avisos.push('Nominatim no disponible: ' + e.message); }
    if (M.gReady()) { try { (await M.search(q)).forEach(x => out.push(Object.assign({ precision: 'según Google' }, x))); } catch (e) { avisos.push('Google no disponible: ' + e.message); } }
    if (!out.length) { const t = q.toLowerCase(); G.municipios.filter(m => m.n.toLowerCase().includes(t) || t.includes(m.n.toLowerCase())).slice(0, 4).forEach(m => out.push(Object.assign({ nombre: m.n + ' (municipio)', direccion: ISL_N[m.i] + ' · centro aproximado del término municipal', prov: 'IGN (sin servicio de búsqueda disponible)', precision: 'muy aproximada' }, M.centroid(m)))); }
    out.forEach(x => { const w = M.where(x.lat, x.lng); x.isla = x.isla || w?.isla; x.municipio = x.municipio || w?.municipio; });
    if (pk && !out.some(x => x.tipo === 'Punto Kilométrico')) avisos.push('No se ha localizado el punto kilométrico exacto: revisa la posición y corrígela sobre el mapa antes de confirmar.');
    if (!out.length) avisos.push('No se ha podido localizar la dirección. No se generan coordenadas: señala el punto sobre el mapa.');
    return { res: out, avisos };
  };

  /* aire: trayectoria directa (válida para aeronaves); mar: directa con aviso si cruza tierra */
  M.directLeg = (from, to, perfil) => {
    const pf = R.cat.MOVILIDAD[perfil]; const d = U.hav(from, to);
    const path = []; for (let i = 0; i <= 20; i++) path.push({ lat: from.lat + (to.lat - from.lat) * i / 20, lng: from.lng + (to.lng - from.lng) * i / 20 });
    const cruza = pf.medio === 'mar' && path.slice(2, -2).some(p => M.where(p.lat, p.lng));
    return { prov: pf.medio === 'aire' ? 'Trayectoria aérea directa' : 'Trayectoria marítima directa', dist: d, dur: d / (pf.vel / 3.6) * 1000 + (pf.puestaMarcha || 0) * 60000, durVeh: d / (pf.vel / 3.6) * 1000 + (pf.puestaMarcha || 0) * 60000, path, nota: cruza ? 'ATENCIÓN: la trayectoria marítima directa cruza tierra; requiere planificar derrota.' : 'Velocidad de crucero configurable (estimada).', cruza };
  };
})(window.R);
