import { describe, it, expect, beforeEach } from 'vitest';
import { getCourse } from '../src/library.js';
import { previewRepertoire } from '../src/courses.js';
import { buildLessons } from '../src/lessons.js';
import { learnedPart } from '../src/session.js';
import { allLines } from '../src/repertoire.js';
import { loadToday, noteToday, todaySteps, nextStep, PUZZLES_PER_DAY } from '../src/today.js';
import { whyText } from '../src/why.js';
import { newCard, gradeCorrect } from '../src/srs.js';

const learn = (rep, keys, due) => {
  for (const key of keys) {
    rep.cards[key] = newCard();
    gradeCorrect(rep.cards[key]);
    if (due != null) rep.cards[key].due = due;
  }
};

let rep;
beforeEach(() => {
  localStorage.clear();
  const course = getCourse('italiana');
  rep = { ...previewRepertoire(course, 0), id: 'uno', source: { course: 'italiana', level: 0 } };
});

describe('sesión de hoy', () => {
  it('sin nada aprendido: lección y tácticas, sin repaso', () => {
    const steps = todaySteps([rep]);
    expect(steps.map((s) => s.id)).toEqual(['leccion', 'tacticas']);
    expect(nextStep(steps).href).toBe('#/leccion/uno/1?hoy=1');
  });

  it('lo que está a punto de olvidarse va primero', () => {
    learn(rep, buildLessons(rep)[0].keys, Date.now() - 1000);
    const steps = todaySteps([rep]);
    expect(steps.map((s) => s.id)).toEqual(['repaso', 'leccion', 'tacticas']);
    expect(nextStep(steps).id).toBe('repaso');
    expect(steps[1].href).toBe('#/leccion/uno/2?hoy=1');
  });

  it('cada paso se marca al hacerlo y al final no queda nada', () => {
    noteToday('lessons');
    for (let i = 0; i < PUZZLES_PER_DAY; i++) noteToday('puzzles');
    const steps = todaySteps([rep]);
    expect(steps.every((s) => s.done)).toBe(true);
    expect(nextStep(steps)).toBeNull();
  });

  it('la cuenta empieza de cero al día siguiente', () => {
    noteToday('lessons');
    expect(loadToday().lessons).toBe(1);
    const saved = JSON.parse(localStorage.getItem('mis-aperturas.hoy'));
    localStorage.setItem('mis-aperturas.hoy', JSON.stringify({ ...saved, day: '2020-01-01' }));
    expect(loadToday().lessons).toBe(0);
  });
});

describe('repaso solo de lo aprendido', () => {
  it('corta cada línea antes de la primera jugada que no conoces', () => {
    const lines = allLines(rep);
    expect(learnedPart(rep, lines)).toEqual([]);
    const { keys } = buildLessons(rep)[0];
    learn(rep, keys);
    const parts = learnedPart(rep, lines);
    expect(parts.length).toBeGreaterThan(0);
    for (const line of parts) {
      const mine = line.filter((s) => s.from.split(' ')[1] === 'w');
      expect(mine.every((s) => rep.cards[s.from])).toBe(true);
      expect(line[line.length - 1].from.split(' ')[1]).toBe('w');
    }
  });
});

describe('explicar un fallo', () => {
  const base = { played: 'd4', best: 'Ac4', reply: { san: 'exd4', captured: 'p' } };
  it('distingue una jugada igual de buena de un error', () => {
    expect(whyText({ ...base, wrong: { cp: 20 }, right: { cp: 30 } })).toMatch(/también es buena/);
    expect(whyText({ ...base, wrong: { cp: -40 }, right: { cp: 30 } })).toMatch(/no pierde, pero/);
    const bad = whyText({ ...base, wrong: { cp: -400 }, right: { cp: 30 } });
    expect(bad).toMatch(/^El rival responde exd4 y se lleva un peón\./);
    expect(bad).toMatch(/claramente peor/);
  });
  it('avisa del mate', () => {
    expect(whyText({ ...base, reply: { san: 'Dxf7#' }, wrong: { mate: -1 }, right: { cp: 30 } })).toBe('Tras d4 te dan mate, empezando por Dxf7#.');
  });
});
