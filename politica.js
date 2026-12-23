// =========================================================
// POLÍTICA: elecciones, moción, socios, oposición, programa,
// autonómicas, correos, agenda, encuestas y equilibrio.
// Se carga ANTES de app.js
// =========================================================

const DURACION_LEGISLATURA = 208; // semanas
const UMBRAL_MOCION = 26;         // apoyo por debajo del cual hay riesgo

const PROMESAS = {
  paro:      { texto: 'Bajar el paro del 10,5%', ok: () => state.paro < 10.5 },
  deuda:     { texto: 'Dejar la deuda por debajo del 105%', ok: () => state.deuda < 105 },
  pib:       { texto: 'Crecer por encima del 2%', ok: () => state.pib > 2 },
  vivienda:  { texto: 'Aprobar la Ley de Vivienda', ok: () => leyAprobada('L1') },
  justicia:  { texto: 'Aprobar la reforma anticorrupción', ok: () => leyAprobada('L4') },
  pymes:     { texto: 'Aprobar los incentivos a pymes', ok: () => leyAprobada('L3') },
  minviv:    { texto: 'Tener un Ministerio de Vivienda', ok: () => !!ministryOf('vivienda') },
  iva:       { texto: 'No subir el IVA', ok: () => (state.sliders.find(s => s.id === 'IVA')?.val ?? 0) <= (state.sliders.find(s => s.id === 'IVA')?.init ?? 0) },
  sanidad:   { texto: 'Subir el gasto sanitario a 75', ok: () => (state.sliders.find(s => s.id === 'SAN')?.val ?? 0) >= 75 },
  paz:       { texto: 'Mantener la tensión social bajo 35', ok: () => state.tension < 35 },
  europa:    { texto: 'Relación con la UE de 65 o más', ok: () => state.president.ue >= 65 }
};
const leyAprobada = id => state.laws.find(l => l.id === id)?.status === 'APROBADA';

const LEYES_EXTRA = [
  ['X1', 'Ley de Financiación Autonómica', 'Territorial', 20, 'Nuevo reparto de recursos entre comunidades.', { tension: -5, deuda: 0.5, pop: 1 }],
  ['X2', 'Bajada de cotizaciones a autónomos', 'Economía', 40, 'Alivia las cuotas de los trabajadores por cuenta propia.', { pop: 2, deficit: -0.3, paro: -0.2 }],
  ['X3', 'Ampliación de permisos de cuidados', 'Social', -60, 'Más semanas para cuidar a hijos y dependientes.', { pop: 2.5, deficit: -0.2 }],
  ['X4', 'Ley de Seguridad y Fronteras', 'Interior', 70, 'Refuerza policía y control fronterizo.', { pop: 1, tension: 4 }],
  ['X5', 'Plan de Energías Renovables', 'Energía', -30, 'Inversión en redes y generación limpia.', { pib: 0.2, deuda: 0.6, pop: 1 }],
  ['X6', 'Reforma de la Ley Electoral', 'Justicia', 0, 'Cambia el reparto de escaños por provincia.', { tension: 3, credibilidad: 3 }]
];

const EVENTOS_EXTRA = [
  { id: 'N1', category: 'SANIDAD', title: 'Listas de espera récord en {CCAA}', desc: 'Los sanitarios denuncian el colapso y la comunidad culpa al Gobierno central.', options: [
    { label: 'Fondo extraordinario (-800M€)', fx: { pop: 2, tension: -4, dinero: -800 } },
    { label: 'Recordar que la competencia es autonómica', fx: { pop: -3, tension: 5 } },
    { label: 'Derivar a la sanidad privada', fx: { pop: -1, dinero: -300, tension: 3 } } ] },
  { id: 'N2', category: 'CLIMA · EMERGENCIA', title: 'Inundaciones graves en {CCAA}', desc: 'Miles de afectados piden ayuda inmediata.', options: [
    { label: 'Declarar zona catastrófica (-1200M€)', fx: { pop: 3, dinero: -1200, tension: -4 } },
    { label: 'Ayudas limitadas (-300M€)', fx: { pop: -2, dinero: -300, tension: 4 } } ] },
  { id: 'N3', category: 'ECONOMÍA', title: 'Una gran fábrica anuncia su cierre en {CCAA}', desc: 'Miles de empleos están en juego.', options: [
    { label: 'Rescatar con fondos públicos (-900M€)', fx: { pop: 2, dinero: -900, ue: -3 } },
    { label: 'Buscar un comprador sin dinero público', fx: { pop: -2, paro: 0.2, tension: 4 } },
    { label: 'Bajar impuestos para retenerla', fx: { pib: 0.1, deficit: -0.3, tension: 2 } } ] },
  { id: 'N4', category: 'SOCIAL', title: 'Protestas por el precio del alquiler', desc: 'Manifestaciones masivas exigen que {PRESIDENTE} actúe.', options: [
    { label: 'Topar precios por decreto', fx: { pop: 2, pib: -0.2, tension: -5 } },
    { label: 'Avales y ayudas a jóvenes (-700M€)', fx: { pop: 1, dinero: -700, inf: 0.2 } },
    { label: 'No intervenir', fx: { pop: -4, tension: 8 } } ] }
];

const CORREOS = [
  ['Alcaldía de {CCAA}', 'Petición de fondos urgentes', 'Necesitamos inversión en cercanías antes de final de mes.', ['Conceder (-500M€)', { dinero: -500, tension: -3, pop: 1 }], ['Denegar', { tension: 3, pop: -1 }]],
  ['Sindicatos mayoritarios', 'Subida del salario mínimo', 'Exigimos una subida este año o convocaremos movilizaciones.', ['Subir el SMI', { pop: 2.5, paro: 0.2, inf: 0.2, tension: -4 }], ['Aplazar', { tension: 7, pop: -1.5 }]],
  ['Patronal', 'Rebaja de cotizaciones', 'Las empresas necesitan alivio para mantener el empleo.', ['Aceptar', { paro: -0.2, deficit: -0.3, pop: -0.5 }], ['Rechazar', { pib: -0.1, credibilidad: 1 }]],
  ['Fiscalía General', 'Informe sobre un alto cargo', 'Hay indicios que afectan a un secretario de Estado.', ['Cesarlo ya', { credibilidad: 5, tension: 1 }], ['Esperar al juez', { credibilidad: -5, pop: -1 }]],
  ['Comisión Europea', 'Calendario de reformas', 'El próximo desembolso exige un ajuste.', ['Cumplir', { dinero: 1500, pop: -2.5, ue: 5 }], ['Pedir prórroga', { ue: -5, prima: 6 }]],
  ['Gabinete de La Moncloa', 'Comparecencia en el Congreso', 'La oposición pide explicaciones esta semana.', ['Comparecer', { credibilidad: 3, pop: -0.5 }], ['Enviar al portavoz', { credibilidad: -3, tension: 2 }]],
  ['Federación agraria', 'Sequía en el campo', 'Las cosechas se pierden. Pedimos ayudas.', ['Aprobar ayudas (-600M€)', { dinero: -600, pop: 1.5, tension: -3 }], ['No hay presupuesto', { tension: 5, pop: -1.5 }]]
];

const clonar = o => JSON.parse(JSON.stringify(o));
const partidoGob = () => state.parties.find(p => p.id === state.party.id);
const oposicionPrincipal = () => state.parties.filter(p => p.id !== state.party.id).sort((a, b) => b.seats - a.seats)[0];

function noticia(headline, body, paper = 'El Diario Nacional') {
  state.mediaArticles.unshift({ paper, ideo: 'Centro', author: 'Redacción Política', headline, lead: body, body });
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: headline });
}

function initPolitica() {
  LEYES_EXTRA.forEach(([id, titulo, categoria, ideo, desc, fx]) => {
    if (!state.laws.some(l => l.id === id)) state.laws.push({ id, titulo, categoria, ideo, desc, fx, status: 'PENDIENTE' });
  });
  EVENTOS_EXTRA.forEach(e => { if (!state.events.some(x => x.id === e.id)) state.events.push(clonar(e)); });
  if (state.pol) return;
  state.pol = {
    mandato: 1, eleccionesSemana: state.week + DURACION_LEGISLATURA,
    promesas: [], demandas: [], oposicion: { nombre: 'Gonzalo Arrieta', fuerza: 35 },
    escanosBase: partidoGob().seats,
    apoyoBase: Object.fromEntries(state.ccaa.map(c => [c.name, c.apoyo])),
    semanasBajas: 0, ultimaMocion: -99, ultimaIntervencion: -99,
    autonomica: 0, agendaUsada: {}, encuestas: [], accionPendiente: null, fin: null
  };
  registrarEncuesta();
}

// ---------- ESCAÑOS, VOTOS Y ENCUESTAS ----------
function balancePromesas() {
  return state.pol.promesas.reduce((s, k) => s + (PROMESAS[k].ok() ? 4 : -3), 0);
}

function estimarEscanos(conPromesas = false) {
  const total = state.ccaa.reduce((s, c) => s + c.seats, 0) || 350;
  const delta = state.ccaa.reduce((s, c) => s + (c.apoyo - (state.pol.apoyoBase[c.name] ?? c.apoyo)) * c.seats, 0) / total;
  const gob = Math.round(clamp(state.pol.escanosBase + delta * 2.5 + (conPromesas ? balancePromesas() : 0), 1, 230));
  const rivales = state.parties.filter(p => p.id !== state.party.id);
  const lider = oposicionPrincipal().id;
  const esSocio = p => Math.abs(p.ideo - state.party.ideo) < 50;
  const escanosSocios = rivales.filter(esSocio).reduce((a, p) => a + p.seats, 0);
  const pesos = rivales.map(p => esSocio(p) ? 0 : p.seats * (p.id === lider ? 1 + (state.pol.oposicion.fuerza - 40) / 200 : 1));
  const suma = pesos.reduce((a, b) => a + b, 0) || 1;
  const paraAdversarios = Math.max(0, 350 - gob - escanosSocios);
  const cuotas = rivales.map((p, k) => esSocio(p) ? p.seats : pesos[k] / suma * paraAdversarios);
  // ajuste final para que el Congreso sume exactamente 350
  const escala = (350 - gob) / (cuotas.reduce((a, b) => a + b, 0) || 1);
  const exactas = cuotas.map(c => c * escala);
  const reparto = exactas.map(Math.floor);
  let resto = 350 - gob - reparto.reduce((a, b) => a + b, 0);
  exactas.map((c, k) => [c - reparto[k], k]).sort((a, b) => b[0] - a[0]).forEach(([, k]) => { if (resto-- > 0) reparto[k]++; });
  return { [state.party.id]: gob, ...Object.fromEntries(rivales.map((p, k) => [p.id, reparto[k]])) };
}

function registrarEncuesta() {
  state.pol.encuestas.push({ semana: state.week, escanos: estimarEscanos() });
  if (state.pol.encuestas.length > 60) state.pol.encuestas.shift();
}

const afinidad = p => 100 - Math.abs(p.ideo - state.party.ideo) * 0.8 + (state.president.negociacion - 50) + (state.relaciones[p.id] || 0);

function investidura() {
  let si = 0, no = 0, abs = 0;
  state.parties.forEach(p => {
    if (p.id === state.party.id) si += p.seats;
    else if (afinidad(p) >= 60) si += p.seats;
    else if (afinidad(p) >= 45) abs += p.seats;
    else no += p.seats;
  });
  return { si, no, abs };
}

// ---------- FINAL Y ELECCIONES ----------
function mostrarModal(categoria, titulo, texto, html) {
  document.getElementById('modal-category').textContent = categoria;
  document.getElementById('modal-title').textContent = titulo;
  document.getElementById('modal-meta').textContent = getFormattedDate(state.currentDate);
  document.getElementById('modal-desc').textContent = texto;
  document.getElementById('modal-options').innerHTML = html;
  document.getElementById('event-modal').classList.remove('hidden');
}
const cerrarModal = () => document.getElementById('event-modal').classList.add('hidden');

function finDePartida(titulo, texto) {
  state.pol.fin = { titulo, texto };
  state.pendingEvent = null;
  mostrarModal('FIN DE LA PARTIDA', titulo, texto, `<button class="btn primary" onclick="resetGame()">Nueva partida</button>`);
}

function celebrarElecciones() {
  const cumplidas = state.pol.promesas.filter(k => PROMESAS[k].ok()).length;
  const res = estimarEscanos(true);
  state.parties.forEach(p => p.seats = res[p.id]);
  const inv = investidura();
  const resumen = `${state.party.abbr}: ${res[state.party.id]} escaños. Promesas cumplidas: ${cumplidas} de ${state.pol.promesas.length}. Investidura: ${inv.si} Sí, ${inv.no} No, ${inv.abs} Abst.`;
  noticia('Elecciones generales: España ha votado', resumen);
  state.pendingEvent = null;

  const minimo = Math.min(90, state.pol.escanosBase);
  if (inv.si <= inv.no || res[state.party.id] < minimo || state.pop < 25) return finDePartida('Has perdido el Gobierno', resumen);
  if (state.week >= DURACION_LEGISLATURA * 2 - 8) return finDePartida('Victoria: ocho años en La Moncloa', resumen);

  state.pol.mandato++;
  state.pol.eleccionesSemana = state.week + DURACION_LEGISLATURA;
  state.pol.escanosBase = res[state.party.id];
  state.pol.apoyoBase = Object.fromEntries(state.ccaa.map(c => [c.name, c.apoyo]));
  state.pol.demandas = [];
  state.laws.forEach(l => { if (l.status === 'RECHAZADA') l.status = 'PENDIENTE'; });
  renderAll();
  mostrarModal('REELECCIÓN', 'Sigues en La Moncloa', resumen, `<button class="btn primary" onclick="abrirPrograma()">Preparar el nuevo programa</button>`);
}

function disolverCortes() {
  if (state.pendingEvent || state.pol.fin) return;
  if (!confirm('¿Disolver las Cortes y convocar elecciones ahora?')) return;
  celebrarElecciones();
  renderAll();
}

// ---------- MOCIÓN DE CENSURA ----------
const apoyosMocion = () => state.parties.reduce((s, p) => s + (p.id !== state.party.id && afinidad(p) < 55 ? p.seats : 0), 0);

function votarMocion() {
  const favor = apoyosMocion();
  state.pol.ultimaMocion = state.week;
  if (favor >= 176) return finDePartida('La moción de censura prospera', `${favor} diputados votan a favor. ${state.pol.oposicion.nombre} es investido presidente.`);
  noticia('La moción de censura fracasa', `Solo reúne ${favor} de los 176 votos necesarios.`);
  applyEffects({ pop: 2, credibilidad: 4 });
  state.pol.oposicion.fuerza = clamp(state.pol.oposicion.fuerza - 15);
  alert(`Superas la moción: ${favor} votos a favor, 176 necesarios.`);
}

function eventoMocion() {
  const socios = state.parties.filter(p => p.id !== state.party.id && afinidad(p) >= 40 && afinidad(p) < 65).map(p => p.id);
  return { id: 'MOCION', category: 'MOCIÓN DE CENSURA', title: `${state.pol.oposicion.nombre} registra una moción de censura`,
    desc: `Con tu apoyo hundido, la oposición busca 176 votos para echarte. Hoy la apoyarían ${apoyosMocion()} diputados.`, options: [
      { label: 'Negociar con los dudosos (-1500M€)', fx: { dinero: -1500, relacionCon: socios, mocion: true } },
      { label: 'Defenderte en el Congreso (depende de tu firmeza)', fx: { relacionCon: socios, relacionValor: Math.round((state.president.firmeza - 50) / 4), mocion: true } },
      { label: 'Disolver las Cortes y convocar elecciones', fx: { disolver: true } } ] };
}

function eventoIntervencion() {
  return { id: 'INTERVENCION', category: 'BRUSELAS · INTERVENCIÓN', title: 'El fondo está agotado y los mercados desconfían',
    desc: 'La Comisión exige medidas inmediatas para seguir financiando al Estado.', options: [
      { label: 'Recorte general de ministerios (+5000M€, -5 Apoyo)', fx: { dinero: 5000, pop: -5, tension: 10, recorteGeneral: true } },
      { label: 'Subir IRPF e IVA (+4000M€, -4 Apoyo)', fx: { dinero: 4000, pop: -4, subirImpuestos: true } },
      { label: 'Rechazar las condiciones', fx: { prima: 45, ue: -15, paro: 0.8, pib: -0.5, tension: 6, dinero: 1000 } } ] };
}

// Efectos propios; lo llama applyEffects
function efectosEspeciales(fx) {
  (fx.relacionCon || []).forEach(id => { state.relaciones[id] = clamp((state.relaciones[id] || 0) + (fx.relacionValor ?? 10), -30, 30); });
  if (fx.mocion) state.pol.accionPendiente = 'mocion';
  if (fx.disolver) state.pol.accionPendiente = 'elecciones';
  if (fx.recorteGeneral) state.ministries.forEach(m => { const i = NIVELES.indexOf(m.nivel); if (i < NIVELES.length - 1) m.nivel = NIVELES[i + 1]; });
  if (fx.subirImpuestos) state.sliders.forEach(s => { if (s.id === 'IRPF') s.val = Math.min(s.max, s.val + 3); if (s.id === 'IVA') s.val = Math.min(s.max, s.val + 1); });
}

// Se ejecuta cuando el modal ya se ha cerrado
function resolverPendiente() {
  const accion = state.pol.accionPendiente;
  if (!accion) return false;
  state.pol.accionPendiente = null;
  if (accion === 'mocion') votarMocion();
  if (accion === 'elecciones') celebrarElecciones();
  renderAll();
  return true;
}

// ---------- SOCIOS ----------
function nuevaDemanda() {
  const candidatos = state.parties.filter(p => p.id !== state.party.id && afinidad(p) >= 45 && !state.pol.demandas.some(d => d.partido === p.id));
  if (!candidatos.length) return;
  const p = pick(candidatos);
  const leyes = state.laws.filter(l => l.status === 'PENDIENTE' && Math.abs(l.ideo - p.ideo) <= 45);
  const areas = Object.keys(AREAS).filter(k => !AREAS[k].core && !ministryOf(k) && AREAS[k].ideo * p.ideo >= 0);
  const tipos = ['dinero', ...(leyes.length ? ['ley', 'ley'] : []), ...(areas.length ? ['ministerio'] : [])];
  const tipo = pick(tipos);
  const d = { id: uid(), partido: p.id, tipo, limite: state.week + 10 };
  if (tipo === 'ley') { const l = pick(leyes); d.ref = l.id; d.texto = `Aprobad "${l.titulo}".`; }
  if (tipo === 'ministerio') { d.ref = pick(areas); d.texto = `Cread el Ministerio de ${AREAS[d.ref].name}.`; }
  if (tipo === 'dinero') { d.ref = rnd(4, 10) * 100; d.texto = `Queremos una inversión de ${d.ref}M€ para nuestros territorios.`; }
  state.pol.demandas.push(d);
  state.mails.unshift({ id: uid(), from: `Portavoz de ${p.name}`, subject: 'Condición para seguir apoyando al Gobierno', body: `${d.texto}\n\nTienen 10 semanas. Se gestiona en la pestaña Política.`, unread: true });
}

function cerrarDemanda(d, cumplida) {
  const p = state.parties.find(x => x.id === d.partido);
  state.pol.demandas = state.pol.demandas.filter(x => x.id !== d.id);
  state.relaciones[p.id] = clamp((state.relaciones[p.id] || 0) + (cumplida ? 12 : -18), -30, 30);
  applyEffects({ credibilidad: cumplida ? 3 : -3 });
  noticia(cumplida ? `${p.name} celebra el acuerdo cumplido` : `${p.name} rompe con el Gobierno`, `Demanda: ${d.texto}`);
}

function responderDemanda(id, aceptar) {
  const d = state.pol.demandas.find(x => x.id === id);
  if (aceptar) applyEffects({ dinero: -d.ref, pop: -0.5 });
  cerrarDemanda(d, aceptar);
  renderAll();
}

function revisarDemandas() {
  [...state.pol.demandas].forEach(d => {
    const hecha = (d.tipo === 'ley' && leyAprobada(d.ref)) || (d.tipo === 'ministerio' && ministryOf(d.ref));
    if (hecha) cerrarDemanda(d, true);
    else if (state.week >= d.limite) cerrarDemanda(d, false);
  });
}

// ---------- OPOSICIÓN, AUTONÓMICAS Y CORREOS ----------
function turnoOposicion() {
  const o = state.pol.oposicion;
  o.fuerza = clamp(+(o.fuerza + (40 - state.pop) * 0.06 + (50 - state.president.credibilidad) * 0.01).toFixed(1), 10, 95);
  if (state.week % 7 !== 0 || o.fuerza < 30) return;
  const jugada = pick(['protesta', 'campaña', 'bronca']);
  if (jugada === 'protesta') { applyEffects({ tension: o.fuerza / 12 }); noticia(`${o.nombre} llena las calles contra el Gobierno`, 'Sube la tensión social.'); }
  if (jugada === 'campaña') { applyEffects({ pop: -o.fuerza / 60 }); noticia(`${oposicionPrincipal().abbr} lanza una campaña contra ${state.president.name}`, 'El Gobierno pierde apoyo.'); }
  if (jugada === 'bronca') { applyEffects({ credibilidad: -2 }); noticia(`Bronca en la sesión de control: ${o.nombre} acorrala al presidente`, 'La credibilidad se resiente.'); }
  generateCitizenTweet(`${o.nombre} no da tregua. A ver qué responde ${state.president.name}.`);
}

function eleccionAutonomica() {
  if (state.week % 13 !== 0) return;
  const c = state.ccaa[state.pol.autonomica++ % state.ccaa.length];
  const gob = state.party.id, opo = oposicionPrincipal().id;
  const anterior = c.dominant;
  if (c.apoyo >= 37) c.dominant = gob;
  else if (c.dominant === gob) c.dominant = opo;
  const gana = c.dominant === gob;
  state.pol.oposicion.fuerza = clamp(state.pol.oposicion.fuerza + (gana ? -4 : 4));
  applyEffects({ pop: gana ? 0.6 : -0.6 });
  noticia(`Autonómicas en ${c.name}: gana ${c.dominant}`, anterior === c.dominant ? 'No hay cambio de gobierno.' : `Vuelco: antes gobernaba ${anterior}.`);
}

function nuevoCorreo() {
  const [de, asunto, texto, a, b] = pick(CORREOS);
  const ccaa = pick(state.ccaa).name;
  state.mails.unshift({ id: uid(), from: de.replace('{CCAA}', ccaa), subject: asunto, body: `${texto}\n\nRequiere respuesta en 4 semanas.`, unread: true, expira: state.week + 4, ccaa,
    opciones: [{ label: a[0], fx: a[1] }, { label: b[0], fx: b[1] }] });
  state.mails = state.mails.slice(0, 25);
}

function responderCorreo(id, i) {
  const m = state.mails.find(x => x.id === id);
  if (!m?.opciones || m.respuesta) return;
  applyEffects(m.opciones[i].fx, m.ccaa);
  m.respuesta = m.opciones[i].label;
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Correo "${m.subject}": ${m.respuesta}` });
  renderAll();
  openMail(state.mails.indexOf(m));
}

function accionesCorreo(m) {
  if (!m.opciones) return '';
  if (m.respuesta) return `<p class="muted" style="margin-top:14px;">Respuesta: <b>${m.respuesta}</b></p>`;
  return `<div class="event-opts">${m.opciones.map((o, i) => `<button class="btn" onclick="responderCorreo('${m.id}', ${i})">${o.label}</button>`).join('')}</div>`;
}

// ---------- SEMANA ----------
function semanaPolitica() {
  state.pol.agendaUsada = {};

  // Equilibrio: desgaste de gobernar, paro, inflación y gravedad hacia la media
  const desgaste = 0.1 + Math.max(0, state.pop - 44) * 0.02 + Math.max(0, state.paro - 11.4) * 0.05 + Math.max(0, state.inf - 2.6) * 0.08
    + Math.max(0, 1.2 - state.pib) * 0.12 + Math.max(0, state.tension - 50) * 0.01;
  const remontada = Math.max(0, 30 - state.pop) * 0.05; // siempre queda un suelo electoral
  applyEffects({ pop: remontada - desgaste, dinero: 400, tension: (38 - state.tension) * 0.12 });
  Object.keys(state.relaciones).forEach(k => state.relaciones[k] = +(state.relaciones[k] * 0.99).toFixed(2));

  // Fondo en negativo
  if (state.dinero < 0) { applyEffects({ prima: 2 }); state.deuda = +(state.deuda + 0.05).toFixed(2); }

  state.mails.forEach(m => {
    if (m.opciones && !m.respuesta && state.week >= m.expira) {
      m.respuesta = 'Caducado sin respuesta';
      applyEffects({ pop: -1, credibilidad: -3, tension: 2 });
    }
  });
  if (state.week % 5 === 0) nuevoCorreo();
  if (state.week % 9 === 3) nuevaDemanda();
  revisarDemandas();
  turnoOposicion();
  eleccionAutonomica();
  if (state.week % 4 === 0) registrarEncuesta();

  // Acontecimientos que detienen el turno
  if (state.week >= state.pol.eleccionesSemana) { state.pol.accionPendiente = 'elecciones'; return; }
  state.pol.semanasBajas = state.pop < UMBRAL_MOCION ? state.pol.semanasBajas + 1 : 0;
  if (state.pol.semanasBajas >= 4 && state.week >= 16 && state.week - state.pol.ultimaMocion > 40) { state.pendingEvent = eventoMocion(); return; }
  if (state.dinero < -3000 && state.week - state.pol.ultimaIntervencion > 26) { state.pol.ultimaIntervencion = state.week; state.pendingEvent = eventoIntervencion(); }
}

// ---------- AGENDA ----------
function accionAgenda(tipo) {
  if (state.pol.fin) return;
  if (state.pol.agendaUsada[tipo]) return alert('Ya lo has hecho esta semana.');
  if (state.actions <= 0) return alert('Sin acciones semanales. Avanza el turno.');
  const c = state.ccaa[Number(document.getElementById('ag-ccaa').value)];
  const p = state.parties.find(x => x.id === document.getElementById('ag-partido').value);
  state.actions--;
  state.pol.agendaUsada[tipo] = true;
  let texto = '';
  if (tipo === 'mitin') { c.apoyo = clamp(+(c.apoyo + (1 + state.president.carisma / 40) * clamp((60 - c.apoyo) / 25, 0, 1)).toFixed(2), 2, 85); syncNationalPopFromCCAA(); state.pol.oposicion.fuerza = clamp(state.pol.oposicion.fuerza - 2); texto = `Mitin en ${c.name}`; }
  if (tipo === 'visita') { c.tension = clamp(c.tension - 10); applyEffects({ tension: -2, dinero: -150 }); texto = `Visita institucional a ${c.name}`; }
  if (tipo === 'entrevista') { const bien = Math.random() * 100 < state.president.carisma + 10; applyEffects(bien ? { pop: 2, credibilidad: 2 } : { pop: -2, credibilidad: -3 }); texto = bien ? 'Entrevista brillante en televisión' : 'Desliz del presidente en una entrevista'; }
  if (tipo === 'cumbre') { applyEffects({ ue: 4, dinero: -100, pop: -0.3 }); texto = 'Cumbre europea en Bruselas'; }
  if (tipo === 'reunion') { state.relaciones[p.id] = clamp((state.relaciones[p.id] || 0) + 6, -30, 30); texto = `Reunión con ${p.name}`; }
  noticia(texto, 'Agenda del presidente.');
  renderAll();
}

// ---------- PROGRAMA ELECTORAL ----------
function abrirPrograma() {
  const claves = Object.keys(PROMESAS).sort(() => Math.random() - 0.5).slice(0, 9);
  mostrarModal('PROGRAMA ELECTORAL', 'Elige tus 5 promesas', 'En las elecciones ganas 4 escaños por cada una cumplida y pierdes 3 por cada incumplida.',
    claves.map(k => `<label class="promesa"><input type="checkbox" value="${k}"> ${PROMESAS[k].texto}</label>`).join('') +
    `<button class="btn primary" onclick="confirmarPrograma()">Presentar programa</button>`);
}

function confirmarPrograma() {
  const sel = [...document.querySelectorAll('#modal-options input:checked')].map(i => i.value);
  if (sel.length !== 5) return alert(`Elige exactamente 5 (llevas ${sel.length}).`);
  state.pol.promesas = sel;
  cerrarModal();
  renderAll();
  if (state.week === 1) openEventModal(state.events.find(e => e.id === 'transporte') || state.events[0]);
}

// ---------- INTERFAZ ----------
function graficaEncuestas() {
  const datos = state.pol.encuestas;
  const top = [...state.parties].sort((a, b) => (b.id === state.party.id) - (a.id === state.party.id) || b.seats - a.seats).slice(0, 4);
  const max = Math.max(176, ...datos.flatMap(d => top.map(p => d.escanos[p.id] || 0))) + 10;
  const x = i => 34 + (datos.length === 1 ? 0 : i * 556 / (datos.length - 1));
  const y = v => 180 - v / max * 165;
  const lineas = top.map(p => `<polyline fill="none" stroke="${p.color}" stroke-width="2.5" points="${datos.map((d, i) => `${x(i)},${y(d.escanos[p.id] || 0)}`).join(' ')}"/>` +
    `<circle cx="${x(datos.length - 1)}" cy="${y(datos[datos.length - 1].escanos[p.id] || 0)}" r="4" fill="${p.color}"/>`).join('');
  const ultimo = datos[datos.length - 1];
  return `<svg viewBox="0 0 600 200" class="grafica">
    <line x1="34" x2="590" y1="${y(176)}" y2="${y(176)}" stroke="#9ca3af" stroke-dasharray="4 4"/>
    <text x="2" y="${y(176) + 4}" fill="#9ca3af" font-size="11">176</text>${lineas}
    <text x="34" y="196" fill="#9ca3af" font-size="11">Sem. ${datos[0].semana}</text>
    <text x="590" y="196" fill="#9ca3af" font-size="11" text-anchor="end">Sem. ${ultimo.semana}</text></svg>
    <div class="legend">${top.map(p => `<span class="legend-item"><i class="dot" style="background:${p.color}"></i>${p.abbr}: ${ultimo.escanos[p.id]}</span>`).join('')}</div>`;
}

function renderPolitica() {
  if (!state.pol) return;
  const inv = investidura(), o = state.pol.oposicion;
  const quedan = Math.max(0, state.pol.eleccionesSemana - state.week);
  const riesgo = state.pop < UMBRAL_MOCION ? '<div class="info-row warn">Riesgo de moción de censura</div>' : '';
  const fondo = state.dinero < 0 ? '<div class="info-row warn">Fondo en negativo: sube la prima de riesgo</div>' : '';
  document.getElementById('pol-estado').innerHTML = `
    <div class="info-row">Mandato <b>${state.pol.mandato}</b> · Victoria: ganar pasados 8 años · Elecciones en <b>${quedan}</b> semanas</div>
    <div class="info-row">Investidura hoy: <b>${inv.si}</b> Sí / ${inv.no} No / ${inv.abs} Abst.</div>
    <div class="info-row">Oposición: <b>${o.nombre}</b> (${oposicionPrincipal().abbr}) · Fuerza <b>${Math.round(o.fuerza)}/100</b></div>${riesgo}${fondo}
    <button class="btn danger small" style="margin-top:8px;" onclick="disolverCortes()">Disolver las Cortes</button>`;
  document.getElementById('pol-promesas').innerHTML = state.pol.promesas.map(k => `<div class="info-row">${PROMESAS[k].ok() ? '✅' : '❌'} ${PROMESAS[k].texto}</div>`).join('') || '<p class="muted">Sin programa.</p>';
  document.getElementById('pol-socios').innerHTML = (state.pol.demandas.map(d => {
    const p = state.parties.find(x => x.id === d.partido);
    return `<div class="mini-card" style="border-left:4px solid ${p.color}"><strong>${p.name}</strong><p>${d.texto}</p><small>Quedan ${d.limite - state.week} semanas</small>
      <div class="cab-actions">${d.tipo === 'dinero' ? `<button class="btn small primary" onclick="responderDemanda('${d.id}', true)">Pagar</button>` : ''}
      <button class="btn small danger" onclick="responderDemanda('${d.id}', false)">Rechazar</button></div></div>`;
  }).join('') || '<p class="muted">No hay demandas abiertas.</p>') +
    `<h4 style="margin-top:12px;">Relaciones</h4><div class="legend">${state.parties.filter(p => p.id !== state.party.id).map(p => `<span class="legend-item"><i class="dot" style="background:${p.color}"></i>${p.abbr} ${Math.round(state.relaciones[p.id] || 0)}</span>`).join('')}</div>`;

  const selC = document.getElementById('ag-ccaa'), selP = document.getElementById('ag-partido');
  const vc = selC.value, vp = selP.value;
  selC.innerHTML = state.ccaa.map((c, i) => `<option value="${i}">${c.name} (${Math.round(c.apoyo)}%)</option>`).join('');
  selP.innerHTML = state.parties.filter(p => p.id !== state.party.id).map(p => `<option value="${p.id}">${p.name}</option>`).join('');
  if (vc) selC.value = vc;
  if (vp) selP.value = vp;
  document.getElementById('pol-encuestas').innerHTML = graficaEncuestas();
}
