/**
 * db.js — Capa de base de datos con Dexie.js (IndexedDB)
 * Fletcher Log · Database layer
 *
 * Tablas:
 *   food_logs      — registros de comidas por día
 *   workout_logs   — registros de ejercicios por día
 *   daily_summary  — resumen diario (peso, totales)
 *   favorites      — alimentos y ejercicios favoritos
 */

// ── Inicializar DB ──────────────────────────────────────────────────────────
const db = new Dexie('FletcherLogDB');

db.version(1).stores({
  food_logs:     '++id, date, name, qty, calories, protein, carbs, fats',
  workout_logs:  '++id, date, session_type, exercise, weight, reps, sets, rir, notes',
  daily_summary: '++id, &date, morning_weight, total_calories, total_protein, workout_done',
  favorites:     '++id, type, name',
  // type: 'food' | 'exercise'
});

// ── Helpers de fecha ────────────────────────────────────────────────────────

/** Retorna la fecha de hoy en formato YYYY-MM-DD usando hora LOCAL
 *  .toISOString() usa UTC y puede devolver "ayer" en zonas UTC-X antes del mediodia */
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Formatea un objeto Date a YYYY-MM-DD */
function dateStr(d) {
  return d instanceof Date
    ? `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`
    : String(d).slice(0, 10);
}

// ── food_logs ───────────────────────────────────────────────────────────────

/** Agrega una entrada de alimento */
async function addFoodLog(entry) {
  return db.food_logs.add({
    date:     entry.date || todayStr(),
    name:     entry.name,
    qty:      Number(entry.qty)      || 0,
    calories: Number(entry.calories) || 0,
    protein:  Number(entry.protein)  || 0,
    carbs:    Number(entry.carbs)    || 0,
    fats:     Number(entry.fats)     || 0,
  });
}

/** Devuelve todos los registros de comidas para una fecha */
async function getFoodLogsByDate(date) {
  return db.food_logs.where('date').equals(date).toArray();
}

/** Elimina un registro de comida por id */
async function deleteFoodLog(id) {
  return db.food_logs.delete(id);
}

/** Totales de macros para una fecha */
async function getDayTotals(date) {
  const logs = await getFoodLogsByDate(date);
  return logs.reduce((acc, l) => {
    acc.calories += l.calories;
    acc.protein  += l.protein;
    acc.carbs    += l.carbs;
    acc.fats     += l.fats;
    return acc;
  }, { calories: 0, protein: 0, carbs: 0, fats: 0 });
}

/** Historial de nutrición agrupado por fecha (últimos N días) */
async function getNutritionHistory(days = 30) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = dateStr(cutoff);
  const logs = await db.food_logs
    .where('date').aboveOrEqual(cutoffStr)
    .toArray();

  // Agrupar por fecha
  const map = {};
  for (const l of logs) {
    if (!map[l.date]) map[l.date] = { calories: 0, protein: 0, carbs: 0, fats: 0, items: [] };
    map[l.date].calories += l.calories;
    map[l.date].protein  += l.protein;
    map[l.date].carbs    += l.carbs;
    map[l.date].fats     += l.fats;
    map[l.date].items.push(l);
  }
  // Ordenar descendente
  return Object.entries(map)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, data]) => ({ date, ...data }));
}

// ── workout_logs ────────────────────────────────────────────────────────────

/** Agrega una entrada de ejercicio */
async function addWorkoutLog(entry) {
  return db.workout_logs.add({
    date:         entry.date         || todayStr(),
    session_type: entry.session_type || '',
    exercise:     entry.exercise,
    weight:       Number(entry.weight) || 0,
    reps:         Number(entry.reps)   || 0,
    sets:         Number(entry.sets)   || 1,
    rir:          entry.rir !== undefined && entry.rir !== '' ? Number(entry.rir) : 2,
    notes:        entry.notes         || '',
  });
}

/** Registros de entreno para una fecha */
async function getWorkoutLogsByDate(date) {
  return db.workout_logs.where('date').equals(date).toArray();
}

/** Elimina un registro de ejercicio por id */
async function deleteWorkoutLog(id) {
  return db.workout_logs.delete(id);
}

/** Historial de un ejercicio específico para gráfica de progreso */
async function getExerciseHistory(exerciseName) {
  const all = await db.workout_logs
    .where('exercise').equalsIgnoreCase(exerciseName)
    .toArray();
  return all.sort((a, b) => a.date.localeCompare(b.date));
}

/** Lista de ejercicios únicos en la DB */
async function getUniqueExercises() {
  const all = await db.workout_logs.toArray();
  return [...new Set(all.map(l => l.exercise))].sort();
}

/** Historial de entrenos agrupado por fecha */
async function getWorkoutHistory(days = 30) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = dateStr(cutoff);
  const logs = await db.workout_logs
    .where('date').aboveOrEqual(cutoffStr)
    .toArray();

  const map = {};
  for (const l of logs) {
    if (!map[l.date]) map[l.date] = { session_type: l.session_type, exercises: [] };
    map[l.date].exercises.push(l);
  }
  return Object.entries(map)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, data]) => ({ date, ...data }));
}

// ── daily_summary ────────────────────────────────────────────────────────────

/** Lee el resumen de un día (puede no existir) */
async function getDailySummary(date) {
  return db.daily_summary.where('date').equals(date).first();
}

/** Guarda o actualiza el peso matutino */
async function saveMorningWeight(date, weight) {
  const existing = await getDailySummary(date);
  if (existing) {
    return db.daily_summary.update(existing.id, { morning_weight: weight });
  } else {
    return db.daily_summary.add({
      date,
      morning_weight:   weight,
      total_calories:   0,
      total_protein:    0,
      workout_done:     false,
    });
  }
}

/** Devuelve totales de calorías para los últimos 7 días (para vista semana) */
async function getWeekCalories() {
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = dateStr(d);
    const totals = await getDayTotals(ds);
    result.push({ date: ds, ...totals, dayLabel: ['D','L','M','M','J','V','S'][d.getDay()] });
  }
  return result;
}

// ── favorites ───────────────────────────────────────────────────────────────

/** Guarda un alimento favorito */
async function saveFavoriteFood(food) {
  // Verificar que no exista ya con mismo nombre
  const exists = await db.favorites
    .where('type').equals('food')
    .and(f => f.name.toLowerCase() === food.name.toLowerCase())
    .first();
  if (exists) return;
  return db.favorites.add({ type: 'food', ...food });
}

/** Devuelve todos los alimentos favoritos */
async function getFavoriteFoods() {
  return db.favorites.where('type').equals('food').toArray();
}

/** Elimina un favorito */
async function deleteFavorite(id) {
  return db.favorites.delete(id);
}

/** Guarda un ejercicio favorito / frecuente */
async function saveFavoriteExercise(name) {
  const exists = await db.favorites
    .where('type').equals('exercise')
    .and(f => f.name.toLowerCase() === name.toLowerCase())
    .first();
  if (exists) return;
  return db.favorites.add({ type: 'exercise', name });
}

/** Devuelve todos los ejercicios favoritos */
async function getFavoriteExercises() {
  return db.favorites.where('type').equals('exercise').toArray();
}

// ── Exportar a CSV ──────────────────────────────────────────────────────────

/** Genera un CSV con todos los datos y lo descarga */
async function exportAllToCSV() {
  const foods    = await db.food_logs.toArray();
  const workouts = await db.workout_logs.toArray();
  const summaries = await db.daily_summary.toArray();

  let csv = '';

  // ── Food logs ──
  csv += '=== REGISTRO DE COMIDAS ===\n';
  csv += 'fecha,nombre,cantidad,calorias,proteina,carbs,grasas\n';
  for (const f of foods) {
    csv += `${f.date},"${f.name}",${f.qty},${f.calories},${f.protein},${f.carbs},${f.fats}\n`;
  }

  csv += '\n=== REGISTRO DE ENTRENAMIENTO ===\n';
  csv += 'fecha,sesion,ejercicio,peso_kg,reps,series,rir,notas\n';
  for (const w of workouts) {
    csv += `${w.date},"${w.session_type}","${w.exercise}",${w.weight},${w.reps},${w.sets},${w.rir},"${w.notes}"\n`;
  }

  csv += '\n=== RESUMEN DIARIO ===\n';
  csv += 'fecha,peso_matutino_kg\n';
  for (const s of summaries) {
    csv += `${s.date},${s.morning_weight || ''}\n`;
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `fletcher-log-${todayStr()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
