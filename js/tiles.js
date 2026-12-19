/* GE6 RESOURCE 360° — Teselas cartográficas incluidas en la propia aplicación (descargadas el 18/12/2026).
   Fuentes: ortofoto PNOA, Mapa Topográfico Nacional y cartografía IGN Base (© Instituto Geográfico Nacional, CC BY 4.0, scne.es);
   relieve: Terrain Tiles (AWS Open Data / Mapzen). Hasta zoom 14 (relieve hasta 12); por encima se amplían las del último nivel.
   Formato: láminas WebP de 16 columnas de teselas de 256 px; manifest.json indica qué tesela ocupa cada hueco. */
'use strict';
(function (R) {
  const T = R.tiles = { man: null, ok: false, idx: {}, sheets: new Map() };
  /* ¿Se puede usar el IGN en directo (máxima resolución, hasta zoom 19)? Dentro de Claude la página no puede cargar mapas
     externos y se usan las teselas incluidas (hasta zoom 14). */
  T.live = false;
  T.probe = (() => { const c = new AbortController(); const to = setTimeout(() => c.abort(), 4000);
    return fetch('https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&Format=image/jpeg&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&TileMatrix=10&TileRow=428&TileCol=468', { signal: c.signal, mode: 'cors' })
      .then(r => { T.live = r.ok; }).catch(() => { T.live = false; }).finally(() => clearTimeout(to)); })();
  T.ready = T.probe.then(() => fetch('tiles/manifest.json')).then(r => r.ok ? r.json() : null).then(m => {
    if (!m || m.v !== 2) return null;
    for (const [L, c] of Object.entries(m.capas)) { const ix = T.idx[L] = new Map(); c.atlas.forEach((a, ai) => a.t.forEach((k, s) => ix.set(k, [ai, s]))); }
    T.man = m; T.ok = !T.live; T.disponibles = true; return m;
  }).catch(() => null);
  T.max = L => T.man?.capas[L]?.max || 0;
  T.has = (L, z, x, y) => !!T.idx[L]?.has(`${z}/${x}/${y}`);
  const sheet = (L, ai) => {
    const id = L + ai; if (T.sheets.has(id)) return T.sheets.get(id);
    const p = fetch('tiles/' + T.man.capas[L].atlas[ai].f).then(r => { if (!r.ok) throw new Error('Lámina no disponible (' + r.status + ')'); return r.blob(); })
      .then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    T.sheets.set(id, p); p.catch(() => T.sheets.delete(id));
    if (T.sheets.size > 12) { const k = T.sheets.keys().next().value; T.sheets.get(k).then(bm => bm.close?.()).catch(() => {}); T.sheets.delete(k); }
    return p;
  };
  const canvas = () => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(256, 256); const c = document.createElement('canvas'); c.width = c.height = 256; return c; };
  /* dibuja la tesela en un lienzo; null si no existe (mar o fuera de cobertura) */
  T.draw = async (L, z, x, y, cv) => {
    await T.ready; const e = T.idx[L]?.get(`${z}/${x}/${y}`); if (!e) return null;
    const bm = await sheet(L, e[0]); const cols = T.man.cols, s = e[1];
    cv = cv || canvas(); const g = cv.getContext('2d'); g.clearRect(0, 0, 256, 256);
    g.imageSmoothingEnabled = false; g.drawImage(bm, (s % cols) * 256, Math.floor(s / cols) * 256, 256, 256, 0, 0, 256, 256);
    return cv;
  };
  /* bytes de imagen de la tesela (PNG sin pérdida para relieve y capas transparentes, JPEG para el resto) */
  T.get = async (L, z, x, y) => {
    const cv = await T.draw(L, z, x, y); if (!cv) return null;
    const type = L === 'dem' ? 'image/png' : 'image/webp'; /* webp conserva la transparencia del mar (JPEG la volvía negra) */
    const blob = cv.convertToBlob ? await cv.convertToBlob({ type, quality: 0.92 }) : await new Promise(r => cv.toBlob(r, type, 0.92));
    return blob.arrayBuffer();
  };

  /* Leaflet: capa que lee de las láminas locales */
  T.leaflet = (L, opt = {}) => {
    const Lay = window.L.GridLayer.extend({
      createTile(c, done) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256;
        T.draw(L, c.z, c.x, c.y, cv).then(() => done(null, cv)).catch(e => done(e, cv));
        return cv;
      }
    });
    return new Lay(Object.assign({ maxNativeZoom: T.max(L) || 14, maxZoom: 21, tileSize: 256 }, opt));
  };
  /* MapLibre: protocolo r360t://capa/z/x/y */
  T.registerGL = gl => {
    if (T._gl) return; T._gl = true;
    gl.addProtocol('r360t', async (params) => {
      const [L, z, x, y] = params.url.replace('r360t://', '').split('/'); const b = await T.get(L, +z, +x, +y);
      if (!b) throw new Error('Sin tesela (mar o fuera de cobertura)');
      return { data: b };
    });
  };
})(window.R);
