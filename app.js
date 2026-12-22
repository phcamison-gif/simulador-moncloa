// =========================================================
// LA MONCLOA SIMULATOR — app.js (Versión completa final)
// =========================================================

// --- 1. CARGA AUTOMÁTICA DESDE GITHUB (/data/*.csv) ---
async function tryLoadCSV(path) {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    const text = await res.text();
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return null;
    const headers = lines[0].split(',').map(h => h.trim());
    return lines.slice(1).map(line => {
      const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      const obj = {};
      headers.forEach((h, i) => obj[h] = cols[i] ?? '');
      return obj;
    });
  } catch {
    return null;
  }
}

// --- 2. CALENDARIO REAL ---
function getFormattedDate(isoDate) {
  const d = new Date(isoDate + 'T12:00:00');
  return d.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function advanceDateByDays(isoDate, days) {
  const d = new Date(isoDate + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

// --- 3. PLANTILLAS DINÁMICAS ({PRESIDENTE}, {PARTIDO}, {CCAA}, {MINISTRO}, {EVENTO}) ---
function fillTemplate(text, extra = {}) {
  if (!text) return '';
  const randomCCAA = state.ccaa[Math.floor(Math.random() * state.ccaa.length)]?.name || 'España';
  const randomMin = state.ministers[Math.floor(Math.random() * state.ministers.length)]?.name || 'el ministro';
  return text
    .replaceAll('{PRESIDENTE}', state.president.name || 'el Presidente')
    .replaceAll('{PARTIDO}', state.party?.abbr || 'el Gobierno')
    .replaceAll('{PARTIDO_NOMBRE}', state.party?.name || 'el Gobierno')
    .replaceAll('{CCAA}', extra.ccaa || randomCCAA)
    .replaceAll('{MINISTRO}', extra.ministro || randomMin)
    .replaceAll('{EVENTO}', extra.evento || 'la situación actual');
}

// Elegir una frase aleatoria de una celda separada por '|'
function pickFromPool(rawText, extra = {}) {
  const options = String(rawText || '').split('|').map(t => t.trim()).filter(Boolean);
  const chosen = options[Math.floor(Math.random() * options.length)] || '';
  return fillTemplate(chosen, extra);
}

// --- 4. INDICADORES DE CAMBIO (FLECHAS VERDE ▲ / ROJA ▼) ---
function deltaTag(current, previous, suffix = '', invertGood = false) {
  const diff = +(current - previous).toFixed(2);
  if (diff === 0 || isNaN(diff)) return '';
  const isPositive = diff > 0;
  const good = invertGood ? !isPositive : isPositive;
  const cls = good ? 'up' : 'down';
  const arrow = isPositive ? '▲' : '▼';
  const sign = isPositive ? '+' : '';
  return `<span class="delta ${cls}">${arrow} ${sign}${diff}${suffix}</span>`;
}

// --- 5. DATOS POR DEFECTO (RESPALDO SI NO HAY CSV EN /data/) ---
const DEFAULT_PARTIES = [
  { id: 'PSOE', name: 'Partido Socialista', abbr: 'PSOE', color: '#e11d48', seats: 121, ideo: -35 },
  { id: 'PP', name: 'Partido Popular', abbr: 'PP', color: '#2563eb', seats: 137, ideo: 40 },
  { id: 'VOX', name: 'Vox', abbr: 'VOX', color: '#22c55e', seats: 33, ideo: 85 },
  { id: 'SUMAR', name: 'Sumar', abbr: 'SMR', color: '#ec4899', seats: 31, ideo: -70 },
  { id: 'ERC', name: 'Esquerra Republicana', abbr: 'ERC', color: '#f59e0b', seats: 7, ideo: -50 },
  { id: 'JUNTS', name: 'Junts per Catalunya', abbr: 'JUNTS', color: '#06b6d4', seats: 7, ideo: 25 },
  { id: 'PNV', name: 'PNV', abbr: 'PNV', color: '#16a34a', seats: 5, ideo: 15 },
  { id: 'BILDU', name: 'EH Bildu', abbr: 'BILDU', color: '#84cc16', seats: 6, ideo: -80 },
  { id: 'OTROS', name: 'BNG / CC / UPN', abbr: 'OTR', color: '#94a3b8', seats: 3, ideo: 0 }
];

const SPAIN_PATHS = {
  'Galicia': 'M72,58 L138,52 L145,112 L95,122 L66,95 Z',
  'Asturias': 'M138,52 L222,50 L225,82 L142,84 Z',
  'Cantabria': 'M222,50 L272,52 L268,84 L225,82 Z',
  'País Vasco': 'M272,52 L318,56 L312,92 L268,84 Z',
  'Navarra': 'M318,56 L360,64 L352,120 L312,110 L312,92 Z',
  'La Rioja': 'M276,94 L322,102 L316,126 L272,118 Z',
  'Aragón': 'M352,80 L432,88 L426,204 L344,196 L352,120 Z',
  'Cataluña': 'M432,88 L545,86 L535,168 L446,192 L426,170 Z',
  'Castilla y León': 'M142,84 L276,94 L272,118 L316,126 L312,188 L178,194 L145,112 Z',
  'C. de Madrid': 'M252,190 L300,192 L296,232 L250,228 Z',
  'C.-La Mancha': 'M220,228 L344,196 L378,248 L342,302 L222,292 Z',
  'Extremadura': 'M118,214 L220,228 L222,310 L126,316 Z',
  'C. Valenciana': 'M378,218 L434,210 L446,316 L382,324 L378,248 Z',
  'R. de Murcia': 'M342,302 L396,312 L386,356 L336,348 Z',
  'Andalucía': 'M126,316 L336,308 L348,368 L228,412 L152,386 Z',
  'Illes Balears': 'M498,256 L542,248 L548,274 L504,282 Z',
  'Canarias': 'M76,398 L138,390 L144,432 L80,440 Z',
  'Ceuta': 'M208,426 L224,426 L224,440 L208,440 Z',
  'Melilla': 'M266,436 L282,436 L282,450 L266,450 Z'
};

const DEFAULT_CCAA = [
  { name: 'Andalucía', seats: 61, pop: '8.6 M', apoyo: 34, tension: 40, dominant: 'PP', flag: '#007a3d', provs: ['Almería','Cádiz','Córdoba','Granada','Huelva','Jaén','Málaga','Sevilla'] },
  { name: 'Cataluña', seats: 48, pop: '8.0 M', apoyo: 38, tension: 56, dominant: 'PSOE', flag: '#f1bf00', provs: ['Barcelona','Girona','Lleida','Tarragona'] },
  { name: 'C. de Madrid', seats: 37, pop: '7.0 M', apoyo: 28, tension: 52, dominant: 'PP', flag: '#c60b1e', provs: ['Madrid'] },
  { name: 'C. Valenciana', seats: 33, pop: '5.3 M', apoyo: 35, tension: 44, dominant: 'PP', flag: '#f1bf00', provs: ['Alicante','Castellón','Valencia'] },
  { name: 'Castilla y León', seats: 31, pop: '2.4 M', apoyo: 29, tension: 36, dominant: 'PP', flag: '#c60b1e', provs: ['Ávila','Burgos','León','Palencia','Salamanca','Segovia','Soria','Valladolid','Zamora'] },
  { name: 'Galicia', seats: 23, pop: '2.7 M', apoyo: 31, tension: 34, dominant: 'PP', flag: '#009fe3', provs: ['A Coruña','Lugo','Ourense','Pontevedra'] },
  { name: 'C.-La Mancha', seats: 21, pop: '2.1 M', apoyo: 39, tension: 34, dominant: 'PSOE', flag: '#9d2235', provs: ['Albacete','Ciudad Real','Cuenca','Guadalajara','Toledo'] },
  { name: 'País Vasco', seats: 18, pop: '2.2 M', apoyo: 37, tension: 39, dominant: 'PNV', flag: '#009b48', provs: ['Álava','Gipuzkoa','Bizkaia'] },
  { name: 'Canarias', seats: 15, pop: '2.2 M', apoyo: 35, tension: 48, dominant: 'PSOE', flag: '#0055a4', provs: ['Las Palmas','Santa Cruz de Tenerife'] },
  { name: 'Aragón', seats: 13, pop: '1.3 M', apoyo: 36, tension: 32, dominant: 'PP', flag: '#fcdd09', provs: ['Huesca','Teruel','Zaragoza'] },
  { name: 'R. de Murcia', seats: 10, pop: '1.6 M', apoyo: 27, tension: 41, dominant: 'VOX', flag: '#9b1c2c', provs: ['Murcia'] },
  { name: 'Extremadura', seats: 9, pop: '1.0 M', apoyo: 40, tension: 33, dominant: 'PSOE', flag: '#00a651', provs: ['Badajoz','Cáceres'] },
  { name: 'Illes Balears', seats: 8, pop: '1.2 M', apoyo: 33, tension: 45, dominant: 'PP', flag: '#6c2c91', provs: ['Baleares'] },
  { name: 'Asturias', seats: 7, pop: '1.0 M', apoyo: 42, tension: 35, dominant: 'PSOE', flag: '#0066b3', provs: ['Asturias'] },
  { name: 'Cantabria', seats: 5, pop: '0.6 M', apoyo: 32, tension: 30, dominant: 'PP', flag: '#d52b1e', provs: ['Cantabria'] },
  { name: 'Navarra', seats: 5, pop: '0.7 M', apoyo: 39, tension: 30, dominant: 'PSOE', flag: '#ce1126', provs: ['Navarra'] },
  { name: 'La Rioja', seats: 4, pop: '0.3 M', apoyo: 33, tension: 28, dominant: 'PP', flag: '#009639', provs: ['La Rioja'] },
  { name: 'Ceuta', seats: 1, pop: '83k', apoyo: 30, tension: 50, dominant: 'PP', flag: '#111827', provs: ['Ceuta'] },
  { name: 'Melilla', seats: 1, pop: '85k', apoyo: 29, tension: 55, dominant: 'PP', flag: '#0ea5e9', provs: ['Melilla'] }
];

const DEFAULT_EVENTS = [
  {
    id: 'EV1', category: 'ENERGÍA · URGENTE',
    title: 'Apagón en el corredor eléctrico en {CCAA}',
    desc: 'Un fallo en la red de alta tensión deja sin luz a cientos de miles de ciudadanos. Los hospitales operan con generadores y la oposición exige la comparecencia inmediata de {PRESIDENTE}.',
    options: [
      { label: 'Intervenir temporalmente la red eléctrica (+4 Apoyo, -0.3% PIB, -6 Tensión)', pop: 4, pib: -0.3, ten: -6 },
      { label: 'Abrir investigación y sancionar a las eléctricas (+2 Apoyo, +0.1% PIB, +3 Tensión)', pop: 2, pib: 0.1, ten: 3 },
      { label: 'Rescatar la red con fondos públicos (-2 Apoyo, -0.4% PIB, -4 Tensión)', pop: -2, pib: -0.4, ten: -4 }
    ]
  },
  {
    id: 'EV2', category: 'CORRUPCIÓN · UCO',
    title: 'La UCO investiga contratos en el ministerio de {MINISTRO}',
    desc: 'Un juzgado de instrucción abre diligencias por presuntas mordidas en contratos públicos. La prensa prepara portadas explosivas contra {PARTIDO}.',
    options: [
      { label: 'Cesar de inmediato a {MINISTRO} (+2 Apoyo, +3 Tensión interna)', pop: 2, pib: 0, ten: 3 },
      { label: 'Cerrar filas y defender su inocencia (-6 Apoyo, +12 Tensión)', pop: -6, pib: 0, ten: 12 },
      { label: 'Anunciar una comisión de investigación en el Congreso (+1 Apoyo, +6 Tensión)', pop: 1, pib: 0, ten: 6 }
    ]
  },
  {
    id: 'EV3', category: 'HUELGA · ECONOMÍA',
    title: 'Huelga de transportistas bloquea accesos en {CCAA}',
    desc: 'Las asociaciones del transporte exigen rebajas fiscales al combustible. Hay riesgo de desabastecimiento si no se resuelve esta semana.',
    options: [
      { label: 'Bonificar 20 cts/litro (+3 Apoyo, -0.2% PIB, -10 Tensión)', pop: 3, pib: -0.2, ten: -10 },
      { label: 'Mantener firmeza y negociar mínimos (-4 Apoyo, +8 Tensión)', pop: -4, pib: 0.1, ten: 8 }
    ]
  },
  {
    id: 'EV4', category: 'TERRITORIAL',
    title: 'Pulso autonómico desde {CCAA}',
    desc: 'El gobierno autonómico exige una revisión urgente del sistema de financiación y amenaza con bloquear los presupuestos en el Senado.',
    options: [
      { label: 'Ceder un paquete de inversiones (-0.2% PIB, +2 Apoyo, -5 Tensión)', pop: 2, pib: -0.2, ten: -5 },
      { label: 'Rechazar el ultimátum y acudir al Constitucional (-2 Apoyo, +7 Tensión)', pop: -2, pib: 0, ten: 7 }
    ]
  }
];

const DEFAULT_LAWS = [
  { id: 'L1', titulo: 'Ley de Vivienda y Tope al Alquiler', categoria: 'Social', desc: 'Regula el alquiler en zonas tensionadas y promueve vivienda pública.', pop: 3.5, pib: -0.2, paro: 0.1, deuda: 0.4, ten: -6, status: 'PENDIENTE' },
  { id: 'L2', titulo: 'Reforma Fiscal de Grandes Fortunas', categoria: 'Fiscal', desc: 'Gravamen adicional a patrimonios superiores a 3 millones de euros.', pop: 2.0, pib: -0.3, paro: 0.1, deuda: -0.9, ten: -3, status: 'PENDIENTE' },
  { id: 'L3', titulo: 'Ley de Incentivos Industriales y Pymes', categoria: 'Economía', desc: 'Reduce trabas burocráticas y cotizaciones para nuevas empresas.', pop: 1.5, pib: 0.5, paro: -0.4, deuda: 0.3, ten: -2, status: 'PENDIENTE' },
  { id: 'L4', titulo: 'Reforma Judicial y Endurecimiento UCO', categoria: 'Justicia', desc: 'Endurece las penas por corrupción y blinda la investigación judicial.', pop: 4.0, pib: 0, paro: 0, deuda: 0, ten: -8, status: 'PENDIENTE' }
];

// --- 6. ESTADO GLOBAL ---
let state = {
  week: 1,
  currentDate: '2026-12-22',
  maxActionsPerWeek: 3,
  mapMode: 'party',
  pendingEvent: null,
  president: {
    name: 'Alejandro Navarro',
    carisma: 50,
    economia: 50,
    negociacion: 50,
    firmeza: 50,
    credibilidad: 50,
    resiliencia: 50,
    ue: 55
  },
  party: null,
  parties: structuredClone(DEFAULT_PARTIES),
  ccaa: structuredClone(DEFAULT_CCAA),
  events: structuredClone(DEFAULT_EVENTS),
  laws: structuredClone(DEFAULT_LAWS),
  pop: 34, pib: 1.8, paro: 11.4, inf: 2.6, deuda: 107.2, deficit: -3.1, prima: 78, tension: 38, dinero: 10000, actions: 3,
  prev: {
    pop: 34, pib: 1.8, paro: 11.4, deuda: 107.2, tension: 38, dinero: 10000,
    carisma: 50, economia: 50, negociacion: 50, firmeza: 50, credibilidad: 50, resiliencia: 50, ue: 55
  },
  sliders: [
    { id: 'IRPF', label: 'IRPF (Renta)', val: 22, min: 10, max: 45, desc: 'Impuesto sobre el salario. Subirlo reduce déficit y frena la inflación, pero baja el apoyo de las clases medias.' },
    { id: 'IVA', label: 'IVA general', val: 21, min: 15, max: 25, desc: 'Impuesto al consumo. Recaudación muy rápida, pero encarece la cesta de la compra y dispara la inflación.' },
    { id: 'SOC', label: 'Imp. Sociedades', val: 25, min: 10, max: 35, desc: 'Impuesto a beneficios empresariales. Subirlo recauda más pero puede frenar inversión y empleo.' },
    { id: 'SAN', label: 'Gasto en Sanidad', val: 68, min: 40, max: 100, desc: 'Mejora la sanidad pública y el apoyo ciudadano, pero aumenta la deuda pública.' },
    { id: 'DEF', label: 'Defensa (% PIB)', val: 1.5, min: 0.8, max: 3.5, desc: 'Cumple compromisos con la OTAN y mejora tu imagen exterior, aunque tiene coste presupuestario.' }
  ],
  ministers: [
    { name: 'Elena Vargas', role: 'Hacienda', competencia: 84, carisma: 58, loyalty: 85, ambicion: 45, experiencia: 80, risk: 10, status: 'Activa', foto: '' },
    { name: 'Marcos Serrano', role: 'Interior', competencia: 70, carisma: 52, loyalty: 62, ambicion: 78, experiencia: 72, risk: 32, status: 'Rumor UCO', foto: '' },
    { name: 'Lucía Navarro', role: 'Sanidad', competencia: 78, carisma: 68, loyalty: 80, ambicion: 40, experiencia: 66, risk: 6, status: 'Activa', foto: '' }
  ],
  candidates: [
    { name: 'Javier Morales', role: 'Hacienda', competencia: 90, carisma: 45, loyalty: 88, ambicion: 35, experiencia: 85, risk: 5, trait: 'Técnico fiscal', foto: '' },
    { name: 'Carmen Ruiz', role: 'Interior', competencia: 86, carisma: 62, loyalty: 76, ambicion: 60, experiencia: 79, risk: 8, trait: 'Exfiscal', foto: '' },
    { name: 'Diego Sanz', role: 'Sanidad', competencia: 75, carisma: 79, loyalty: 82, ambicion: 50, experiencia: 68, risk: 12, trait: 'Gestor autonómico', foto: '' }
  ],
  mails: [
    { id: 1, from: 'Comisión Europea (Bruselas)', subject: 'Aviso formal sobre la senda de déficit', body: 'Estimado Presidente:\n\nDesde la Dirección General de Asuntos Económicos de la Comisión Europea le recordamos que el déficit público de España debe mantenerse bajo control para desbloquear el próximo tramo de los fondos de recuperación.\n\nUn saludo cordial,\nComisión Europea.', unread: true },
    { id: 2, from: 'Gabinete de La Moncloa', subject: 'Bienvenida y prioridades de la legislatura', body: 'Sr. Presidente:\n\nYa tiene operativo el despacho. Le recomendamos revisar los atributos de su Consejo de Ministros y estar atento a las ventanas emergentes de crisis: no podrá avanzar la semana si hay una decisión urgente pendiente.\n\nTodos sus atributos y los de sus ministros influyen directamente en cada semana de gobierno.', unread: true }
  ],
  medias: [
    { id: 'MED1', name: 'Canal 24h', type: 'TV', ideo: 0, status: 'ACTIVO' },
    { id: 'MED2', name: 'La Sexta Noticias', type: 'TV', ideo: -30, status: 'ACTIVO' },
    { id: 'MED3', name: 'Antena Política', type: 'TV', ideo: 35, status: 'ACTIVO' }
  ],
  mediaPeople: [],
  articleTemplates: [],
  mediaArticles: [
    {
      paper: 'El Diario Nacional', ideo: 'Centro-Izquierda', author: 'Carlos Sánchez',
      headline: 'La nueva etapa en La Moncloa arranca con los Presupuestos como primer examen',
      lead: '{PRESIDENTE} asume el reto de mantener la estabilidad parlamentaria mientras las comunidades autónomas reclaman más financiación.',
      body: 'El Palacio de La Moncloa inicia una legislatura marcada por la fragmentación del Congreso. Según fuentes próximas a {PARTIDO}, el equipo económico trabaja ya en ajustar el IRPF y el gasto en Sanidad sin disparar la prima de riesgo.\n\nEn el flanco territorial, el pulso con comunidades como {CCAA} obligará al presidente a emplear todo su capital de negociación durante las próximas semanas.'
    },
    {
      paper: 'La Razón Política', ideo: 'Derecha', author: 'Isabel Torres',
      headline: 'La oposición pone en duda el margen de maniobra de {PRESIDENTE}',
      lead: 'Desde el principal partido de la oposición advierten de que no darán un cheque en blanco al Gobierno.',
      body: 'El hemiciclo se ha convertido en un tablero de alta tensión desde el primer día. Las fuentes parlamentarias consultadas aseguran que cualquier tropiezo de {MINISTRO} o una nueva subida fiscal podría activar una ofensiva política en el Congreso y en el Senado.'
    }
  ],
  tv: [
    { channel: 'Canal 24h', show: 'La Noche Política', guest: 'Análisis de la estabilidad en el Congreso tras los primeros movimientos de {PRESIDENTE}.' },
    { channel: 'La Sexta Noticias', show: 'Debate Económico', guest: '¿Subirán los impuestos? Mesa redonda sobre la gestión de Hacienda.' }
  ],
  verifiedAccounts: [
    { name: 'Carlos Sánchez', handle: '@csanchez_pol', foto: '', frase_critica: 'Mucho ruido en {PARTIDO} esta semana.|{PRESIDENTE} va a tener que dar explicaciones urgentes.', frase_apoyo: 'Buena jugada política de {PRESIDENTE} en el momento justo.|Pocas dudas: {PARTIDO} ha sabido manejar la presión.' },
    { name: 'Economía al Día', handle: '@economia_esp', foto: '', frase_critica: 'Los mercados miran con recelo el déficit tras lo ocurrido en {CCAA}.|Si sigue así la prima de riesgo se dispara.', frase_apoyo: 'Calma relativa en la prima de riesgo tras el último movimiento del Gobierno.|Buen dato económico que da aire a Hacienda.' }
  ],
  tweets: [],
  calendar: [{ date: getFormattedDate('2026-12-22'), week: 1, text: 'Toma de posesión en el Palacio de La Moncloa.' }]
};

// --- 7. REPARTO DE PUNTOS EN PANTALLA DE INICIO ---
function updatePresPoints(changed) {
  const keys = ['carisma', 'economia', 'negociacion', 'firmeza'];
  const totalBase = 220;
  let sum = keys.reduce((acc, k) => acc + Number(document.getElementById('attr-' + k).value), 0);
  if (sum > totalBase) {
    const excess = sum - totalBase;
    const el = document.getElementById('attr-' + changed);
    el.value = Number(el.value) - excess;
    sum = totalBase;
  }
  keys.forEach(k => document.getElementById('val-' + k).textContent = document.getElementById('attr-' + k).value);
  document.getElementById('points-left').textContent = `Puntos restantes: ${totalBase - sum}`;
}

// --- 8. INICIALIZACIÓN Y CARGA DE LOS 11 CSV ---
async function initApp() {
  const [
    configRows, partiesRows, ccaaRows, eventsRows, leyesPgeRows,
    minRows, medRows, pmRows, rsRows, lawsRows, articlesRows
  ] = await Promise.all([
    tryLoadCSV('data/config.csv'),
    tryLoadCSV('data/partidos.csv'),
    tryLoadCSV('data/ccaa.csv'),
    tryLoadCSV('data/eventos.csv'),
    tryLoadCSV('data/leyes_pge.csv'),
    tryLoadCSV('data/ministros.csv'),
    tryLoadCSV('data/medios.csv'),
    tryLoadCSV('data/personas_medios.csv'),
    tryLoadCSV('data/redes_sociales.csv'),
    tryLoadCSV('data/leyes.csv'),
    tryLoadCSV('data/articulos.csv')
  ]);

  let loadedCount = 0;

  if (configRows) {
    loadedCount++;
    const f = configRows.find(r => r.Parametro === 'Fecha_Inicio');
    if (f?.Valor) { state.currentDate = f.Valor.trim(); state.calendar[0].date = getFormattedDate(state.currentDate); }
    const a = configRows.find(r => r.Parametro === 'Acciones_Por_Semana');
    if (a?.Valor) { state.maxActionsPerWeek = Number(a.Valor) || 3; state.actions = state.maxActionsPerWeek; }
  }
  if (partiesRows) {
    loadedCount++;
    state.parties = partiesRows.map(p => ({ id: p.id || p.abbr, name: p.name, abbr: p.abbr, color: p.color || '#0ea5e9', seats: Number(p.seats) || 0, ideo: Number(p.ideo) || 0 }));
  }
  if (ccaaRows) {
    loadedCount++;
    state.ccaa = ccaaRows.map(c => ({
      name: c.name, seats: Number(c.seats) || 0, pop: c.pop || '-', apoyo: Number(c.apoyo) || 35,
      tension: Number(c.tension) || 35, dominant: c.dominant || 'PP', flag: c.flag || '#0ea5e9',
      provs: (c.provs || '').split(';').filter(Boolean)
    }));
  }
  if (eventsRows) {
    loadedCount++;
    state.events = eventsRows.map(e => ({
      id: e.id, category: e.category || 'CRISIS URGENTE', title: e.title, desc: e.desc,
      options: [
        { label: e.optA_label, pop: Number(e.optA_pop) || 0, pib: Number(e.optA_pib) || 0, ten: Number(e.optA_ten) || 0 },
        { label: e.optB_label, pop: Number(e.optB_pop) || 0, pib: Number(e.optB_pib) || 0, ten: Number(e.optB_ten) || 0 }
      ]
    }));
  }
  if (leyesPgeRows) {
    loadedCount++;
    state.sliders = leyesPgeRows.map(l => ({ id: l.id, label: l.titulo, val: Number(l.val_actual) || 0, min: Number(l.val_min) || 0, max: Number(l.val_max) || 100, desc: l.explicacion || '' }));
  }
  if (minRows) {
    loadedCount++;
    state.ministers = minRows.filter(m => m.status === 'ACTIVO').map(m => ({
      name: m.name, role: m.role, competencia: Number(m.competencia) || 75, carisma: Number(m.popularity) || 55,
      loyalty: Number(m.loyalty) || 75, ambicion: Number(m.ambicion) || 50, experiencia: Number(m.experiencia) || 70,
      risk: Number(m.risk_corrupcion) || 10, status: 'Activo', foto: m.foto || ''
    }));
    state.candidates = minRows.filter(m => m.status === 'CANDIDATO').map(m => ({
      name: m.name, role: m.role, competencia: Number(m.competencia) || 75, carisma: Number(m.popularity) || 55,
      loyalty: Number(m.loyalty) || 75, ambicion: Number(m.ambicion) || 50, experiencia: Number(m.experiencia) || 70,
      risk: Number(m.risk_corrupcion) || 10, trait: m.trait || '', foto: m.foto || ''
    }));
  }
  if (medRows) {
    loadedCount++;
    state.medias = medRows.filter(m => m.type === 'TV' || m.type === 'RADIO').map(m => ({ id: m.id, name: m.name, type: m.type, ideo: Number(m.ideo) || 0, status: m.status || 'ACTIVO' }));
  }
  if (pmRows) {
    loadedCount++;
    state.mediaPeople = pmRows;
  }
  if (rsRows) {
    loadedCount++;
    state.verifiedAccounts = rsRows;
  }
  if (lawsRows) {
    loadedCount++;
    state.laws = lawsRows.map(l => ({
      id: l.id, titulo: l.titulo, categoria: l.categoria || 'General', desc: l.descripcion || '',
      pop: Number(l.pop) || 0, pib: Number(l.pib) || 0, paro: Number(l.paro) || 0,
      deuda: Number(l.deuda) || 0, ten: Number(l.tension) || 0, status: 'PENDIENTE'
    }));
  }
  if (articlesRows) {
    loadedCount++;
    state.articleTemplates = articlesRows.map(a => ({
      paper: a.paper, ideo: a.ideo, author: a.author, tema: a.tema || 'GENERAL',
      headline: a.headline, lead: a.lead, body: (a.body || '').replaceAll('||', '\n\n')
    }));
  }

  document.getElementById('loader-status').textContent = loadedCount > 0
    ? `Cargados ${loadedCount}/11 archivos CSV automáticamente desde /data/.`
    : 'Aún no hay CSV en /data/. Cargando datos realistas por defecto.';

  const list = document.getElementById('party-list');
  list.innerHTML = '';
  state.parties.slice(0, 6).forEach(p => {
    const el = document.createElement('div');
    el.className = 'party-opt';
    el.style.borderLeft = `4px solid ${p.color}`;
    el.innerHTML = `<strong>${p.name}</strong><small>${p.seats} escaños</small>`;
    el.onclick = () => startGame(p);
    list.appendChild(el);
  });

  document.getElementById('custom-ideo').oninput = e => document.getElementById('custom-ideo-val').textContent = e.target.value;
  document.getElementById('btn-create-party').onclick = () => {
    const name = document.getElementById('custom-name').value.trim() || 'Nuevo Partido';
    const abbr = (document.getElementById('custom-abbr').value.trim() || 'NP').toUpperCase();
    const color = document.getElementById('custom-color').value;
    const ideo = Number(document.getElementById('custom-ideo').value);
    const custom = { id: abbr, name, abbr, color, seats: 120, ideo };
    state.parties[0] = custom;
    startGame(custom);
  };
}

function startGame(party) {
  state.party = party;
  state.president = {
    name: document.getElementById('pres-name').value.trim() || 'Presidente del Gobierno',
    carisma: Number(document.getElementById('attr-carisma').value),
    economia: Number(document.getElementById('attr-economia').value),
    negociacion: Number(document.getElementById('attr-negociacion').value),
    firmeza: Number(document.getElementById('attr-firmeza').value),
    credibilidad: 50,
    resiliencia: 50,
    ue: 55
  };
  state.prev = { ...state.prev, ...state.president };

  document.documentElement.style.setProperty('--accent', party.color);
  document.getElementById('start-screen').classList.remove('active');
  document.getElementById('game-screen').classList.add('active');

  generateVerifiedTweet(true);
  generateCitizenTweet(`A ver qué tal lo hace ${state.president.name} al frente de ${state.party.abbr}.`);
  pushArticleFromCSV('GENERAL');
  renderAll();
  openEventModal(state.events[0]);
}

// --- 9. NAVEGACIÓN ---
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  };
});

// --- 10. EFECTOS SEMANALES DE TODOS LOS ATRIBUTOS ---
function applyWeeklyAttributeEffects(weeks) {
  const sanidad = state.ministers.find(m => m.role === 'Sanidad');
  const hacienda = state.ministers.find(m => m.role === 'Hacienda');

  if (sanidad) {
    const sanBonus = ((sanidad.competencia + (sanidad.carisma || 55)) / 2 - 60) / 40;
    state.pop = Math.max(0, Math.min(100, +(state.pop + sanBonus * weeks).toFixed(1)));
    state.tension = Math.max(0, Math.min(100, Math.round(state.tension - sanBonus * 1.5)));
  }

  const ueBonus = ((state.president.ue || 55) - 50) / 25;
  state.prima = Math.max(30, Math.round(state.prima - ueBonus * 2));
  state.deuda = Math.max(60, +(state.deuda - ueBonus * 0.1).toFixed(1));

  if (state.tension >= 65) {
    state.president.resiliencia = Math.max(0, (state.president.resiliencia || 50) - 2);
    if (state.president.resiliencia < 35) state.pop = Math.max(0, +(state.pop - 1.2).toFixed(1));
  } else {
    state.president.resiliencia = Math.min(100, (state.president.resiliencia || 50) + 1);
  }

  // Riesgo UCO -> Escándalo real en ventana emergente
  for (const m of state.ministers) {
    if (Math.random() * 100 < (m.risk || 0) * 0.18) {
      state.pendingEvent = {
        id: 'UCO_' + Date.now(),
        category: 'CORRUPCIÓN · UCO',
        title: `La UCO abre diligencias en el entorno de ${m.name}`,
        desc: `Se han filtrado contratos irregulares vinculados al ministerio de ${m.role}. La oposición exige dimisiones inmediatas.`,
        options: [
          { label: `Cesar a ${m.name} (+2 Apoyo, +3 Tensión interna)`, pop: 2, pib: 0, ten: 3 },
          { label: `Blindar a ${m.name} y negar acusaciones (-6 Apoyo, +10 Tensión)`, pop: -6, pib: 0, ten: 10 }
        ]
      };
      break;
    }
  }

  // Lealtad -> Riesgo de filtraciones a la prensa
  const disloyal = state.ministers.find(m => (m.loyalty || 75) < 65 && Math.random() < 0.35);
  if (disloyal) {
    state.president.credibilidad = Math.max(0, (state.president.credibilidad || 50) - 2);
    state.mediaArticles.unshift({
      paper: 'El Diario Nacional',
      ideo: 'Centro-Izquierda',
      author: 'Redacción',
      headline: `Malestar interno en ${disloyal.role}: filtraciones debilitan a ${state.president.name}`,
      lead: `Fuentes próximas a ${disloyal.name} cuestionan el rumbo del Consejo de Ministros.`,
      body: `La baja sintonía dentro del gabinete empieza a pasar factura. Tras las últimas decisiones de ${state.president.name}, han trascendido críticas internas que han erosionado la credibilidad del Ejecutivo.`
    });
  }

  if (hacienda && (hacienda.carisma || 50) > 65) {
    state.president.credibilidad = Math.min(100, (state.president.credibilidad || 50) + 1);
  }
}

// --- 11. TURNOS, ARTÍCULOS Y VENTANAS EMERGENTES ---
function pushArticleFromCSV(tema = 'GENERAL', extra = {}) {
  if (!state.articleTemplates || !state.articleTemplates.length) return;
  const pool = state.articleTemplates.filter(a => a.tema === tema);
  const source = pool.length ? pool : state.articleTemplates;
  const tpl = source[Math.floor(Math.random() * source.length)];

  state.mediaArticles.unshift({
    paper: tpl.paper,
    ideo: tpl.ideo,
    author: tpl.author,
    headline: fillTemplate(tpl.headline, extra),
    lead: fillTemplate(tpl.lead, extra),
    body: fillTemplate(tpl.body, extra)
  });
}

function nextTurn(weeks) {
  if (state.pendingEvent) {
    openEventModal(state.pendingEvent);
    return;
  }
  if (weeks > 1 && !confirm(`¿Avanzar ${weeks} semanas delegando decisiones rutinarias?`)) return;

  state.prev = {
    pop: state.pop, pib: state.pib, paro: state.paro, deuda: state.deuda, tension: state.tension, dinero: state.dinero,
    carisma: state.president.carisma, economia: state.president.economia, negociacion: state.president.negociacion,
    firmeza: state.president.firmeza, credibilidad: state.president.credibilidad, resiliencia: state.president.resiliencia, ue: state.president.ue
  };

  const hacienda = state.ministers.find(m => m.role === 'Hacienda');
  const econSkill = ((hacienda?.competencia || 70) + state.president.economia) / 2;
  const pibDelta = ((econSkill - 60) / 180 + (Math.random() - 0.5) * 0.15) * weeks;

  state.week += weeks;
  state.currentDate = advanceDateByDays(state.currentDate, weeks * 7);
  state.actions = state.maxActionsPerWeek;
  state.pib = +(state.pib + pibDelta).toFixed(2);
  state.paro = Math.max(4, +(state.paro - pibDelta * 0.4).toFixed(1));
  state.dinero = Math.round(state.dinero + pibDelta * 250);

  const interior = state.ministers.find(m => m.role === 'Interior');
  const tenDelta = (Math.random() - 0.42) * 5 - ((state.president.firmeza + (interior?.competencia || 70) - 120) / 30);
  state.tension = Math.max(0, Math.min(100, Math.round(state.tension + tenDelta)));

  state.calendar.unshift({
    date: getFormattedDate(state.currentDate),
    week: state.week,
    text: `Avance de +${weeks} sem. PIB: ${state.pib}%, Apoyo: ${state.pop}%, Tensión: ${state.tension}.`
  });

  applyWeeklyAttributeEffects(weeks);
  if (state.pendingEvent) {
    openEventModal(state.pendingEvent);
    renderAll();
    return;
  }

  const ev = state.events[Math.floor(Math.random() * state.events.length)];
  openEventModal(ev);
  renderAll();
}

function openEventModal(ev) {
  state.pendingEvent = ev;
  const extra = {
    ccaa: state.ccaa[Math.floor(Math.random() * state.ccaa.length)].name,
    ministro: state.ministers[Math.floor(Math.random() * state.ministers.length)].name
  };
  const title = fillTemplate(ev.title, extra);
  const desc = fillTemplate(ev.desc, extra);

  document.getElementById('modal-category').textContent = ev.category || 'CRISIS URGENTE';
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-meta').textContent = `${getFormattedDate(state.currentDate)} · Requiere decisión presidencial`;
  document.getElementById('modal-desc').textContent = desc;
  document.getElementById('modal-options').innerHTML = ev.options.map((o, i) =>
    `<button class="btn" onclick="resolveEvent(${i}, '${title.replace(/'/g, '')}', '${extra.ccaa}')">${fillTemplate(o.label, extra)}</button>`
  ).join('');

  document.getElementById('event-modal').classList.remove('hidden');
}

function resolveEvent(optIdx, resolvedTitle, ccaaName) {
  const ev = state.pendingEvent;
  const o = ev.options[optIdx];
  const carismaBonus = (state.president.carisma - 50) * 0.04;
  state.pop = Math.max(0, Math.min(100, +(state.pop + o.pop + carismaBonus).toFixed(1)));
  state.pib = +(state.pib + o.pib).toFixed(2);
  state.tension = Math.max(0, Math.min(100, state.tension + o.ten));

  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Decisión en "${resolvedTitle}": ${o.label}` });

  // Prioridad 1: usar personas_medios.csv con múltiples titulares separados por '|'
  if (state.mediaPeople && state.mediaPeople.length > 0) {
    const pm = state.mediaPeople[Math.floor(Math.random() * state.mediaPeople.length)];
    const media = state.medias.find(m => m.id === pm.media_id);
    const headline = pickFromPool(
      o.pop >= 0 ? pm.titular_afavor : pm.titular_encontra,
      { ccaa: ccaaName, evento: resolvedTitle }
    );
    state.mediaArticles.unshift({
      paper: media?.name || 'Prensa Nacional',
      ideo: (Number(pm.ideo) || 0) >= 0 ? 'Derecha' : 'Centro-Izquierda',
      author: pm.name,
      headline,
      lead: `${pm.name} analiza la respuesta de ${state.president.name} tras "${resolvedTitle}".`,
      body: `El Palacio de La Moncloa ha comunicado hoy la decisión: "${o.label}".\n\nEl apoyo al Gobierno queda en el ${state.pop}% y la tensión social marca ${state.tension}/100.`
    });
  } else {
    state.mediaArticles.unshift({
      paper: o.pop >= 0 ? 'El Diario Nacional' : 'La Razón Política',
      ideo: o.pop >= 0 ? 'Centro-Izquierda' : 'Derecha',
      author: o.pop >= 0 ? 'Carlos Sánchez' : 'Isabel Torres',
      headline: `${state.president.name} afronta "${resolvedTitle}"`,
      lead: `La decisión adoptada por ${state.party.abbr} ha generado un impacto inmediato en la opinión pública de ${ccaaName} y en el Congreso.`,
      body: `El Palacio de La Moncloa ha comunicado hoy la respuesta oficial ante la crisis en ${ccaaName}. Tras horas de reunión con su equipo, ${state.president.name} optó por la medida: "${o.label}".\n\nLos analistas señalan que el apoyo al Gobierno se sitúa ahora en el ${state.pop}% mientras la tensión social marca ${state.tension} puntos sobre 100.`
    });
  }

  // Además, si hay plantillas en articulos.csv, añadir un artículo completo de crisis
  pushArticleFromCSV('CRISIS', { ccaa: ccaaName, evento: resolvedTitle });

  generateVerifiedTweet(o.pop >= 0, { ccaa: ccaaName, evento: resolvedTitle });
  generateCitizenTweet(`Después de lo que ha hecho ${state.president.name} con "${resolvedTitle}", no sé ni qué pensar.`);

  state.pendingEvent = null;
  document.getElementById('event-modal').classList.add('hidden');
  renderAll();
}

function generateVerifiedTweet(positive = true, extra = {}) {
  if (!state.verifiedAccounts.length) return;
  const rs = state.verifiedAccounts[Math.floor(Math.random() * state.verifiedAccounts.length)];
  const rawPool = positive ? (rs.frase_apoyo || rs.frase_critica) : (rs.frase_critica || rs.frase_apoyo);
  state.tweets.unshift({
    name: rs.name,
    handle: rs.handle,
    foto: rs.foto || '',
    verified: true,
    text: pickFromPool(rawPool, extra),
    likes: Math.floor(Math.random() * 6000 + 800),
    replies: Math.floor(Math.random() * 700 + 50),
    rt: Math.floor(Math.random() * 1200 + 100),
    views: (Math.random() * 250 + 30).toFixed(0) + 'K'
  });
}

function generateCitizenTweet(text) {
  const names = ['Marta L.', 'Javi_98', 'Laura Gómez', 'PedroM', 'Ciudadano Hart@'];
  const pick = names[Math.floor(Math.random() * names.length)];
  state.tweets.unshift({
    name: pick, handle: '@' + pick.toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(Math.random() * 99),
    foto: '', verified: false, text,
    likes: Math.floor(Math.random() * 1200), replies: Math.floor(Math.random() * 140),
    rt: Math.floor(Math.random() * 300), views: (Math.random() * 40 + 2).toFixed(1) + 'K'
  });
}

// --- 12. RENDERIZADO GENERAL ---
function renderAll() {
  document.getElementById('party-badge').textContent = state.party.abbr;
  document.getElementById('top-party-name').textContent = state.party.name;
  document.getElementById('top-date').textContent = `${getFormattedDate(state.currentDate)} (Sem. ${state.week})`;
  document.getElementById('sidebar-pres-name').textContent = state.president.name;
  document.getElementById('sidebar-pres-stats').innerHTML = `
    <span>Carisma: <b>${state.president.carisma}</b> ${deltaTag(state.president.carisma, state.prev.carisma)}</span>
    <span>Economía: <b>${state.president.economia}</b> ${deltaTag(state.president.economia, state.prev.economia)}</span>
    <span>Negoc.: <b>${state.president.negociacion}</b> ${deltaTag(state.president.negociacion, state.prev.negociacion)}</span>
    <span>Firmeza: <b>${state.president.firmeza}</b> ${deltaTag(state.president.firmeza, state.prev.firmeza)}</span>
    <span>Credib.: <b>${state.president.credibilidad}</b> ${deltaTag(state.president.credibilidad, state.prev.credibilidad)}</span>
    <span>UE: <b>${state.president.ue}</b> ${deltaTag(state.president.ue, state.prev.ue)}</span>
  `;

  document.getElementById('kpi-pop').innerHTML = `${state.pop}% ${deltaTag(state.pop, state.prev.pop, '%')}`;
  document.getElementById('kpi-pib').innerHTML = `${state.pib >= 0 ? '+' : ''}${state.pib}% ${deltaTag(state.pib, state.prev.pib, '%')}`;
  document.getElementById('kpi-paro').innerHTML = `${state.paro}% ${deltaTag(state.paro, state.prev.paro, '%', true)}`;
  document.getElementById('kpi-deuda').innerHTML = `${state.deuda}% ${deltaTag(state.deuda, state.prev.deuda, '%', true)}`;
  document.getElementById('kpi-ten').innerHTML = `${state.tension} ${deltaTag(state.tension, state.prev.tension, '', true)}`;
  document.getElementById('kpi-act').textContent = `${state.actions}/${state.maxActionsPerWeek}`;

  renderHemiciclo();
  renderSummaryExplanations();
  renderPress();
  renderMails();
  renderSpainMap();
  renderEconomy();
  renderMinisters();
  renderLaws();
  renderTVAndX();
  renderCalendar();
}

function renderSummaryExplanations() {
  const hac = state.ministers.find(m => m.role === 'Hacienda');
  const int = state.ministers.find(m => m.role === 'Interior');
  document.getElementById('summary-explanations').innerHTML = `
    <div class="info-row"><b>Estabilidad económica:</b> Economía (${state.president.economia}) + Hacienda (${hac?.name}: ${hac?.competencia} comp.).</div>
    <div class="info-row"><b>Orden y crispación:</b> Tensión <b>${state.tension}/100</b>. Amortiguada por Firmeza (${state.president.firmeza}) e Interior (${int?.name}: ${int?.competencia} comp.).</div>
    <div class="info-row"><b>Resiliencia / UE:</b> Resiliencia <b>${state.president.resiliencia}/100</b> · Relación UE <b>${state.president.ue}/100</b> · Fondo de maniobra: <b>${state.dinero}M€</b> ${deltaTag(state.dinero, state.prev.dinero, 'M')}.</div>
  `;
}

function renderHemiciclo() {
  const svg = document.getElementById('hemiciclo');
  svg.innerHTML = '';
  const colors = [];
  state.parties.forEach(p => { for (let i = 0; i < p.seats; i++) colors.push(p.color); });
  let idx = 0;
  for (let row = 0; row < 8; row++) {
    const r = 65 + row * 19, count = 24 + row * 6;
    for (let i = 0; i < count && idx < colors.length; i++) {
      const a = Math.PI - (i / (count - 1)) * Math.PI;
      svg.insertAdjacentHTML('beforeend', `<circle cx="${(210 + r * Math.cos(a)).toFixed(1)}" cy="${(210 - r * Math.sin(a)).toFixed(1)}" r="4.2" fill="${colors[idx++]}" />`);
    }
  }
  document.getElementById('congress-legend').innerHTML = state.parties.map(p => `<span class="legend-item"><i class="dot" style="background:${p.color}"></i>${p.abbr} (${p.seats})</span>`).join('');
}

function renderPress() {
  document.getElementById('news-papers-list').innerHTML = state.mediaArticles.slice(0, 10).map((a, i) => `
    <div class="mini-card paper-front" onclick="openArticle(${i})">
      <strong>${fillTemplate(a.headline)}</strong>
      <small>${a.paper} · Por ${a.author}</small>
    </div>`).join('');
  if (state.mediaArticles.length) openArticle(0);
}
function openArticle(i) {
  const a = state.mediaArticles[i];
  const bodyHtml = fillTemplate(a.body).split('\n\n').map(p => `<p>${p}</p>`).join('');
  document.getElementById('article-full-view').innerHTML = `
    <span class="modal-badge">${a.paper} · ${a.ideo}</span>
    <h2>${fillTemplate(a.headline)}</h2>
    <p class="muted" style="margin-bottom:12px;">Firma: <b>${a.author}</b> · ${getFormattedDate(state.currentDate)}</p>
    <p class="article-lead">${fillTemplate(a.lead)}</p>
    <div class="article-body">${bodyHtml}</div>`;
}

function renderMails() {
  const unread = state.mails.filter(m => m.unread).length;
  document.getElementById('mail-count').textContent = unread;
  document.getElementById('mail-list').innerHTML = state.mails.map((m, i) =>
    `<div class="mini-card mail-item ${m.unread ? 'unread' : ''}" onclick="openMail(${i})"><strong>${m.subject}</strong><small>${m.from}</small></div>`).join('');
}
function openMail(i) {
  state.mails[i].unread = false;
  const m = state.mails[i];
  document.getElementById('mail-viewer').innerHTML = `
    <h3>${m.subject}</h3>
    <p class="muted" style="margin:6px 0 12px;">De: <b>${m.from}</b></p>
    <hr />
    <div style="font-size:14.5px;line-height:1.65;white-space:pre-line;">${fillTemplate(m.body)}</div>`;
  renderMails();
}

function setMapMode(mode) {
  state.mapMode = mode;
  ['party', 'apoyo', 'tension'].forEach(m => document.getElementById('mode-' + m).classList.toggle('primary', m === mode));
  renderSpainMap();
}
function getRegionColor(c) {
  if (state.mapMode === 'party') {
    const p = state.parties.find(x => x.id === c.dominant || x.abbr === c.dominant);
    return p ? p.color : '#64748b';
  }
  if (state.mapMode === 'apoyo') return c.apoyo >= 38 ? '#16a34a' : c.apoyo >= 32 ? '#eab308' : '#ef4444';
  return c.tension >= 48 ? '#ef4444' : c.tension >= 38 ? '#f59e0b' : '#22c55e';
}
function renderSpainMap() {
  const svg = document.getElementById('spain-map');
  svg.innerHTML = '';
  state.ccaa.forEach((c, i) => {
    const d = SPAIN_PATHS[c.name];
    if (!d) return;
    svg.insertAdjacentHTML('beforeend', `<path class="ccaa-shape" d="${d}" fill="${getRegionColor(c)}" onclick="selectCCAA(${i})"><title>${c.name} (${c.dominant})</title></path>`);
  });
}
function selectCCAA(i) {
  const c = state.ccaa[i];
  const p = state.parties.find(x => x.id === c.dominant || x.abbr === c.dominant);
  document.getElementById('ccaa-detail').innerHTML = `
    <div class="flag-bar" style="background:${c.flag};"></div>
    <h3>${c.name}</h3>
    <p class="muted" style="margin:6px 0;">Partido dominante: <b style="color:${p?.color || '#fff'}">${p?.name || c.dominant}</b></p>
    <div class="info-stack">
      <div class="info-row">Población: <b>${c.pop}</b> · Escaños Congreso: <b>${c.seats}</b></div>
      <div class="info-row">Apoyo al Gobierno: <b>${c.apoyo}%</b> · Tensión social: <b>${c.tension}/100</b></div>
    </div>
    <h4 style="margin-top:12px;">Provincias</h4>
    <div style="margin-top:6px;">${c.provs.map(pr => `<span class="prov-pill">${pr}</span>`).join('')}</div>`;
}

function renderEconomy() {
  const macros = [
    ['PIB Anual', `${state.pib >= 0 ? '+' : ''}${state.pib}%`, 'Crecimiento de la economía española.', deltaTag(state.pib, state.prev.pib, '%')],
    ['Tasa de Paro', `${state.paro}%`, 'Baja cuando sube el PIB y la inversión.', deltaTag(state.paro, state.prev.paro, '%', true)],
    ['Inflación (IPC)', `${state.inf}%`, 'Subida de precios; empeora con el IVA alto.', ''],
    ['Deuda / PIB', `${state.deuda}%`, 'Total adeudado. Bruselas vigila este dato.', deltaTag(state.deuda, state.prev.deuda, '%', true)],
    ['Déficit Público', `${state.deficit}%`, 'Diferencia entre ingresos y gastos anuales.', ''],
    ['Prima de Riesgo', `${state.prima} pb`, 'Confianza de los mercados en la deuda.', '']
  ];
  document.getElementById('macro-grid').innerHTML = macros.map(m => `<div class="macro-box"><span>${m[0]}</span><b>${m[1]}</b> ${m[3]}<small>${m[2]}</small></div>`).join('');
  document.getElementById('sliders-container').innerHTML = state.sliders.map((s, i) => `
    <div class="slider-box">
      <header><strong>${s.label}</strong><span>${s.val}</span></header>
      <input type="range" min="${s.min}" max="${s.max}" step="0.5" value="${s.val}" onchange="updateSlider(${i}, this.value)" />
      <p>${s.desc}</p>
    </div>`).join('');
}
function updateSlider(i, val) {
  if (state.actions <= 0) return alert('Sin acciones semanales. Avanza el turno.');
  state.sliders[i].val = Number(val);
  state.actions--;
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `PGE modificado: ${state.sliders[i].label} → ${val}` });
  renderAll();
}
function createNewTax() {
  if (state.actions <= 0) return alert('Sin acciones semanales.');
  const name = document.getElementById('new-tax-name').value.trim();
  const rate = Number(document.getElementById('new-tax-rate').value) || 1;
  if (!name) return alert('Escribe un nombre para el impuesto.');
  state.sliders.push({ id: 'tax' + Date.now(), label: name, val: rate, min: 0, max: 50, desc: 'Nuevo impuesto creado por decreto.' });
  state.actions--;
  state.pop = Math.max(0, +(state.pop - 1.5).toFixed(1));
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Nuevo impuesto aprobado: ${name} (${rate})` });
  document.getElementById('new-tax-name').value = '';
  renderAll();
}

function renderMinisters() {
  const bar = (lbl, val) => `<div class="stat-bar-wrap">${lbl}: <b>${val}</b><div class="stat-bar"><div style="width:${val}%"></div></div></div>`;
  document.getElementById('ministers-grid').innerHTML = state.ministers.map(m => `
    <div class="mini-card">
      <strong>${m.name}</strong><small>${m.role} · ${m.status}</small>
      ${bar('Competencia', m.competencia)}
      ${bar('Carisma', m.carisma)}
      ${bar('Lealtad', m.loyalty)}
      ${bar('Ambición', m.ambicion || 50)}
      ${bar('Experiencia', m.experiencia || 70)}
      ${bar('Riesgo UCO', m.risk)}
    </div>`).join('');
  document.getElementById('candidates-grid').innerHTML = state.candidates.map((c, i) => `
    <div class="mini-card">
      <strong>${c.name}</strong><small>Candidato a ${c.role} · ${c.trait}</small>
      ${bar('Competencia', c.competencia)}
      ${bar('Carisma', c.carisma)}
      ${bar('Lealtad', c.loyalty)}
      ${bar('Riesgo UCO', c.risk)}
      <button class="btn small primary" style="margin-top:8px;width:100%;" onclick="swapMinister(${i})">Nombrar ministro (-1 acc)</button>
    </div>`).join('');
}
function swapMinister(idx) {
  if (state.actions <= 0) return alert('Sin acciones semanales.');
  const cand = state.candidates[idx];
  const mIdx = state.ministers.findIndex(m => m.role === cand.role);
  if (mIdx >= 0) {
    state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Crisis de gobierno: ${cand.name} sustituye a ${state.ministers[mIdx].name} en ${cand.role}.` });
    state.ministers[mIdx] = { ...cand, status: 'Recién nombrado' };
    state.actions--;
  }
  renderAll();
}

function renderLaws() {
  const box = document.getElementById('laws-grid');
  if (!box) return;
  box.innerHTML = state.laws.map((l, i) => `
    <div class="mini-card law-card">
      <div>
        <span class="modal-badge">${l.categoria}</span>
        <h4>${l.titulo}</h4>
        <p class="muted" style="margin:6px 0;">${l.desc}</p>
        <p class="help-text">
          <b>Consecuencias si se aprueba:</b><br/>
          Apoyo: ${l.pop >= 0 ? '+' : ''}${l.pop}% · PIB: ${l.pib >= 0 ? '+' : ''}${l.pib}% · Paro: ${l.paro >= 0 ? '+' : ''}${l.paro}% · Deuda: ${l.deuda >= 0 ? '+' : ''}${l.deuda}% · Tensión: ${l.ten}
        </p>
      </div>
      <div style="margin-top:10px;">
        ${l.status === 'PENDIENTE'
          ? `<button class="btn primary small" style="width:100%;" onclick="voteLaw(${i})">Someter a votación en el Congreso (-1 acc)</button>`
          : `<span class="delta ${l.status === 'APROBADA' ? 'up' : 'down'}">${l.status}</span>`
        }
      </div>
    </div>
  `).join('');
}

function voteLaw(idx) {
  if (state.actions <= 0) return alert('Sin acciones semanales. Avanza el turno.');
  const law = state.laws[idx];
  state.actions--;

  const baseSeats = state.party?.seats || 121;
  const negBonus = Math.round((state.president.negociacion + state.president.credibilidad) * 0.65);
  const randomSwing = Math.floor(Math.random() * 25) - 10;
  const votosSi = Math.min(350, Math.max(0, baseSeats + negBonus + randomSwing));
  const approved = votosSi >= 176;

  if (approved) {
    law.status = 'APROBADA';
    state.pop = +(state.pop + law.pop).toFixed(1);
    state.pib = +(state.pib + law.pib).toFixed(2);
    state.paro = +(state.paro + law.paro).toFixed(1);
    state.deuda = +(state.deuda + law.deuda).toFixed(1);
    state.tension = Math.max(0, Math.min(100, state.tension + law.ten));
    state.president.credibilidad = Math.min(100, state.president.credibilidad + 3);
  } else {
    law.status = 'RECHAZADA';
    state.pop = Math.max(0, +(state.pop - 1.5).toFixed(1));
    state.tension = Math.min(100, state.tension + 4);
    state.president.credibilidad = Math.max(0, state.president.credibilidad - 4);
  }

  state.calendar.unshift({
    date: getFormattedDate(state.currentDate),
    week: state.week,
    text: `Votación de "${law.titulo}": ${law.status} (${votosSi} Sí / ${350 - votosSi} No).`
  });

  alert(`${law.status}: ${votosSi} votos a favor y ${350 - votosSi} en contra.`);
  renderAll();
}

function renderTVAndX() {
  document.getElementById('tv-shows-list').innerHTML = state.medias.map((m, i) => `
    <div class="mini-card">
      <strong>${m.name}</strong> (${m.type})
      <small>Estado: ${m.status === 'CENSURADO' ? 'CENSURADO' : 'En emisión'}</small>
      <button class="btn small ${m.status === 'CENSURADO' ? '' : 'danger'}" style="margin-top:6px;" onclick="toggleCensor(${i})">
        ${m.status === 'CENSURADO' ? 'Levantar censura' : 'Censurar cadena'}
      </button>
    </div>`).join('') + state.tv.map(t => `<div class="mini-card"><strong>${t.channel} · ${t.show}</strong><p style="margin-top:4px;">${fillTemplate(t.guest)}</p></div>`).join('');

  document.getElementById('social-feed').innerHTML = state.tweets.slice(0, 15).map(t => {
    const avatar = t.foto
      ? `<img class="x-avatar" src="${t.foto}" alt="${t.name}" onerror="this.outerHTML='<div class=x-avatar>${t.name.slice(0,2).toUpperCase()}</div>'" />`
      : `<div class="x-avatar">${t.name.slice(0, 2).toUpperCase()}</div>`;
    return `
    <div class="x-post">
      <div class="x-head">
        ${avatar}
        <div>
          <div class="x-name">${t.name} ${t.verified ? '<span class="x-verified" title="Cuenta verificada">✔</span>' : ''}</div>
          <div class="x-handle">${t.handle}</div>
        </div>
      </div>
      <div class="x-body">${t.text}</div>
      <div class="x-stats"><span>💬 ${t.replies}</span><span>🔁 ${t.rt}</span><span>❤️ ${t.likes}</span><span>👁 ${t.views}</span></div>
    </div>`;
  }).join('');
}

function toggleCensor(i) {
  const m = state.medias[i];
  m.status = m.status === 'CENSURADO' ? 'ACTIVO' : 'CENSURADO';
  state.tension += m.status === 'CENSURADO' ? 10 : -4;
  state.pop = Math.max(0, +(state.pop + (m.status === 'CENSURADO' ? -3 : 1)).toFixed(1));
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `${m.status === 'CENSURADO' ? 'Censura aplicada' : 'Censura retirada'} sobre ${m.name}.` });
  renderAll();
}

function renderCalendar() {
  document.getElementById('calendar-log').innerHTML = state.calendar.map(c => `<div class="timeline-item"><strong>${c.date || 'Semana ' + c.week}:</strong> ${c.text}</div>`).join('');
}

function saveGame() { localStorage.setItem('moncloa_save', JSON.stringify(state)); alert('Partida guardada.'); }
function resetGame() { localStorage.removeItem('moncloa_save'); location.reload(); }

initApp();
