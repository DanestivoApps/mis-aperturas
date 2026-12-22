import '@fontsource-variable/sn-pro';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import './styles/base.css';
import './styles/glass.css';
import './styles/screens.css';

import { applyBoardTheme } from './board.js';
import { closeDialogs } from './dom.js';
import { startAutoSync } from './sync.js';
import { renderHome } from './views/home.js';
import { renderEditor } from './views/editor.js';
import { renderTrain } from './views/train.js';
import { renderStats } from './views/stats.js';
import { renderSettings } from './views/settings.js';
import { renderGames } from './views/games.js';
import { renderLibrary } from './views/library.js';
import { renderDrill } from './views/drill.js';
import { renderPlan } from './views/plan.js';
import { renderPlay } from './views/play.js';
import { reviewGame } from './views/games.js';
import { renderTactics } from './views/tactics.js';
import { renderLesson } from './views/lesson.js';
import { renderOpening } from './views/opening.js';
import { applyTheme, watchSystemTheme } from './theme.js';
import { startPwa } from './pwa.js';
import { startGlass } from './glass.js';
import { getSettings } from './store.js';

const app = document.getElementById('app');
let cleanup = null;

const routes = [
  [/^#\/apertura\/([^/?]+)/, (el, match) => renderOpening(el, { id: match[1] })],
  [/^#\/leccion\/([^/?]+)\/(\d+)/, (el, match, query) => renderLesson(el, { id: match[1], n: match[2], hoy: query.get('hoy') === '1' })],
  [/^#\/editar\/([^/?]+)/, (el, match, query) => renderEditor(el, { id: match[1], ruta: query.get('ruta') ?? '' })],
  [/^#\/entrenar\/([^/?]+)/, (el, match, query) =>
    renderTrain(el, {
      id: match[1],
      modo: query.get('modo') ?? 'repaso',
      desde: query.get('desde') ?? '',
      todo: query.get('todo') === '1',
      nivel: query.has('nivel') ? Number(query.get('nivel')) : null,
    })],
  [/^#\/probar\/([^/?]+)/, (el, match, query) =>
    renderTrain(el, {
      curso: match[1],
      nivel: query.has('nivel') ? Number(query.get('nivel')) : null,
      todas: query.get('lineas') === 'todas',
      trampas: query.get('trampas') === '1',
    })],
  [/^#\/revisar/, (el) => renderPlay(el, { game: reviewGame() })],
  [/^#\/jugar/, (el, match, query) => renderPlay(el, { fen: query.get('fen') ?? undefined, color: query.get('color') === 'black' ? 'black' : 'white' })],
  [/^#\/tacticas\/([^/?]+)/, (el, match, query) => renderTactics(el, { id: match[1], hoy: query.get('hoy') === '1' })],
  [/^#\/plan/, (el) => renderPlan(el)],
  [/^#\/contrarreloj\/([^/?]+)/, (el, match, query) =>
    renderDrill(el, { id: match[1], nivel: query.has('nivel') ? Number(query.get('nivel')) : null })],
  [/^#\/estadisticas/, (el) => renderStats(el)],
  [/^#\/partidas/, (el) => renderGames(el)],
  [/^#\/biblioteca/, (el, match, query) => renderLibrary(el, { q: query.get('q') })],
  [/^#\/ajustes/, (el) => renderSettings(el)],
  [/^/, (el) => renderHome(el)],
];

const TITLES = { plan: 'Plan de repertorio', biblioteca: 'Biblioteca', estadisticas: 'Progreso', partidas: 'Partidas', ajustes: 'Ajustes' };

// Cada pantalla empieza arriba. Si el navegador recupera la posición por su cuenta, lo hace a mitad de la
// animación de entrada y la página queda desplazada.
history.scrollRestoration = 'manual';

function route() {
  cleanup?.();
  cleanup = null;
  closeDialogs();
  app.replaceChildren();
  window.scrollTo(0, 0);
  const hash = location.hash || '#/';
  const [path, search = ''] = hash.split('?');
  const query = new URLSearchParams(search);
  // Pantallas de tablero (entrenar, editar...): en el móvil se ocultan las barras para dar sitio.
  // Antes de pintar, para que nada se mueva después.
  document.body.classList.toggle('focus', /^#\/(leccion|entrenar|editar|probar|contrarreloj|jugar|revisar|tacticas)/.test(path));
  for (const [pattern, view] of routes) {
    const match = path.match(pattern);
    if (match) {
      cleanup = view(app, match, query) ?? null;
      break;
    }
  }
  // Marca la sección activa en la barra superior.
  const section = path.startsWith('#/probar')
    ? 'biblioteca'
    : path.startsWith('#/revisar') ? 'partidas'
    : path.startsWith('#/apertura') || (path.startsWith('#/tacticas') && query.get('hoy') !== '1') ? 'biblioteca'
    : ['biblioteca', 'estadisticas', 'partidas', 'ajustes', 'plan'].find((s) => path.startsWith(`#/${s}`)) ?? 'home';
  const nav = document.querySelector('.nav');
  const tabs = [...nav.querySelectorAll('a')];
  const before = tabs.findIndex((a) => a.classList.contains('on'));
  const now = tabs.findIndex((a) => a.dataset.section === section);
  if (before >= 0 && now !== before) nav.dataset.dir = now > before ? 'right' : 'left'; // la gota se estira hacia donde va
  tabs.forEach((a, i) => a.classList.toggle('on', i === now));
  document.title = TITLES[section] ? `${TITLES[section]} · Mis Aperturas` : 'Mis Aperturas';
}

// Cierra los menús desplegables al hacer clic fuera de ellos o con Escape.
document.addEventListener('click', (e) => {
  for (const menu of document.querySelectorAll('details.menu[open]')) {
    if (!menu.contains(e.target)) menu.open = false;
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const menu of document.querySelectorAll('details.menu[open]')) menu.open = false;
});

applyTheme();
watchSystemTheme();
applyBoardTheme();
startGlass(getSettings().glass);
window.addEventListener('hashchange', route);
route();

// Si llegan cambios de otro dispositivo, se redibujan las pantallas de consulta
// (no el editor ni el entrenamiento, para no interrumpirte).
startAutoSync(() => {
  const hash = location.hash || '#/';
  if (/^#\/?(biblioteca|estadisticas)?$/.test(hash)) route();
});

// En la versión publicada, la app se puede instalar y usar sin conexión.
if (import.meta.env.PROD && 'serviceWorker' in navigator) startPwa();
