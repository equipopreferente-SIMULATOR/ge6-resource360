/* GE6 RESOURCE 360° — Generador de avisos aleatorios para el ejercicio.
   Todo lo que genera es FICTICIO y queda marcado como simulado: tipo de emergencia, número de personas, alertante y relato.
   La ubicación es un punto al azar dentro de un término municipal real (límites IGN); puede no coincidir con una vía,
   con un edificio ni con la costa, y el alumnado debe confirmarla o corregirla al gestionar el aviso. */
'use strict';
(function (R) {
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* Plantillas por tipología: personas afectadas (mín, máx), alertantes posibles y relatos.
     {n} = personas afectadas, {m} = municipio, {a} = número de atrapados/heridos graves */
  const PL = {
    inc_urbano: { p: [0, 6], al: ['Vecina del inmueble', 'Vecino del edificio de enfrente', 'Portero de la comunidad', 'Repartidor que pasaba'], t: [
      'Sale mucho humo negro por la ventana de un tercer piso en {m}. Dice que dentro puede haber {n} personas y una no contesta.',
      'Fuego en la cocina de una vivienda de dos plantas en {m}. Hay {n} personas en la calle, una con tos y dificultad para respirar.',
      'Incendio en un local comercial en los bajos de un edificio de viviendas en {m}. El humo entra en la escalera; {n} vecinos están en las terrazas.'] },
    inc_industrial: { p: [0, 8], al: ['Encargado de turno', 'Vigilante de seguridad', 'Trabajador de la nave', 'Conductor de un camión'], t: [
      'Incendio en una nave de un polígono industrial de {m}. Hay palés y bidones dentro. {n} trabajadores han salido; falta uno por localizar.',
      'Explosión y fuego en un taller de {m}. {n} trabajadores afectados, {a} con quemaduras.'] },
    inc_forestal: { p: [0, 15], al: ['Agricultor de la zona', 'Senderista', 'Conductor que circula por la carretera', 'Vecino de un caserío'], t: [
      'Columna de humo en una ladera con pinar en {m}. El fuego avanza con viento hacia unas casas; puede haber {n} vecinos en la zona.',
      'Fuego en un barranco con cañaveral y matorral en {m}. Se ven llamas cerca de una pista; hay {n} personas en fincas cercanas.'] },
    acc_trafico: { p: [1, 4], al: ['Conductor que circula detrás', 'Testigo en la acera', 'Ocupante de uno de los vehículos', 'Camionero'], t: [
      ['Colisión entre dos turismos en {m}. Hay {n} heridos y {a} atrapado en su vehículo. Uno de los coches pierde líquido.', 2, 6, 'Grave'],
      ['Salida de vía de un turismo que ha volcado en {m}. {n} ocupantes; {a} no puede salir y no responde bien.', 1, 5, 'Grave'],
      ['Atropello de un peatón en {m}. El herido está consciente pero sangra de la cabeza.', 1, 1, 'Moderada']] },
    amv: { p: [8, 40], al: ['Conductor de guagua', 'Testigo', 'Agente de policía local fuera de servicio', 'Ocupante de un vehículo'], t: [
      'Colisión de una guagua con un camión en {m}. Hay unas {n} personas heridas, {a} atrapadas y gente tirada en la calzada.',
      'Choque en cadena de varios vehículos en {m}. Calcula unos {n} heridos, {a} graves. Hay humo en uno de los coches.'] },
    derrumbe: { p: [1, 10], al: ['Vecino', 'Albañil de la obra', 'Transeúnte', 'Encargado de obra'], t: [
      ['Se ha derrumbado parte de una vivienda antigua en {m}. Puede haber {n} personas dentro; se oye a alguien pedir ayuda.', 1, 6, 'Grave'],
      ['Caída de un muro en una obra de {m}. {n} trabajadores afectados, {a} atrapados bajo escombros.', 2, 6, 'Grave']] },
    rescate_vertical: { p: [1, 2], al: ['Compañero de trabajo', 'Vecino', 'Turista', 'Escalador'], t: [
      ['Un operario ha quedado colgado de su arnés en la fachada de un edificio en {m} y no puede bajar.', 1, 1, 'Grave'],
      ['Persona caída a un nivel inferior en un acantilado de {m}. Está consciente pero no puede moverse.', 1, 1, 'Grave']] },
    rescate_barranco: { p: [1, 5], al: ['Senderista del grupo', 'Familiar por teléfono', 'Pastor de la zona', 'Guía de montaña'], t: [
      ['Un grupo de {n} senderistas está en el fondo de un barranco en {m}; uno se ha caído y tiene la pierna deformada. No hay cobertura estable.', 2, 8, 'Grave'],
      ['Senderista desorientado en un barranco de {m}. Queda poca luz y la batería del móvil al 10 %.', 1, 1, 'Moderada']] },
    confinado: { p: [1, 3], al: ['Trabajador de la depuradora', 'Encargado de mantenimiento', 'Compañero de obra'], t: [
      ['Un trabajador se ha desplomado dentro de un pozo de saneamiento en {m}. Un compañero bajó a ayudarle y tampoco responde.', 2, 2, 'Muy grave'],
      ['Operario inconsciente dentro de un depósito en una instalación de {m}. Huele a gas.', 1, 1, 'Muy grave']] },
    inundacion: { p: [1, 20], al: ['Vecina', 'Conductor atrapado', 'Comerciante', 'Agente municipal'], t: [
      ['Lluvia intensa: el barranco se ha desbordado en {m}. Hay un coche arrastrado con {n} ocupantes sobre el techo.', 1, 5, 'Muy grave'],
      'Garajes y bajos inundados en {m}. Una persona mayor no puede salir de su casa; {n} vecinos afectados.'] },
    maritima: { p: [1, 8], al: ['Bañista en la orilla', 'Patrón de una embarcación', 'Socorrista', 'Pescador desde el muelle'], t: [
      'Una embarcación de recreo está a la deriva frente a la costa de {m} con {n} personas a bordo; entra agua.',
      ['Bañistas arrastrados por la corriente en una playa de {m}. {n} personas en el agua y ninguna lleva chaleco.', 2, 6, 'Muy grave']] },
    aereo: { p: [2, 30], al: ['Trabajador del aeródromo', 'Testigo', 'Piloto de otra aeronave'], t: [
      ['Una avioneta ha caído en un terreno agrícola de {m}. Sale humo; a bordo había {n} personas.', 1, 6, 'Muy grave'],
      ['Aterrizaje de emergencia con salida de pista en {m}. {n} ocupantes, {a} heridos.', 20, 180, 'Grave']] },
    mmpp: { p: [0, 6], al: ['Conductor del camión', 'Testigo', 'Agente de tráfico', 'Vecino'], t: [
      ['Camión cisterna volcado en {m}. Hay una fuga de líquido con olor fuerte y panel naranja. {n} personas cerca.', 1, 8, 'Grave'],
      'Fuga en una cisterna estacionada en una gasolinera de {m}. Se ha formado un charco; hay {n} personas en la zona.'] },
    nrbq: { p: [2, 25], al: ['Responsable de un centro', 'Testigo', 'Trabajador de un laboratorio'], t: [
      'Varias personas con picor de ojos y tos en un recinto cerrado de {m} tras un olor extraño. {n} afectados.',
      'Rotura de un envase con un producto desconocido en una instalación de {m}. {n} personas expuestas.'] },
    volcan: { p: [10, 200], al: ['Vecino', 'Agente municipal', 'Técnico de vigilancia'], t: [
      'Los vecinos de {m} notan temblores seguidos y olor a azufre. Piden información; en la zona hay unas {n} personas.',
      'Se observa una fisura con emisión de gases en una zona de {m}. Unas {n} personas en viviendas cercanas.'] },
    fma: { p: [1, 30], al: ['Vecino', 'Conductor', 'Agente municipal', 'Responsable de un colegio'], t: [
      'Viento muy fuerte en {m}: ha caído un árbol sobre un coche y hay cables en el suelo. {n} afectados.',
      'Desprendimiento de rocas sobre la carretera en {m} tras la lluvia. Hay {n} personas en un vehículo detenido.'] },
    servicios: { p: [5, 200], al: ['Responsable de una residencia', 'Vecino', 'Técnico de la compañía'], t: [
      'Corte eléctrico prolongado en {m}. Una residencia con {n} personas mayores tiene el grupo electrógeno averiado.',
      'Sin suministro de agua en un barrio de {m}. Hay {n} personas dependientes que necesitan ayuda.'] },
    evento: { p: [5, 60], al: ['Organizador del evento', 'Agente de seguridad privada', 'Asistente'], t: [
      'Concierto al aire libre en {m}: avalancha cerca del escenario. Unas {n} personas afectadas, {a} en el suelo.',
      'Fiesta popular en {m}: varias personas con golpe de calor y una caída de una estructura. {n} afectados.'] }
  };

  const gravedadDe = (tipo, n) => {
    if (['amv', 'volcan', 'nrbq'].includes(tipo) || n >= 10) return pick(['Grave', 'Muy grave']);
    if (n >= 3) return pick(['Moderada', 'Grave']);
    return pick(['Leve', 'Moderada', 'Grave']);
  };
  const PRIO = { 'Muy grave': '1', 'Grave': '1', 'Moderada': '2', 'Leve': '3' };

  /* Punto al azar dentro de un término municipal (rechazo dentro de su recuadro) */
  const punto = isla => {
    const G = window.R360_GEO; const ISL = { 'Gran Canaria': 'GC', 'Tenerife': 'TF', 'Lanzarote': 'LZ', 'Fuerteventura': 'FV', 'La Palma': 'LP', 'La Gomera': 'LG', 'El Hierro': 'EH', 'La Graciosa': 'LZ' };
    let ms = G.municipios; if (isla && ISL[isla]) ms = ms.filter(m => m.i === ISL[isla]);
    for (let k = 0; k < 40; k++) {
      const m = pick(ms); const [x0, y0, x1, y1] = m.bb || [];
      if (x0 == null) continue;
      for (let j = 0; j < 60; j++) {
        const lng = x0 + Math.random() * (x1 - x0), lat = y0 + Math.random() * (y1 - y0);
        const w = R.map.where(lat, lng);
        if (w && w.municipio === m.n && (isla !== 'La Graciosa' || w.isla === 'La Graciosa')) return { lat: +lat.toFixed(6), lng: +lng.toFixed(6), municipio: w.municipio, isla: w.isla, direccion: 'Punto aleatorio en el término municipal (ficticio; confirmar o corregir)', prov: 'Generador de avisos aleatorios', precision: 'aleatoria' };
      }
    }
    return null;
  };

  R.avisoAleatorio = (opt = {}) => {
    const C = R.cat;
    const tipos = C.INC_TIPOS.filter(t => PL[t.id] && (!opt.tipo || t.id === opt.tipo));
    const T = pick(tipos), pl = PL[T.id];
    let tpl = pick(pl.t); const [txt, pmin, pmax, gmin] = Array.isArray(tpl) ? tpl : [tpl, pl.p[0], pl.p[1], null];
    const n = rnd(pmin, pmax); const a = n ? Math.min(n, Math.max(1, Math.round(n * (0.15 + Math.random() * 0.25)))) : 0;
    const ubic = punto(opt.isla && opt.isla !== 'Todas' ? opt.isla : null);
    const muni = ubic?.municipio || 'un municipio sin determinar';
    const relato = txt.replaceAll('{n}', n).replaceAll('{a}', a).replaceAll('{m}', muni);
    const NIV = ['Leve', 'Moderada', 'Grave', 'Muy grave']; let grav = gravedadDe(T.id, n); if (gmin && NIV.indexOf(grav) < NIV.indexOf(gmin)) grav = gmin;
    const t = R.clock.now(); const num = 'INC-' + new Date(t).getFullYear() + '-' + String(R.all('incidentes').length + 1).padStart(4, '0');
    const alertante = pick(pl.al) + ' (ficticio)';
    const inc = R.put('incidentes', {
      tipo: T.id, ubic, alertante, canal: 'Llamada simulada', gravedad: grav, prioridad: PRIO[grav], afectados: n,
      riesgos: (T.riesgos || []).slice(), plan: T.plan, descripcion: relato, valoracion: '',
      num, tAviso: t, estado: ubic ? 'Abierto' : 'Pendiente de localizar', aleatorio: true, origen: 'Aviso aleatorio (simulado)'
    });
    R.put('mensajes', { de: alertante, a: 'Central', canal: 'Llamada simulada', prioridad: PRIO[grav] === '1' ? 'Urgente' : 'Normal', texto: relato, inc: inc.id, sim: t, entrante: true, tipoMsg: 'llamada' }, { noHist: true });
    R.log('aviso', `Aviso aleatorio ${num}: ${T.n} en ${muni} (${grav}, ${n} personas afectadas). Datos ficticios generados al azar.`, { inc: inc.id });
    R.audio.say(`Nuevo aviso. ${T.n} en ${muni}. ${relato}`, PRIO[grav] === '1' ? 'alta' : 'media');
    return inc;
  };
})(window.R);
