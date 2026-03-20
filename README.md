## Esto es slop de IA no es parte de mi portafolio y solo tiene usos personales


# FLETCHER LOG

> *"Not my tempo."*

Registro personal de entrenamiento y nutrición. Sin gráficas motivacionales. Sin colores de app de fitness. Solo datos, números y registros duros.

Inspirado en la disciplina brutal del personaje Terrence Fletcher de *Whiplash*.

---

## Características

- **Dashboard diario** — peso matutino, calorías, macros, entrenamiento del día y vista de semana
- **Log de nutrición** — calorías, proteína, carbs y grasas. Favoritos para registro rápido
- **Log de entrenamiento** — peso, reps, series, RIR. Autocompletar desde historial
- **Historial completo** — agrupado por día. Gráfica de progreso por ejercicio (peso y volumen)
- **Funciona 100% offline** — Service Worker + IndexedDB. Sin servidores, sin cuentas
- **Exportar a CSV** — todos tus datos en un archivo
- **Instalable como PWA** — funciona como app en móvil

---

## Instalación y uso local

### Opción 1 — Servidor HTTP simple (recomendado)

La app necesita ser servida por HTTP (no `file://`) para que el Service Worker funcione.

**Con Python** (viene instalado en Mac y Linux):

```bash
# Descomprimir el zip y entrar a la carpeta
unzip fletcher-log.zip
cd fletcher-log

# Python 3
python3 -m http.server 8080

# Abrir en el navegador
# http://localhost:8080
```

**Con Node.js:**

```bash
npx serve .
# o
npx http-server . -p 8080
```

**Con VS Code:**
Instala la extensión *Live Server* y haz click en "Go Live".

### Opción 2 — Netlify Drop (gratis, sin cuenta)

1. Ve a [netlify.com/drop](https://app.netlify.com/drop)
2. Arrastra la carpeta `fletcher-log/` al sitio
3. Obtén una URL pública en segundos

### Instalar como App (PWA)

- **Android (Chrome):** Abre la URL → menú ⋮ → "Agregar a pantalla de inicio"
- **iOS (Safari):** Abre la URL → compartir → "Agregar a pantalla de inicio"
- **Desktop (Chrome/Edge):** Aparece ícono de instalación en la barra de direcciones

---

## Estructura de archivos

```
fletcher-log/
├── index.html      — Estructura HTML, vistas y formularios
├── style.css       — Tema oscuro, tipografía monoespaciada, diseño mobile-first
├── app.js          — Lógica de UI: navegación, formularios, renders
├── db.js           — Capa de datos con Dexie.js (IndexedDB)
├── sw.js           — Service Worker (cache offline)
├── manifest.json   — Configuración PWA
├── icon-192.png    — Ícono de app (192×192)
├── icon-512.png    — Ícono de app (512×512)
└── README.md       — Este archivo
```

---

## Uso

### Dashboard (HOY)
- Ver resumen del día actual
- Tocar **REGISTRAR** para anotar el peso matutino
- La frase de Fletcher cambia cada vez que recargas

### Comidas (NUTRICIÓN)
1. Escribe el nombre del alimento
2. Ajusta cantidad, calorías y macros con los botones +/−
3. Marca **GUARDAR COMO FAVORITO** para acceso rápido en el futuro
4. Toca un favorito para cargarlo automáticamente en el formulario
5. Cambia la fecha con el selector para ver o agregar en otro día

### Entrenamiento (ENTRENO)
1. Selecciona el tipo de sesión (Lower A, Upper Push, etc.)
2. Escribe el nombre del ejercicio — autocompleta desde tu historial
3. Al seleccionar un ejercicio previo, carga automáticamente el último peso/reps usado
4. Ajusta peso, reps, series y RIR
5. Agrega notas opcionales

### Historial
- **NUTRICIÓN** — resumen de calorías y macros por día (últimos 30 días)
- **ENTRENO** — sesiones y ejercicios por día
- **PROGRESO** — selecciona un ejercicio para ver gráfica de peso y volumen a lo largo del tiempo

### Exportar
- Toca el botón **⬇** en la esquina superior derecha
- Descarga un CSV con todas tus comidas, entrenamientos y pesos

---

## Tecnologías usadas

| Tecnología | Versión | Uso |
|---|---|---|
| HTML5 / CSS3 / JS ES6+ | — | Base de la app |
| [Dexie.js](https://dexie.org/) | 3.2.4 | IndexedDB (base de datos local) |
| [Chart.js](https://www.chartjs.org/) | 4.4.0 | Gráfica de progreso por ejercicio |
| Service Worker API | — | Cache offline / PWA |

Sin frameworks JS. Sin build tools. Sin npm. Solo abre el archivo y funciona.

---

## Base de datos local

Los datos se guardan en **IndexedDB** del navegador, bajo la key `FletcherLogDB`.

| Tabla | Campos |
|---|---|
| `food_logs` | fecha, nombre, cantidad, calorías, proteína, carbs, grasas |
| `workout_logs` | fecha, sesión, ejercicio, peso, reps, series, rir, notas |
| `daily_summary` | fecha, peso_matutino |
| `favorites` | tipo (food/exercise), nombre y macros |

Para hacer backup: usa el botón de exportar CSV. Para migrar entre dispositivos: importa el CSV manualmente (futura versión).

---

## Próximas versiones (roadmap)

- [ ] Importar CSV para restaurar datos
- [ ] Metas de macros configurables (con barra de progreso)
- [ ] Unidades en lbs además de kg
- [ ] Sincronización opcional (Supabase o similar)
- [ ] Templates de sesiones (guardar "Upper Push A" completo)
- [ ] Temporizador de descanso entre series

---

## Filosofía de diseño

Sin emojis de fuego. Sin colores neón. Sin frases de "you've got this".

Si registraste, registraste. Si no, no hay datos. Los datos no mienten; tú sí puedes mentirte.

*"The data doesn't care about your excuses."*
