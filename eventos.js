// =========================================================
// EVENTOS Y REDES SOCIALES. Se carga ANTES de app.js
// =========================================================

const PROB_POR_DEFECTO = 2;   // % semanal si la hoja no indica nada
const DESCANSO = 20;          // semanas sin repetirse

// ---------- LECTURA DE LA HOJA DE CÁLCULO ----------
// Admite "," (Google Sheets) y ";" (Excel en español)
function leerCSV(texto) {
  const sep = texto.split('\n')[0].split(';').length > texto.split('\n')[0].split(',').length ? ';' : ',';
  const filas = [];
  let fila = [], celda = '', comillas = false;
  const t = texto.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { celda += '"'; i++; }
      else if (c === '"') comillas = false;
      else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(celda.trim()); celda = ''; }
    else if (c === '\n') { fila.push(celda.trim()); filas.push(fila); fila = []; celda = ''; }
    else if (c !== '\r') celda += c;
  }
  if (celda || fila.length) { fila.push(celda.trim()); filas.push(fila); }
  const [cab, ...resto] = filas.filter(f => f.some(Boolean));
  return (resto || []).map(f => Object.fromEntries(cab.map((h, i) => [h, f[i] ?? ''])));
}

const num = v => Number(String(v).replace(',', '.'));

// "pop:3 tension:-4 rel_PNV:8 later:TRACTORADA@3:80"
function leerEfectos(texto) {
  const fx = {};
  String(texto || '').split(/\s+/).filter(Boolean).forEach(trozo => {
    const i = trozo.indexOf(':');
    if (i < 0) return;
    const k = trozo.slice(0, i), v = trozo.slice(i + 1);
    if (k === 'later') {
      const [id, resto = '1'] = v.split('@');
      const [en, prob = '100'] = resto.split(':');
      fx.later = { id, in: num(en) || 1, prob: num(prob) };
    } else if (k.startsWith('rel_')) (fx.rel ||= {})[k.slice(4)] = num(v);
    else if (!isNaN(num(v))) fx[k] = num(v);
  });
  return fx;
}

// Acepta el formato nuevo (optA_fx) y el antiguo (optA_pop, optA_pib, optA_ten)
function filaAEvento(f) {
  const options = ['A', 'B', 'C'].map(l => {
    const label = f[`opt${l}_label`];
    if (!label) return null;
    const fx = leerEfectos(f[`opt${l}_fx`]);
    [['pop', 'pop'], ['pib', 'pib'], ['ten', 'tension'], ['paro', 'paro'], ['deuda', 'deuda'], ['dinero', 'dinero']].forEach(([col, k]) => {
      const v = f[`opt${l}_${col}`];
      if (v && fx[k] === undefined) fx[k] = num(v) || 0;
    });
    return { label, fx, req: f[`opt${l}_req`] || '' };
  }).filter(Boolean);
  return {
    id: f.id, tema: f.tema || 'social', category: f.categoria || f.category || 'CRISIS URGENTE',
    title: f.titulo || f.title, desc: f.descripcion || f.desc, cond: f.condicion || '',
    ccaaPref: (f.ccaa || '').split('/').map(x => x.trim()).filter(Boolean),
    prob: f.probabilidad === undefined || f.probabilidad === '' ? PROB_POR_DEFECTO : num(String(f.probabilidad).replace('%', '')) || 0,
    descanso: num(f.descanso) || DESCANSO, options
  };
}

async function cargarContenido() {
  const bajar = async ruta => { try { const r = await fetch(ruta); return r.ok ? leerCSV(await r.text()) : null; } catch { return null; } };
  const [ev, fr] = await Promise.all([bajar('data/eventos_juego.csv'), bajar('data/frases.csv')]);
  CONTENIDO.eventos = (ev?.length ? ev : leerCSV(EVENTOS_CSV_BASE)).map(filaAEvento).filter(e => e.id && e.options.length);
  CONTENIDO.frases = fr?.length ? fr : FRASES_BASE;
}
const CONTENIDO = { eventos: [], frases: [] };

function initEventos() {
  CONTENIDO.eventos.forEach(e => {
    FOLLOWUP_EVENTS[e.id] ||= e; // cualquiera puede encadenarse con later:ID
    const i = state.events.findIndex(x => x.id === e.id);
    if (i >= 0) state.events[i] = e; else state.events.push(e);
  });
  state.ev ||= { ultimo: {}, tendencias: [], aplazados: [], hemeroteca: [], publicado: {} };
}

// ---------- CONDICIONES ----------
function valorDe(clave) {
  if (clave === 'riesgo') return Math.max(0, ...state.ministers.map(m => m.risk || 0));
  if (clave === 'fuerza') return state.pol.oposicion.fuerza;
  if (clave === 'week') return state.week;
  return state.president[clave] ?? state[clave];
}

// "tension>55&dinero>=500&sinministerio:vivienda"
function cumple(cond) {
  return String(cond || '').split('&').map(c => c.trim()).filter(Boolean).every(c => {
    if (c.startsWith('sinministerio:')) return !ministryOf(c.split(':')[1]);
    if (c.startsWith('ministerio:')) return !!ministryOf(c.split(':')[1]);
    const m = c.match(/^(\w+)\s*(>=|<=|>|<|=)\s*(-?[\d.]+)$/);
    if (!m) return true;
    const a = valorDe(m[1]), b = Number(m[3]);
    return { '>': a > b, '<': a < b, '>=': a >= b, '<=': a <= b, '=': a === b }[m[2]];
  });
}

const NOMBRE_REQ = { carisma: 'carisma', negociacion: 'negociación', firmeza: 'firmeza', economia: 'economía', dinero: 'fondo (M€)', ue: 'relación UE' };
const textoReq = req => req.split('&').map(r => { const [k, v] = r.split(/>=|>/); return `${NOMBRE_REQ[k.trim()] || k} de ${v} o más`; }).join(' y ');

// ---------- SORTEO ----------
function sortearEvento() {
  const ganadores = state.events.filter(e =>
    (e.prob ?? PROB_POR_DEFECTO) > 0 &&
    state.week - (state.ev.ultimo[e.id] ?? -999) >= (e.descanso || DESCANSO) &&
    cumple(e.cond) && Math.random() * 100 < (e.prob ?? PROB_POR_DEFECTO));
  return ganadores.length ? pick(ganadores) : null;
}

// Comunidad: entre las sugeridas, con más peso las más tensas
function elegirCCAA(ev) {
  let lista = state.ccaa.filter(c => ev.ccaaPref?.includes(c.name));
  if (!lista.length) lista = state.ccaa;
  let r = Math.random() * lista.reduce((s, c) => s + c.tension + 10, 0);
  return (lista.find(c => (r -= c.tension + 10) <= 0) || lista[0]).name;
}

const esEspecial = ev => ['MOCION', 'INTERVENCION'].includes(ev.id);
const limpiarEtiqueta = t => t.replace(/\s*\([^)]*(Apoyo|Tensión|M€|PIB|UE|Déficit|Prima|cuesta)[^)]*\)/g, '');

// Con un buen ministro del área ves cifras; si no, solo tendencias
const AREA_TEMA = { energia: 'transicion', clima: 'transicion', corrupcion: 'justicia', transporte: 'industria', territorial: 'hacienda', sanidad: 'sanidad', campo: 'industria', economia: 'hacienda', vivienda: 'hacienda', educacion: 'educacion', seguridad: 'interior', europa: 'exteriores', social: 'trabajo' };
const ETIQUETAS = { pop: ['Apoyo', 2], tension: ['Tensión', 5], dinero: ['Fondo', 700], pib: ['PIB', 0.2], paro: ['Paro', 0.2], deuda: ['Deuda', 0.5], deficit: ['Saldo público', 0.3], prima: ['Prima', 10], ue: ['UE', 5], credibilidad: ['Credibilidad', 4], oposicion: ['Oposición', 5] };

function previsionEfectos(fx, exacta) {
  const partes = Object.entries(ETIQUETAS).filter(([k]) => fx[k]).map(([k, [nombre, grande]]) =>
    exacta ? `${nombre} ${fx[k] > 0 ? '+' : ''}${fx[k]}` : `${nombre} ${(fx[k] > 0 ? '↑' : '↓').repeat(Math.abs(fx[k]) >= grande ? 2 : 1)}`);
  if (fx.ccaa_apoyo) partes.push(`Apoyo regional ${fx.ccaa_apoyo > 0 ? '↑' : '↓'}`);
  if (fx.rel) partes.push('Socios ±');
  if (fx.cesarMinistro) partes.push('Cese');
  if (fx.later) partes.push('⏳ puede traer cola');
  return partes.join(' · ');
}

// ---------- MODAL ----------
function openEventModal(ev) {
  if (!ev.ctx) {
    const ministro = ev.ministroRef || (state.ministers.length ? pick(state.ministers).name : 'el ministro');
    ev = { ...ev, ctx: { ccaa: elegirCCAA(ev), ministro } };
    if (ev.id) state.ev.ultimo[ev.id] = state.week;
  }
  state.pendingEvent = ev;
  const { ccaa } = ev.ctx;
  const asesor = areaMinister(AREA_TEMA[ev.tema]);
  const exacta = !!asesor && asesor.competencia >= 75;

  const opciones = ev.options.map((o, i) => {
    const libre = !o.req || cumple(o.req);
    const nota = libre ? previsionEfectos(o.fx || {}, exacta) : `🔒 Requiere ${textoReq(o.req)}`;
    return `<button class="btn opcion" ${libre ? '' : 'disabled'} onclick="resolveEvent(${i})">${limpiarEtiqueta(fillTemplate(o.label, ev.ctx))}<small>${nota}</small></button>`;
  }).join('');
  const aplazar = !esEspecial(ev) && !ev.aplazado ? `<button class="btn" onclick="aplazarEvento()">⏸ Esperar una semana (puede empeorar)</button>` : '';

  mostrarModal((ev.aplazado ? 'AGRAVADO · ' : '') + ev.category, fillTemplate(ev.title, ev.ctx),
    fillTemplate(ev.desc, ev.ctx) + (exacta ? `\n\n${asesor.name} te da la previsión exacta.` : ''), opciones + aplazar);
  document.getElementById('modal-meta').textContent = `${getFormattedDate(state.currentDate)} · ${ccaa}`;
}

// El problema vuelve la semana siguiente con efectos negativos más duros
function aplazarEvento() {
  const ev = state.pendingEvent;
  const peor = (k, v) => (['tension', 'deuda', 'paro', 'prima', 'oposicion'].includes(k) ? v > 0 : v < 0) ? +(v * 1.4).toFixed(2) : v;
  const options = ev.options.map(o => ({ ...o, fx: Object.fromEntries(Object.entries(o.fx || {}).map(([k, v]) => [k, typeof v === 'number' ? peor(k, v) : v])) }));
  state.ev.aplazados.push({ semana: state.week + 1, ev: { ...ev, options, aplazado: true } });
  state.pendingEvent = null;
  cerrarModal();
  renderAll();
}

function resolveEvent(i) {
  const ev = state.pendingEvent, o = ev.options[i], fx = o.fx || {};
  const titulo = fillTemplate(ev.title, ev.ctx), etiqueta = limpiarEtiqueta(fillTemplate(o.label, ev.ctx));
  const azar = 0.6 + Math.random() * 0.8;
  const carismaBonus = (state.president.carisma - 50) * 0.03;
  applyEffects({ ...fx, pop: fx.pop ? fx.pop * azar + carismaBonus : 0 }, ev.ctx.ccaa, ev.ctx.ministro);
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Decisión en "${titulo}": ${etiqueta}` });
  publicarPrensa(titulo, etiqueta, fx.pop || 0, ev.ctx.ccaa);
  state.pendingEvent = null;
  cerrarModal();

  if (esEspecial(ev)) { renderAll(); resolverPendiente(); return; }

  const balance = (fx.pop || 0) - (fx.tension || 0) / 4 + (fx.credibilidad || 0) / 4;
  const tendencia = crearTendencia(ev.tema || 'social', ev.ctx.ccaa, titulo, balance);
  revisarHemeroteca(tendencia);
  renderAll();
  mostrarModal('COMUNICACIÓN', '¿Cómo lo cuentas?', `Tendencia: ${tendencia.tag}`, [
    ['anunciar', '📣 Anunciarlo con orgullo'], ['explicar', '🙏 Explicar y pedir comprensión'],
    ['atacar', '⚔️ Atacar a la oposición'], ['callar', '🤐 Guardar silencio']
  ].map(([k, t]) => `<button class="btn" onclick="comunicar('${k}', '${tendencia.id}')">${t}</button>`).join(''));
}

function publicarPrensa(titulo, decision, pop, ccaa) {
  const pm = state.mediaPeople?.length ? pick(state.mediaPeople) : null;
  if (pm) {
    const media = state.medias.find(m => m.id === pm.media_id);
    state.mediaArticles.unshift({ paper: media?.name || 'Prensa Nacional', ideo: (Number(pm.ideo) || 0) >= 0 ? 'Derecha' : 'Centro-Izquierda', author: pm.name,
      headline: pickFromPool(pop >= 0 ? pm.titular_afavor : pm.titular_encontra, { ccaa, evento: titulo }),
      lead: `${pm.name} analiza la respuesta de ${state.president.name} tras "${titulo}".`, body: `Decisión del Gobierno: ${decision}.` });
  } else {
    state.mediaArticles.unshift({ paper: pop >= 0 ? 'El Diario Nacional' : 'La Razón Política', ideo: pop >= 0 ? 'Centro-Izquierda' : 'Derecha', author: 'Redacción',
      headline: `${state.president.name} decide sobre "${titulo}"`, lead: `La respuesta elegida: ${decision}.`, body: `La decisión afecta de forma directa a ${ccaa}.` });
  }
  pushArticleFromCSV('CRISIS', { ccaa, evento: titulo });
}

// ---------- EFECTOS ADICIONALES DE LA HOJA ----------
function efectosExtra(fx, ccaaName) {
  Object.entries(fx.rel || {}).forEach(([id, v]) => { state.relaciones[id] = clamp((state.relaciones[id] || 0) + v, -30, 30); });
  const c = state.ccaa.find(x => x.name === ccaaName);
  if (c && (fx.ccaa_apoyo || fx.ccaa_tension)) {
    c.apoyo = clamp(+(c.apoyo + (fx.ccaa_apoyo || 0)).toFixed(2), 2, 85);
    c.tension = clamp(+(c.tension + (fx.ccaa_tension || 0)).toFixed(2), 0, 100);
    syncNationalPopFromCCAA();
  }
  if (fx.oposicion) state.pol.oposicion.fuerza = clamp(state.pol.oposicion.fuerza + fx.oposicion, 10, 95);
  if (fx.acciones) state.actions = clamp(state.actions + fx.acciones, 0, state.maxActionsPerWeek + 2);
  [['irpf', 'IRPF'], ['iva', 'IVA'], ['soc', 'SOC'], ['san', 'SAN'], ['def', 'DEF']].forEach(([k, id]) => {
    const s = fx[k] && state.sliders.find(x => x.id === id);
    if (s) s.val = +clamp(s.val + fx[k], s.min, s.max).toFixed(2);
  });
}

// ---------- TENDENCIAS ----------
const TAGS = { energia: 'Luz', corrupcion: 'Caso', transporte: 'Transporte', territorial: 'Financiación', sanidad: 'Sanidad', campo: 'Campo', clima: 'Emergencia', economia: 'Economía', vivienda: 'Vivienda', educacion: 'Educación', seguridad: 'Seguridad', europa: 'Bruselas', social: 'España' };

function crearTendencia(tema, ccaa, titulo, balance, bulo = false) {
  const tag = '#' + (bulo ? 'Bulo' : TAGS[tema] || 'España') + ccaa.replace(/[^\p{L}]/gu, '');
  const t = { id: uid(), tag, tema, ccaa, titulo, bulo, sentimiento: bulo ? -0.7 : clamp(balance / 4, -1, 1), intensidad: clamp(40 + Math.abs(balance) * 8 + rnd(-10, 20), 20, 95), escalada: false };
  state.ev.tendencias.unshift(t);
  state.ev.tendencias = state.ev.tendencias.slice(0, 6);
  tuitear(t); tuitear(t); tuitear(t);
  return t;
}

function comunicar(modo, id) {
  const t = state.ev.tendencias.find(x => x.id === id);
  const buena = t.sentimiento >= 0, car = state.president.carisma;
  if (modo === 'anunciar') {
    t.sentimiento = clamp(t.sentimiento + (buena ? 0.3 : -0.3), -1, 1); t.intensidad = clamp(t.intensidad + 15);
    tuitPresidente(`Cumplimos con ${t.ccaa}. ${t.tag}`);
    state.ev.hemeroteca.unshift({ semana: state.week, tema: t.tema, texto: `Cumplimos con ${t.ccaa}` });
  }
  if (modo === 'explicar') {
    t.sentimiento = clamp(t.sentimiento + (buena ? 0 : 0.35), -1, 1); t.intensidad = clamp(t.intensidad - 10);
    if (!buena) applyEffects({ credibilidad: 2 });
    tuitPresidente(`Entiendo la preocupación y quiero explicar la decisión. ${t.tag}`);
  }
  if (modo === 'atacar') {
    const bien = Math.random() * 100 < car;
    applyEffects({ pop: bien ? 1 : -1.5, tension: 3, oposicion: bien ? -5 : 5, rel: { [oposicionPrincipal().id]: -6 } });
    t.intensidad = clamp(t.intensidad + 20);
    tuitPresidente(`Algunos solo quieren que a España le vaya mal. ${t.tag}`);
  }
  if (modo === 'callar') t.intensidad = clamp(t.intensidad + (buena ? -20 : 5));
  cerrarModal();
  renderAll();
}

// Si presumiste de un tema y ahora lo estropeas, la red lo recuerda
function revisarHemeroteca(t) {
  if (t.sentimiento >= 0) return;
  const vieja = state.ev.hemeroteca.find(h => h.tema === t.tema && state.week - h.semana > 0 && state.week - h.semana <= 52);
  if (!vieja) return;
  state.ev.hemeroteca = state.ev.hemeroteca.filter(h => h !== vieja);
  t.intensidad = clamp(t.intensidad + 25);
  applyEffects({ credibilidad: -4, pop: -1 });
  nuevoTuit('@hemeroteca_es', 'Hemeroteca', `Semana ${vieja.semana}: "${vieja.texto}". Hoy, todo lo contrario. ${t.tag}`, t, true);
}

// ---------- TUITS ----------
const PERFILES = {
  ciudadano: [['Marta L.', '@martal_'], ['Javi', '@javi_98'], ['Laura Gómez', '@lauragmz'], ['Pedro M.', '@pedrom'], ['Sonia R.', '@sonia_rv'], ['Dani', '@dani_curra']],
  aliado: [['En Marcha Hoy', '@enmarchahoy']], hostil: [['El Azote', '@elazote_']], humorista: [['Don Sarcasmo', '@donsarcasmo']],
  periodista: [['Nerea Valls', '@nereavalls']], sindicato: [['Unión de Trabajo', '@uniontrabajo']], bulo: [['Verdad Oculta', '@verdad_oculta_x']]
};

function nuevoTuit(handle, name, text, t, verified = false) {
  const alcance = (t?.intensidad ?? 30) * rnd(15, 60);
  const viral = !!t && (t.intensidad > 75 ? Math.random() < 0.3 : Math.random() < 0.05);
  const likes = Math.round(alcance * (viral ? 12 : 1));
  if (viral) t.intensidad = clamp(t.intensidad + 8);
  state.tweets.unshift({ name, handle, foto: '', verified, text, viral, likes, replies: Math.round(likes / 9), rt: Math.round(likes / 4), views: Math.max(1, Math.round(likes * 45 / 1000)) + 'K' });
  state.tweets = state.tweets.slice(0, 60);
}

function frase(perfil, tono, tema) {
  const base = CONTENIDO.frases.filter(f => f.perfil === perfil && f.tono === tono);
  const especificas = base.filter(f => f.tema === tema);
  const lista = especificas.length && Math.random() < 0.7 ? especificas : base.filter(f => !f.tema);
  const usadas = new Set(state.tweets.slice(0, 15).map(x => x.plantilla));
  const libres = lista.filter(f => !usadas.has(f.texto));
  return (libres.length ? pick(libres) : lista.length ? pick(lista) : null)?.texto;
}

function tuitear(t) {
  const apoyo = Math.random() < (t.sentimiento + 1) / 2;
  const perfil = t.bulo ? pick(['bulo', 'hostil', 'ciudadano']) : pick(['ciudadano', 'ciudadano', 'ciudadano', 'aliado', 'hostil', 'humorista', 'periodista', 'sindicato', 'oposicion']);
  const tono = apoyo && perfil !== 'oposicion' && perfil !== 'bulo' ? 'apoyo' : 'critica';
  const texto = frase(perfil, tono, t.tema);
  if (!texto) return;
  const [name, handle] = perfil === 'oposicion' ? [state.pol.oposicion.nombre, '@garrieta'] : pick(PERFILES[perfil] || PERFILES.ciudadano);
  nuevoTuit(handle, name, `${fillTemplate(texto, { ccaa: t.ccaa })} ${t.tag}`, t, ['periodista', 'oposicion', 'sindicato'].includes(perfil));
  state.tweets[0].plantilla = texto;
}

// Lo usa el resto del juego para reacciones sueltas
function generateCitizenTweet(texto) {
  const [name, handle] = pick(PERFILES.ciudadano);
  nuevoTuit(handle, name, texto, null);
}

const tuitPresidente = texto => nuevoTuit('@presidencia', state.president.name, texto, { intensidad: state.president.carisma }, true);

function publicar(tipo) {
  if (state.ev.publicado[tipo] === state.week) return alert('Ya lo has hecho esta semana.');
  const t = state.ev.tendencias.find(x => x.id === document.getElementById('red-tendencia').value);
  if (tipo !== 'anunciar' && !t) return alert('No hay ninguna tendencia a la que responder.');
  if (tipo === 'desmentir') {
    if (!t.bulo) return alert('Esa tendencia no es un bulo.');
    if (state.actions <= 0) return alert('Sin acciones semanales.');
    state.actions--;
  }
  state.ev.publicado[tipo] = state.week;
  const bien = Math.random() * 100 < (tipo === 'desmentir' ? state.president.credibilidad + 25 : state.president.carisma + 10);
  if (tipo === 'anunciar') {
    applyEffects({ pop: bien ? 0.8 : -0.8 });
    tuitPresidente('Seguimos trabajando: pronto habrá novedades para todos.');
    state.ev.hemeroteca.unshift({ semana: state.week, tema: pick(['vivienda', 'sanidad', 'economia', 'educacion']), texto: 'Pronto habrá novedades para todos' });
  }
  if (tipo === 'perdon') { t.sentimiento = clamp(t.sentimiento + 0.4, -1, 1); t.intensidad = clamp(t.intensidad - 15); applyEffects({ firmeza: -2, credibilidad: 2 }); tuitPresidente(`Nos hemos equivocado y vamos a corregirlo. ${t.tag}`); }
  if (tipo === 'atacar') { t.intensidad = clamp(t.intensidad + 15); applyEffects({ tension: 3, oposicion: bien ? -5 : 4, pop: bien ? 0.5 : -1 }); tuitPresidente(`La oposición no tiene propuestas, solo ruido. ${t.tag}`); }
  if (tipo === 'desmentir') {
    tuitPresidente(`Es falso. Aquí están los datos. ${t.tag}`);
    if (bien) { state.ev.tendencias = state.ev.tendencias.filter(x => x !== t); applyEffects({ credibilidad: 3 }); }
    else t.intensidad = clamp(t.intensidad + 10);
  }
  renderAll();
}

function semanaRedes() {
  state.ev.tendencias.forEach(t => {
    const fuerza = t.intensidad / 100;
    applyEffects({ pop: t.sentimiento * fuerza * 0.6, tension: (t.sentimiento < 0 ? -t.sentimiento * 0.8 : -0.5) * fuerza });
    t.intensidad = +(t.intensidad * (t.bulo ? 0.9 : 0.65)).toFixed(1);
    tuitear(t);
    if (!t.escalada && t.sentimiento < -0.3 && t.intensidad >= 50) {
      t.escalada = true;
      state.queue.push({ week: state.week + 1, id: 'ESTALLIDO_RED' });
    }
  });
  state.ev.tendencias = state.ev.tendencias.filter(t => t.intensidad >= 12);
  if (state.week % 11 === 6) crearTendencia('social', pick(state.ccaa).name, 'Bulo en redes', 0, true);
}

const EVENTO_REDES = {
  id: 'ESTALLIDO_RED', tema: 'social', prob: 0, category: 'REDES · CRISIS', title: 'La indignación en redes salta a los informativos',
  desc: 'Lo que empezó como una tendencia abre todos los telediarios.', options: [
    { label: 'Comparecer en rueda de prensa', fx: { pop: -0.5, credibilidad: 4, tension: -5 } },
    { label: 'Anunciar una compensación', fx: { dinero: -600, pop: 1.5, tension: -6 } },
    { label: 'Ignorarlo', fx: { pop: -3, tension: 7, oposicion: 7 } } ]
};

// Eventos aplazados: vuelven antes que cualquier sorteo
function recuperarAplazado() {
  const i = state.ev.aplazados.findIndex(a => a.semana <= state.week);
  return i >= 0 ? state.ev.aplazados.splice(i, 1)[0].ev : null;
}

// ---------- INTERFAZ ----------
function renderRedes() {
  const sel = document.getElementById('red-tendencia'), previo = sel.value;
  sel.innerHTML = state.ev.tendencias.map(t => `<option value="${t.id}">${t.tag}</option>`).join('') || '<option value="">Sin tendencias</option>';
  if (previo) sel.value = previo;
  document.getElementById('red-lista').innerHTML = state.ev.tendencias.map(t => `
    <div class="tendencia"><div><b>${t.tag}</b> ${t.bulo ? '<span class="pill">BULO</span>' : ''}<small>${t.titulo}</small></div>
      <div class="stat-bar"><div style="width:${t.intensidad}%;background:${t.sentimiento >= 0 ? '#22c55e' : '#ef4444'}"></div></div></div>`).join('') || '<p class="muted">Las redes están en calma.</p>';
}
