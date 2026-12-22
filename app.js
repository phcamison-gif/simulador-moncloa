// =========================================================
// LA MONCLOA SIMULATOR — app.js (Refactorizado con mejoras)
// =========================================================

const clamp = (v, min = 0, max = 100) => Math.max(min, Math.min(max, v));

// --- 1. PARSER CSV SEGURO (soporta comas dentro de comillas "...") ---
function parseCSVLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

async function tryLoadCSV(path) {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    const text = await res.text();
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return null;
    const headers = parseCSVLine(lines[0]);
    return lines.slice(1).map(line => {
      const cols = parseCSVLine(line);
      const obj = {};
      headers.forEach((h, i) => obj[h] = cols[i] ?? '');
      return obj;
    });
  } catch {
    return null;
  }
}

// --- 2. UTILIDADES DE FECHA Y PLANTILLAS ---
function getFormattedDate(isoDate) {
  const d = new Date(isoDate + 'T12:00:00');
  return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function advanceDateByDays(isoDate, days) {
  const d = new Date(isoDate + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function fillTemplate(text, extra = {}) {
  if (!text) return '';
  const randomCCAA = state.ccaa[Math.floor(Math.random() * state.ccaa.length)]?.name || 'España';
  const randomMin = state.ministers[Math.floor(Math.random() * state.ministers.length)]?.name || 'el ministro';
  return String(text)
    .replaceAll('{PRESIDENTE}', state.president.name || 'el Presidente')
    .replaceAll('{PARTIDO}', state.party?.abbr || 'el Gobierno')
    .replaceAll('{PARTIDO_NOMBRE}', state.party?.name || 'el Gobierno')
    .replaceAll('{CCAA}', extra.ccaa || randomCCAA)
    .replaceAll('{MINISTRO}', extra.ministro || randomMin)
    .replaceAll('{EVENTO}', extra.evento || 'la situación actual');
}

function pickFromPool(rawText, extra = {}) {
  const options = String(rawText || '').split('|').map(t => t.trim()).filter(Boolean);
  const chosen = options[Math.floor(Math.random() * options.length)] || '';
  return fillTemplate(chosen, extra);
}

function deltaTag(current, previous, suffix = '', invertGood = false) {
  const diff = +(current - previous).toFixed(2);
  if (diff === 0 || isNaN(diff)) return '';
  const isPositive = diff > 0;
  const good = invertGood ? !isPositive : isPositive;
  return `<span class="delta ${good ? 'up' : 'down'}">${isPositive ? '▲' : '▼'} ${isPositive ? '+' : ''}${diff}${suffix}</span>`;
}

// --- 3. DATOS POR DEFECTO ---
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
    desc: 'Un fallo en la red de alta tensión deja sin luz a cientos de miles de ciudadanos. Los hospitales operan con generadores y la oposición exige la comparecencia de {PRESIDENTE}.',
    options: [
      { label: 'Intervenir temporalmente la red eléctrica (+4 Apoyo, -0.3% PIB, -6 Tensión)', fx: { pop: 4, pib: -0.3, tension: -6, dinero: -400 } },
      { label: 'Abrir investigación y sancionar a las eléctricas (+2 Apoyo, +0.1% PIB, +3 Tensión)', fx: { pop: 2, pib: 0.1, tension: 3 } },
      { label: 'Rescatar la red con fondos públicos (-2 Apoyo, -0.4% PIB, -4 Tensión)', fx: { pop: -2, pib: -0.4, tension: -4, dinero: -900 } }
    ]
  },
  {
    id: 'EV2', category: 'CORRUPCIÓN · UCO',
    title: 'La UCO investiga contratos en el ministerio de {MINISTRO}',
    desc: 'Un juzgado de instrucción abre diligencias por presuntas mordidas en contratos públicos. La prensa prepara portadas explosivas contra {PARTIDO}.',
    options: [
      { label: 'Cesar de inmediato a {MINISTRO} (+2 Apoyo, +3 Tensión interna)', fx: { pop: 2, tension: 3, cesarMinistro: true, credibilidad: 4 } },
      { label: 'Cerrar filas y defender su inocencia (-6 Apoyo, +12 Tensión)', fx: { pop: -6, tension: 12, credibilidad: -6, later: { in: 4, id: 'AUDIO_UCO' } } },
      { label: 'Anunciar comisión de investigación (+1 Apoyo, +6 Tensión)', fx: { pop: 1, tension: 6 } }
    ]
  },
  {
    id: 'EV3', category: 'HUELGA · ECONOMÍA',
    title: 'Huelga de transportistas bloquea accesos en {CCAA}',
    desc: 'Las asociaciones del transporte exigen rebajas fiscales al combustible. Hay riesgo de desabastecimiento.',
    options: [
      { label: 'Bonificar 20 cts/litro (+3 Apoyo, -0.2% PIB, -10 Tensión)', fx: { pop: 3, pib: -0.2, tension: -10, deficit: -0.3, dinero: -600, later: { in: 8, id: 'AVISO_BRUSELAS' } } },
      { label: 'Mantener firmeza y negociar mínimos (-4 Apoyo, +8 Tensión)', fx: { pop: -4, pib: 0.1, tension: 8, firmeza: 3, later: { in: 2, id: 'DESABASTECIMIENTO' } } }
    ]
  }
];

const FOLLOWUP_EVENTS = {
  AUDIO_UCO: {
    id: 'AUDIO_UCO', category: 'FILTRACIÓN · URGENTE',
    title: 'Se filtra un audio comprometedor del entorno ministerial',
    desc: 'Las consecuencias de haber blindado al ministro investigado estallan ahora: un diario publica grabaciones comprometedoras.',
    options: [
      { label: 'Pedir perdón y asumir el desgaste (-5 Apoyo, +8 Tensión)', fx: { pop: -5, tension: 8, credibilidad: -8 } },
      { label: 'Lanzar un paquete social de choque (-800M€, -2 Apoyo)', fx: { pop: -2, tension: 3, dinero: -800, deficit: -0.2 } }
    ]
  },
  AVISO_BRUSELAS: {
    id: 'AVISO_BRUSELAS', category: 'UNIÓN EUROPEA',
    title: 'Bruselas advierte por el déficit tras la bonificación',
    desc: 'La Comisión Europea envía una carta formal alertando de que la bonificación al combustible ha desviado el déficit.',
    options: [
      { label: 'Aceptar ajuste fiscal (-2 Apoyo, +0.3% Déficit, +5 UE)', fx: { pop: -2, deficit: 0.3, ue: 5, prima: -6 } },
      { label: 'Plantarse ante Bruselas (+2 Apoyo, -10 UE, +12 Prima)', fx: { pop: 2, ue: -10, prima: 12, tension: 4 } }
    ]
  },
  DESABASTECIMIENTO: {
    id: 'DESABASTECIMIENTO', category: 'CRISIS · LOGÍSTICA',
    title: 'Supermercados con estantes vacíos por la huelga',
    desc: 'La firmeza con los transportistas ha derivado en falta de suministros en varias provincias.',
    options: [
      { label: 'Desplegar escoltas de la Guardia Civil (-3 Apoyo, -5 Tensión)', fx: { pop: -3, tension: -5, firmeza: 2 } },
      { label: 'Ceder e introducir ayudas urgentes (+2 Apoyo, -500M€)', fx: { pop: 2, tension: -8, dinero: -500 } }
    ]
  },
  SANCION_UE_CENSURA: {
    id: 'SANCION_UE_CENSURA', category: 'LIBERTAD DE PRENSA · UE',
    title: 'Sanción europea por la censura a medios',
    desc: 'El Parlamento Europeo condena el cierre de emisiones y el país pierde credibilidad internacional.',
    options: [
      { label: 'Rectificar de inmediato (+3 UE, -4 Tensión)', fx: { ue: 3, tension: -4, credibilidad: 2 } },
      { label: 'Ignorar la resolución (-8 UE, -4 Apoyo, +8 Tensión)', fx: { ue: -8, pop: -4, tension: 8 } }
    ]
  }
};

const DEFAULT_LAWS = [
  { id: 'L1', titulo: 'Ley de Vivienda y Tope al Alquiler', categoria: 'Social', ideo: -55, desc: 'Regula el alquiler en zonas tensionadas y promueve vivienda pública.', fx: { pop: 3.5, pib: -0.2, paro: 0.1, deuda: 0.4, tension: -6 }, status: 'PENDIENTE' },
  { id: 'L2', titulo: 'Reforma Fiscal de Grandes Fortunas', categoria: 'Fiscal', ideo: -65, desc: 'Gravamen adicional a patrimonios superiores a 3 millones de euros.', fx: { pop: 2.0, pib: -0.3, paro: 0.1, deuda: -0.9, tension: -3 }, status: 'PENDIENTE' },
  { id: 'L3', titulo: 'Ley de Incentivos Industriales y Pymes', categoria: 'Economía', ideo: 45, desc: 'Reduce trabas burocráticas y cotizaciones para nuevas empresas.', fx: { pop: 1.5, pib: 0.5, paro: -0.4, deuda: 0.3, tension: -2 }, status: 'PENDIENTE' },
  { id: 'L4', titulo: 'Reforma Judicial y Endurecimiento UCO', categoria: 'Justicia', ideo: 10, desc: 'Endurece las penas por corrupción y blinda la investigación judicial.', fx: { pop: 4.0, tension: -8, credibilidad: 6 }, status: 'PENDIENTE' }
];

// --- 4. ESTADO GLOBAL ---
const BASE_SLIDERS = [
  { id: 'IRPF', label: 'IRPF (Renta)', val: 22, init: 22, min: 10, max: 45, desc: 'Impuesto sobre el salario. Subirlo mejora déficit y baja inflación, pero resta apoyo y PIB.' },
  { id: 'IVA', label: 'IVA general', val: 21, init: 21, min: 15, max: 25, desc: 'Impuesto al consumo. Recauda rápido, pero dispara la inflación y baja apoyo.' },
  { id: 'SOC', label: 'Imp. Sociedades', val: 25, init: 25, min: 10, max: 35, desc: 'Impuesto a beneficios empresariales. Mejora déficit, pero frena empleo.' },
  { id: 'SAN', label: 'Gasto en Sanidad', val: 68, init: 68, min: 40, max: 100, desc: 'Mejora apoyo y baja tensión, pero empeora el déficit.' },
  { id: 'DEF', label: 'Defensa (% PIB)', val: 1.5, init: 1.5, min: 0.8, max: 3.5, desc: 'Empeora déficit, pero mejora relación con la UE y PIB.' }
];

let state = {
  week: 1,
  currentDate: '2026-12-22',
  maxActionsPerWeek: 3,
  mapMode: 'party',
  pendingEvent: null,
  flags: {},
  queue: [],
  relaciones: {},
  president: { name: 'Alejandro Navarro', carisma: 50, economia: 50, negociacion: 50, firmeza: 50, credibilidad: 50, resiliencia: 50, ue: 55 },
  party: null,
  parties: structuredClone(DEFAULT_PARTIES),
  ccaa: structuredClone(DEFAULT_CCAA),
  events: structuredClone(DEFAULT_EVENTS),
  laws: structuredClone(DEFAULT_LAWS),
  pop: 34, pib: 1.8, paro: 11.4, inf: 2.6, deuda: 107.2, deficit: -3.1, prima: 78, tension: 38, dinero: 10000, actions: 3,
  prev: { pop: 34, pib: 1.8, paro: 11.4, deuda: 107.2, tension: 38, dinero: 10000, carisma: 50, economia: 50, negociacion: 50, firmeza: 50, credibilidad: 50, resiliencia: 50, ue: 55 },
  sliders: structuredClone(BASE_SLIDERS),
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
    { id: 1, from: 'Comisión Europea (Bruselas)', subject: 'Aviso formal sobre la senda de déficit', body: 'Estimado Presidente:\n\nDesde la Dirección General de Asuntos Económicos de la Comisión Europea le recordamos que el déficit público de España debe mantenerse bajo control.\n\nUn saludo cordial,\nComisión Europea.', unread: true },
    { id: 2, from: 'Gabinete de La Moncloa', subject: 'Bienvenida y prioridades de la legislatura', body: 'Sr. Presidente:\n\nTodos los indicadores, leyes, presupuestos y comunidades autónomas están ya conectados. Cada decisión deja huella y puede desencadenar consecuencias semanas después.\n\n¡Mucho éxito!', unread: true }
  ],
  medias: [
    { id: 'MED1', name: 'Canal 24h', type: 'TV', ideo: 0, status: 'ACTIVO' },
    { id: 'MED2', name: 'La Sexta Noticias', type: 'TV', ideo: -30, status: 'ACTIVO' },
    { id: 'MED3', name: 'Antena Política', type: 'TV', ideo: 35, status: 'ACTIVO' }
  ],
  mediaPeople: [],
  articleTemplates: [],
  mediaArticles: [
    { paper: 'El Diario Nacional', ideo: 'Centro-Izquierda', author: 'Carlos Sánchez', headline: 'La nueva etapa en La Moncloa arranca con los Presupuestos como primer examen', lead: '{PRESIDENTE} asume el reto de mantener la estabilidad parlamentaria.', body: 'El Palacio de La Moncloa inicia una legislatura marcada por la fragmentación del Congreso. Cada voto requerirá negociación partido a partido.' }
  ],
  tv: [
    { channel: 'Canal 24h', show: 'La Noche Política', guest: 'Análisis de la estabilidad en el Congreso tras los primeros movimientos de {PRESIDENTE}.' }
  ],
  verifiedAccounts: [
    { name: 'Carlos Sánchez', handle: '@csanchez_pol', foto: '', frase_critica: 'Mucho ruido en {PARTIDO} esta semana.|{PRESIDENTE} va a tener que dar explicaciones urgentes.', frase_apoyo: 'Buena jugada política de {PRESIDENTE} en el momento justo.' },
    { name: 'Economía al Día', handle: '@economia_esp', foto: '', frase_critica: 'Los mercados miran con recelo el déficit tras lo ocurrido en {CCAA}.', frase_apoyo: 'Calma relativa en la prima de riesgo tras la última decisión.' }
  ],
  tweets: [],
  calendar: [{ date: getFormattedDate('2026-12-22'), week: 1, text: 'Toma de posesión en el Palacio de La Moncloa.' }]
};

// --- 5. MOTOR ÚNICO DE EFECTOS ---
function syncNationalPopFromCCAA() {
  const totalSeats = state.ccaa.reduce((acc, c) => acc + c.seats, 0) || 350;
  const weighted = state.ccaa.reduce((acc, c) => acc + (c.apoyo * c.seats), 0) / totalSeats;
  state.pop = +weighted.toFixed(1);
}

function applyEffects(fx = {}, targetCCAA = null, ministroRef = null) {
  if (fx.pop) {
    // Impacto real por CCAA (más fuerte en la comunidad afectada)
    state.ccaa.forEach(c => {
      const factor = targetCCAA && c.name === targetCCAA ? 1.8 : 0.85;
      c.apoyo = clamp(+(c.apoyo + fx.pop * factor).toFixed(1), 2, 85);
    });
    syncNationalPopFromCCAA();
  }
  if (fx.tension) {
    state.tension = clamp(Math.round(state.tension + fx.tension), 0, 100);
    state.ccaa.forEach(c => {
      const factor = targetCCAA && c.name === targetCCAA ? 1.6 : 0.6;
      c.tension = clamp(Math.round(c.tension + fx.tension * factor), 0, 100);
    });
  }
  for (const k of ['pib', 'paro', 'deuda', 'deficit', 'inf']) {
    if (fx[k]) state[k] = +(state[k] + fx[k]).toFixed(2);
  }
  if (fx.prima) state.prima = Math.max(20, Math.round(state.prima + fx.prima));
  if (fx.dinero) state.dinero = Math.round(state.dinero + fx.dinero);

  // Atributos presidenciales dinámicos
  for (const k of ['carisma', 'economia', 'negociacion', 'firmeza', 'credibilidad', 'resiliencia', 'ue']) {
    if (fx[k]) state.president[k] = clamp(state.president[k] + fx[k], 0, 100);
  }

  // Cese real de ministro
  if (fx.cesarMinistro && ministroRef) {
    state.ministers = state.ministers.filter(m => m.name !== ministroRef);
    state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Cese oficial: ${ministroRef} abandona el Consejo de Ministros.` });
  }
  if (fx.flag) state.flags[fx.flag] = state.week;
  if (fx.later) state.queue.push({ week: state.week + fx.later.in, id: fx.later.id });
}

// --- 6. GUARDAR Y CARGAR PARTIDA ---
function saveGame() {
  localStorage.setItem('moncloa_save', JSON.stringify(state));
  alert('Partida guardada correctamente.');
}

function loadGame() {
  const raw = localStorage.getItem('moncloa_save');
  if (!raw) return false;
  try {
    const saved = JSON.parse(raw);
    if (!saved?.party) return false;
    state = saved;
    document.documentElement.style.setProperty('--accent', state.party.color);
    document.getElementById('start-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    renderAll();
    if (state.pendingEvent) openEventModal(state.pendingEvent);
    return true;
  } catch {
    return false;
  }
}

function resetGame() {
  localStorage.removeItem('moncloa_save');
  location.reload();
}

// --- 7. REPARTO DE PUNTOS EN PANTALLA INICIAL ---
function updatePresPoints(changed) {
  const keys = ['carisma', 'economia', 'negociacion', 'firmeza'];
  const totalBase = 220;
  let sum = keys.reduce((acc, k) => acc + Number(document.getElementById('attr-' + k).value), 0);
  if (sum > totalBase) {
    const el = document.getElementById('attr-' + changed);
    el.value = Number(el.value) - (sum - totalBase);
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
        { label: e.optA_label, fx: { pop: Number(e.optA_pop) || 0, pib: Number(e.optA_pib) || 0, tension: Number(e.optA_ten) || 0 } },
        { label: e.optB_label, fx: { pop: Number(e.optB_pop) || 0, pib: Number(e.optB_pib) || 0, tension: Number(e.optB_ten) || 0 } }
      ]
    }));
  }
  if (leyesPgeRows) {
    loadedCount++;
    state.sliders = leyesPgeRows.map(l => ({
      id: l.id, label: l.titulo, val: Number(l.val_actual) || 0, init: Number(l.val_actual) || 0,
      min: Number(l.val_min) || 0, max: Number(l.val_max) || 100, desc: l.explicacion || ''
    }));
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
  if (medRows) { loadedCount++; state.medias = medRows.filter(m => m.type === 'TV' || m.type === 'RADIO').map(m => ({ id: m.id, name: m.name, type: m.type, ideo: Number(m.ideo) || 0, status: m.status || 'ACTIVO' })); }
  if (pmRows) { loadedCount++; state.mediaPeople = pmRows; }
  if (rsRows) { loadedCount++; state.verifiedAccounts = rsRows; }
  if (lawsRows) {
    loadedCount++;
    state.laws = lawsRows.map(l => ({
      id: l.id, titulo: l.titulo, categoria: l.categoria || 'General', ideo: Number(l.ideo) || 0, desc: l.descripcion || '',
      fx: { pop: Number(l.pop) || 0, pib: Number(l.pib) || 0, paro: Number(l.paro) || 0, deuda: Number(l.deuda) || 0, tension: Number(l.tension) || 0 },
      status: 'PENDIENTE'
    }));
  }
  if (articlesRows) {
    loadedCount++;
    state.articleTemplates = articlesRows.map(a => ({
      paper: a.paper, ideo: a.ideo, author: a.author, tema: a.tema || 'GENERAL',
      headline: a.headline, lead: a.lead, body: (a.body || '').replaceAll('||', '\n\n')
    }));
  }

  const loaderEl = document.getElementById('loader-status');
  if (loaderEl) {
    loaderEl.textContent = loadedCount > 0
      ? `Cargados ${loadedCount}/11 archivos CSV desde /data/.`
      : 'Sin CSV en /data/. Cargando datos realistas por defecto.';
  }

  // Botón para continuar partida guardada si existe
  if (localStorage.getItem('moncloa_save') && loaderEl) {
    loaderEl.insertAdjacentHTML('beforeend', ` <button class="btn small primary" style="margin-left:8px;" onclick="loadGame()">Continuar partida guardada</button>`);
  }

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
    const customSeats = 110;
    const custom = { id: abbr, name, abbr, color, seats: customSeats, ideo };

    // Redistribuir escaños proporcionalmente para que el Congreso siga sumando 350
    const oldTotal = state.parties.reduce((acc, p) => acc + p.seats, 0) || 350;
    const targetRest = 350 - customSeats;
    state.parties.forEach(p => p.seats = Math.max(1, Math.round((p.seats / oldTotal) * targetRest)));
    state.parties.unshift(custom);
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
    credibilidad: 50, resiliencia: 50, ue: 55
  };
  state.prev = { ...state.prev, ...state.president };
  syncNationalPopFromCCAA();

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

// --- 10. SIMULACIÓN ECONÓMICA Y DE ATRIBUTOS (POR SEMANA) ---
function simulateOneWeek() {
  state.week += 1;
  state.currentDate = advanceDateByDays(state.currentDate, 7);

  // Efecto de los sliders respecto a su valor inicial
  const dVal = id => {
    const s = state.sliders.find(x => x.id === id);
    return s ? s.val - s.init : 0;
  };
  const dIRPF = dVal('IRPF'), dIVA = dVal('IVA'), dSOC = dVal('SOC'), dSAN = dVal('SAN'), dDEF = dVal('DEF');

  const deficitDelta = dIRPF * 0.03 + dIVA * 0.05 + dSOC * 0.02 - dSAN * 0.015 - dDEF * 0.15;
  const pibDeltaFromTax = -dIRPF * 0.01 - dIVA * 0.02 - dSOC * 0.015 + dDEF * 0.03;
  const infDelta = -dIRPF * 0.01 + dIVA * 0.06;

  // Hacienda + Economía del presidente
  const hacienda = state.ministers.find(m => m.role === 'Hacienda');
  const econSkill = ((hacienda?.competencia || 70) + state.president.economia) / 2;
  const pibDelta = (econSkill - 60) / 220 + pibDeltaFromTax + (Math.random() - 0.5) * 0.08;

  state.pib = +(state.pib + pibDelta).toFixed(2);
  state.paro = clamp(+(state.paro - pibDelta * 0.35 + dSOC * 0.02).toFixed(1), 4, 30);
  state.inf = clamp(+(state.inf + infDelta).toFixed(2), -1, 15);
  state.deficit = +(state.deficit + deficitDelta).toFixed(2);
  state.dinero = Math.round(state.dinero + (pibDelta * 180) + (deficitDelta * 250));

  // Prima de riesgo, deuda y UE (sin redondeo que anule el bono)
  const ueBonus = (state.president.ue - 50) / 20;
  const primaShift = (state.deficit < -3.5 ? 2.5 : -0.6) - ueBonus * 0.5;
  state.prima = Math.max(25, Math.round(state.prima + primaShift));
  state.deuda = Math.max(50, +(state.deuda - state.deficit * 0.04 - ueBonus * 0.05).toFixed(2));
  if (dDEF > 0) state.president.ue = clamp(state.president.ue + 0.5, 0, 100);

  // Sanidad + Interior + Firmeza + Resiliencia
  const sanidad = state.ministers.find(m => m.role === 'Sanidad');
  const interior = state.ministers.find(m => m.role === 'Interior');
  const sanBonus = sanidad ? ((sanidad.competencia + (sanidad.carisma || 55)) / 2 - 60) / 50 : 0;
  const popDelta = sanBonus + dSAN * 0.015 - dIRPF * 0.02 - dIVA * 0.03;
  const tenDelta = (Math.random() - 0.45) * 3 - ((state.president.firmeza + (interior?.competencia || 70) - 120) / 35) - sanBonus - dSAN * 0.01;

  applyEffects({ pop: popDelta, tension: tenDelta });

  if (state.tension >= 65) {
    state.president.resiliencia = clamp(state.president.resiliencia - 2);
    if (state.president.resiliencia < 35) applyEffects({ pop: -0.8 });
  } else {
    state.president.resiliencia = clamp(state.president.resiliencia + 1);
  }

  // Revisar cola de eventos encadenados
  const dueIdx = state.queue.findIndex(q => q.week <= state.week);
  if (dueIdx >= 0) {
    const due = state.queue.splice(dueIdx, 1)[0];
    if (FOLLOWUP_EVENTS[due.id]) {
      state.pendingEvent = FOLLOWUP_EVENTS[due.id];
      return;
    }
  }

  // Riesgo UCO semanal real
  for (const m of state.ministers) {
    if (Math.random() * 100 < (m.risk || 0) * 0.14) {
      state.pendingEvent = {
        id: 'UCO_' + Date.now(), category: 'CORRUPCIÓN · UCO',
        title: `La UCO abre diligencias en el entorno de ${m.name}`,
        desc: `Se han filtrado contratos irregulares en el ministerio de ${m.role}.`,
        ministroRef: m.name,
        options: [
          { label: `Cesar a ${m.name} (+2 Apoyo, +3 Tensión)`, fx: { pop: 2, tension: 3, cesarMinistro: true, credibilidad: 4 } },
          { label: `Blindar a ${m.name} (-6 Apoyo, +10 Tensión)`, fx: { pop: -6, tension: 10, credibilidad: -6, later: { in: 4, id: 'AUDIO_UCO' } } }
        ]
      };
      return;
    }
  }

  // Filtraciones por baja lealtad
  const disloyal = state.ministers.find(m => (m.loyalty || 75) < 65 && Math.random() < 0.25);
  if (disloyal) {
    state.president.credibilidad = clamp(state.president.credibilidad - 2);
    state.mediaArticles.unshift({
      paper: 'El Diario Nacional', ideo: 'Centro-Izquierda', author: 'Redacción',
      headline: `Malestar interno en ${disloyal.role}: filtraciones debilitan a ${state.president.name}`,
      lead: `Fuentes próximas a ${disloyal.name} cuestionan el rumbo del Consejo de Ministros.`,
      body: `La baja sintonía dentro del gabinete empieza a pasar factura a la credibilidad del Ejecutivo.`
    });
  }
}

function nextTurn(weeks) {
  if (state.pendingEvent) { openEventModal(state.pendingEvent); return; }
  if (weeks > 1 && !confirm(`¿Avanzar ${weeks} semanas delegando decisiones rutinarias?`)) return;

  state.prev = {
    pop: state.pop, pib: state.pib, paro: state.paro, deuda: state.deuda, tension: state.tension, dinero: state.dinero,
    carisma: state.president.carisma, economia: state.president.economia, negociacion: state.president.negociacion,
    firmeza: state.president.firmeza, credibilidad: state.president.credibilidad, resiliencia: state.president.resiliencia, ue: state.president.ue
  };

  for (let i = 0; i < weeks; i++) {
    simulateOneWeek();
    if (state.pendingEvent) break;
  }

  state.actions = state.maxActionsPerWeek;
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Avance hasta sem. ${state.week}. PIB: ${state.pib}%, Apoyo: ${state.pop}%, Tensión: ${state.tension}.` });

  if (!state.pendingEvent) {
    const ev = state.events[Math.floor(Math.random() * state.events.length)];
    openEventModal(ev);
  } else {
    openEventModal(state.pendingEvent);
  }
  renderAll();
}

// --- 11. VENTANAS EMERGENTES, PRENSA Y REDES ---
function openEventModal(ev) {
  state.pendingEvent = ev;
  const ccaaName = state.ccaa[Math.floor(Math.random() * state.ccaa.length)].name;
  const minName = ev.ministroRef || state.ministers[Math.floor(Math.random() * state.ministers.length)]?.name || 'el ministro';
  const extra = { ccaa: ccaaName, ministro: minName };

  const title = fillTemplate(ev.title, extra);
  document.getElementById('modal-category').textContent = ev.category || 'CRISIS URGENTE';
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-meta').textContent = `${getFormattedDate(state.currentDate)} · Requiere decisión presidencial`;
  document.getElementById('modal-desc').textContent = fillTemplate(ev.desc, extra);
  document.getElementById('modal-options').innerHTML = ev.options.map((o, i) =>
    `<button class="btn" onclick="resolveEvent(${i}, '${title.replace(/'/g, '')}', '${ccaaName}', '${minName.replace(/'/g, '')}')">${fillTemplate(o.label, extra)}</button>`
  ).join('');

  document.getElementById('event-modal').classList.remove('hidden');
}

function resolveEvent(optIdx, resolvedTitle, ccaaName, minName) {
  const ev = state.pendingEvent;
  const o = ev.options[optIdx];
  const fx = o.fx || {};
  const carismaBonus = (state.president.carisma - 50) * 0.03;

  applyEffects({ ...fx, pop: (fx.pop || 0) + carismaBonus }, ccaaName, minName);

  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Decisión en "${resolvedTitle}": ${o.label}` });

  if (state.mediaPeople && state.mediaPeople.length > 0) {
    const pm = state.mediaPeople[Math.floor(Math.random() * state.mediaPeople.length)];
    const media = state.medias.find(m => m.id === pm.media_id);
    const headline = pickFromPool((fx.pop || 0) >= 0 ? pm.titular_afavor : pm.titular_encontra, { ccaa: ccaaName, evento: resolvedTitle });
    state.mediaArticles.unshift({
      paper: media?.name || 'Prensa Nacional', ideo: (Number(pm.ideo) || 0) >= 0 ? 'Derecha' : 'Centro-Izquierda',
      author: pm.name, headline,
      lead: `${pm.name} analiza la respuesta de ${state.president.name} tras "${resolvedTitle}".`,
      body: `La decisión adoptada por el Gobierno deja el apoyo nacional en el ${state.pop}% y la tensión en ${state.tension}/100.`
    });
  }
  pushArticleFromCSV('CRISIS', { ccaa: ccaaName, evento: resolvedTitle });

  generateVerifiedTweet((fx.pop || 0) >= 0, { ccaa: ccaaName, evento: resolvedTitle });
  generateCitizenTweet(`Después de lo que ha hecho ${state.president.name} con "${resolvedTitle}", no sé ni qué pensar.`);

  state.pendingEvent = null;
  document.getElementById('event-modal').classList.add('hidden');
  renderAll();
}

function pushArticleFromCSV(tema = 'GENERAL', extra = {}) {
  if (!state.articleTemplates || !state.articleTemplates.length) return;
  const pool = state.articleTemplates.filter(a => a.tema === tema);
  const source = pool.length ? pool : state.articleTemplates;
  const tpl = source[Math.floor(Math.random() * source.length)];
  state.mediaArticles.unshift({ paper: tpl.paper, ideo: tpl.ideo, author: tpl.author, headline: fillTemplate(tpl.headline, extra), lead: fillTemplate(tpl.lead, extra), body: fillTemplate(tpl.body, extra) });
}

function generateVerifiedTweet(positive = true, extra = {}) {
  if (!state.verifiedAccounts.length) return;
  const rs = state.verifiedAccounts[Math.floor(Math.random() * state.verifiedAccounts.length)];
  const rawPool = positive ? (rs.frase_apoyo || rs.frase_critica) : (rs.frase_critica || rs.frase_apoyo);
  state.tweets.unshift({
    name: rs.name, handle: rs.handle, foto: rs.foto || '', verified: true, text: pickFromPool(rawPool, extra),
    likes: Math.floor(Math.random() * 6000 + 800), replies: Math.floor(Math.random() * 700 + 50),
    rt: Math.floor(Math.random() * 1200 + 100), views: (Math.random() * 250 + 30).toFixed(0) + 'K'
  });
}

function generateCitizenTweet(text) {
  const names = ['Marta L.', 'Javi_98', 'Laura Gómez', 'PedroM', 'Ciudadano Hart@'];
  const pick = names[Math.floor(Math.random() * names.length)];
  state.tweets.unshift({
    name: pick, handle: '@' + pick.toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(Math.random() * 99),
    foto: '', verified: false, text, likes: Math.floor(Math.random() * 1200), replies: Math.floor(Math.random() * 140),
    rt: Math.floor(Math.random() * 300), views: (Math.random() * 40 + 2).toFixed(1) + 'K'
  });
}

// --- 12. CONGRESO CON PACTOS (VOTO PARTIDO A PARTIDO) ---
function votar(law) {
  let si = 0, no = 0, abs = 0;
  for (const p of state.parties) {
    if (p.id === state.party.id) { si += p.seats; continue; }
    const score = 100
      - Math.abs(p.ideo - (law.ideo || 0)) * 0.8
      - Math.abs(p.ideo - state.party.ideo) * 0.3
      + (state.president.negociacion - 50)
      + (state.relaciones[p.id] || 0);
    if (score >= 55) si += p.seats;
    else if (score >= 40) abs += p.seats;
    else no += p.seats;
  }
  return { si, no, abs, aprobada: si > no };
}

function renderLaws() {
  const box = document.getElementById('laws-grid');
  if (!box) return;
  box.innerHTML = state.laws.map((l, i) => {
    const prev = votar(l);
    return `
    <div class="mini-card law-card">
      <div>
        <span class="modal-badge">${l.categoria} · Ideo: ${l.ideo}</span>
        <h4>${l.titulo}</h4>
        <p class="muted" style="margin:6px 0;">${l.desc}</p>
        <p class="help-text">
          <b>Previsión actual:</b> ${prev.si} Sí / ${prev.no} No / ${prev.abs} Abst.<br/>
          <b>Efectos:</b> Apoyo ${l.fx.pop >= 0 ? '+' : ''}${l.fx.pop || 0}% · PIB ${l.fx.pib || 0}% · Tensión ${l.fx.tension || 0}
        </p>
      </div>
      <div style="margin-top:10px;">
        ${l.status === 'PENDIENTE'
          ? `<button class="btn primary small" style="width:100%;" onclick="voteLaw(${i})">Someter a votación (-1 acc)</button>`
          : `<span class="delta ${l.status === 'APROBADA' ? 'up' : 'down'}">${l.status}</span>`
        }
      </div>
    </div>`;
  }).join('');
}

function voteLaw(idx) {
  if (state.actions <= 0) return alert('Sin acciones semanales. Avanza el turno.');
  const law = state.laws[idx];
  state.actions--;

  const res = votar(law);
  if (res.aprobada) {
    law.status = 'APROBADA';
    applyEffects({ ...law.fx, credibilidad: (law.fx.credibilidad || 0) + 3 });
  } else {
    law.status = 'RECHAZADA';
    applyEffects({ pop: -1.5, tension: 4, credibilidad: -4 });
  }

  state.calendar.unshift({
    date: getFormattedDate(state.currentDate), week: state.week,
    text: `Votación de "${law.titulo}": ${law.status} (${res.si} Sí / ${res.no} No / ${res.abs} Abst.).`
  });

  alert(`${law.status}: ${res.si} Sí, ${res.no} No, ${res.abs} Abstenciones.`);
  renderAll();
}

// --- 13. RENDERIZADO DE TODAS LAS PESTAÑAS ---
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
    <div class="info-row"><b>Estabilidad económica:</b> Economía (${state.president.economia}) + Hacienda (${hac?.name || 'Vacante'}: ${hac?.competencia || 0} comp.).</div>
    <div class="info-row"><b>Orden y crispación:</b> Tensión <b>${state.tension}/100</b>. Amortiguada por Firmeza (${state.president.firmeza}) e Interior (${int?.name || 'Vacante'}: ${int?.competencia || 0} comp.).</div>
    <div class="info-row"><b>Resiliencia / UE / Fondo:</b> Resiliencia <b>${state.president.resiliencia}</b> · UE <b>${state.president.ue}</b> · Fondo: <b>${state.dinero}M€</b> ${deltaTag(state.dinero, state.prev.dinero, 'M')}.</div>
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
    <div class="mini-card paper-front" onclick="openArticle(${i})"><strong>${fillTemplate(a.headline)}</strong><small>${a.paper} · Por ${a.author}</small></div>`).join('');
  if (state.mediaArticles.length) openArticle(0);
}
function openArticle(i) {
  const a = state.mediaArticles[i];
  const bodyHtml = fillTemplate(a.body).split('\n\n').map(p => `<p>${p}</p>`).join('');
  document.getElementById('article-full-view').innerHTML = `<span class="modal-badge">${a.paper} · ${a.ideo}</span><h2>${fillTemplate(a.headline)}</h2><p class="muted" style="margin-bottom:12px;">Firma: <b>${a.author}</b> · ${getFormattedDate(state.currentDate)}</p><p class="article-lead">${fillTemplate(a.lead)}</p><div class="article-body">${bodyHtml}</div>`;
}

function renderMails() {
  document.getElementById('mail-count').textContent = state.mails.filter(m => m.unread).length;
  document.getElementById('mail-list').innerHTML = state.mails.map((m, i) =>
    `<div class="mini-card mail-item ${m.unread ? 'unread' : ''}" onclick="openMail(${i})"><strong>${m.subject}</strong><small>${m.from}</small></div>`).join('');
}
function openMail(i) {
  state.mails[i].unread = false;
  const m = state.mails[i];
  document.getElementById('mail-viewer').innerHTML = `<h3>${m.subject}</h3><p class="muted" style="margin:6px 0 12px;">De: <b>${m.from}</b></p><hr /><div style="font-size:14.5px;line-height:1.65;white-space:pre-line;">${fillTemplate(m.body)}</div>`;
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
    <div class="flag-bar" style="background:${c.flag};"></div><h3>${c.name}</h3>
    <p class="muted" style="margin:6px 0;">Partido dominante: <b style="color:${p?.color || '#fff'}">${p?.name || c.dominant}</b></p>
    <div class="info-stack"><div class="info-row">Población: <b>${c.pop}</b> · Escaños: <b>${c.seats}</b></div><div class="info-row">Apoyo: <b>${c.apoyo}%</b> · Tensión: <b>${c.tension}/100</b></div></div>
    <h4 style="margin-top:12px;">Provincias</h4><div style="margin-top:6px;">${c.provs.map(pr => `<span class="prov-pill">${pr}</span>`).join('')}</div>`;
}

function renderEconomy() {
  const macros = [
    ['PIB Anual', `${state.pib >= 0 ? '+' : ''}${state.pib}%`, 'Crecimiento económico.', deltaTag(state.pib, state.prev.pib, '%')],
    ['Tasa de Paro', `${state.paro}%`, 'Baja al subir PIB.', deltaTag(state.paro, state.prev.paro, '%', true)],
    ['Inflación (IPC)', `${state.inf}%`, 'Sube con el IVA alto.', ''],
    ['Deuda / PIB', `${state.deuda}%`, 'Vigilada por Bruselas.', deltaTag(state.deuda, state.prev.deuda, '%', true)],
    ['Déficit Público', `${state.deficit}%`, 'Ingresos menos gastos.', ''],
    ['Prima de Riesgo', `${state.prima} pb`, 'Confianza en la deuda.', '']
  ];
  document.getElementById('macro-grid').innerHTML = macros.map(m => `<div class="macro-box"><span>${m[0]}</span><b>${m[1]}</b> ${m[3]}<small>${m[2]}</small></div>`).join('');
  document.getElementById('sliders-container').innerHTML = state.sliders.map((s, i) => `
    <div class="slider-box"><header><strong>${s.label}</strong><span>${s.val}</span></header>
      <input type="range" min="${s.min}" max="${s.max}" step="0.5" value="${s.val}" onchange="updateSlider(${i}, this.value)" />
      <p>${s.desc}</p></div>`).join('');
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
  state.sliders.push({ id: 'tax' + Date.now(), label: name, val: rate, init: 0, min: 0, max: 50, desc: 'Nuevo impuesto creado por decreto.' });
  state.actions--;
  applyEffects({ pop: -1.5, deficit: 0.15 });
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Nuevo impuesto aprobado: ${name} (${rate})` });
  document.getElementById('new-tax-name').value = '';
  renderAll();
}

function renderMinisters() {
  const bar = (lbl, val) => `<div class="stat-bar-wrap">${lbl}: <b>${val}</b><div class="stat-bar"><div style="width:${val}%"></div></div></div>`;
  document.getElementById('ministers-grid').innerHTML = state.ministers.map(m => `
    <div class="mini-card"><strong>${m.name}</strong><small>${m.role} · ${m.status}</small>
      ${bar('Competencia', m.competencia)}${bar('Carisma', m.carisma)}${bar('Lealtad', m.loyalty)}
      ${bar('Ambición', m.ambicion || 50)}${bar('Experiencia', m.experiencia || 70)}${bar('Riesgo UCO', m.risk)}
    </div>`).join('');
  document.getElementById('candidates-grid').innerHTML = state.candidates.map((c, i) => `
    <div class="mini-card"><strong>${c.name}</strong><small>Candidato a ${c.role} · ${c.trait}</small>
      ${bar('Competencia', c.competencia)}${bar('Carisma', c.carisma)}${bar('Lealtad', c.loyalty)}${bar('Riesgo UCO', c.risk)}
      <button class="btn small primary" style="margin-top:8px;width:100%;" onclick="swapMinister(${i})">Nombrar ministro (-1 acc)</button>
    </div>`).join('');
}
function swapMinister(idx) {
  if (state.actions <= 0) return alert('Sin acciones semanales.');
  const cand = state.candidates.splice(idx, 1)[0];
  const mIdx = state.ministers.findIndex(m => m.role === cand.role);
  if (mIdx >= 0) {
    const oldMin = state.ministers[mIdx];
    state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Crisis de gobierno: ${cand.name} sustituye a ${oldMin.name} en ${cand.role}.` });
    state.ministers[mIdx] = { ...cand, status: 'Recién nombrado' };
  } else {
    state.ministers.push({ ...cand, status: 'Recién nombrado' });
  }
  state.actions--;
  renderAll();
}

function renderTVAndX() {
  document.getElementById('tv-shows-list').innerHTML = state.medias.map((m, i) => `
    <div class="mini-card"><strong>${m.name}</strong> (${m.type})<small>Estado: ${m.status === 'CENSURADO' ? 'CENSURADO' : 'En emisión'}</small>
      <button class="btn small ${m.status === 'CENSURADO' ? '' : 'danger'}" style="margin-top:6px;" onclick="toggleCensor(${i})">${m.status === 'CENSURADO' ? 'Levantar censura' : 'Censurar cadena'}</button>
    </div>`).join('') + state.tv.map(t => `<div class="mini-card"><strong>${t.channel} · ${t.show}</strong><p style="margin-top:4px;">${fillTemplate(t.guest)}</p></div>`).join('');

  document.getElementById('social-feed').innerHTML = state.tweets.slice(0, 15).map(t => {
    const avatar = t.foto
      ? `<img class="x-avatar" src="${t.foto}" alt="${t.name}" onerror="this.outerHTML='<div class=x-avatar>${t.name.slice(0,2).toUpperCase()}</div>'" />`
      : `<div class="x-avatar">${t.name.slice(0, 2).toUpperCase()}</div>`;
    return `<div class="x-post"><div class="x-head">${avatar}<div><div class="x-name">${t.name} ${t.verified ? '<span class="x-verified">✔</span>' : ''}</div><div class="x-handle">${t.handle}</div></div></div><div class="x-body">${t.text}</div><div class="x-stats"><span>💬 ${t.replies}</span><span>🔁 ${t.rt}</span><span>❤️ ${t.likes}</span><span>👁 ${t.views}</span></div></div>`;
  }).join('');
}

function toggleCensor(i) {
  const m = state.medias[i];
  const censurando = m.status !== 'CENSURADO';
  m.status = censurando ? 'CENSURADO' : 'ACTIVO';
  if (censurando) applyEffects({ tension: 10, pop: -3, ue: -4, later: { in: 3, id: 'SANCION_UE_CENSURA' } });
  else applyEffects({ tension: -4, pop: 1, ue: 2 });
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `${censurando ? 'Censura aplicada' : 'Censura retirada'} sobre ${m.name}.` });
  renderAll();
}

function renderCalendar() {
  document.getElementById('calendar-log').innerHTML = state.calendar.map(c => `<div class="timeline-item"><strong>${c.date || 'Semana ' + c.week}:</strong> ${c.text}</div>`).join('');
}

initApp();
