// Una lección: entender la posición, aprender las jugadas con su porqué, recordarlas sin ayuda
// y, al acabar la línea principal, saber qué hacer cuando se terminan las jugadas aprendidas.
import { Chess } from 'chess.js';
import { h, fill } from '../dom.js';
import { icon } from '../icons.js';
import { getRepertoire, getSettings, save } from '../store.js';
import { createBoard, arrow } from '../board.js';
import { colorToMove, destsFor, squaresOf, tryMove, uciOf } from '../chess-utils.js';
import { START_FEN, isUserTurn } from '../repertoire.js';
import { getCourse } from '../library.js';
import { buildLessons, lessonText, moveLabel, nextLesson } from '../lessons.js';
import { coursePlan, planShapes } from '../plans.js';
import { newCard, gradeCorrect, gradeWrong, isDue } from '../srs.js';
import { noteAnswer, buzz } from '../feedback.js';
import { noteToday, nextStep, STEP_NAMES } from '../today.js';
import { play, playMove } from '../sound.js';
import { san, pieceHint } from '../notation.js';
import { whyButton } from '../why.js';
import { planList } from './plan-list.js';

const STAGES = [['idea', 'Entender'], ['aprender', 'Aprender'], ['recordar', 'Recordar'], ['plan', 'El plan']];

export function renderLesson(root, { id, n, hoy = false }) {
  const rep = getRepertoire(id);
  const lessons = rep ? buildLessons(rep) : [];
  const index = Number(n) - 1;
  const lesson = lessons[index];
  if (!lesson?.owned) {
    root.append(h('section', { class: 'page' },
      h('h1', null, 'Lección no encontrada'),
      h('p', { class: 'muted' }, 'Puede que hayas cambiado el repertorio desde que abriste este enlace.'),
      h('a', { class: 'btn', href: rep ? `#/apertura/${rep.id}` : '#/' }, 'Ver las lecciones')));
    return;
  }
  const settings = getSettings();
  const plan = coursePlan(getCourse(rep.source?.course));
  const text = lessonText(lesson, rep.positions, san);
  const intro = lesson.main && lesson.part === 1 && plan;
  const asksPlan = lesson.main && lesson.part === lesson.parts && plan;
  const stages = STAGES.filter(([key]) => key !== 'plan' || asksPlan);
  const back = `#/apertura/${rep.id}`;

  let alive = true;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      if (alive) fn();
    }, ms);
    timers.add(t);
  };
  const stopTimers = () => {
    timers.forEach(clearTimeout);
    timers.clear();
  };

  // ---------- Interfaz ----------
  const boardEl = h('div', { class: 'board' });
  const stepper = h('ol', { class: 'stepper' });
  const say = h('div', { class: 'feedback', 'aria-live': 'polite' });
  const body = h('div', { class: 'lesson-body' });
  const lineEl = h('p', { class: 'line-text lesson-line' });
  const actions = h('div', { class: 'actions' });

  root.append(h('section', { class: 'layout with-head lesson' },
    h('div', { class: 'panel-head' },
      h('div', { class: 'head-links' }, h('a', { href: back, class: 'back' }, `← ${rep.name}`),
        h('span', { class: 'muted small' }, `Lección ${index + 1} de ${lessons.filter((l) => l.owned).length}`)),
      h('h1', null, text.title),
      stepper,
    ),
    h('div', { class: 'board-col' }, h('div', { class: 'tray glass' }, boardEl), lineEl),
    h('div', { class: 'panel glass' }, say, body, actions),
  ));

  const board = createBoard(boardEl, {
    orientation: rep.color,
    fen: START_FEN,
    movable: { free: false, color: undefined, showDests: true, events: { after: onUserMove } },
    events: { select: onSquare },
  });

  let stage = 'idea';
  let cur = null; // línea en curso
  let asking = null; // pregunta del plan en curso: { item, tries, solve }

  function setStage(name) {
    stage = name;
    const at = stages.findIndex(([key]) => key === name);
    const done = name === 'fin';
    fill(stepper, stages.map(([key, label], i) => h('li', {
      class: done || i < at ? 'done' : i === at ? 'on' : '',
      'aria-current': i === at ? 'step' : null,
    }, label)));
  }

  function tell(message, kind = 'neutral') {
    say.hidden = !message;
    say.dataset.kind = kind;
    const mark = { ok: 'check', bad: 'x', warn: 'alert' }[kind];
    fill(say, mark ? icon(mark) : null, h('span', null, message));
  }

  function showPosition(fen, { shapes = [], last, movable = false } = {}) {
    const chess = new Chess(fen);
    board.set({
      fen,
      turnColor: colorToMove(chess),
      lastMove: last,
      check: chess.inCheck(),
      movable: movable ? { color: rep.color, dests: destsFor(chess) } : { color: undefined, dests: new Map() },
    });
    board.setAutoShapes(shapes);
  }

  const fenBefore = (step) => rep.positions[step.from].fen;
  const label = (step) => moveLabel(step, fenBefore(step), san);

  function drawLine() {
    const played = cur ? cur.path.slice(0, cur.idx) : [];
    lineEl.textContent = played.map((s, i) => (i && isBlack(s) ? san(s.move.san) : label(s))).join(' ');
  }
  const isBlack = (step) => step.from.split(' ')[1] === 'b';

  // ---------- 1. Entender ----------
  function showReply(step) {
    showPosition(rep.positions[step.move.to].fen, { last: squaresOf(step.move.uci) });
  }

  // Varias respuestas cortas en la misma lección: al pulsar una se ve en el tablero.
  function replyList(replies) {
    const buttons = replies.map((step, i) => h('button', {
      type: 'button',
      class: 'plan-item',
      'aria-pressed': String(i === 0),
      onClick: () => {
        stopTimers();
        buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
        showReply(step);
      },
    }, h('strong', null, label(step)), step.move.comment ? h('span', null, step.move.comment) : null));
    return h('div', { class: 'plan-list' }, buttons);
  }

  function stageIdea() {
    setStage('idea');
    const total = lesson.keys.length;
    const count = `${total} ${total === 1 ? 'jugada nueva' : 'jugadas nuevas'}`;
    if (intro) {
      showPosition(plan.fen);
      tell('');
      fill(body,
        h('p', { class: 'lead' }, plan.idea),
        h('p', { class: 'muted small' }, 'Aquí es donde quieres llegar. Pulsa cada plan para verlo en el tablero:'),
        planList(plan, board));
    } else {
      const line = lesson.lines[0];
      const step = line.turn >= 0 ? line.path[line.turn] : null;
      const start = lesson.part > 1 ? line.path[line.fresh[0]] : step;
      showPosition(start ? fenBefore(start) : START_FEN);
      tell('');
      const replies = lesson.part > 1 ? [] : lesson.lines.filter((l) => l.turn >= 0).map((l) => l.path[l.turn])
        .filter((s, i, all) => all.findIndex((o) => o.move.to === s.move.to && o.from === s.from) === i);
      if (step && lesson.part === 1) {
        later(() => {
          showReply(step);
          playMove(null);
        }, 650);
      }
      fill(body,
        h('p', { class: 'lead' }, lesson.part > 1
          ? 'Ya sabes llegar a esta posición. Ahora, cómo sigue.'
          : replies.length > 1 ? `Hasta aquí ya lo conoces. El rival tiene ${replies.length} respuestas parecidas:`
            : step ? `Hasta aquí ya lo conoces. Ahora el rival juega ${label(step)}.` : 'Una línea nueva desde la primera jugada.'),
        replies.length > 1 ? replyList(replies)
          : text.text && lesson.part === 1 ? h('p', null, text.text) : null);
    }
    fill(actions,
      primary(`Aprender ${count}`, stageLearn),
      h('button', { class: 'btn', onClick: stageRecall, title: 'Salta la explicación y juega las jugadas de memoria' }, 'Ya me la sé'));
  }

  function primary(text, onClick) {
    return h('button', { class: 'btn primary', 'data-enter': '1', onClick }, text, icon('arrow'));
  }

  // ---------- Jugar una línea ----------
  // `mode`: 'aprender' (con flecha y explicación) o 'recordar' (de memoria).
  function runLine(line, mode, onDone) {
    stopTimers();
    const from = mode === 'recordar' && lesson.main ? 0 : Math.max(0, lesson.part > 1 ? line.fresh[0] - 1 : line.turn);
    const chess = new Chess();
    for (const s of line.path.slice(0, from)) {
      const [a, b] = squaresOf(s.move.uci);
      chess.move({ from: a, to: b, promotion: s.move.uci[4] });
    }
    cur = { ...line, idx: from, chess, mode, onDone, awaiting: false, failed: false, lineFailed: false, rival: '' };
    const last = line.path[from - 1];
    showPosition(chess.fen(), { last: last && squaresOf(last.move.uci) });
    drawLine();
    fill(body);
    fill(actions, mode === 'recordar' ? h('button', { class: 'btn', onClick: hint, title: 'Atajo: H' }, icon('bulb'), 'Pista') : null);
    if (from === 0 && rep.color === 'white') return advance();
    tell('Mira la jugada del rival…');
    later(advance, 500);
  }

  function advance() {
    const step = cur.path[cur.idx];
    if (!step) return cur.onDone(cur);
    const mine = isUserTurn(rep, step.from);
    const ask = mine && (cur.fresh.includes(cur.idx) || (lesson.main && cur.mode === 'recordar'));
    if (!ask) {
      later(() => {
        const [from, to] = squaresOf(step.move.uci);
        const move = cur.chess.move({ from, to, promotion: step.move.uci[4] });
        playMove(move);
        showPosition(cur.chess.fen(), { last: [from, to] });
        if (!mine) cur.rival = step.move.comment ?? '';
        cur.idx++;
        drawLine();
        advance();
      }, mine ? 260 : settings.opponentDelay);
      return;
    }
    cur.awaiting = true;
    cur.failed = false;
    cur.hinted = false;
    const last = cur.path[cur.idx - 1];
    const learn = cur.mode === 'aprender';
    showPosition(cur.chess.fen(), {
      last: last && squaresOf(last.move.uci), movable: true, shapes: learn ? [arrow(step.move.uci, 'green')] : [],
    });
    const rival = last && cur.rival ? h('p', { class: 'rival-note' }, h('strong', null, label(last)), ' ', cur.rival) : null;
    if (learn) {
      tell(`Juega ${label(step)}`, 'info');
      fill(body, rival, step.move.comment ? h('p', { class: 'reason' }, step.move.comment) : null);
    } else {
      tell(last ? `El rival ha jugado ${label(last)}. ¿Qué respondes?` : '¿Cómo empiezas?');
      fill(body);
    }
  }

  function onUserMove(orig, dest) {
    if (!cur?.awaiting) return;
    const step = cur.path[cur.idx];
    const fen = cur.chess.fen();
    const last = cur.path[cur.idx - 1];
    const lastSquares = last && squaresOf(last.move.uci);
    const move = tryMove(cur.chess, orig, dest);
    if (!move) return showPosition(fen, { last: lastSquares, movable: true });
    const uci = uciOf(move);
    if (uci === step.move.uci) {
      cur.awaiting = false;
      showPosition(cur.chess.fen(), { last: [move.from, move.to] });
      if (cur.mode === 'recordar' && !cur.failed) {
        play('correct');
        remember(step, true);
        tell(`Bien: ${label(step)}`, 'ok');
      } else {
        playMove(move);
        tell(label(step), cur.mode === 'aprender' ? 'ok' : 'neutral');
      }
      cur.rival = '';
      cur.idx++;
      drawLine();
      later(advance, cur.mode === 'recordar' ? 450 : 250);
      return;
    }
    cur.chess.undo();
    const again = { last: lastSquares, movable: true, shapes: [arrow(step.move.uci, 'green')] };
    if (cur.mode === 'aprender') {
      showPosition(fen, again);
      return tell(`Sigue la flecha: ${label(step)}`, 'info');
    }
    if (rep.positions[step.from].moves.some((m) => m.uci === uci)) {
      showPosition(fen, { ...again, shapes: [] });
      return tell(`${san(move.san)} también está en tu repertorio, pero esta lección enseña otra jugada.`, 'warn');
    }
    play('wrong');
    buzz();
    showPosition(fen, again);
    fail(step, h('div', null,
      step.move.comment ? h('p', { class: 'reason' }, step.move.comment) : null,
      whyButton({
        fen, wrongUci: uci, wrongSan: move.san, rightUci: step.move.uci,
        onShapes: (shapes) => cur?.awaiting && cur.path[cur.idx] === step && board.setAutoShapes(shapes),
      })));
    tell(`Aquí toca ${label(step)}. Juégala para seguir.`, 'bad');
  }

  const passed = new Set(); // posiciones que ya has recordado en esta lección

  function remember(step, ok) {
    if (!cur.fresh.includes(cur.idx) || (ok && passed.has(step.from))) return;
    const card = (rep.cards[step.from] ??= newCard());
    if (ok) {
      passed.add(step.from);
      if (card.reps === 0 || isDue(card)) gradeCorrect(card);
    } else {
      passed.delete(step.from);
      gradeWrong(card);
    }
    save();
    noteAnswer(ok);
  }

  function fail(step, content) {
    if (!cur.failed) remember(step, false);
    cur.failed = true;
    cur.lineFailed = true;
    fill(body, content);
  }

  function hint() {
    if (!cur?.awaiting || cur.mode !== 'recordar') return;
    const step = cur.path[cur.idx];
    const [from] = squaresOf(step.move.uci);
    if (cur.hinted || cur.failed) {
      board.setAutoShapes([arrow(step.move.uci, 'green')]);
      tell(`Es ${label(step)}.`, 'warn');
    } else {
      board.setAutoShapes([{ orig: from, brush: 'green' }]);
      tell(`Mueve ${pieceHint(cur.chess.get(from)?.type)}. Si pulsas otra vez, verás la jugada.`, 'warn');
    }
    cur.hinted = true;
    fail(step, step.move.comment ? h('p', { class: 'reason' }, step.move.comment) : null);
  }

  // ---------- 2. Aprender ----------
  function stageLearn() {
    setStage('aprender');
    const queue = lesson.lines.slice();
    const next = () => {
      const line = queue.shift();
      if (line) return runLine(line, 'aprender', () => later(next, 700));
      cur = null;
      tell('Ya las has visto todas. Ahora, sin flechas.', 'ok');
      fill(body, h('p', { class: 'lead' }, 'Lo que se te queda no es lo que miras, sino lo que recuerdas: juégalas de memoria.'));
      fill(actions, primary('Ponerme a prueba', stageRecall));
      focusPrimary();
    };
    next();
  }

  // ---------- 3. Recordar ----------
  function stageRecall() {
    setStage('recordar');
    const queue = lesson.lines.slice();
    let failures = 0;
    const next = () => {
      const line = queue.shift();
      if (!line) return asksPlan ? stagePlan() : finish();
      runLine(line, 'recordar', (done) => {
        if (!done.lineFailed) return later(next, 700);
        // Con fallos, la línea se repite hasta que salga limpia.
        failures++;
        queue.push(line);
        tell(failures > 1 ? 'Otra vez, ya casi está.' : 'Has llegado al final. Repítela sin fallos para fijarla.', 'warn');
        later(next, 1400);
      });
    };
    next();
  }

  // ---------- 4. El plan ----------
  function stagePlan() {
    setStage('plan');
    cur = null;
    lineEl.textContent = '';
    const queue = plan.plans.slice();
    let right = 0;
    const next = () => {
      const item = queue.shift();
      if (!item) {
        asking = null;
        return finish(right);
      }
      asking = { item, tries: 0, solve };
      showPosition(plan.fen, { shapes: [{ orig: item.path[0], brush: 'blue' }] });
      tell(item.ask);
      fill(body, h('p', { class: 'muted small' }, 'Se han acabado las jugadas aprendidas. Pulsa en el tablero la casilla de destino.'));
      fill(actions, h('button', { class: 'btn', onClick: () => solve(false) }, 'Enséñamelo'));
    };
    const solve = (ok) => {
      const { item, tries } = asking;
      asking = null;
      if (ok && !tries) right++;
      play(ok ? 'correct' : 'move');
      board.setAutoShapes(planShapes(item, 'green'));
      tell(item.title, ok ? 'ok' : 'neutral');
      fill(body, h('p', { class: 'reason' }, item.why));
      fill(actions, primary('Seguir', next));
      focusPrimary();
    };
    next();
  }

  function onSquare(square) {
    if (!asking) return;
    const { item } = asking;
    if (square === item.path[0]) return;
    if (square === item.path[item.path.length - 1]) return asking.solve(true);
    asking.tries++;
    if (asking.tries > 1) return asking.solve(false);
    play('wrong');
    tell(`${square} no es. Piensa qué quiere hacer esa pieza y prueba otra vez.`, 'warn');
  }

  // ---------- Fin ----------
  function finish(planRight = null) {
    setStage('fin');
    cur = null;
    noteToday('lessons');
    play('done');
    const line = lesson.lines[0];
    const end = line.path[line.path.length - 1];
    const fen = rep.positions[end.move.to].fen;
    showPosition(fen, { last: squaresOf(end.move.uci) });
    lineEl.textContent = '';
    tell('Lección aprendida', 'ok');
    const learned = lesson.lines.flatMap((l) => l.fresh.map((i) => l.path[i]));
    fill(body,
      h('p', null, 'Mañana te preguntaré estas jugadas; después, cada vez más de tarde en tarde.'),
      h('dl', { class: 'learned' }, learned.map((s) => [
        h('dt', null, label(s)),
        h('dd', null, s.move.comment ?? ''),
      ])),
      planRight != null ? h('p', { class: 'muted small' }, `Planes acertados: ${planRight} de ${plan.plans.length}.`) : null,
      asksPlan ? h('p', { class: 'watch' }, h('strong', null, 'Ojo: '), plan.watch) : null);

    const step = hoy ? nextStep() : null;
    const following = nextLesson(rep, buildLessons(rep));
    const goal = step
      ? h('a', { class: 'btn primary', 'data-enter': '1', href: step.href }, `Siguiente: ${STEP_NAMES[step.id].toLowerCase()}`, icon('arrow'))
      : hoy ? h('a', { class: 'btn primary', 'data-enter': '1', href: '#/' }, 'Sesión terminada', icon('check')) : null;
    const more = following >= 0
      ? h('a', { class: `btn ${goal ? '' : 'primary'}`, 'data-enter': goal ? null : '1', href: `#/leccion/${rep.id}/${following + 1}` }, 'Siguiente lección', goal ? null : icon('arrow'))
      : null;
    fill(actions, goal, more,
      h('a', { class: 'btn', href: `#/jugar?fen=${encodeURIComponent(fen)}&color=${rep.color}`, title: 'Sigue la partida contra Stockfish desde esta posición' }, icon('play'), 'Jugarla contra el motor'),
      goal || more ? null : h('a', { class: 'btn primary', 'data-enter': '1', href: back }, 'Volver a la apertura'));
    focusPrimary();
  }

  function focusPrimary() {
    actions.querySelector('[data-enter]')?.focus({ preventScroll: true });
  }

  function onKey(e) {
    if (e.target.closest?.('input, textarea, dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (e.key === 'Enter' && !e.target.closest?.('button, a')) actions.querySelector('[data-enter]')?.click();
    else if (key === 'h') hint();
    else if (key === 'f') board.toggleOrientation();
  }
  document.addEventListener('keydown', onKey);

  stageIdea();

  return () => {
    alive = false;
    stopTimers();
    document.removeEventListener('keydown', onKey);
    board.destroy();
  };
}
