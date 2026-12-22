// Divide un repertorio en lecciones cortas: unas pocas jugadas nuevas cada una, por el orden del curso.
//
// lección = {
//   level,            nivel del curso (null en los repertorios propios)
//   main,             ¿es de la línea principal?
//   part, parts,      si la línea es larga, se reparte en varias lecciones
//   lines: [{ path, fresh, turn }],   path: [{ from, move }], fresh: índices de las jugadas nuevas,
//                                     turn: índice de la jugada del rival que lleva a ellas (-1 si no hay)
//   keys,             posiciones que se aprenden
//   owned,            false si es de un nivel que aún no has añadido
// }
import { ROOT_KEY, allLines, isUserTurn } from './repertoire.js';
import { getCourse } from './library.js';
import { courseGraph, levelKeys } from './courses.js';

export const MAX_NEW = 5; // jugadas nuevas por lección: más no se retienen de una vez
const MERGE_UNDER = 3; // las líneas con menos novedades se juntan con la siguiente

// Líneas del PGN de un nivel, como listas de jugadas SAN.
const sanLines = (pgn) => pgn.split('\n\n').map((line) =>
  line.replace(/\{[^}]*\}/g, ' ').split(/\s+/).map((tok) => tok.replace(/^\d+\.+/, '')).filter((san) => san && san !== '*'));

// Camino por el repertorio. Si una jugada falta (la borraste), la línea acaba ahí;
// en los niveles que no tienes (`locked`) se completa con el curso.
function walk(sans, rep, graph, locked) {
  const path = [];
  let key = ROOT_KEY;
  for (const san of sans) {
    const move = rep?.positions[key]?.moves.find((m) => m.san === san)
      ?? (locked ? graph.positions[key]?.moves.find((m) => m.san === san) : null);
    if (!move) break;
    path.push({ from: key, move });
    key = move.to;
  }
  return path;
}

// Parte n jugadas en trozos parecidos de como mucho MAX_NEW.
function chunks(list) {
  const parts = Math.ceil(list.length / MAX_NEW);
  const out = [];
  for (let i = 0; i < parts; i++) {
    out.push(list.slice(Math.round((i * list.length) / parts), Math.round(((i + 1) * list.length) / parts)));
  }
  return out;
}

function split(lines, colorRep, taught) {
  const lessons = [];
  lines.forEach(({ path, level, owned }, n) => {
    const fresh = [];
    path.forEach((step, i) => {
      if (!isUserTurn(colorRep, step.from) || taught.has(step.from)) return;
      taught.add(step.from);
      fresh.push(i);
    });
    if (!fresh.length) return;
    const parts = chunks(fresh);
    parts.forEach((idx, p) => {
      const line = { path: path.slice(0, idx[idx.length - 1] + 1), fresh: idx, turn: fresh[0] - 1 };
      const keys = idx.map((i) => path[i].from);
      const last = lessons[lessons.length - 1];
      const joins = last && parts.length === 1 && last.parts === 1 && !last.main && last.level === level && last.owned === owned
        && Math.min(keys.length, last.keys.length) < MERGE_UNDER && last.lines.length < 3
        && last.keys.length + keys.length <= MAX_NEW;
      if (joins) {
        last.lines.push(line);
        last.keys.push(...keys);
      } else {
        lessons.push({ level, owned, main: n === 0, part: p + 1, parts: parts.length, lines: [line], keys });
      }
    });
  });
  return lessons;
}

// Todas las lecciones de un repertorio (o de un curso que aún no tienes, con `course` y sin `rep`).
export function buildLessons(rep, course = getCourse(rep?.source?.course)) {
  if (!course) {
    return split(allLines(rep).map((path) => ({ path, level: null, owned: true })), rep, new Set());
  }
  const graph = courseGraph(course);
  const ownedLevel = rep ? rep.source.level : -1;
  const lines = course.levels.flatMap((pgn, level) => {
    const locked = level > ownedLevel;
    return sanLines(pgn).map((sans) => ({ path: walk(sans, rep, graph, locked), level, owned: !locked }));
  });
  const taught = new Set();
  const lessons = split(lines, graph, taught);
  if (!rep) return lessons;
  // Lo que queda son posiciones del curso a las que se llega por otro orden de jugadas (van con su nivel)
  // y lo que hayas añadido tú (al final).
  const levelOf = (path) => {
    const news = path.filter((s) => isUserTurn(rep, s.from) && !taught.has(s.from));
    const level = course.levels.findIndex((_, i) => news.every((s) => levelKeys(course, i).has(s.from)));
    return news.length && level >= 0 && level <= ownedLevel ? level : null;
  };
  const rest = split(allLines(rep).map((path) => ({ path, level: levelOf(path), owned: true })), rep, taught);
  lessons.push(...rest.map((l) => ({ ...l, main: false })));
  return lessons.sort((a, b) => (a.level ?? Infinity) - (b.level ?? Infinity) || 0);
}

// Cómo vas en una lección: 'nueva', 'medias', 'repaso' (algo ha vencido) o 'hecha'.
export function lessonState(rep, lesson, now = Date.now()) {
  if (!rep || !lesson.owned) return 'nueva';
  const cards = lesson.keys.map((k) => rep.cards[k]);
  const known = cards.filter(Boolean).length;
  if (!known) return 'nueva';
  if (known < cards.length) return 'medias';
  return cards.some((c) => c.due <= now) ? 'repaso' : 'hecha';
}

export const isLearned = (rep, lesson) => ['repaso', 'hecha'].includes(lessonState(rep, lesson));

// La siguiente por aprender entre las que tienes: su posición en la lista, o -1.
export const nextLesson = (rep, lessons) => lessons.findIndex((l) => l.owned && !isLearned(rep, l));

// "5. Cf3" o "5...Cf6", según quién mueve en esa posición.
export function moveLabel(step, fen, fmt = (san) => san) {
  const [, turn, , , , full] = fen.split(' ');
  return `${full}${turn === 'w' ? '.' : '...'}${fmt(step.move.san)}`;
}

// Título y explicación breve de una lección. `positions`: las del repertorio o las del curso.
export function lessonText(lesson, positions, fmt) {
  const label = (step) => moveLabel(step, positions[step.from].fen, fmt);
  const part = lesson.parts > 1 ? (lesson.part === 1 ? '' : lesson.parts === 2 ? ' (segunda parte)' : ` (parte ${lesson.part})`) : '';
  if (lesson.main) {
    const path = lesson.lines[0].path;
    const idea = lesson.lines[0].fresh.map((i) => path[i].move.comment).find(Boolean) ?? '';
    return { title: lesson.part === 1 ? 'La línea principal' : `La línea principal${part}`, text: idea, moves: [] };
  }
  const turns = lesson.lines.filter((l) => l.turn >= 0).map((l) => l.path[l.turn]);
  const names = [...new Set(turns.map(label))];
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} o ${names[names.length - 1]}` : names[0];
  const first = lesson.lines[0];
  const own = first.path[first.fresh[0]].move.comment ?? '';
  // Si la lección junta varias respuestas, cada comentario va con la suya: el de una no vale para otra.
  const said = turns.find((s) => s.move.comment);
  const text = lesson.part > 1 || !said ? own
    : names.length > 1 ? `${label(said)} · ${said.move.comment}`
      : said.move.comment;
  return { title: list ? `Si juegan ${list}${part}` : `Desde el principio${part}`, text, moves: names };
}
