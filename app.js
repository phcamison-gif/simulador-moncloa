// --- CARGA AUTOMÁTICA DESDE GITHUB (/data/*.csv) CON RESPALDO POR DEFECTO ---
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
  } catch { return null; }
}

// --- CALENDARIO REAL ---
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

// --- DATOS POR DEFECTO (RESPALDO SI NO HAY CSV EN /data/) ---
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

const DEFAULT_CCAA = [
  { name: 'Andalucía', seats: 61, pop: '8.6 M', apoyo: 34, tension: 40, flag: '#007a3d', provs: ['Almería','Cádiz','Córdoba','Granada','Huelva','Jaén','Málaga','Sevilla'] },
  { name: 'Cataluña', seats: 48, pop: '8.0 M', apoyo: 38, tension: 56, flag: '#f1bf00', provs: ['Barcelona','Girona','Lleida','Tarragona'] },
  { name: 'C. de Madrid', seats: 37, pop: '7.0 M', apoyo: 28, tension: 52, flag: '#c60b1e', provs: ['Madrid'] },
  { name: 'C. Valenciana', seats: 33, pop: '5.3 M', apoyo: 35, tension: 44, flag: '#f1bf00', provs: ['Alicante','Castellón','Valencia'] },
  { name: 'Castilla y León', seats: 31, pop: '2.4 M', apoyo: 29, tension: 36, flag: '#c60b1e', provs: ['Ávila','Burgos','León','Palencia','Salamanca','Segovia','Soria','Valladolid','Zamora'] },
  { name: 'Galicia', seats: 23, pop: '2.7 M', apoyo: 31, tension: 34, flag: '#009fe3', provs: ['A Coruña','Lugo','Ourense','Pontevedra'] },
  { name: 'C.-La Mancha', seats: 21, pop: '2.1 M', apoyo: 39, tension: 34, flag: '#9d2235', provs: ['Albacete','Ciudad Real','Cuenca','Guadalajara','Toledo'] },
  { name: 'País Vasco', seats: 18, pop: '2.2 M', apoyo: 37, tension: 39, flag: '#009b48', provs: ['Álava','Gipuzkoa','Bizkaia'] },
  { name: 'Canarias', seats: 15, pop: '2.2 M', apoyo: 35, tension: 48, flag: '#0055a4', provs: ['Las Palmas','Santa Cruz de Tenerife'] },
  { name: 'Aragón', seats: 13, pop: '1.3 M', apoyo: 36, tension: 32, flag: '#fcdd09', provs: ['Huesca','Teruel','Zaragoza'] },
  { name: 'R. de Murcia', seats: 10, pop: '1.6 M', apoyo: 27, tension: 41, flag: '#9b1c2c', provs: ['Murcia'] },
  { name: 'Extremadura', seats: 9, pop: '1.0 M', apoyo: 40, tension: 33, flag: '#00a651', provs: ['Badajoz','Cáceres'] },
  { name: 'Illes Balears', seats: 8, pop: '1.2 M', apoyo: 33, tension: 45, flag: '#6c2c91', provs: ['Baleares'] },
  { name: 'Asturias', seats: 7, pop: '1.0 M', apoyo: 42, tension: 35, flag: '#0066b3', provs: ['Asturias'] },
  { name: 'Cantabria', seats: 5, pop: '0.6 M', apoyo: 32, tension: 30, flag: '#d52b1e', provs: ['Cantabria'] },
  { name: 'Navarra', seats: 5, pop: '0.7 M', apoyo: 39, tension: 30, flag: '#ce1126', provs: ['Navarra'] },
  { name: 'La Rioja', seats: 4, pop: '0.3 M', apoyo: 33, tension: 28, flag: '#009639', provs: ['La Rioja'] },
  { name: 'Ceuta', seats: 1, pop: '83k', apoyo: 30, tension: 50, flag: '#111827', provs: ['Ceuta'] },
  { name: 'Melilla', seats: 1, pop: '85k', apoyo: 29, tension: 55, flag: '#0ea5e9', provs: ['Melilla'] }
];

const DEFAULT_EVENTS = [
  {
    id: 'EV1', title: 'Apagón en el corredor eléctrico peninsular',
    desc: 'Un fallo en la red de alta tensión deja sin luz a tres comunidades durante horas.',
    options: [
      { label: 'Intervenir temporalmente la red (+4 Apoyo / -0.3% PIB)', pop: 4, pib: -0.3, ten: -5 },
      { label: 'Sancionar a las eléctricas (+2 Apoyo / +0.1% PIB)', pop: 2, pib: 0.1, ten: 4 }
    ]
  },
  {
    id: 'EV2', title: 'La UCO investiga contratos en un ministerio',
    desc: 'Un juzgado abre diligencias por presuntas mordidas en contratos públicos.',
    options: [
      { label: 'Cesar al alto cargo (+2 Apoyo / +4 Tensión)', pop: 2, pib: 0, ten: 4 },
      { label: 'Cerrar filas y negarlo (-6 Apoyo / +12 Tensión)', pop: -6, pib: 0, ten: 12 }
    ]
  },
  {
    id: 'EV3', title: 'Huelga de transportistas',
    desc: 'Bloqueos en mercas y puertos por el precio del combustible.',
    options: [
      { label: 'Bonificar 20 cts/litro (+3 Apoyo / -0.2% PIB / -10 Tensión)', pop: 3, pib: -0.2, ten: -10 },
      { label: 'Mantener firmeza (-4 Apoyo / +8 Tensión)', pop: -4, pib: 0.1, ten: 8 }
    ]
  }
];

let state = {
  week: 1,
  currentDate: '2026-12-22',
  maxActionsPerWeek: 3,
  party: null,
  parties: structuredClone(DEFAULT_PARTIES),
  ccaa: structuredClone(DEFAULT_CCAA),
  events: structuredClone(DEFAULT_EVENTS),
  pop: 34, pib: 1.8, paro: 11.4, inf: 2.6, deuda: 107.2, deficit: -3.1, prima: 78, tension: 38, actions: 3,
  sliders: [
    { id: 'IRPF', label: 'IRPF (Renta)', val: 22, min: 10, max: 45, desc: 'Subirlo reduce déficit y frena consumo pero baja el apoyo de clases medias.' },
    { id: 'IVA', label: 'IVA general', val: 21, min: 15, max: 25, desc: 'Recaudación rápida; subirlo encarece la cesta de la compra y dispara la inflación.' },
    { id: 'SOC', label: 'Imp. Sociedades', val: 25, min: 10, max: 35, desc: 'Afecta a la inversión empresarial y recaudación.' },
    { id: 'SAN', label: 'Gasto en Sanidad', val: 68, min: 40, max: 100, desc: 'Mejora el apoyo social y reduce la tensión.' },
    { id: 'DEF', label: 'Defensa (% PIB)', val: 1.5, min: 0.8, max: 3.5, desc: 'Compromisos OTAN y seguridad exterior.' }
  ],
  ministers: [
    { name: 'Elena Vargas', role: 'Hacienda', loyalty: 85, risk: 10, status: 'Activa', foto: '' },
    { name: 'Marcos Serrano', role: 'Interior', loyalty: 70, risk: 32, status: 'Rumor UCO', foto: '' },
    { name: 'Lucía Navarro', role: 'Sanidad', loyalty: 80, risk: 6, status: 'Activa', foto: '' }
  ],
  candidates: [
    { name: 'Javier Morales', role: 'Hacienda', loyalty: 90, risk: 5, trait: 'Técnico fiscal', foto: '' },
    { name: 'Carmen Ruiz', role: 'Interior', loyalty: 75, risk: 8, trait: 'Exfiscal', foto: '' },
    { name: 'Diego Sanz', role: 'Sanidad', loyalty: 82, risk: 12, trait: 'Gestor autonómico', foto: '' }
  ],
  mails: [
    { id: 1, from: 'Comisión Europea (Bruselas)', subject: 'Aviso sobre senda de déficit', body: 'Sr. Presidente, recordamos que el déficit debe converger por debajo del 3% para mantener el próximo tramo de fondos europeos.', unread: true },
    { id: 2, from: 'Gabinete de Presidencia', subject: 'Informe semanal de encuestas', body: 'La estabilidad parlamentaria depende de mantener buena relación con los socios y contener la inflación.', unread: true }
  ],
  medias: [
    { id: 'MED1', name: 'El Diario Nacional', type: 'PERIODICO', ideo: -25, status: 'ACTIVO' },
    { id: 'MED2', name: 'La Razón Política', type: 'PERIODICO', ideo: 45, status: 'ACTIVO' },
    { id: 'MED3', name: 'Canal 24h', type: 'TV', ideo: 0, status: 'ACTIVO' }
  ],
  mediaPeople: [],
  verifiedAccounts: [
    { name: 'Carlos Sánchez', handle: '@csanchez_pol', foto: '', ideo: -20, frase_critica: 'Esto no se sostiene otra semana en el Congreso.', frase_apoyo: 'Buena jugada política en el momento justo.' }
  ],
  papers: [
    { name: 'El Diario Nacional', ideo: 'Centro-Izq', headline: 'Comienza la legislatura con los Presupuestos en el punto de mira' },
    { name: 'La Razón Política', ideo: 'Derecha', headline: 'La oposición exige explicaciones inmediatas desde el primer pleno' }
  ],
  tv: [
    { channel: 'Canal 24h', show: 'La Noche Política', guest: 'Análisis de la estabilidad en el Congreso' },
    { channel: 'La Sexta Noticias', show: 'Debate Económico', guest: '¿Subirán los impuestos en los próximos PGE?' }
  ],
  tweets: [
    { name: 'Carlos Sánchez', handle: '@csanchez_pol', foto: '', verified: true, text: 'Primera semana clave en La Moncloa. Toca ver si los socios aguantan el pulso.', likes: 4120, replies: 580, rt: 910, views: '148K' },
    { name: 'Vecino del 4º', handle: '@vecino4to_', foto: '', verified: false, text: 'Que bajen el alquiler y se dejen de peleas en el Congreso 🙄', likes: 890, replies: 74, rt: 130, views: '19.2K' }
  ],
  calendar: [{ date: getFormattedDate('2026-12-22'), week: 1, text: 'Toma de posesión en el Palacio de La Moncloa.' }]
};

// --- INICIALIZACIÓN: CARGA LOS 9 ARCHIVOS CSV ---
async function initApp() {
  const [configRows, partiesRows, ccaaRows, eventsRows, leyesRows, minRows, medRows, pmRows, rsRows] = await Promise.all([
    tryLoadCSV('data/config.csv'),
    tryLoadCSV('data/partidos.csv'),
    tryLoadCSV('data/ccaa.csv'),
    tryLoadCSV('data/eventos.csv'),
    tryLoadCSV('data/leyes_pge.csv'),
    tryLoadCSV('data/ministros.csv'),
    tryLoadCSV('data/medios.csv'),
    tryLoadCSV('data/personas_medios.csv'),
    tryLoadCSV('data/redes_sociales.csv')
  ]);

  let loadedCount = 0;

  if (configRows) {
    loadedCount++;
    const fechaRow = configRows.find(r => r.Parametro === 'Fecha_Inicio');
    if (fechaRow && fechaRow.Valor) {
      state.currentDate = fechaRow.Valor.trim();
      state.calendar[0].date = getFormattedDate(state.currentDate);
    }
    const accRow = configRows.find(r => r.Parametro === 'Acciones_Por_Semana');
    if (accRow && accRow.Valor) {
      state.maxActionsPerWeek = Number(accRow.Valor) || 3;
      state.actions = state.maxActionsPerWeek;
    }
  }

  if (partiesRows) {
    loadedCount++;
    state.parties = partiesRows.map(p => ({
      id: p.id || p.abbr, name: p.name, abbr: p.abbr, color: p.color || '#0ea5e9',
      seats: Number(p.seats) || 0, ideo: Number(p.ideo) || 0
    }));
  }

  if (ccaaRows) {
    loadedCount++;
    state.ccaa = ccaaRows.map(c => ({
      name: c.name, seats: Number(c.seats) || 0, pop: c.pop || '-',
      apoyo: Number(c.apoyo) || 35, tension: Number(c.tension) || 35,
      flag: c.flag || '#0ea5e9', provs: (c.provs || '').split(';').filter(Boolean)
    }));
  }

  if (eventsRows) {
    loadedCount++;
    state.events = eventsRows.map(e => ({
      id: e.id, title: e.title, desc: e.desc,
      options: [
        { label: e.optA_label, pop: Number(e.optA_pop) || 0, pib: Number(e.optA_pib) || 0, ten: Number(e.optA_ten) || 0 },
        { label: e.optB_label, pop: Number(e.optB_pop) || 0, pib: Number(e.optB_pib) || 0, ten: Number(e.optB_ten) || 0 }
      ]
    }));
  }

  if (leyesRows) {
    loadedCount++;
    state.sliders = leyesRows.map(l => ({
      id: l.id, label: l.titulo, val: Number(l.val_actual) || 0,
      min: Number(l.val_min) || 0, max: Number(l.val_max) || 100,
      desc: l.explicacion || ''
    }));
  }

  if (minRows) {
    loadedCount++;
    state.ministers = minRows.filter(m => m.status === 'ACTIVO').map(m => ({
      name: m.name, role: m.role, loyalty: Number(m.loyalty) || 75,
      risk: Number(m.risk_corrupcion) || 10, status: 'Activo', foto: m.foto || ''
    }));
    state.candidates = minRows.filter(m => m.status === 'CANDIDATO').map(m => ({
      name: m.name, role: m.role, loyalty: Number(m.loyalty) || 75,
      risk: Number(m.risk_corrupcion) || 10, trait: m.trait || '', foto: m.foto || ''
    }));
  }

  if (medRows) {
    loadedCount++;
    state.medias = medRows.map(m => ({
      id: m.id, name: m.name, type: m.type, ideo: Number(m.ideo) || 0, status: m.status || 'ACTIVO'
    }));
  }

  if (pmRows) {
    loadedCount++;
    state.mediaPeople = pmRows;
  }

  if (rsRows) {
    loadedCount++;
    state.verifiedAccounts = rsRows;
    state.tweets = rsRows.slice(0, 3).map(rs => ({
      name: rs.name, handle: rs.handle, foto: rs.foto || '', verified: true,
      text: rs.frase_apoyo || rs.frase_critica,
      likes: Math.floor(Math.random() * 5000 + 500),
      replies: Math.floor(Math.random() * 600 + 40),
      rt: Math.floor(Math.random() * 900 + 80),
      views: (Math.random() * 180 + 20).toFixed(0) + 'K'
    }));
  }

  document.getElementById('loader-status').textContent = loadedCount > 0
    ? `Cargados ${loadedCount}/9 archivos CSV automáticamente desde /data/.`
    : 'Aún no hay CSV en /data/. Cargando datos realistas por defecto.';

  // Pintar selector de partidos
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

  document.getElementById('custom-ideo').oninput = e => {
    document.getElementById('custom-ideo-val').textContent = e.target.value;
  };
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
  document.documentElement.style.setProperty('--accent', party.color);
  document.getElementById('start-screen').classList.remove('active');
  document.getElementById('game-screen').classList.add('active');
  renderAll();
}

// --- NAVEGACIÓN ---
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  };
});

// --- TURNOS Y EVENTOS ---
function nextTurn(weeks) {
  if (weeks > 1 && !confirm(`¿Avanzar ${weeks} semanas (${weeks * 7} días) delegando decisiones rutinarias?`)) return;
  state.week += weeks;
  state.currentDate = advanceDateByDays(state.currentDate, weeks * 7);
  state.actions = state.maxActionsPerWeek;
  state.pib = +(state.pib + (Math.random() - 0.48) * 0.2 * weeks).toFixed(2);
  state.tension = Math.max(0, Math.min(100, Math.round(state.tension + (Math.random() - 0.45) * 4)));
  state.calendar.unshift({
    date: getFormattedDate(state.currentDate),
    week: state.week,
    text: `Avance de +${weeks} semana(s). Apoyo: ${state.pop}%, Tensión: ${state.tension}.`
  });
  triggerEvent();
  generateVerifiedTweet();
  generateCitizenTweet('Otra semana en la política española y seguimos igual.');
  renderAll();
}

function triggerEvent() {
  const ev = state.events[Math.floor(Math.random() * state.events.length)];
  document.getElementById('event-container').innerHTML = `
    <div class="event-card">
      <h4>${ev.title}</h4>
      <p class="muted" style="margin-top:4px;">${ev.desc}</p>
      <div class="event-opts">
        ${ev.options.map((o, i) => `<button class="btn" onclick="resolveEvent('${ev.id}', ${i})">${o.label}</button>`).join('')}
      </div>
    </div>`;
}

function resolveEvent(id, idx) {
  const ev = state.events.find(e => e.id === id);
  const o = ev.options[idx];
  state.pop = Math.max(0, Math.min(100, +(state.pop + o.pop).toFixed(1)));
  state.pib = +(state.pib + o.pib).toFixed(2);
  state.tension = Math.max(0, Math.min(100, state.tension + o.ten));
  state.calendar.unshift({
    date: getFormattedDate(state.currentDate),
    week: state.week,
    text: `Decisión en "${ev.title}": ${o.label}`
  });
  state.papers.unshift({
    name: 'El Diario Nacional',
    ideo: 'Centro-Izq',
    headline: `(${getFormattedDate(state.currentDate)}) El Gobierno reacciona ante: ${ev.title}`
  });
  generateVerifiedTweet(o.pop >= 0);
  generateCitizenTweet(`Lo que acaba de hacer el Gobierno con "${ev.title}" me deja sin palabras.`);
  document.getElementById('event-container').innerHTML = `<p class="muted">Decisión ejecutada.</p>`;
  renderAll();
}

function generateVerifiedTweet(positive = Math.random() > 0.5) {
  if (!state.verifiedAccounts.length) return;
  const rs = state.verifiedAccounts[Math.floor(Math.random() * state.verifiedAccounts.length)];
  state.tweets.unshift({
    name: rs.name, handle: rs.handle, foto: rs.foto || '', verified: true,
    text: positive ? (rs.frase_apoyo || rs.frase_critica) : (rs.frase_critica || rs.frase_apoyo),
    likes: Math.floor(Math.random() * 6000 + 800), replies: Math.floor(Math.random() * 700 + 50),
    rt: Math.floor(Math.random() * 1200 + 100), views: (Math.random() * 250 + 30).toFixed(0) + 'K'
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

// --- RENDERIZADO ---
function renderAll() {
  document.getElementById('party-badge').textContent = state.party.abbr;
  document.getElementById('top-party-name').textContent = state.party.name;
  document.getElementById('top-date').textContent = `${getFormattedDate(state.currentDate)} (Sem. ${state.week})`;
  document.getElementById('kpi-pop').textContent = `${state.pop}%`;
  document.getElementById('kpi-pib').textContent = `${state.pib >= 0 ? '+' : ''}${state.pib}%`;
  document.getElementById('kpi-paro').textContent = `${state.paro}%`;
  document.getElementById('kpi-deuda').textContent = `${state.deuda}%`;
  document.getElementById('kpi-ten').textContent = state.tension;
  document.getElementById('kpi-act').textContent = `${state.actions}/${state.maxActionsPerWeek}`;

  renderHemiciclo();
  renderNewsAndTV();
  renderMails();
  renderCCAA();
  renderEconomy();
  renderMinisters();
  renderMediaAndX();
  renderCalendar();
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

function renderNewsAndTV() {
  document.getElementById('news-papers-list').innerHTML = state.papers.slice(0, 6).map(p =>
    `<div class="mini-card paper-front"><strong>${p.name}</strong><small>${p.ideo}</small><p style="margin-top:4px;">${p.headline}</p></div>`).join('');
  document.getElementById('tv-shows-list').innerHTML = state.tv.map(t =>
    `<div class="mini-card"><strong>${t.channel} · ${t.show}</strong><p style="margin-top:4px;">${t.guest}</p></div>`).join('');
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
  document.getElementById('mail-viewer').innerHTML = `<h4>${m.subject}</h4><small class="muted">De: ${m.from}</small><hr /><p style="font-size:13.5px;line-height:1.5;">${m.body}</p>`;
  renderMails();
}

function renderCCAA() {
  document.getElementById('ccaa-map-grid').innerHTML = state.ccaa.map((c, i) => `
    <div class="ccaa-tile" onclick="selectCCAA(${i})">
      <div class="flag-bar" style="background:${c.flag}"></div>
      <strong>${c.name}</strong><br /><span class="muted">${c.seats} esc · ${c.apoyo}%</span>
    </div>`).join('');
}
function selectCCAA(i) {
  const c = state.ccaa[i];
  document.getElementById('ccaa-detail').innerHTML = `
    <div class="flag-bar" style="background:${c.flag};height:10px;"></div>
    <h3>${c.name}</h3>
    <p class="muted" style="margin:6px 0;">Población: <b>${c.pop}</b> · Escaños: <b>${c.seats}</b> · Apoyo: <b>${c.apoyo}%</b> · Tensión: <b>${c.tension}</b></p>
    <h4>Provincias</h4>
    <div style="margin-top:6px;">${c.provs.map(p => `<span class="prov-pill">${p}</span>`).join('')}</div>`;
}

function renderEconomy() {
  const macros = [
    ['PIB Anual', `${state.pib >= 0 ? '+' : ''}${state.pib}%`], ['Tasa de Paro', `${state.paro}%`],
    ['Inflación (IPC)', `${state.inf}%`], ['Deuda / PIB', `${state.deuda}%`],
    ['Déficit Público', `${state.deficit}%`], ['Prima de Riesgo', `${state.prima} pb`]
  ];
  document.getElementById('macro-grid').innerHTML = macros.map(m => `<div class="macro-box"><span>${m[0]}</span><b>${m[1]}</b></div>`).join('');
  document.getElementById('sliders-container').innerHTML = state.sliders.map((s, i) => `
    <div class="slider-box">
      <header><strong>${s.label}</strong><span>${s.val}</span></header>
      <input type="range" min="${s.min}" max="${s.max}" step="0.5" value="${s.val}" onchange="updateSlider(${i}, this.value)" />
      <p>${s.desc}</p>
    </div>`).join('');
}
function updateSlider(i, val) {
  if (state.actions <= 0) return alert('Sin acciones semanales.');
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
  document.getElementById('ministers-grid').innerHTML = state.ministers.map(m => `
    <div class="mini-card"><strong>${m.name}</strong><small>${m.role} · ${m.status}</small><p>Lealtad: ${m.loyalty}% · Riesgo UCO: ${m.risk}%</p></div>`).join('');
  document.getElementById('candidates-grid').innerHTML = state.candidates.map((c, i) => `
    <div class="mini-card"><strong>${c.name}</strong><small>Candidato a ${c.role} · ${c.trait}</small>
      <button class="btn small primary" style="margin-top:6px;" onclick="swapMinister(${i})">Nombrar ministro</button>
    </div>`).join('');
}
function swapMinister(idx) {
  const cand = state.candidates[idx];
  const mIdx = state.ministers.findIndex(m => m.role === cand.role);
  if (mIdx >= 0) {
    state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: `Crisis de gobierno: ${cand.name} sustituye a ${state.ministers[mIdx].name} en ${cand.role}.` });
    state.ministers[mIdx] = { name: cand.name, role: cand.role, loyalty: cand.loyalty, risk: cand.risk, status: 'Recién nombrado', foto: cand.foto };
  }
  renderAll();
}

function renderMediaAndX() {
  document.getElementById('media-articles').innerHTML = state.papers.slice(0, 5).map(p =>
    `<div class="mini-card paper-front"><strong>${p.name}</strong><small>${p.ideo}</small><p style="margin-top:4px;">${p.headline}</p></div>`).join('');
  document.getElementById('social-feed').innerHTML = state.tweets.slice(0, 12).map(t => {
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
      <div class="x-stats">
        <span>💬 ${t.replies}</span><span>🔁 ${t.rt}</span><span>❤️ ${t.likes}</span><span>👁 ${t.views}</span>
      </div>
    </div>`;
  }).join('');
}

function renderCalendar() {
  document.getElementById('calendar-log').innerHTML = state.calendar.map(c =>
    `<div class="timeline-item"><strong>${c.date || 'Semana ' + c.week}:</strong> ${c.text}</div>`
  ).join('');
}

// --- GUARDADO ---
function saveGame() { localStorage.setItem('moncloa_save', JSON.stringify(state)); alert('Partida guardada.'); }
function resetGame() { localStorage.removeItem('moncloa_save'); location.reload(); }

initApp();
