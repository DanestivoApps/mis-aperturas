// La sesión de hoy: repasar lo que toca, una lección nueva y unos problemas de táctica.
import { dayKey, getData } from './store.js';
import { repStats } from './repertoire.js';
import { buildLessons, nextLesson } from './lessons.js';
import counts from './data/puzzle-counts.json';

const KEY = 'mis-aperturas.hoy';
export const PUZZLES_PER_DAY = 3;

const empty = () => ({ day: dayKey(), reviews: 0, lessons: 0, puzzles: 0 });

export function loadToday() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved?.day === dayKey() ? { ...empty(), ...saved } : empty();
  } catch {
    return empty();
  }
}

// Anota algo hecho hoy: 'reviews', 'lessons' o 'puzzles'.
export function noteToday(what) {
  const today = loadToday();
  today[what]++;
  try {
    localStorage.setItem(KEY, JSON.stringify(today));
  } catch {
    // Sin espacio: solo se pierde la cuenta del día.
  }
  return today;
}

const lastStudied = (rep) => Object.values(rep.cards).reduce((max, c) => Math.max(max, c.last ?? 0), 0);

// El repertorio que estás aprendiendo: el último que tocaste al que le quedan lecciones.
export function currentLesson(reps) {
  const order = reps.slice().sort((a, b) => lastStudied(b) - lastStudied(a));
  for (const rep of order) {
    const lessons = buildLessons(rep);
    const index = nextLesson(rep, lessons);
    if (index >= 0) return { rep, lessons, index, lesson: lessons[index] };
  }
  return null;
}

// Pasos de hoy: [{ id, done, href, count?, rep?, lesson? }], en el orden en que conviene hacerlos.
export function todaySteps(reps = getData().repertoires, today = loadToday()) {
  const steps = [];
  const dueReps = reps.map((rep) => ({ rep, due: repStats(rep).due })).filter((r) => r.due > 0);
  const due = dueReps.reduce((n, r) => n + r.due, 0);
  if (due || today.reviews) {
    steps.push({ id: 'repaso', done: !due, count: due || today.reviews, href: due ? `#/entrenar/${dueReps[0].rep.id}?todo=1` : null });
  }
  const current = currentLesson(reps);
  if (current || today.lessons) {
    steps.push({
      id: 'leccion', done: today.lessons > 0, ...current,
      href: current ? `#/leccion/${current.rep.id}/${current.index + 1}?hoy=1` : null,
    });
  }
  const learning = current?.rep ?? reps[0];
  const course = [learning, ...reps].find((r) => counts[r?.source?.course])?.source.course;
  if (course) {
    steps.push({ id: 'tacticas', done: today.puzzles >= PUZZLES_PER_DAY, count: Math.min(today.puzzles, PUZZLES_PER_DAY), course, href: `#/tacticas/${course}?hoy=1` });
  }
  return steps;
}

export const nextStep = (steps = todaySteps()) => steps.find((s) => !s.done && s.href) ?? null;

export const STEP_NAMES = { repaso: 'Repasar', leccion: 'Lección nueva', tacticas: 'Tácticas' };
