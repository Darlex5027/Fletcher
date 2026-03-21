/**
 * app.js — Lógica principal de Fletcher Log
 * Single-page PWA sin framework. Vanilla JS puro.
 *
 * Módulos:
 *   - Navegación entre vistas
 *   - Dashboard (resumen del día)
 *   - Nutrición (log de comidas, favoritos)
 *   - Entrenamiento (log de ejercicios)
 *   - Historial (nutrición, entreno, gráfica progreso)
 *   - Exportar CSV
 *   - Notificaciones
 */

'use strict';

// ── Frases de Fletcher ──────────────────────────────────────────────────────
const FLETCHER_QUOTES = [
  '"Not my tempo."',
  '"Good is not enough."',
  '"The scale is a liar. Trust the log."',
  '"Were you rushing or were you dragging?"',
  '"There are no two words in the English language more harmful than \'good job\'."',
  '"You\'re here to build, not to feel good."',
  '"I push people beyond what\'s expected of them."',
  '"If you just work hard enough once, it will get easier."',
  '"The data doesn\'t care about your excuses."',
  '"Log it or it didn\'t happen."',
  '"Pain is just a number. Write it down."',
  '"Every set you skip, someone else is logging."',
  '"Comfort is the enemy of progress."',
  '"Your feelings are irrelevant. Your numbers are not."',
  '"No gráficas motivacionales. Solo resultados."',
];

// ── Progreso de gráfica ─────────────────────────────────────────────────────
let progressChart = null;

// ── PWA Install ─────────────────────────────────────────────────────────────
let deferredInstallPrompt = null;

// ── Estado de edición de ejercicio ──────────────────────────────────────────
let editingWorkoutId = null; // null = modo creación, número = modo edición

// ── INIT ────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initNav();
  initQuote();
  initDatePickers();
  initSteppers();
  initFoodForm();
  initWorkoutForm();
  initHistoryTabs();
  initWeightModal();
  initExport();
  initPWAInstall();
  await renderDashboard();
  await renderNutrition(todayStr());
  await renderWorkout(todayStr());
  requestNotificationPermission();
});

// ── NAVEGACIÓN ──────────────────────────────────────────────────────────────
function initNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      switchView(view);
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}

function switchView(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById(`view-${viewId}`);
  if (target) target.classList.add('active');

  // Renderizar la vista activa con datos frescos
  if (viewId === 'dashboard') renderDashboard();
  if (viewId === 'nutrition') renderNutrition(getPickerDate('nutrition-date'));
  if (viewId === 'workout')   renderWorkout(getPickerDate('workout-date'));
  if (viewId === 'history')   renderActiveTab();
}

// ── QUOTE ───────────────────────────────────────────────────────────────────
function initQuote() {
  const el = document.getElementById('fletcher-quote');
  el.textContent = FLETCHER_QUOTES[Math.floor(Math.random() * FLETCHER_QUOTES.length)];
}

// ── DATE PICKERS ─────────────────────────────────────────────────────────────
function initDatePickers() {
  const today = todayStr();
  ['nutrition-date', 'workout-date'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = today;
  });

  document.getElementById('nutrition-date').addEventListener('change', e => {
    renderNutrition(e.target.value);
  });
  document.getElementById('workout-date').addEventListener('change', e => {
    renderWorkout(e.target.value);
  });

  const todayEl = document.getElementById('today-date');
  if (todayEl) {
    const d = new Date();
    todayEl.textContent = d.toLocaleDateString('es-MX', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    }).toUpperCase();
  }
}

function getPickerDate(pickerId) {
  const el = document.getElementById(pickerId);
  return el ? el.value : todayStr();
}

// ── STEPPERS ─────────────────────────────────────────────────────────────────
function initSteppers() {
  document.querySelectorAll('.step-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const field = btn.dataset.field;
      const delta = parseFloat(btn.dataset.delta);
      const input = document.getElementById(field);
      if (!input) return;
      const val = parseFloat(input.value) || 0;
      const step = parseFloat(input.step) || 1;
      const newVal = Math.max(0, parseFloat((val + delta).toFixed(2)));
      input.value = newVal;
    });
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════

async function renderDashboard() {
  const today = todayStr();

  // Peso matutino
  const summary = await getDailySummary(today);
  const weightEl = document.getElementById('dash-weight');
  weightEl.textContent = summary?.morning_weight ? `${summary.morning_weight} kg` : '—';

  // Totales nutrición
  const totals = await getDayTotals(today);
  document.getElementById('dash-calories').textContent = Math.round(totals.calories);
  document.getElementById('dash-protein').textContent  = Math.round(totals.protein);
  document.getElementById('dash-carbs').textContent    = Math.round(totals.carbs);
  document.getElementById('dash-fats').textContent     = Math.round(totals.fats);

  // Entrenamiento de hoy
  const workouts = await getWorkoutLogsByDate(today);
  const summaryEl = document.getElementById('dash-workout-summary');
  if (workouts.length === 0) {
    summaryEl.innerHTML = '<span class="muted">Sin registro</span>';
  } else {
    // Agrupar ejercicios únicos
    const exList = [...new Set(workouts.map(w => w.exercise))];
    summaryEl.innerHTML = exList.map(ex => {
      const sets = workouts.filter(w => w.exercise === ex);
      const maxWeight = Math.max(...sets.map(s => s.weight));
      return `<div>${ex} — ${sets.length}×${sets[0].reps} @ ${maxWeight}${getWeightUnit()}</div>`;
    }).join('');
  }

  // Vista semana
  await renderWeekGrid();
}

async function renderWeekGrid() {
  const weekData = await getWeekCalories();
  const container = document.getElementById('week-grid');
  if (!container) return;

  const maxCal = Math.max(...weekData.map(d => d.calories), 1);
  const today  = todayStr();

  container.innerHTML = weekData.map(d => {
    const pct     = Math.round((d.calories / maxCal) * 100);
    const isToday = d.date === today;
    return `
      <div class="week-day${isToday ? ' today' : ''}">
        <div class="week-day-label">${d.dayLabel}</div>
        <div class="week-day-bar">
          <div class="week-day-bar-fill" style="height:${pct}%"></div>
        </div>
        <div class="week-day-val">${d.calories > 0 ? Math.round(d.calories) : '—'}</div>
      </div>`;
  }).join('');
}

// Botón de peso matutino en dashboard
function initWeightModal() {
  const modal     = document.getElementById('weight-modal');
  const input     = document.getElementById('weight-input');
  const saveBtn   = document.getElementById('save-weight-btn');
  const cancelBtn = document.getElementById('cancel-weight-btn');
  const logBtn    = document.getElementById('log-weight-btn');

  logBtn.addEventListener('click', async () => {
    const summary = await getDailySummary(todayStr());
    input.value = summary?.morning_weight || '';
    modal.classList.remove('hidden');
    setTimeout(() => input.focus(), 100);
  });

  saveBtn.addEventListener('click', async () => {
    const val = parseFloat(input.value);
    if (!val || val <= 0) { showToast('Peso inválido'); return; }
    await saveMorningWeight(todayStr(), val);
    modal.classList.add('hidden');
    showToast(`Peso registrado: ${val} kg`);
    await renderDashboard();
  });

  cancelBtn.addEventListener('click', () => modal.classList.add('hidden'));

  modal.addEventListener('click', e => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') saveBtn.click();
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// NUTRICIÓN
// ══════════════════════════════════════════════════════════════════════════════

async function renderNutrition(date) {
  const logs = await getFoodLogsByDate(date);
  const list = document.getElementById('food-log-list');

  if (logs.length === 0) {
    list.innerHTML = '<div class="log-item"><span class="muted">Sin alimentos registrados</span></div>';
  } else {
    list.innerHTML = logs.map(log => `
      <div class="log-item" data-id="${log.id}">
        <div class="log-item-name">${escHtml(log.name)}<br/>
          <span class="muted" style="font-size:0.7rem">${log.qty}g/u</span>
        </div>
        <div class="log-item-macros">
          <span>${Math.round(log.calories)}</span>kcal &nbsp;
          <span>${Math.round(log.protein)}</span>P &nbsp;
          <span>${Math.round(log.carbs)}</span>C &nbsp;
          <span>${Math.round(log.fats)}</span>G
        </div>
        <button class="log-item-del" data-id="${log.id}" title="Eliminar">✕</button>
      </div>`).join('');
  }

  // Delete handlers
  list.querySelectorAll('.log-item-del').forEach(btn => {
    btn.addEventListener('click', async () => {
      await deleteFoodLog(Number(btn.dataset.id));
      showToast('Alimento eliminado');
      renderNutrition(date);
      if (date === todayStr()) renderDashboard();
    });
  });

  // Totales
  const totals = await getDayTotals(date);
  document.getElementById('n-total-cal').textContent  = Math.round(totals.calories);
  document.getElementById('n-total-prot').textContent = Math.round(totals.protein);
  document.getElementById('n-total-carb').textContent = Math.round(totals.carbs);
  document.getElementById('n-total-fat').textContent  = Math.round(totals.fats);

  // Favoritos
  await renderFavorites();
}

// ── Formulario de comida ─────────────────────────────────────────────────────
function initFoodForm() {
  const nameInput = document.getElementById('food-name');
  const addBtn    = document.getElementById('add-food-btn');
  const sugsEl    = document.getElementById('food-suggestions');

  // Autocompletar desde favoritos
  nameInput.addEventListener('input', async () => {
    const val = nameInput.value.trim().toLowerCase();
    if (!val) { sugsEl.classList.add('hidden'); return; }
    const favs = await getFavoriteFoods();
    const matches = favs.filter(f => f.name.toLowerCase().includes(val));
    if (matches.length === 0) { sugsEl.classList.add('hidden'); return; }

    sugsEl.classList.remove('hidden');
    sugsEl.innerHTML = matches.map(f => `
      <div class="suggestion-item" data-id="${f.id}">
        ${escHtml(f.name)}
        <div class="sug-macros">${f.calories}kcal · ${f.protein}P · ${f.carbs}C · ${f.fats}G</div>
      </div>`).join('');

    sugsEl.querySelectorAll('.suggestion-item').forEach(item => {
      item.addEventListener('click', () => {
        const fav = matches.find(f => f.id === Number(item.dataset.id));
        if (!fav) return;
        nameInput.value = fav.name;
        document.getElementById('food-cal').value     = fav.calories;
        document.getElementById('food-protein').value = fav.protein;
        document.getElementById('food-carbs').value   = fav.carbs;
        document.getElementById('food-fats').value    = fav.fats;
        document.getElementById('food-qty').value     = fav.qty || 100;
        sugsEl.classList.add('hidden');
      });
    });
  });

  document.addEventListener('click', e => {
    if (!sugsEl.contains(e.target) && e.target !== nameInput) {
      sugsEl.classList.add('hidden');
    }
  });

  addBtn.addEventListener('click', async () => {
    const name = document.getElementById('food-name').value.trim();
    if (!name) { showToast('Escribe el nombre del alimento'); return; }

    const entry = {
      date:     getPickerDate('nutrition-date'),
      name,
      qty:      document.getElementById('food-qty').value,
      calories: document.getElementById('food-cal').value,
      protein:  document.getElementById('food-protein').value,
      carbs:    document.getElementById('food-carbs').value,
      fats:     document.getElementById('food-fats').value,
    };

    await addFoodLog(entry);

    // Guardar favorito si está marcado
    if (document.getElementById('food-favorite').checked) {
      await saveFavoriteFood(entry);
    }

    resetFoodForm();
    showToast(`${name} registrado`);
    renderNutrition(entry.date);
    if (entry.date === todayStr()) renderDashboard();
  });
}

function resetFoodForm() {
  document.getElementById('food-name').value    = '';
  document.getElementById('food-qty').value     = '100';
  document.getElementById('food-cal').value     = '0';
  document.getElementById('food-protein').value = '0';
  document.getElementById('food-carbs').value   = '0';
  document.getElementById('food-fats').value    = '0';
  document.getElementById('food-favorite').checked = false;
}

async function renderFavorites() {
  const favs = await getFavoriteFoods();
  const list = document.getElementById('favorites-list');
  if (favs.length === 0) {
    list.innerHTML = '<span class="muted" style="font-size:0.75rem">Sin favoritos guardados</span>';
    return;
  }
  list.innerHTML = favs.map(f => `
    <div class="fav-item" data-id="${f.id}">
      <div>
        <div class="fav-name">${escHtml(f.name)}</div>
        <div class="fav-macros">${f.calories}kcal · ${f.protein}g P · ${f.carbs}g C · ${f.fats}g G</div>
      </div>
      <button class="fav-del" data-id="${f.id}" title="Eliminar favorito">✕</button>
    </div>`).join('');

  // Click en favorito → cargar en formulario
  list.querySelectorAll('.fav-item').forEach(item => {
    item.addEventListener('click', e => {
      if (e.target.classList.contains('fav-del')) return;
      const fav = favs.find(f => f.id === Number(item.dataset.id));
      if (!fav) return;
      document.getElementById('food-name').value    = fav.name;
      document.getElementById('food-cal').value     = fav.calories;
      document.getElementById('food-protein').value = fav.protein;
      document.getElementById('food-carbs').value   = fav.carbs;
      document.getElementById('food-fats').value    = fav.fats;
      document.getElementById('food-qty').value     = fav.qty || 100;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  list.querySelectorAll('.fav-del').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      await deleteFavorite(Number(btn.dataset.id));
      renderFavorites();
    });
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// ENTRENAMIENTO
// ══════════════════════════════════════════════════════════════════════════════

async function renderWorkout(date) {
  const logs = await getWorkoutLogsByDate(date);
  const list = document.getElementById('workout-log-list');
  const unit = getWeightUnit();

  if (logs.length === 0) {
    list.innerHTML = '<div class="log-item"><span class="muted">Sin ejercicios registrados</span></div>';
    return;
  }

  list.innerHTML = logs.map(log => `
    <div class="workout-log-item" data-id="${log.id}" style="cursor:pointer">
      <div style="display:flex; justify-content:space-between; align-items:flex-start">
        <div class="workout-item-name">${escHtml(log.exercise)}</div>
        <div style="display:flex;gap:8px;align-items:center">
          <span style="font-size:0.6rem;letter-spacing:0.1em;color:var(--text-sub)">EDITAR</span>
          <button class="log-item-del" data-id="${log.id}" title="Eliminar">✕</button>
        </div>
      </div>
      <div class="workout-item-detail">
        <span>${log.sets} × ${log.reps} reps</span>
        <em> · </em>
        <span>${log.weight} ${unit}</span>
        <em> · </em>
        <span>RIR ${log.rir}</span>
        ${log.session_type ? `<em> · </em><span>${log.session_type}</span>` : ''}
        ${log.notes ? `<br/><em style="color:var(--text-sub)">${escHtml(log.notes)}</em>` : ''}
      </div>
    </div>`).join('');

  // Eliminar
  list.querySelectorAll('.log-item-del').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await deleteWorkoutLog(Number(btn.dataset.id));
      showToast('Ejercicio eliminado');
      renderWorkout(date);
      if (date === todayStr()) renderDashboard();
    });
  });

  // Editar in-place: click en el item carga sus datos en el formulario
  list.querySelectorAll('.workout-log-item').forEach(item => {
    item.addEventListener('click', async (e) => {
      if (e.target.classList.contains('log-item-del')) return;
      const id  = Number(item.dataset.id);
      const log = logs.find(l => l.id === id);
      if (!log) return;

      // Cargar valores en el formulario (sin cambiar posición del item en la lista)
      document.getElementById('ex-name').value          = log.exercise;
      document.getElementById('ex-weight').value        = log.weight;
      document.getElementById('ex-reps').value          = log.reps;
      document.getElementById('ex-sets').value          = log.sets;
      document.getElementById('ex-rir').value           = log.rir;
      document.getElementById('ex-notes').value         = log.notes || '';
      document.getElementById('workout-session-type').value = log.session_type || '';

      // Marcar el item como "en edición"
      list.querySelectorAll('.workout-log-item').forEach(i => i.style.borderColor = '');
      item.style.borderColor = 'var(--accent-hi)';

      // Cambiar botón a "ACTUALIZAR" y guardar el id en edición
      const addBtn = document.getElementById('add-exercise-btn');
      addBtn.textContent    = 'ACTUALIZAR EJERCICIO';
      addBtn.dataset.editId = id;

      // Scroll al formulario
      document.querySelector('#view-workout .form-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

/** Actualiza los labels de peso según la unidad seleccionada */
function updateWeightLabel(unit) {
  document.querySelectorAll('.weight-unit-label').forEach(el => {
    el.textContent = `PESO (${unit})`;
  });
}

function getWeightUnit() {
  return localStorage.getItem('fletcher_weight_unit') || 'kg';
}

function initWorkoutForm() {
  const nameInput = document.getElementById('ex-name');
  const addBtn    = document.getElementById('add-exercise-btn');
  const sugsEl    = document.getElementById('ex-suggestions');

  // Inicializar selector de unidades
  const unitSelect = document.getElementById('weight-unit');
  const savedUnit  = localStorage.getItem('fletcher_weight_unit') || 'kg';
  unitSelect.value = savedUnit;
  updateWeightLabel(savedUnit);

  unitSelect.addEventListener('change', () => {
    localStorage.setItem('fletcher_weight_unit', unitSelect.value);
    updateWeightLabel(unitSelect.value);
  });

  // Autocompletar ejercicios previos
  nameInput.addEventListener('input', async () => {
    const val = nameInput.value.trim().toLowerCase();
    if (!val) { sugsEl.classList.add('hidden'); return; }
    const exercises = await getUniqueExercises();
    const matches = exercises.filter(e => e.toLowerCase().includes(val));
    if (matches.length === 0) { sugsEl.classList.add('hidden'); return; }

    sugsEl.classList.remove('hidden');
    sugsEl.innerHTML = matches.map(ex => `
      <div class="suggestion-item">${escHtml(ex)}</div>`).join('');

    sugsEl.querySelectorAll('.suggestion-item').forEach((item, idx) => {
      item.addEventListener('click', async () => {
        nameInput.value = matches[idx];
        sugsEl.classList.add('hidden');
        // Autocargar último peso/reps para ese ejercicio
        const hist = await getExerciseHistory(matches[idx]);
        if (hist.length > 0) {
          const last = hist[hist.length - 1];
          document.getElementById('ex-weight').value = last.weight;
          document.getElementById('ex-reps').value   = last.reps;
          document.getElementById('ex-sets').value   = last.sets || 3;
          document.getElementById('ex-rir').value    = last.rir;
        }
      });
    });
  });

  document.addEventListener('click', e => {
    if (!sugsEl.contains(e.target) && e.target !== nameInput) {
      sugsEl.classList.add('hidden');
    }
  });

  addBtn.addEventListener('click', async () => {
    const exercise = nameInput.value.trim();
    if (!exercise) { showToast('Escribe el nombre del ejercicio'); return; }

    const date = getPickerDate('workout-date');
    const entry = {
      date,
      session_type: document.getElementById('workout-session-type').value,
      exercise,
      weight: document.getElementById('ex-weight').value,
      reps:   document.getElementById('ex-reps').value,
      sets:   document.getElementById('ex-sets').value,
      rir:    Number(document.getElementById('ex-rir').value),
      notes:  document.getElementById('ex-notes').value.trim(),
    };

    const editId = addBtn.dataset.editId ? Number(addBtn.dataset.editId) : null;

    if (editId) {
      // MODO EDICIÓN — actualizar registro existente sin cambiar su posición en la lista
      await db.workout_logs.update(editId, {
        session_type: entry.session_type,
        exercise:     entry.exercise,
        weight:       Number(entry.weight) || 0,
        reps:         Number(entry.reps)   || 0,
        sets:         Number(entry.sets)   || 1,
        rir:          Number(entry.rir),
        notes:        entry.notes,
      });
      showToast(`${exercise} actualizado`);
    } else {
      // MODO CREACIÓN — agregar nuevo registro
      await addWorkoutLog(entry);
      await saveFavoriteExercise(exercise);
      showToast(`${exercise} registrado`);
    }

    resetWorkoutForm();
    renderWorkout(date);
    if (date === todayStr()) renderDashboard();
  });
}

function resetWorkoutForm() {
  document.getElementById('ex-name').value   = '';
  document.getElementById('ex-weight').value = '0';
  document.getElementById('ex-reps').value   = '8';
  document.getElementById('ex-sets').value   = '3';
  document.getElementById('ex-rir').value    = '2';
  document.getElementById('ex-notes').value  = '';
  // Resetear botón de modo edición → modo creación
  const btn = document.getElementById('add-exercise-btn');
  btn.textContent = 'REGISTRAR EJERCICIO';
  delete btn.dataset.editId;
  // Quitar highlight del item en edición
  document.querySelectorAll('.workout-log-item').forEach(i => i.style.borderColor = '');
}

// ══════════════════════════════════════════════════════════════════════════════
// HISTORIAL
// ══════════════════════════════════════════════════════════════════════════════

function initHistoryTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(tabId).classList.add('active');
      renderActiveTab();
    });
  });
}

function renderActiveTab() {
  const active = document.querySelector('#view-history .tab-btn.active');
  if (!active) return;
  const tabId = active.dataset.tab;
  if (tabId === 'history-nutrition') renderNutritionHistory();
  if (tabId === 'history-workout')   renderWorkoutHistory();
  if (tabId === 'history-progress')  renderProgressTab();
}

async function renderNutritionHistory() {
  const history = await getNutritionHistory(30);
  const list    = document.getElementById('nutrition-history-list');

  if (history.length === 0) {
    list.innerHTML = '<div class="log-item"><span class="muted">Sin historial</span></div>';
    return;
  }

  list.innerHTML = history.map(day => `
    <div class="history-day-block">
      <div class="history-day-header">${formatDateES(day.date)}</div>
      <div class="log-item">
        <div class="log-item-macros" style="text-align:left; flex:1">
          <span>${Math.round(day.calories)}</span>kcal &nbsp;·&nbsp;
          <span>${Math.round(day.protein)}</span>g P &nbsp;·&nbsp;
          <span>${Math.round(day.carbs)}</span>g C &nbsp;·&nbsp;
          <span>${Math.round(day.fats)}</span>g G
        </div>
      </div>
      ${day.items.map(item => `
        <div class="log-item" style="border-top:none; padding: 6px 14px;">
          <div class="log-item-name" style="font-size:0.75rem">${escHtml(item.name)}</div>
          <div class="log-item-macros" style="font-size:0.65rem">
            <span>${Math.round(item.calories)}</span>kcal
          </div>
        </div>`).join('')}
    </div>`).join('');
}

async function renderWorkoutHistory() {
  const history = await getWorkoutHistory(30);
  const list    = document.getElementById('workout-history-list');

  if (history.length === 0) {
    list.innerHTML = '<div class="log-item"><span class="muted">Sin historial</span></div>';
    return;
  }

  list.innerHTML = history.map(day => `
    <div class="history-day-block">
      <div class="history-day-header">${formatDateES(day.date)}${day.session_type ? ' — ' + day.session_type : ''}</div>
      ${day.exercises.map(ex => `
        <div class="workout-log-item" style="border-top:none">
          <div class="workout-item-name">${escHtml(ex.exercise)}</div>
          <div class="workout-item-detail">
            ${ex.sets}×${ex.reps} @ ${ex.weight}${getWeightUnit()} — RIR ${ex.rir}
            ${ex.notes ? `<em> | ${escHtml(ex.notes)}</em>` : ''}
          </div>
        </div>`).join('')}
    </div>`).join('');
}

async function renderProgressTab() {
  const select = document.getElementById('progress-exercise-select');
  const exercises = await getUniqueExercises();

  // Populate select
  select.innerHTML = '<option value="">— SELECCIONAR EJERCICIO —</option>'
    + exercises.map(ex => `<option value="${escHtml(ex)}">${escHtml(ex)}</option>`).join('');

  select.addEventListener('change', () => renderProgressChart(select.value));
}

async function renderProgressChart(exerciseName) {
  const container = document.getElementById('progress-chart-container');
  const tableEl   = document.getElementById('progress-table');

  if (!exerciseName) {
    container.style.display = 'none';
    tableEl.innerHTML = '';
    return;
  }

  const history = await getExerciseHistory(exerciseName);
  container.style.display = 'block';

  const labels  = history.map(h => h.date.slice(5)); // MM-DD
  const weights = history.map(h => h.weight);
  const volumes = history.map(h => h.weight * h.reps * h.sets); // volumen total

  // Destruir chart previo si existe
  if (progressChart) {
    progressChart.destroy();
    progressChart = null;
  }

  const ctx = document.getElementById('progress-chart').getContext('2d');
  progressChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Peso (kg)',
          data: weights,
          borderColor: '#8b0000',
          backgroundColor: 'rgba(139,0,0,0.1)',
          tension: 0.3,
          pointRadius: 4,
          pointBackgroundColor: '#c0392b',
        },
        {
          label: 'Volumen (kg×reps×series)',
          data: volumes,
          borderColor: '#444',
          backgroundColor: 'rgba(68,68,68,0.1)',
          tension: 0.3,
          pointRadius: 3,
          pointBackgroundColor: '#666',
          yAxisID: 'y2',
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#666',
            font: { family: 'Courier New', size: 10 },
          }
        }
      },
      scales: {
        x: {
          ticks: { color: '#444', font: { family: 'Courier New', size: 9 } },
          grid: { color: '#1a1a1a' }
        },
        y: {
          ticks: { color: '#444', font: { family: 'Courier New', size: 9 } },
          grid: { color: '#1a1a1a' }
        },
        y2: {
          position: 'right',
          ticks: { color: '#333', font: { family: 'Courier New', size: 9 } },
          grid: { display: false }
        }
      }
    }
  });

  // Tabla de datos
  tableEl.innerHTML = [...history].reverse().map(h => `
    <div class="workout-log-item" style="${h === history[history.length-1] ? 'border-color:var(--accent)' : ''}">
      <div class="workout-item-detail" style="display:flex; justify-content:space-between">
        <span style="color:var(--text-dim)">${formatDateES(h.date)}</span>
        <span class="mono">${h.sets}×${h.reps} @ <strong>${h.weight}${getWeightUnit()}</strong> — RIR ${h.rir}</span>
      </div>
    </div>`).join('');
}

// ══════════════════════════════════════════════════════════════════════════════
// EXPORTAR CSV
// ══════════════════════════════════════════════════════════════════════════════

function initExport() {
  document.getElementById('export-btn').addEventListener('click', async () => {
    await exportAllToCSV();
    showToast('CSV exportado');
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// NOTIFICACIONES
// ══════════════════════════════════════════════════════════════════════════════

async function requestNotificationPermission() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    // Solo preguntar si el usuario lleva un día en la app
    const firstVisit = localStorage.getItem('fletcher_first_visit');
    if (!firstVisit) {
      localStorage.setItem('fletcher_first_visit', todayStr());
      return;
    }
    await Notification.requestPermission();
  }
  scheduleReminder();
}

function scheduleReminder() {
  if (Notification.permission !== 'granted') return;

  // Recordatorio a las 8am y 8pm
  const checkAndNotify = () => {
    const now = new Date();
    const hour = now.getHours();
    const lastKey = `fletcher_notif_${todayStr()}_${hour < 12 ? 'am' : 'pm'}`;
    if (localStorage.getItem(lastKey)) return;

    if (hour === 8 || hour === 20) {
      const msg = hour === 8
        ? 'Registra tu peso matutino. El día comienza con datos.'
        : 'No olvides registrar tus comidas de hoy.';
      new Notification('FLETCHER LOG', { body: msg, icon: 'icon-192.png' });
      localStorage.setItem(lastKey, '1');
    }
  };

  setInterval(checkAndNotify, 60 * 1000);
  checkAndNotify();
}

// ══════════════════════════════════════════════════════════════════════════════
// PWA INSTALL
// ══════════════════════════════════════════════════════════════════════════════

function initPWAInstall() {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    showInstallBanner();
  });
}

function showInstallBanner() {
  const banner = document.createElement('div');
  banner.id = 'install-banner';
  banner.innerHTML = `
    <span>Instalar como app</span>
    <button id="install-btn">INSTALAR</button>
  `;
  document.body.appendChild(banner);

  document.getElementById('install-btn').addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    banner.remove();
    if (outcome === 'accepted') showToast('App instalada');
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// UTILS
// ══════════════════════════════════════════════════════════════════════════════

/** Muestra un toast de notificación temporal */
function showToast(msg, duration = 2200) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.add('hidden'), duration);
}

/** Escapa HTML para prevenir XSS */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Formatea fecha YYYY-MM-DD a texto legible en español */
function formatDateES(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-MX', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  }).toUpperCase();
}
