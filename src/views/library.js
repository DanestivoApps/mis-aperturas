// Biblioteca: todas las aperturas, agrupadas por lo que decides antes de empezar la partida.
import { h, fill } from '../dom.js';
import { COURSES } from '../library.js';
import { repStats } from '../repertoire.js';
import { miniBoard, courseFen } from '../miniboard.js';
import { ownedFrom } from '../courses.js';

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'white', label: 'Blancas' },
  { id: 'black', label: 'Negras' },
  { id: 'mine', label: 'Mías' },
];

// Los cursos se agrupan por lo que decides antes de empezar la partida:
// con blancas, tu primera jugada; con negras, la del rival.
const GROUPS = [
  { id: 'w-e4', title: 'Con blancas, empiezas 1.e4' },
  { id: 'w-d4', title: 'Con blancas, empiezas 1.d4' },
  { id: 'w-other', title: 'Con blancas, otras salidas' },
  { id: 'b-e4', title: 'Con negras, contra 1.e4' },
  { id: 'b-d4', title: 'Con negras, contra 1.d4' },
  { id: 'b-other', title: 'Con negras, contra otras salidas' },
  { id: 'g-white', title: 'Gambitos de internet, con blancas' },
  { id: 'g-black', title: 'Gambitos de internet, con negras' },
];

export function courseGroup(course) {
  if (course.gambit) return course.color === 'white' ? 'g-white' : 'g-black';
  if (course.color === 'white') {
    const first = course.levels[0].match(/^1\. (\S+)/)?.[1];
    return first === 'e4' ? 'w-e4' : first === 'd4' ? 'w-d4' : 'w-other';
  }
  return course.against.startsWith('1.e4') ? 'b-e4' : course.against.startsWith('1.d4') ? 'b-d4' : 'b-other';
}

function passesFilter(course) {
  if (filter === 'mine') return Boolean(ownedFrom(course.id));
  return filter === 'all' || course.color === filter;
}

let filter = 'all';
let query = '';

// Para buscar sin importar tildes ni mayúsculas.
const normalize = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function matches(course, q) {
  if (!q.trim()) return true;
  const haystack = normalize([course.name, course.against, course.tagline, course.intro, ...course.covers].join(' '));
  return normalize(q).trim().split(/\s+/).every((word) => haystack.includes(word));
}

export function renderLibrary(root, { q = null } = {}) {
  if (q != null) {
    query = q;
    filter = 'all';
  }
  let alive = true;
  let drawing = 0; // cada dibujo de la cuadrícula anula las tandas pendientes del anterior
  const grid = h('div', { class: 'course-grid' });
  const filterBtns = FILTERS.map((f) =>
    h('button', {
      type: 'button',
      class: `seg ${f.id === filter ? 'on' : ''}`,
      onClick: (e) => {
        filter = f.id;
        filterBtns.forEach((b) => b.classList.toggle('on', b === e.currentTarget));
        renderGrid();
      },
    }, f.label),
  );

  root.append(
    h('section', { class: 'page' },
      h('div', { class: 'page-head' },
        h('h1', null, 'Biblioteca'),
        h('p', { class: 'muted' },
          'Elige una con blancas y otra contra cada salida con negras. Cada curso empieza por lo esencial.'),
      ),
      h('div', { class: 'library-tools' },
        h('div', { class: 'segmented filter' }, filterBtns),
        h('input', {
          type: 'search',
          class: 'library-search',
          placeholder: 'Buscar: siciliana, 1.d4, gambito…',
          value: query,
          'aria-label': 'Buscar cursos',
          onInput: (e) => {
            query = e.target.value;
            renderGrid();
          },
        }),
      ),
      grid,
    ),
  );

  function groupHeading(group, count) {
    return h('h2', { class: 'course-group' }, group.title, h('span', { class: 'muted small' }, String(count)));
  }

  // `inBatches`: al abrir la pantalla, las tarjetas aparecen por tandas para que no se quede congelada.
  function renderGrid(inBatches = false) {
    const list = COURSES.filter((c) => passesFilter(c) && matches(c, query));
    drawing++;
    if (!list.length) {
      const text = filter === 'mine' && !query.trim()
        ? 'Aún no has añadido ningún curso: elige uno en «Todas».'
        : 'No hay cursos que coincidan con la búsqueda.';
      return fill(grid, h('p', { class: 'muted' }, text));
    }
    const items = GROUPS.flatMap((group) => {
      const courses = list.filter((c) => courseGroup(c) === group.id);
      return courses.length ? [() => groupHeading(group, courses.length), ...courses.map((c) => () => courseCard(c))] : [];
    });
    if (!inBatches) return fill(grid, items.map((make) => make()));
    fill(grid);
    const current = drawing;
    const addBatch = (start) => {
      if (!alive || current !== drawing) return;
      grid.append(...items.slice(start, start + 6).map((make) => make()));
      if (start + 6 < items.length) setTimeout(() => addBatch(start + 6), 0);
    };
    addBatch(0);
  }

  function courseCard(course) {
    const owned = ownedFrom(course.id);
    const stats = owned ? repStats(owned) : null;
    const pct = stats?.total ? Math.round((stats.learned / stats.total) * 100) : 0;
    return h('a', { class: `course-tile ${owned ? 'owned' : ''}`, href: `#/apertura/${owned?.id ?? course.id}` },
      miniBoard(courseFen(course), course.color),
      h('strong', null, course.name),
      h('span', { class: 'muted small' }, `Contra ${course.against}`),
      h('span', { class: 'course-line' }, course.tagline),
      owned
        ? h('span', { class: 'course-owned' },
            h('span', { class: 'progress', role: 'img', 'aria-label': `${pct}% aprendido` }, h('span', { style: `width:${pct}%` })),
            h('span', { class: 'small' }, `${pct}% aprendido`))
        : null,
    );
  }

  renderGrid(true);
  return () => {
    alive = false;
  };
}
