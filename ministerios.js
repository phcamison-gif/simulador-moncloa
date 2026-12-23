// =========================================================
// MINISTERIOS: crear, fusionar, recortar y eliminar
// Se carga ANTES de app.js
// =========================================================

// core: si nadie la gestiona, hay penalización semanal
// coste: M€ que cuesta por semana con presupuesto completo
// ideo: <0 la izquierda la defiende más; >0 la derecha
// drift: efecto semanal si la cartera desaparece
const AREAS = {
  hacienda:   { name: 'Hacienda', core: true, coste: 40, ideo: 0, ccaa: [], drift: { deficit: -0.05, pib: -0.03 } },
  interior:   { name: 'Interior', core: true, coste: 60, ideo: 30, ccaa: ['Ceuta', 'Melilla', 'Canarias'], drift: { tension: 1.5 } },
  sanidad:    { name: 'Sanidad', core: true, coste: 55, ideo: -40, ccaa: ['Extremadura', 'Castilla y León'], drift: { pop: -0.6, tension: 0.8 } },
  educacion:  { name: 'Educación', core: true, coste: 45, ideo: -35, ccaa: ['C. de Madrid', 'C. Valenciana'], drift: { pop: -0.4, tension: 0.7 } },
  trabajo:    { name: 'Trabajo', core: true, coste: 40, ideo: -45, ccaa: ['Andalucía', 'Extremadura'], drift: { paro: 0.08, tension: 0.8 } },
  defensa:    { name: 'Defensa', core: true, coste: 70, ideo: 35, ccaa: ['R. de Murcia', 'Ceuta', 'Melilla'], drift: { ue: -1, pop: -0.2 } },
  exteriores: { name: 'Exteriores', core: true, coste: 30, ideo: 0, ccaa: [], drift: { ue: -1.5, prima: 1.5 } },
  justicia:   { name: 'Justicia', core: true, coste: 30, ideo: 10, ccaa: [], drift: { credibilidad: -1, tension: 0.4 } },
  industria:  { name: 'Economía e Industria', core: true, coste: 45, ideo: 25, ccaa: ['País Vasco', 'Cataluña', 'Navarra'], drift: { pib: -0.04, paro: 0.05 } },
  transicion: { name: 'Transición Ecológica', core: true, coste: 35, ideo: -40, ccaa: ['Aragón', 'Illes Balears'], drift: { ue: -0.8, pop: -0.2 } },
  vivienda:   { name: 'Vivienda', core: false, coste: 45, ideo: -40, ccaa: ['C. de Madrid', 'Cataluña', 'Illes Balears'], bonus: { pop: 0.25, tension: -0.4 } },
  ciencia:    { name: 'Ciencia e Innovación', core: false, coste: 30, ideo: -5, ccaa: ['C. de Madrid', 'Cataluña'], bonus: { pib: 0.02 } },
  agricultura:{ name: 'Agricultura y Pesca', core: false, coste: 35, ideo: 20, ccaa: ['Castilla y León', 'C.-La Mancha', 'Galicia'], bonus: { pop: 0.15, tension: -0.3 } },
  transportes:{ name: 'Transportes', core: false, coste: 50, ideo: 0, ccaa: ['Extremadura', 'Galicia', 'Cantabria'], bonus: { pib: 0.015, pop: 0.1 } },
  igualdad:   { name: 'Igualdad', core: false, coste: 20, ideo: -60, ccaa: [], bonus: { pop: 0.1 } },
  cultura:    { name: 'Cultura y Deporte', core: false, coste: 20, ideo: -15, ccaa: [], bonus: { pop: 0.1 } }
};

const NIVELES = [100, 75, 50]; // % de presupuesto
const NOMBRES = ['Ana', 'Pablo', 'Irene', 'Sergio', 'Nuria', 'Álvaro', 'Marta', 'Hugo', 'Celia', 'Raúl', 'Inés', 'Óscar'];
const APELLIDOS = ['Ortega', 'Molina', 'Castro', 'Herrero', 'Prieto', 'Vidal', 'Campos', 'Rey', 'Santos', 'Ibáñez', 'Lozano', 'Ferrer'];

const rnd = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const uid = () => 'M' + Date.now().toString(36) + rnd(100, 999);

function nuevoMinistro(role) {
  let name;
  do { name = `${pick(NOMBRES)} ${pick(APELLIDOS)}`; } while (state.ministers.some(m => m.name === name));
  return { name, role, competencia: rnd(58, 82), carisma: rnd(40, 75), loyalty: rnd(60, 90), ambicion: rnd(30, 80), experiencia: rnd(45, 80), risk: rnd(4, 18), status: 'Activo', foto: '' };
}

function areaDeNombre(nombre) {
  return Object.keys(AREAS).find(k => AREAS[k].name === nombre);
}

// Crea el organigrama a partir de los ministros cargados (CSV o por defecto)
function initCabinet() {
  if (state.ministries?.length) return;
  state.ministries = state.ministers.map(m => {
    const area = areaDeNombre(m.role);
    return { id: uid(), name: m.role, areas: area ? [area] : [], nivel: 100 };
  });
  Object.entries(AREAS).filter(([, a]) => a.core).forEach(([key, a]) => {
    if (ministryOf(key)) return;
    state.ministries.push({ id: uid(), name: a.name, areas: [key], nivel: 100 });
    state.ministers.push(nuevoMinistro(a.name));
  });
}

const ministryOf = area => state.ministries?.find(x => x.areas.includes(area));
const ministerOf = ministry => state.ministers.find(m => m.role === ministry.name);

// Ministro que gestiona un área: pierde competencia por sobrecarga y recortes
function areaMinister(area) {
  const min = ministryOf(area);
  const m = min && ministerOf(min);
  if (!m) return null;
  const penal = (min.areas.length - 1) * 8 + (100 - min.nivel) * 0.3;
  return { ...m, competencia: Math.max(20, Math.round(m.competencia - penal)) };
}

// Afinidad de los partidos según lo que haces con cada área.
// signo +1 = refuerzas el área, -1 = la debilitas
function ajustarRelaciones(area, signo, fuerza) {
  const ideoArea = AREAS[area].ideo;
  if (!ideoArea) return;
  state.parties.forEach(p => {
    if (p.id === state.party.id) return;
    const afin = Math.sign(p.ideo * ideoArea); // +1: el partido defiende esa área
    const v = (state.relaciones[p.id] || 0) + signo * afin * fuerza;
    state.relaciones[p.id] = Math.max(-30, Math.min(30, v));
  });
}

// Reparte un efecto entre las CCAA más sensibles al área
function efectoRegional(area, apoyo, tension) {
  state.ccaa.forEach(c => {
    if (!AREAS[area].ccaa.includes(c.name)) return;
    c.apoyo = clamp(+(c.apoyo + apoyo).toFixed(2), 2, 85);
    c.tension = clamp(+(c.tension + tension).toFixed(2), 0, 100);
  });
  syncNationalPopFromCCAA();
}

function gastarAccion(mensaje) {
  if (state.actions <= 0) { alert('Sin acciones semanales. Avanza el turno.'); return false; }
  if (!confirm(mensaje + '\n\n¿Confirmar? (-1 acción)')) return false;
  state.actions--;
  return true;
}

function registrar(texto) {
  state.calendar.unshift({ date: getFormattedDate(state.currentDate), week: state.week, text: texto });
  state.mediaArticles.unshift({
    paper: 'El Diario Nacional', ideo: 'Centro', author: 'Redacción Política',
    headline: texto, lead: `${state.president.name} remodela la estructura del Gobierno.`,
    body: `${texto}\n\nLa decisión tiene efectos sobre el gasto, el apoyo territorial y las relaciones parlamentarias.`
  });
}

// ---------- ACCIONES ----------
function crearMinisterio() {
  const area = document.getElementById('cab-new-area').value;
  if (!area) return;
  const a = AREAS[area];
  const origen = ministryOf(area);
  const nombre = document.getElementById('cab-new-name').value.trim() || a.name;
  if (state.ministries.some(x => x.name === nombre)) return alert('Ya existe un ministerio con ese nombre.');
  if (!gastarAccion(`${origen ? 'Segregar' : 'Crear'} "${nombre}"\n• Coste inicial: 300 M€ y -0,1 de déficit\n• ${origen ? 'Se alivia la sobrecarga del ministerio de origen' : 'Sube el apoyo en las comunidades sensibles al área'}`)) return;

  if (origen) origen.areas = origen.areas.filter(k => k !== area);
  state.ministries.push({ id: uid(), name: nombre, areas: [area], nivel: 100 });
  state.ministers.push(nuevoMinistro(nombre));
  applyEffects({ dinero: -300, deficit: -0.1, pop: origen ? 0.3 : 1 });
  if (!origen) { efectoRegional(area, 2, -3); ajustarRelaciones(area, 1, 4); }
  if (state.ministries.length > 14) applyEffects({ pop: -1.5, credibilidad: -3 }); // gobierno sobredimensionado
  registrar(`Nace el Ministerio de ${nombre}.`);
  renderAll();
}

function fusionarMinisterios() {
  const a = state.ministries.find(x => x.id === document.getElementById('cab-merge-a').value);
  const b = state.ministries.find(x => x.id === document.getElementById('cab-merge-b').value);
  if (!a || !b || a === b) return alert('Elige dos ministerios distintos.');
  const saliente = ministerOf(b);
  const nombre = `${a.name} y ${b.name}`;
  const rebelde = saliente && saliente.ambicion > 60;
  if (!gastarAccion(`Fusionar en "${nombre}"\n• Ahorro inmediato: 250 M€ y +0,1 de déficit\n• El ministro pierde 8 puntos de competencia por cada área extra\n• ${saliente ? `${saliente.name} sale del Gobierno` : 'No hay ministro saliente'}${rebelde ? ' (es ambicioso: habrá represalias)' : ''}`)) return;

  if (saliente) state.ministers = state.ministers.filter(m => m !== saliente);
  const titular = ministerOf(a);
  if (titular) titular.role = nombre;
  a.name = nombre;
  a.areas = [...a.areas, ...b.areas];
  a.nivel = Math.min(a.nivel, b.nivel);
  state.ministries = state.ministries.filter(x => x !== b);
  applyEffects({ dinero: 250, deficit: 0.1, pop: -0.5 });
  b.areas.forEach(k => { ajustarRelaciones(k, -1, 2); efectoRegional(k, -1, 1.5); });
  if (rebelde) applyEffects({ credibilidad: -4, tension: 2 });
  registrar(`Fusión ministerial: nace ${nombre}.`);
  renderAll();
}

function recortarMinisterio(id) {
  const min = state.ministries.find(x => x.id === id);
  const i = NIVELES.indexOf(min.nivel);
  if (i === NIVELES.length - 1) return;
  const coste = min.areas.reduce((s, k) => s + AREAS[k].coste, 0);
  const ahorro = coste * 8;
  if (!gastarAccion(`Recortar ${min.name} al ${NIVELES[i + 1]}%\n• Ahorro: ${ahorro} M€ y déficit mejor\n• Baja la competencia efectiva\n• Protestas en comunidades sensibles y posible huelga en 3 semanas`)) return;

  min.nivel = NIVELES[i + 1];
  applyEffects({ dinero: ahorro, deficit: +(coste * 0.003).toFixed(2), pop: -1, tension: 2 });
  min.areas.forEach(k => {
    efectoRegional(k, -2, 4);
    ajustarRelaciones(k, -1, 4);
    state.queue.push({ week: state.week + 3, id: 'PROTESTA_' + k });
  });
  registrar(`Recorte en ${min.name}: presupuesto al ${min.nivel}%.`);
  renderAll();
}

function restaurarMinisterio(id) {
  const min = state.ministries.find(x => x.id === id);
  if (min.nivel === 100) return;
  const coste = min.areas.reduce((s, k) => s + AREAS[k].coste, 0);
  if (!gastarAccion(`Restaurar el presupuesto de ${min.name}\n• Coste: ${coste * 8} M€`)) return;
  restaurarNivel(min);
  registrar(`${min.name} recupera su presupuesto.`);
  renderAll();
}

function restaurarNivel(min) {
  const coste = min.areas.reduce((s, k) => s + AREAS[k].coste, 0);
  const tramos = NIVELES.indexOf(min.nivel);
  min.nivel = 100;
  applyEffects({ dinero: -coste * 8 * tramos, deficit: -(coste * 0.003 * tramos).toFixed(2), tension: -2 });
  min.areas.forEach(k => { efectoRegional(k, 1, -3); ajustarRelaciones(k, 1, 2 * tramos); });
}

function eliminarMinisterio(id) {
  const min = state.ministries.find(x => x.id === id);
  if (state.ministries.length <= 3) return alert('El Gobierno necesita al menos 3 ministerios.');
  const coste = min.areas.reduce((s, k) => s + AREAS[k].coste, 0);
  const basicas = min.areas.filter(k => AREAS[k].core).map(k => AREAS[k].name);
  if (!gastarAccion(`ELIMINAR ${min.name}\n• Ahorro: ${coste * 20} M€\n• Sus áreas quedan sin gestión\n• ${basicas.length ? `Áreas básicas abandonadas (${basicas.join(', ')}): daño cada semana` : 'Desgaste político inmediato'}`)) return;

  const saliente = ministerOf(min);
  state.ministers = state.ministers.filter(m => m !== saliente);
  state.ministries = state.ministries.filter(x => x !== min);
  applyEffects({ dinero: coste * 20, deficit: +(coste * 0.006).toFixed(2), pop: basicas.length ? -3 : -1, tension: basicas.length ? 8 : 3 });
  min.areas.forEach(k => {
    efectoRegional(k, -4, 7);
    ajustarRelaciones(k, -1, 8);
    state.queue.push({ week: state.week + 2, id: 'PROTESTA_' + k });
  });
  registrar(`El Gobierno suprime el Ministerio de ${min.name}.`);
  renderAll();
}

// ---------- EFECTOS SEMANALES ----------
function efectosSemanalesGabinete() {
  Object.entries(AREAS).forEach(([key, a]) => {
    const min = ministryOf(key);
    if (!min) { if (a.core) applyEffects(a.drift); return; }
    if (!a.core && min.nivel === 100 && ministerOf(min)) applyEffects(a.bonus);
    if (min.nivel < 100) applyEffects({ tension: (100 - min.nivel) / 200 });
    if (!ministerOf(min) && a.core) applyEffects({ tension: 0.3, credibilidad: -0.5 }); // cartera vacante
  });
  // Gasto de las carteras opcionales y ahorro por recortes
  const gasto = state.ministries.reduce((s, m) => s + m.areas.reduce((t, k) => t + (AREAS[k].core ? 0 : AREAS[k].coste * m.nivel / 100), 0), 0);
  state.dinero = Math.round(state.dinero - gasto);
}

// ---------- PROTESTAS ENCADENADAS ----------
const CABINET_EVENTS = Object.fromEntries(Object.entries(AREAS).map(([key, a]) => ['PROTESTA_' + key, {
  id: 'PROTESTA_' + key, category: 'PROTESTA SECTORIAL',
  title: `Huelga y manifestaciones por ${a.name}`,
  desc: `Los colectivos afectados por la situación de ${a.name} salen a la calle y exigen a {PRESIDENTE} que rectifique.`,
  area: key,
  options: [
    { label: 'Rectificar y devolver recursos (cuesta dinero, -6 Tensión)', fx: { tension: -6, pop: 1, restaurar: key } },
    { label: 'Mantener la decisión (-3 Apoyo, +8 Tensión, +2 Firmeza)', fx: { pop: -3, tension: 8, firmeza: 2 } }
  ]
}]));

// Solo salta si el área sigue recortada o sin ministerio
const protestaVigente = key => { const m = ministryOf(key); return !m || m.nivel < 100; };

function rectificarArea(key) {
  const min = ministryOf(key);
  if (min) { restaurarNivel(min); return; }
  const nombre = AREAS[key].name;
  state.ministries.push({ id: uid(), name: nombre, areas: [key], nivel: 100 });
  state.ministers.push(nuevoMinistro(nombre));
  ajustarRelaciones(key, 1, 6);
  applyEffects({ dinero: -300, deficit: -0.1 });
}

// ---------- NOMBRAMIENTOS ----------
function swapMinister(idx) {
  const cand = state.candidates[idx];
  const area = areaDeNombre(cand.role);
  const min = ministryOf(area) || state.ministries.find(x => x.name === cand.role);
  if (!min) return alert(`No hay ningún ministerio que gestione ${cand.role}. Créalo primero.`);
  if (!gastarAccion(`Nombrar a ${cand.name} para ${min.name}`)) return;
  const old = ministerOf(min);
  state.ministers = state.ministers.filter(m => m !== old);
  state.ministers.push({ ...cand, role: min.name, status: 'Recién nombrado' });
  state.candidates.splice(idx, 1);
  registrar(old ? `${cand.name} sustituye a ${old.name} en ${min.name}.` : `${cand.name} asume ${min.name}.`);
  renderAll();
}

function cubrirVacante(id) {
  const min = state.ministries.find(x => x.id === id);
  if (!gastarAccion(`Nombrar un ministro independiente para ${min.name}`)) return;
  state.ministers.push(nuevoMinistro(min.name));
  renderAll();
}

// ---------- INTERFAZ ----------
function renderMinisters() {
  const bar = (lbl, val) => `<div class="stat-bar-wrap">${lbl}: <b>${val}</b><div class="stat-bar"><div style="width:${val}%"></div></div></div>`;
  const huerfanas = Object.entries(AREAS).filter(([k, a]) => a.core && !ministryOf(k)).map(([, a]) => a.name);

  document.getElementById('cabinet-alert').innerHTML = huerfanas.length
    ? `<div class="info-row warn"><b>Áreas sin ministerio (daño semanal):</b> ${huerfanas.join(', ')}</div>` : '';

  document.getElementById('ministers-grid').innerHTML = state.ministries.map(min => {
    const m = ministerOf(min);
    const cabecera = `<strong>${min.name}</strong><small>Presupuesto ${min.nivel}% · ${min.areas.map(k => AREAS[k].name).join(' + ') || 'Sin área'}</small>`;
    const persona = m
      ? `<p style="margin-top:6px;">👤 <b>${m.name}</b> · ${m.status}</p>${bar('Competencia', m.competencia)}${bar('Carisma', m.carisma)}${bar('Lealtad', m.loyalty)}${bar('Riesgo UCO', m.risk)}`
      : `<p class="muted" style="margin-top:6px;">Cartera vacante</p><button class="btn small primary" onclick="cubrirVacante('${min.id}')">Cubrir vacante</button>`;
    return `<div class="mini-card">${cabecera}${persona}
      <div class="cab-actions">
        <button class="btn small" ${min.nivel === 50 ? 'disabled' : ''} onclick="recortarMinisterio('${min.id}')">Recortar</button>
        <button class="btn small" ${min.nivel === 100 ? 'disabled' : ''} onclick="restaurarMinisterio('${min.id}')">Restaurar</button>
        <button class="btn small danger" onclick="eliminarMinisterio('${min.id}')">Eliminar</button>
      </div></div>`;
  }).join('');

  document.getElementById('candidates-grid').innerHTML = state.candidates.map((c, i) => `
    <div class="mini-card"><strong>${c.name}</strong><small>Candidato a ${c.role} · ${c.trait}</small>
      ${bar('Competencia', c.competencia)}${bar('Carisma', c.carisma)}${bar('Lealtad', c.loyalty)}${bar('Riesgo UCO', c.risk)}
      <button class="btn small primary" style="margin-top:8px;width:100%;" onclick="swapMinister(${i})">Nombrar ministro (-1 acc)</button>
    </div>`).join('');

  // Desplegables: se crean áreas libres o se segregan de un ministerio fusionado
  const libres = Object.entries(AREAS).filter(([k]) => { const m = ministryOf(k); return !m || m.areas.length > 1; });
  document.getElementById('cab-new-area').innerHTML = libres.map(([k, a]) => `<option value="${k}">${a.name}${ministryOf(k) ? ' (segregar)' : ''}</option>`).join('');
  const opts = state.ministries.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
  document.getElementById('cab-merge-a').innerHTML = opts;
  document.getElementById('cab-merge-b').innerHTML = opts;
  document.getElementById('cab-merge-b').selectedIndex = 1;
}
