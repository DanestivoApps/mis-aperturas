// Hoy: qué hacer ahora, paso a paso, y cómo van tus aperturas.
import { h, fill, toast, openDialog } from '../dom.js';
import { getData, addRepertoire, streak, todayCount, updateSettings } from '../store.js';
import { newRepertoire, repStats } from '../repertoire.js';
import { coverageGaps, gameActions } from '../insights.js';
import { buildLessons, isLearned, lessonText } from '../lessons.js';
import { todaySteps, nextStep, PUZZLES_PER_DAY } from '../today.js';
import { actionList } from './actions.js';
import { loadReport, refreshReport } from '../partidas.js';
import { describeDue } from '../srs.js';
import { COURSES, getCourse } from '../library.js';
import { icon } from '../icons.js';
import { san } from '../notation.js';
import { miniBoard, courseFen, repFen } from '../miniboard.js';
import { outdatedReps, updateCourse, updateMessage } from '../courses.js';
import { rerender } from './rep-menu.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function renderHome(root) {
  const reps = getData().repertoires;
  const page = h('section', { class: 'page home' });
  root.append(page);
  if (!reps.length) {
    page.append(...welcome());
    return;
  }
  const games = h('section', { class: 'home-games card glass' });
  page.append(
    today(reps),
    updateBanner() ?? '',
    openings(reps),
    games,
  );
  fill(games, gamesCard(reps, loadReport()));
  // Las partidas se analizan solas en segundo plano; al terminar se redibuja este bloque.
  const shown = loadReport()?.at;
  refreshReport()
    .then((report) => {
      if (report && report.at !== shown && games.isConnected) fill(games, gamesCard(reps, report));
    })
    .catch((err) => {
      if (games.isConnected && getData().settings.chesscomUser) {
        games.append(h('p', { class: 'muted small' }, `No se pudieron leer tus partidas: ${err.message}`));
      }
    });
}

// ---------- La sesión de hoy ----------

const STEP_VIEW = {
  repaso: (s) => ({
    title: s.done ? 'Repaso hecho' : `Repasar ${plural(s.count, 'jugada', 'jugadas')}`,
    text: s.done ? 'No queda nada por repasar hoy.' : 'Las que estás a punto de olvidar.',
    go: `Repasar ${plural(s.count, 'jugada', 'jugadas')}`,
  }),
  leccion: (s) => {
    if (!s.lesson) return { title: 'Lección hecha', text: 'Ya no te quedan lecciones por aprender.' };
    const t = lessonText(s.lesson, s.rep.positions, san);
    return {
      title: s.done ? 'Lección hecha' : `Lección: ${t.title.charAt(0).toLowerCase()}${t.title.slice(1)}`,
      text: s.done ? `La siguiente de ${s.rep.name}: ${t.title}.` : `${s.rep.name}, ${plural(s.lesson.keys.length, 'jugada nueva', 'jugadas nuevas')}.`,
      go: 'Empezar la lección',
    };
  },
  tacticas: (s) => ({
    title: s.done ? 'Tácticas hechas' : `${PUZZLES_PER_DAY} problemas de táctica`,
    text: s.done ? 'Los problemas de hoy están resueltos.' : `De partidas reales de ${getCourse(s.course).name}.${s.count ? ` Llevas ${s.count}.` : ''}`,
    go: 'Resolver tácticas',
  }),
};

function today(reps) {
  const steps = todaySteps(reps);
  const step = nextStep(steps);
  const lesson = steps.find((s) => s.id === 'leccion' && s.lesson);
  const days = streak();
  const moves = todayCount();
  const goal = getData().settings.dailyGoal;
  const nextDue = Math.min(...reps.flatMap((r) => Object.values(r.cards).map((c) => c.due)));

  const action = step
    ? h('a', { class: 'btn primary big', href: step.href }, STEP_VIEW[step.id](step).go, icon('arrow'))
    : lesson
      ? h('a', { class: 'btn big', href: lesson.href }, 'Otra lección', icon('arrow'))
      : h('a', { class: 'btn big', href: '#/biblioteca' }, icon('book'), 'Aprender otra apertura');

  return h('section', { class: 'hero' },
    heroBoard(lesson, reps),
    h('div', { class: 'hero-sheet glass' },
      h('div', { class: 'today-head' },
      h('h1', null, step ? 'Tu sesión de hoy' : 'Por hoy, hecho'),
      h('p', { class: 'muted' }, [
        days ? plural(days, 'día seguido', 'días seguidos') : null,
        goal ? `${moves} de ${goal} jugadas hoy` : moves ? `${plural(moves, 'jugada', 'jugadas')} hoy` : null,
        !step && Number.isFinite(nextDue) ? `próximo repaso ${describeDue(nextDue)}` : null,
      ].filter(Boolean).join(' · '))),
      h('ol', { class: 'today-steps' }, steps.map((s, i) => {
        const v = STEP_VIEW[s.id](s);
        const inner = [
          h('span', { class: 'today-mark' }, s.done ? icon('check') : String(i + 1)),
          h('span', null, h('strong', null, v.title), h('span', { class: 'muted' }, v.text)),
        ];
        return h('li', { class: s.done ? 'done' : s === step ? 'now' : '' },
          s.href && !s.done ? h('a', { href: s.href }, inner) : h('div', null, inner));
      })),
      action,
    ),
  );
}

// La posición de la próxima lección, en grande: se ve de qué va antes de entrar.
// Si no quedan lecciones, tu primera apertura.
function heroBoard(next, reps) {
  if (!next) return h('div', { class: 'hero-board' }, miniBoard(repFen(reps[0]), reps[0].color));
  const { rep, lesson, href } = next;
  const line = lesson.lines[0];
  const at = line.path[line.fresh[0]];
  return h('a', { class: 'hero-board', href, tabindex: '-1', 'aria-hidden': 'true' }, miniBoard(rep.positions[at.from].fen, rep.color));
}

// ---------- Tus aperturas ----------

function openings(reps) {
  const gaps = coverageGaps(reps);
  const groups = [['white', 'Con blancas'], ['black', 'Con negras']]
    .map(([color, title]) => [title, reps.filter((r) => r.color === color)])
    .filter(([, list]) => list.length);
  return h('section', { class: 'home-openings' },
    h('div', { class: 'section-head' },
      h('h2', null, 'Tus aperturas'),
      h('div', { class: 'section-actions' },
        h('button', { class: 'btn', onClick: newRepDialog }, icon('pencil'), 'Crear una mía'),
        h('a', { class: 'btn', href: '#/biblioteca' }, icon('plus'), 'Añadir curso')),
    ),
    groups.map(([title, list]) => h('div', { class: 'opening-group' },
      groups.length > 1 ? h('h3', null, title) : null,
      h('ul', { class: 'tiles-grid' }, list.map((rep) => h('li', null, openingCard(rep)))))),
    gaps.length
      ? h('p', { class: 'home-gaps' }, 'Aún no tienes nada preparado contra ', h('strong', null, gaps.slice(0, 3).map((g) => g.label).join(', ')),
          gaps.length > 3 ? ` y ${gaps.length - 3} más` : '', '. ', h('a', { href: '#/plan' }, 'Ver qué te conviene'))
      : null,
  );
}

function openingCard(rep) {
  const s = repStats(rep);
  const course = getCourse(rep.source?.course);
  const lessons = buildLessons(rep).filter((l) => l.owned);
  const done = lessons.filter((l) => isLearned(rep, l)).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const status = s.due ? `${s.due} por repasar` : !s.total ? 'Sin jugadas todavía' : done === lessons.length ? 'Al día' : `${done} de ${lessons.length} lecciones`;
  return h('a', { class: 'tile', href: `#/apertura/${rep.id}` },
    miniBoard(course ? courseFen(course) : repFen(rep), rep.color),
    h('span', { class: 'tile-label glass' },
      h('strong', null, rep.name),
      h('span', { class: `small ${s.due ? 'due' : 'muted'}` }, status),
      pct ? h('span', { class: 'progress', role: 'img', 'aria-label': `${done} de ${lessons.length} lecciones aprendidas` }, h('span', { style: `width:${pct}%` })) : null));
}

// ---------- Tus partidas ----------

function gamesCard(reps, report) {
  const user = getData().settings.chesscomUser;
  if (!user) {
    const input = h('input', { type: 'text', placeholder: 'Tu usuario de Chess.com', autocomplete: 'off', 'aria-label': 'Usuario de Chess.com' });
    return [
      h('h2', null, 'Aprende de tus partidas'),
      h('form', {
        class: 'games-connect',
        onSubmit: (e) => {
          e.preventDefault();
          const name = input.value.trim();
          if (!name) return;
          updateSettings({ chesscomUser: name, gamesSource: 'chesscom' });
          toast('Analizando tus partidas…', 'info');
          rerender();
        },
      },
        h('p', { class: 'muted' }, 'Con tu usuario de Chess.com verás dónde te sales de lo aprendido, y lo que te juegan de verdad irá primero en los repasos.'),
        h('div', { class: 'inline-field' }, input, h('button', { class: 'btn', type: 'submit' }, 'Conectar'))),
    ];
  }
  if (!report) return [h('h2', null, 'De tus partidas'), h('p', { class: 'muted' }, 'Leyendo tus últimas partidas de Chess.com…')];
  const actions = gameActions(report, reps);
  const played = (report.played?.white ?? 0) + (report.played?.black ?? 0);
  return [
    h('div', { class: 'section-head' },
      h('h2', null, `De tus últimas ${played} partidas`),
      h('a', { class: 'btn', href: '#/partidas' }, actions.length > 2 ? `Ver los ${actions.length} consejos` : 'Ver las partidas')),
    actions.length
      ? actionList(actions, { limit: 2, onChange: rerender })
      : h('p', { class: 'muted' }, 'No hay nada en ellas que no tengas preparado.'),
  ];
}

function updateBanner() {
  const outdated = outdatedReps();
  if (!outdated.length) return null;
  return h('div', { class: 'notice info glass' },
    h('span', null, `Hay una versión mejorada de ${outdated.length === 1 ? outdated[0].name : `${outdated.length} de tus cursos`}. Tu progreso se conserva.`),
    h('button', {
      class: 'btn small',
      onClick: () => {
        let added = 0;
        let removed = 0;
        for (const rep of outdated) {
          const r = updateCourse(rep);
          added += r.added;
          removed += r.removed;
        }
        toast(updateMessage({ added, removed }).replace('Curso actualizado', outdated.length > 1 ? 'Cursos actualizados' : 'Curso actualizado'), 'ok');
        rerender();
      },
    }, 'Actualizar'),
  );
}

// ---------- Nuevo repertorio ----------
function newRepDialog() {
  let color = 'white';
  const nameInput = h('input', { type: 'text', placeholder: 'Ej.: Siciliana Najdorf', maxlength: '60', required: true });
  const colorBtns = ['white', 'black'].map((c) =>
    h('button', {
      type: 'button',
      class: `seg ${c === color ? 'on' : ''}`,
      onClick: (e) => {
        color = c;
        colorBtns.forEach((b) => b.classList.toggle('on', b === e.currentTarget));
      },
    }, c === 'white' ? 'Blancas' : 'Negras'),
  );
  const close = openDialog('Crear un repertorio',
    h('form', {
      onSubmit: (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        if (!name) return;
        const rep = newRepertoire(name, color);
        addRepertoire(rep);
        close();
        location.hash = `#/editar/${rep.id}`;
      },
    },
      h('label', { class: 'field' }, h('span', null, 'Nombre'), nameInput),
      h('div', { class: 'field' }, h('span', null, 'Juegas con'), h('div', { class: 'segmented' }, colorBtns)),
      h('p', { class: 'muted small' }, 'Después juegas las jugadas en el tablero o importas un PGN, y la app las reparte en lecciones.'),
      h('div', { class: 'dialog-actions' },
        h('button', { type: 'button', class: 'btn', onClick: () => close() }, 'Cancelar'),
        h('button', { type: 'submit', class: 'btn primary' }, 'Crear'),
      ),
    ),
  );
  nameInput.focus();
}

// ---------- Primera vez ----------
function welcome() {
  const picks = ['italiana', 'londres', 'caro-kann', 'escandinava'].map(getCourse);
  return [
    h('section', { class: 'hero' },
      h('div', { class: 'hero-board' }, miniBoard(courseFen(picks[0]), 'white')),
      h('div', { class: 'hero-sheet glass' },
        h('h1', null, 'Aprende a jugar tus aperturas, no solo a memorizarlas'),
        h('p', { class: 'lead' }, 'Lecciones de cinco jugadas con el porqué de cada una. Luego las recuerdas sin ayuda, y vuelven justo antes de que las olvides.'),
        h('a', { class: 'btn primary big', href: `#/apertura/${picks[0].id}` }, 'Empezar con la Italiana', icon('arrow')))),
    h('h2', null, 'O empieza por una de estas'),
    h('ul', { class: 'tiles-grid' }, picks.map((c) => h('li', null,
      h('a', { class: 'tile', href: `#/apertura/${c.id}` },
        miniBoard(courseFen(c), c.color),
        h('span', { class: 'tile-label glass' },
          h('strong', null, c.name),
          h('span', { class: 'muted small' }, `Con ${c.color === 'white' ? 'blancas' : 'negras'}, contra ${c.against}`)))))),
    h('div', { class: 'welcome-more' },
      h('a', { class: 'btn', href: '#/biblioteca' }, icon('book'), `Ver las ${COURSES.length} aperturas`),
      h('a', { class: 'btn', href: '#/plan' }, icon('target'), 'Que me proponga un repertorio'),
      h('button', { class: 'btn', onClick: newRepDialog }, icon('pencil'), 'Crear el mío')),
    h('p', { class: 'muted small' }, '¿Vienes de otro dispositivo? Recupera tu copia en ', h('a', { href: '#/ajustes' }, 'Ajustes'), '.'),
  ];
}
