import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { COURSES } from '../src/library.js';
import { PLANS, coursePlan, planShapes } from '../src/plans.js';
import { buildLessons, lessonState, lessonText, nextLesson, MAX_NEW } from '../src/lessons.js';
import { previewRepertoire } from '../src/courses.js';
import { isUserTurn } from '../src/repertoire.js';
import { play } from './helpers.js';
import { newCard, gradeCorrect } from '../src/srs.js';

const san = (s) => s;
// El curso entero, como si lo tuvieras añadido.
const top = (course) => {
  const level = course.levels.length - 1;
  return { ...previewRepertoire(course, level), source: { course: course.id, level } };
};

describe('planes de cada curso', () => {
  it('todos los cursos tienen idea, planes y un aviso', () => {
    for (const course of COURSES) {
      const plan = coursePlan(course);
      expect(plan, course.id).toBeTruthy();
      expect(plan.idea.length, course.id).toBeGreaterThan(20);
      expect(plan.plans.length, course.id).toBeGreaterThanOrEqual(2);
      expect(plan.watch.length, course.id).toBeGreaterThan(10);
    }
    expect(Object.keys(PLANS).sort()).toEqual(COURSES.map((c) => c.id).sort());
  });

  it('cada camino dibujado se puede jugar en el tablero desde la posición final', () => {
    for (const course of COURSES) {
      const { fen, plans } = coursePlan(course);
      const mine = course.color === 'white' ? 'w' : 'b';
      for (const item of plans) {
        const chess = new Chess(fen);
        for (const { orig, dest } of planShapes(item).filter((s) => s.dest)) {
          // Solo se mueve el bando que estudias: el turno se devuelve en cada paso.
          const parts = chess.fen().split(' ');
          parts[1] = mine;
          parts[3] = '-';
          chess.load(parts.join(' '));
          expect(() => chess.move({ from: orig, to: dest, promotion: 'q' }), `${course.id}: ${item.title} (${orig}-${dest})`).not.toThrow();
        }
      }
    }
  });
});

describe('lecciones', () => {
  it('ninguna enseña más jugadas de la cuenta y cada jugada se enseña una sola vez', () => {
    for (const course of COURSES) {
      const rep = top(course);
      const lessons = buildLessons(rep, course);
      const seen = new Set();
      for (const lesson of lessons) {
        expect(lesson.keys.length, course.id).toBeGreaterThan(0);
        expect(lesson.keys.length, course.id).toBeLessThanOrEqual(MAX_NEW);
        for (const key of lesson.keys) {
          expect(seen.has(key), `${course.id}: ${key}`).toBe(false);
          seen.add(key);
        }
      }
      // Entre todas cubren cada posición en la que te toca mover.
      const mine = Object.keys(rep.positions).filter((k) => isUserTurn(rep, k) && rep.positions[k].moves.length);
      expect([...seen].sort(), course.id).toEqual(mine.sort());
    }
  });

  it('empiezan por la línea principal y van de Esencial a Completo', () => {
    for (const course of COURSES) {
      const lessons = buildLessons(top(course), course);
      expect(lessons[0].main).toBe(true);
      const levels = lessons.map((l) => l.level);
      expect(levels, course.id).not.toContain(null); // nada del curso pasa por añadido tuyo
      expect(levels, course.id).toEqual(levels.slice().sort((a, b) => a - b));
    }
  });

  it('lo que añades tú va al final, en su propio grupo', () => {
    const course = COURSES.find((c) => c.id === 'italiana');
    const rep = { ...previewRepertoire(course, 0), source: { course: 'italiana', level: 0 } };
    const before = buildLessons(rep, course).filter((l) => l.owned).length;
    play(rep, ['e4', 'e5', 'Nf3', 'f6', 'Nxe5']);
    const lessons = buildLessons(rep, course);
    expect(lessons.filter((l) => l.owned)).toHaveLength(before + 1);
    expect(lessons[lessons.length - 1]).toMatchObject({ level: null, owned: true });
  });

  it('la siguiente es la primera sin aprender', () => {
    const course = COURSES.find((c) => c.id === 'italiana');
    const rep = top(course);
    const lessons = buildLessons(rep, course);
    expect(nextLesson(rep, lessons)).toBe(0);
    expect(lessonState(rep, lessons[0])).toBe('nueva');
    lessons[0].keys.forEach((key, i) => {
      if (i) return;
      rep.cards[key] = newCard();
      gradeCorrect(rep.cards[key]);
    });
    expect(lessonState(rep, lessons[0])).toBe('medias');
    for (const key of lessons[0].keys) {
      rep.cards[key] = newCard();
      gradeCorrect(rep.cards[key]);
    }
    expect(lessonState(rep, lessons[0])).toBe('hecha');
    expect(nextLesson(rep, lessons)).toBe(1);
  });

  it('si junta varias respuestas, el comentario dice de cuál habla', () => {
    for (const course of COURSES) {
      const rep = top(course);
      for (const lesson of buildLessons(rep, course)) {
        const { title, text, moves } = lessonText(lesson, rep.positions, san);
        expect(title).not.toMatch(/undefined/);
        const said = lesson.lines.filter((l) => l.turn >= 0).some((l) => l.path[l.turn].move.comment);
        if (moves.length > 1 && lesson.part === 1 && said) {
          expect(moves.some((m) => text.startsWith(`${m} · `)), `${course.id}: ${title} → ${text}`).toBe(true);
        }
      }
    }
  });
});
