// La página de una apertura: su idea, sus lecciones en orden y las formas de practicarla.
// Sirve igual para un curso que aún no tienes, para uno tuyo y para un repertorio propio.
import { h, toast } from '../dom.js';
import { icon } from '../icons.js';
import { getRepertoire } from '../store.js';
import { getCourse, LEVELS } from '../library.js';
import {
  ownedFrom, addCourse, expandCourse, courseGraph, isOutdated, updateCourse, updateMessage,
} from '../courses.js';
import { allLines, repStats, weakKeys } from '../repertoire.js';
import { buildLessons, lessonState, lessonText, moveLabel, nextLesson, isLearned } from '../lessons.js';
import { coursePlan } from '../plans.js';
import { trapExercises } from '../insights.js';
import { gamePriority } from '../partidas.js';
import { describeDue } from '../srs.js';
import { createBoard } from '../board.js';
import { repFen } from '../miniboard.js';
import { san } from '../notation.js';
import { puzzleCount } from './tactics.js';
import { planList } from './plan-list.js';
import { repMenu, rerender } from './rep-menu.js';

const STATES = {
  hecha: ['check', 'Aprendida'],
  repaso: ['repeat', 'Toca repasar'],
  medias: [null, 'A medias'],
  nueva: [null, ''],
};

export function renderOpening(root, { id }) {
  const rep = getRepertoire(id) ?? ownedFrom(id) ?? null;
  const course = rep ? getCourse(rep.source?.course) : getCourse(id);
  if (!rep && !course) {
    root.append(h('section', { class: 'page' },
      h('h1', null, 'Apertura no encontrada'),
      h('a', { class: 'btn', href: '#/biblioteca' }, 'Ir a la biblioteca')));
    return;
  }
  const plan = coursePlan(course);
  const positions = { ...(course ? courseGraph(course).positions : {}), ...(rep?.positions ?? {}) };
  const lessons = buildLessons(rep, course);
  const color = rep?.color ?? course.color;
  const stats = rep ? repStats(rep) : null;
  const next = rep ? nextLesson(rep, lessons) : 0;
  const fen = plan?.fen ?? repFen(rep, 8);
  const priority = gamePriority();

  const boardEl = h('div', { class: 'board' });
  const text = (lesson) => lessonText(lesson, positions, san);

  // ---------- Cabecera ----------
  function mainActions() {
    if (!rep) {
      return h('button', { class: 'btn primary big', onClick: () => start() }, 'Empezar la primera lección', icon('arrow'));
    }
    const learn = next >= 0
      ? h('a', { class: 'btn primary big', href: `#/leccion/${rep.id}/${next + 1}` },
          `${stats.learned || stats.due ? 'Lección' : 'Empezar: lección'} ${next + 1}`, icon('arrow'))
      : null;
    const review = stats.due
      ? h('a', { class: `btn big ${learn ? '' : 'primary'}`, href: `#/entrenar/${rep.id}` }, icon('repeat'), `Repasar ${stats.due}`)
      : null;
    if (learn || review) return [learn, review];
    return stats.total
      ? h('a', { class: 'btn primary big', href: `#/entrenar/${rep.id}?modo=libre` }, icon('target'), 'Practicar todas las líneas')
      : h('a', { class: 'btn primary big', href: `#/editar/${rep.id}` }, icon('pencil'), 'Añadir jugadas');
  }

  // Empezar una lección de un curso que no tienes lo añade solo, con el nivel Esencial.
  function start(n = 1) {
    const added = addCourse(course, 0);
    location.hash = `#/leccion/${added.id}/${n}`;
  }

  const nextDue = rep ? Object.values(rep.cards).reduce((min, c) => Math.min(min, c.due), Infinity) : Infinity;
  const mine = lessons.filter((l) => l.owned);
  const learned = rep ? mine.filter((l) => isLearned(rep, l)).length : 0;

  const head = h('header', { class: 'opening-head' },
    h('div', { class: 'opening-board tray glass' }, boardEl),
    h('div', { class: 'opening-info glass' },
      h('div', { class: 'opening-title' },
        h('div', null,
          h('p', { class: 'opening-side' }, h('span', { class: `side-dot ${color}` }),
            `Con ${color === 'white' ? 'blancas' : 'negras'}`, course ? `, contra ${course.against}` : ''),
          h('h1', null, rep?.name ?? course.name)),
        rep ? repMenu(rep) : null),
      h('p', { class: 'lead' }, plan?.idea ?? course?.tagline ?? 'Tu propio repertorio, dividido en lecciones cortas.'),
      h('div', { class: 'opening-actions' }, mainActions()),
      rep && stats.total
        ? h('p', { class: 'muted small' },
            `${learned} de ${mine.length} lecciones aprendidas.`,
            !stats.due && Number.isFinite(nextDue) ? ` Próximo repaso: ${describeDue(nextDue)}.` : '',
            stats.gaps ? [' ', h('a', { href: `#/editar/${rep.id}` }, `Hay ${stats.gaps} posiciones sin respuesta`), '.'] : '')
        : null,
      rep && isOutdated(rep)
        ? h('div', { class: 'notice info' }, h('span', null, 'Hay una versión mejorada de este curso. Tu progreso se conserva.'),
            h('button', {
              class: 'btn small',
              onClick: () => {
                toast(updateMessage(updateCourse(rep)), 'ok');
                rerender();
              },
            }, 'Actualizar'))
        : null,
      h('div', { class: 'opening-plans' }),
    ),
  );

  // ---------- Lecciones ----------
  function lessonRow(lesson, i) {
    const t = text(lesson);
    const state = lessonState(rep, lesson);
    const [mark, label] = STATES[state];
    const answer = lesson.lines.map((l) => l.fresh.map((k) => moveLabel(l.path[k], positions[l.path[k].from].fen, san)).join(' '));
    const inGames = lesson.keys.some((k) => priority.has(k));
    const isNext = rep && i === next;
    const cells = [
      h('span', { class: 'lesson-num' }, mark ? icon(mark) : String(i + 1)),
      h('span', { class: 'lesson-main' },
        h('strong', null, t.title),
        t.text ? h('span', { class: 'lesson-text' }, t.text) : null),
      h('span', { class: 'lesson-answer' }, answer.map((a) => h('span', null, a))),
      h('span', { class: 'lesson-state' }, isNext ? 'Siguiente' : label,
        inGames ? h('span', { class: 'lesson-games' }, 'Te sale en tus partidas') : null),
    ];
    const props = { class: `lesson-row ${state} ${isNext ? 'next' : ''}` };
    return h('li', null, rep && lesson.owned
      ? h('a', { ...props, href: `#/leccion/${rep.id}/${i + 1}` }, cells)
      : !rep && lesson.level === 0
        ? h('button', { ...props, type: 'button', onClick: () => start(i + 1) }, cells)
        : h('div', props, cells));
  }

  function lessonGroup(level) {
    const list = lessons.map((lesson, i) => ({ lesson, i })).filter((x) => x.lesson.level === level);
    if (!list.length) return null;
    const owned = list[0].lesson.owned;
    const done = rep ? list.filter((x) => isLearned(rep, x.lesson)).length : 0;
    const name = level == null ? (course ? 'Jugadas que has añadido tú' : null) : LEVELS[level].name;
    const rows = h('ol', { class: 'lesson-list' }, list.map((x) => lessonRow(x.lesson, x.i)));
    const count = owned ? `${done} de ${list.length}` : `${list.length} lecciones`;
    const title = name ? h('div', { class: 'level-head' },
      h('h3', null, name),
      h('span', { class: 'muted small' }, level == null ? count : `${count}. ${LEVELS[level].hint}.`),
      rep && !owned && level === rep.source.level + 1
        ? h('button', {
            class: 'btn small',
            onClick: () => {
              expandCourse(rep, level);
              toast(`Nivel ${name} añadido: ${list.length} lecciones nuevas`, 'ok');
              rerender();
            },
          }, icon('plus'), 'Añadir este nivel')
        : null) : null;
    if (owned || (!rep && level === 0)) return h('section', { class: 'level-block card glass' }, title, rows);
    return h('section', { class: 'level-block card glass' }, title,
      h('details', { class: 'level-more' }, h('summary', null, 'Ver sus lecciones'), rows));
  }

  // ---------- Practicar ----------
  function practice() {
    if (rep && !stats.total) return null;
    const graph = rep ?? courseGraph(course);
    const traps = trapExercises(graph, allLines(graph)).length;
    const weak = rep ? weakKeys(rep).length : 0;
    const tiles = [
      weak ? ['alert', 'Tus errores', `${weak} jugadas que sueles fallar`, `#/entrenar/${rep.id}?modo=errores`] : null,
      ['target', 'Todas las líneas', 'En orden aleatorio, sin afectar a tus repasos', rep ? `#/entrenar/${rep.id}?modo=libre` : `#/probar/${course.id}?nivel=0&lineas=todas`],
      traps ? ['x', 'Castigar errores', `${traps} fallos típicos del rival`, rep ? `#/entrenar/${rep.id}?modo=trampas` : `#/probar/${course.id}?trampas=1`] : null,
      puzzleCount(course?.id) ? ['sparkle', 'Tácticas', `${puzzleCount(course.id)} problemas de partidas reales`, `#/tacticas/${course.id}`] : null,
      ['play', 'Contra el motor', 'Sigue desde la posición del tablero', `#/jugar?fen=${encodeURIComponent(fen)}&color=${color}`],
      rep ? ['clock', 'Contrarreloj', 'Tantas jugadas como puedas en 3 minutos', `#/contrarreloj/${rep.id}`] : null,
    ];
    return h('section', { class: 'opening-section' },
      h('h2', null, 'Practicar'),
      h('ul', { class: 'practice-list' }, tiles.filter(Boolean).map(([ico, title, desc, href]) =>
        h('li', null, h('a', { class: 'glass', href }, icon(ico), h('span', null, h('strong', null, title), h('span', null, desc)))))));
  }

  const levels = [...new Set(lessons.map((l) => l.level))].sort((a, b) => (a ?? 9) - (b ?? 9));
  root.append(h('section', { class: 'page opening' },
    head,
    lessons.length ? h('section', { class: 'opening-section' }, h('h2', null, 'Lecciones'), levels.map(lessonGroup)) : null,
    practice(),
    course ? h('details', { class: 'opening-about card glass' },
      h('summary', null, 'Todo lo que cubre el curso'),
      h('p', null, course.intro),
      h('ul', null, course.covers.map((c) => h('li', null, c)))) : null,
  ));

  const board = createBoard(boardEl, { fen, orientation: color, viewOnly: true });
  const plans = root.querySelector('.opening-plans');
  if (plan) {
    plans.append(h('h2', null, 'Tus planes'), planList(plan, board),
      h('p', { class: 'watch' }, h('strong', null, 'Ojo: '), plan.watch));
  }
  return () => board.destroy();
}
