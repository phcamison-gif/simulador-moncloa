const DEFAULT_PARTIES = [
  { id: 'PSOE', name: 'Partido Socialista', abbr: 'PSOE', color: '#e11d48', seats: 121, ideo: -35, rel: 100 },
  { id: 'PP', name: 'Partido Popular', abbr: 'PP', color: '#2563eb', seats: 137, ideo: 40, rel: -60 },
  { id: 'VOX', name: 'Vox', abbr: 'VOX', color: '#22c55e', seats: 33, ideo: 85, rel: -90 },
  { id: 'SUMAR', name: 'Sumar', abbr: 'SMR', color: '#ec4899', seats: 31, ideo: -70, rel: 75 },
  { id: 'ERC', name: 'Esquerra Republicana', abbr: 'ERC', color: '#f59e0b', seats: 7, ideo: -50, rel: 35 },
  { id: 'JUNTS', name: 'Junts per Catalunya', abbr: 'JUNTS', color: '#06b6d4', seats: 7, ideo: 25, rel: 15 },
  { id: 'PNV', name: 'Partido Nacionalista Vasco', abbr: 'PNV', color: '#16a34a', seats: 5, ideo: 15, rel: 40 },
  { id: 'BILDU', name: 'EH Bildu', abbr: 'BILDU', color: '#84cc16', seats: 6, ideo: -80, rel: 25 },
  { id: 'OTROS', name: 'BNG / CC / UPN', abbr: 'OTR', color: '#94a3b8', seats: 3, ideo: 0, rel: 10 }
];

const DEFAULT_CCAA = [
  ['Andalucía', 61, 10, 34, 40, 13.4], ['Aragón', 13, 15, 36, 32, 3.0],
  ['Asturias', 7, -25, 42, 35, 2.0], ['Illes Balears', 8, 20, 33, 45, 2.8],
  ['Canarias', 15, 5, 35, 48, 3.7], ['Cantabria', 5, 25, 32, 30, 1.1],
  ['Castilla-La Mancha', 21, -10, 39, 34, 3.5], ['Castilla y León', 31, 35, 29, 36, 4.9],
  ['Cataluña', 48, -15, 38, 56, 19.0], ['Comunitat Valenciana', 33, 15, 35, 44, 9.6],
  ['Extremadura', 9, -15, 40, 33, 1.7], ['Galicia', 23, 25, 31, 34, 5.2],
  ['Comunidad de Madrid', 37, 45, 28, 52, 19.4], ['Región de Murcia', 10, 45, 27, 41, 2.7],
  ['Navarra', 5, -10, 39, 30, 1.7], ['País Vasco', 18, -5, 37, 39, 6.2],
  ['La Rioja', 4, 20, 33, 28, 0.7], ['Ceuta', 1, 35, 30, 50, 0.2], ['Melilla', 1, 35, 29, 55, 0.2]
].map((c, i) => ({
  id: 'CCAA' + i, name: c[0], seats: c[1], ideo: c[2], apoyo: c[3], tension: c[4], pibWeight: c[5]
}));

const DEFAULT_EVENTS = [
  {
    id: 'EV_APAGON',
    title: 'Apagón en el corredor eléctrico peninsular',
    desc: 'Un fallo en la red de alta tensión deja sin luz a tres comunidades durante 4 horas. Los hospitales operan con generadores.',
    options: [
      { label: 'Intervenir temporalmente la red eléctrica (+4 Apoyo, -0.3% PIB)', pop: 4, pib: -0.3, ten: -5 },
      { label: 'Abrir investigación y sancionar a las eléctricas (+2 Apoyo, +0.1% PIB)', pop: 2, pib: 0.1, ten: 4 }
    ]
  },
  {
    id: 'EV_CORRUPCION',
    title: 'La UCO investiga contratos en un ministerio',
    desc: 'Un juzgado abre diligencias por presuntas mordidas en contratos de emergencia durante la pasada legislatura.',
    options: [
      { label: 'Cesar de inmediato al alto cargo (+2 Apoyo, +5 Tensión interna)', pop: 2, pib: 0, ten: 5 },
      { label: 'Negar los hechos y cerrar filas (-6 Apoyo, +12 Tensión)', pop: -6, pib: 0, ten: 12 }
    ]
  },
  {
    id: 'EV_HUELGA',
    title: 'Huelga de transportistas por el combustible',
    desc: 'Las asociaciones de transportistas bloquean accesos a mercas y puertos exigiendo una bonificación fiscal.',
    options: [
      { label: 'Bonificar 20 cts/litro (-0.2% PIB, -10 Tensión)', pop: 3, pib: -0.2, ten: -10 },
      { label: 'Mantener firmeza sin subsidios (-4 Apoyo, +8 Tensión)', pop: -4, pib: 0.1, ten: 8 }
    ]
  }
];

let state = {
  week: 1,
  party: null,
  parties: structuredClone(DEFAULT_PARTIES),
  ccaa: structuredClone(DEFAULT_CCAA),
  events: structuredClone(DEFAULT_EVENTS),
  pop: 34, pib: 1.8, paro: 11.4, inf: 2.6, tension: 38, actions: 3,
  sliders: [
    { id: 'irpf', label: 'IRPF (Renta)', val: 22, min: 10, max: 45, desc: 'Subirlo reduce déficit y calma la inflación, pero baja el consumo y enfada a clases medias.' },
    { id: 'iva', label: 'IVA general', val: 21, min: 15, max: 25, desc: 'Recaudación rápida; subirlo encarece la cesta de la compra y dispara la inflación.' },
    { id: 'sanidad', label: 'Gasto en Sanidad', val: 65, min: 40, max: 100, desc: 'Mejora el apoyo social y reduce la tensión, pero aumenta el gasto público.' },
    { id: 'defensa', label: 'Gasto en Defensa (OTAN)', val: 1.5, min: 0.8, max: 3.5, desc: 'Cumple compromisos con la OTAN y reduce presión externa.' }
  ],
  ministers: [
    { name: 'Elena Vargas', role: 'Hacienda', loyalty: 85, risk: 12, status: 'Activa' },
    { name: 'Marcos Serrano', role: 'Interior', loyalty: 70, risk: 35, status: 'Investigado (rumor)' },
    { name: 'Lucía Navarro', role: 'Transición Ecológica', loyalty: 80, risk: 8, status: 'Activa' }
  ],
  media: [
    { name: 'El Diario Nacional', type: 'Periódico', ideo: 'Centro-Izq', censored: false },
    { name: 'La Razón Política', type: 'Periódico', ideo: 'Derecha', censored: false },
    { name: 'Canal 24 Noticias', type: 'TV', ideo: 'Público', censored: false }
  ],
  news: ['Inicio de legislatura en el Palacio de La Moncloa.'],
  tweets: [
    { user: '@politica_esp', text: 'Empieza la legislatura. A ver cuánto tardan en saltar los primeros pactos.' },
    { user: '@economia_hoy', text: 'Los mercados observan de cerca los primeros presupuestos del nuevo Gobierno.' }
  ]
};

// INICIO
function initStartScreen() {
  const list = document.getElementById('party-list');
  list.innerHTML = '';
  DEFAULT_PARTIES.slice(0, 6).forEach(p => {
    const el = document.createElement('div');
    el.className = 'party-opt';
    el.style.borderLeft = `4px solid ${p.color}`;
    el.innerHTML = `<strong>${p.name}</strong><small>${p.seats} escaños · Ideología ${p.ideo}</small>`;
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
    const custom = { id: abbr, name, abbr, color, seats: 120, ideo, rel: 100 };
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

// NAVEGACIÓN
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  };
});

// TURNOS
function nextTurn(weeks) {
  if (weeks > 1) {
    const ok = confirm(`Vas a avanzar ${weeks} semanas delegando decisiones rutinarias. ¿Continuar?`);
    if (!ok) return;
  }
  state.week += weeks;
  state.actions = 3;
  state.pib = +(state.pib + (Math.random() - 0.48) * 0.2 * weeks).toFixed(2);
  state.tension = Math.max(0, Math.min(100, Math.round(state.tension + (Math.random() - 0.45) * 4)));
  addNews(`Semana ${state.week}: avance de legislatura (+${weeks} sem.).`);
  triggerRandomEvent();
  renderAll();
}

function triggerRandomEvent() {
  const ev = state.events[Math.floor(Math.random() * state.events.length)];
  const box = document.getElementById('event-container');
  box.innerHTML = `
    <div class="event-card">
      <h4>${ev.title}</h4>
      <p>${ev.desc}</p>
      <div class="event-opts">
        ${ev.options.map((o, idx) => `<button class="btn" onclick="resolveEvent('${ev.id}', ${idx})">${o.label}</button>`).join('')}
      </div>
    </div>
  `;
}

function resolveEvent(evId, optIdx) {
  const ev = state.events.find(e => e.id === evId);
  const opt = ev.options[optIdx];
  state.pop = Math.max(0, Math.min(100, +(state.pop + opt.pop).toFixed(1)));
  state.pib = +(state.pib + opt.pib).toFixed(2);
  state.tension = Math.max(0, Math.min(100, state.tension + opt.ten));
  addNews(`Decisión en "${ev.title}": ${opt.label}`);
  state.tweets.unshift({ user: '@ciudadano_real', text: `Otra semana más en España con "${ev.title}". Al menos han hecho algo.` });
  document.getElementById('event-container').innerHTML = `<p class="muted">Decisión ejecutada. Sin crisis urgente pendiente.</p>`;
  renderAll();
}

function addNews(txt) {
  state.news.unshift(txt);
  if (state.news.length > 15) state.news.pop();
}

// RENDER
function renderAll() {
  document.getElementById('party-badge').textContent = state.party.abbr;
  document.getElementById('top-party-name').textContent = state.party.name;
  document.getElementById('top-date').textContent = `Semana ${state.week} · Legislatura activa`;
  document.getElementById('kpi-pop').textContent = `${state.pop}%`;
  document.getElementById('kpi-pib').textContent = `${state.pib >= 0 ? '+' : ''}${state.pib}%`;
  document.getElementById('kpi-paro').textContent = `${state.paro}%`;
  document.getElementById('kpi-inf').textContent = `${state.inf}%`;
  document.getElementById('kpi-ten').textContent = state.tension;
  document.getElementById('kpi-act').textContent = `${state.actions}/3`;

  renderHemiciclo();
  renderCCAA();
  renderSliders();
  renderMinisters();
  renderMedia();
  document.getElementById('news-log').innerHTML = state.news.map(n => `<li>${n}</li>`).join('');
}

function renderHemiciclo() {
  const svg = document.getElementById('hemiciclo');
  svg.innerHTML = '';
  const seatColors = [];
  state.parties.forEach(p => { for (let i = 0; i < p.seats; i++) seatColors.push(p.color); });
  let idx = 0;
  for (let row = 0; row < 8; row++) {
    const r = 65 + row * 19;
    const count = 24 + row * 6;
    for (let i = 0; i < count && idx < seatColors.length; i++) {
      const a = Math.PI - (i / (count - 1)) * Math.PI;
      const cx = 210 + r * Math.cos(a);
      const cy = 210 - r * Math.sin(a);
      svg.insertAdjacentHTML('beforeend', `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.2" fill="${seatColors[idx++]}" />`);
    }
  }
  document.getElementById('congress-legend').innerHTML = state.parties
    .map(p => `<span class="legend-item"><i class="dot" style="background:${p.color}"></i>${p.abbr} (${p.seats})</span>`).join('');
}

function renderCCAA() {
  const tbody = document.querySelector('#ccaa-table tbody');
  tbody.innerHTML = state.ccaa.map(c => `
    <tr>
      <td><strong>${c.name}</strong></td>
      <td>${c.seats}</td>
      <td>${c.ideo}</td>
      <td>${c.apoyo}%</td>
      <td>${c.tension}</td>
      <td>${c.pibWeight}%</td>
    </tr>`).join('');
}

function renderSliders() {
  const box = document.getElementById('sliders-container');
  box.innerHTML = state.sliders.map((s, i) => `
    <div class="slider-box">
      <header><strong>${s.label}</strong><span>${s.val}</span></header>
      <input type="range" min="${s.min}" max="${s.max}" step="0.1" value="${s.val}" onchange="updateSlider(${i}, this.value)" />
      <p>${s.desc}</p>
    </div>`).join('');
}

function updateSlider(i, val) {
  if (state.actions <= 0) return alert('Sin acciones semanales. Avanza el turno.');
  state.sliders[i].val = Number(val);
  state.actions--;
  addNews(`Ajuste presupuestario en ${state.sliders[i].label}: ${val}`);
  renderAll();
}

function renderMinisters() {
  document.getElementById('ministers-grid').innerHTML = state.ministers.map(m => `
    <div class="mini-card">
      <strong>${m.name}</strong>
      <small>${m.role} · Estado: ${m.status}</small>
      <p>Lealtad: ${m.loyalty}% · Riesgo corrupción: ${m.risk}%</p>
    </div>`).join('');
}

function renderMedia() {
  document.getElementById('media-list').innerHTML = state.media.map((m, i) => `
    <div class="mini-card">
      <strong>${m.name}</strong> (${m.type} · ${m.ideo})
      <small>Estado: ${m.censored ? 'Censurado' : 'Activo'}</small>
      <button class="btn small ${m.censored ? '' : 'danger'}" onclick="toggleCensor(${i})">
        ${m.censored ? 'Levantar censura' : 'Censurar medio'}
      </button>
    </div>`).join('');

  document.getElementById('social-feed').innerHTML = state.tweets.slice(0, 6)
    .map(t => `<div class="tweet"><strong>${t.user}</strong><p>${t.text}</p></div>`).join('');
}

function toggleCensor(i) {
  state.media[i].censored = !state.media[i].censored;
  state.tension += state.media[i].censored ? 8 : -3;
  state.pop += state.media[i].censored ? -3 : 1;
  addNews(`${state.media[i].censored ? 'Censurado' : 'Rehabilitado'}: ${state.media[i].name}`);
  renderAll();
}

// GUARDADO Y CSV
function saveGame() {
  localStorage.setItem('moncloa_save', JSON.stringify(state));
  alert('Partida guardada en este navegador.');
}

function resetGame() {
  localStorage.removeItem('moncloa_save');
  location.reload();
}

function exportCSVTemplate(type) {
  let csv = '';
  if (type === 'eventos') {
    csv = 'id,title,desc,optA_label,optA_pop,optA_pib,optA_ten,optB_label,optB_pop,optB_pib,optB_ten\n';
    csv += 'EV1,"Nuevo suceso","Descripción seria","Opción A",2,-0.1,-5,"Opción B",-3,0.1,6\n';
  } else if (type === 'partidos') {
    csv = 'id,name,abbr,color,seats,ideo,rel\n' + state.parties.map(p => `${p.id},"${p.name}",${p.abbr},${p.color},${p.seats},${p.ideo},${p.rel}`).join('\n');
  } else {
    csv = 'name,seats,ideo,apoyo,tension,pibWeight\n' + state.ccaa.map(c => `"${c.name}",${c.seats},${c.ideo},${c.apoyo},${c.tension},${c.pibWeight}`).join('\n');
  }
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${type}.csv`;
  a.click();
}

function importCSV() {
  const file = document.getElementById('csv-file').files[0];
  const type = document.getElementById('import-type').value;
  if (!file) return alert('Selecciona un archivo .csv primero.');
  const reader = new FileReader();
  reader.onload = e => {
    const lines = e.target.result.split(/\r?\n/).filter(l => l.trim()).slice(1);
    if (type === 'eventos') {
      state.events = lines.map(l => {
        const cols = l.split(',');
        return {
          id: cols[0], title: cols[1]?.replace(/"/g,''), desc: cols[2]?.replace(/"/g,''),
          options: [
            { label: cols[3]?.replace(/"/g,''), pop: +cols[4]||0, pib: +cols[5]||0, ten: +cols[6]||0 },
            { label: cols[7]?.replace(/"/g,''), pop: +cols[8]||0, pib: +cols[9]||0, ten: +cols[10]||0 }
          ]
        };
      });
    }
    document.getElementById('db-status').textContent = `Archivo ${type}.csv cargado (${lines.length} filas).`;
    renderAll();
  };
  reader.readAsText(file);
}

initStartScreen();
