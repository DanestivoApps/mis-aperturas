// Entrenamiento: el rival juega las jugadas de tu repertorio y tú respondes.
// Modo "repaso": repetición espaciada, solo lo que toca hoy (lo nuevo se aprende en las lecciones).
// Modo "libre": recorre todas las líneas en orden aleatorio, sin tocar el calendario.
// Modo "errores": solo las líneas que pasan por posiciones que sueles fallar.
// Modo "prueba": la línea principal de un curso de la biblioteca, sin añadirlo ni guardar nada.
import { Chess } from 'chess.js';
import { h, fill, toast, openDialog } from '../dom.js';
import { getRepertoire, getData, getSettings, save } from '../store.js';
import { noteAnswer, buzz } from '../feedback.js';
import { allLines, isUserTurn, posKey, repStats, stepLabel, START_FEN } from '../repertoire.js';
import { lineId, pickSrsLine, weakLines, scopeStats, uniqueLines, learnedPart, shuffle } from '../session.js';
import { getCourse, LEVELS } from '../library.js';
import { levelEdges, levelStats, previewRepertoire, addCourse, ownedFrom } from '../courses.js';
import { newCard, gradeCorrect, gradeWrong, describeDue } from '../srs.js';
import { createBoard, arrow } from '../board.js';
import { colorToMove, destsFor, squaresOf, tryMove, uciOf } from '../chess-utils.js';
import { loadOpenings, openingForPath } from '../openings.js';
import { play, playMove } from '../sound.js';
import { san, pieceHint } from '../notation.js';
import { icon } from '../icons.js';
import { trapExercises, trapStarts } from '../insights.js';
import { gamePriority } from '../partidas.js';
import { buildLessons, nextLesson } from '../lessons.js';
import { coursePlan, planShapes } from '../plans.js';
import { noteToday, nextStep, STEP_NAMES } from '../today.js';
import { whyButton } from '../why.js';

const MODES = {
  repaso: ['Repaso', 'Las jugadas que estás a punto de olvidar. Las que ya dominas se juegan solas.'],
  libre: ['Práctica', 'Todas las líneas en orden aleatorio. No cambia tus fechas de repaso.'],
  errores: ['Errores', 'Las posiciones que más fallas. No cambia tus fechas de repaso.'],
  prueba: ['Vista previa', 'La línea principal del curso con la idea de cada jugada. No se añade a tus repertorios.'],
  trampas: ['Castigar errores', 'El rival se equivoca: encuentra cómo castigarlo. No cambia tus fechas de repaso.'],
};

const SHORTCUTS = [
  ['Enter', 'Siguiente línea (al terminar una)'],
  ['H', 'Pista: primero la pieza y, si vuelves a pulsar, la jugada'],
  ['R', 'Repetir la línea desde el principio'],
  ['S', 'Saltar la línea'],
  ['← →', 'Jugada anterior / siguiente de la línea'],
  ['Inicio / Fin', 'Principio de la línea / posición actual'],
  ['F', 'Girar el tablero'],
  ['V', 'Mostrar u ocultar la jugada que toca (flecha)'],
  ['?', 'Ver estos atajos'],
];

export function renderTrain(root, { id, modo = 'repaso', desde = '', todo = false, nivel = null, curso = null, todas = false, trampas = false }) {
  // Probar un curso: un repertorio en memoria que no se guarda.
  // Con `todas`, se practican todas las líneas del nivel elegido (no solo la principal).
  const previewCourse = curso ? getCourse(curso) : null;
  const previewLevel = !previewCourse ? 0
    : trampas ? previewCourse.levels.length - 1
      : todas ? Math.min(Math.max(nivel ?? 0, 0), previewCourse.levels.length - 1) : 0;
  const rep = previewCourse ? previewRepertoire(previewCourse, previewLevel) : curso ? null : getRepertoire(id);
  if (!rep) {
    root.append(h('section', { class: 'page' },
      h('h1', null, curso ? 'Curso no encontrado' : 'Repertorio no encontrado'),
      h('a', { href: curso ? '#/biblioteca' : '#/' }, '← Volver')));
    return;
  }
  if (previewCourse) modo = trampas ? 'trampas' : 'prueba';
  else if (!MODES[modo] || modo === 'prueba') modo = 'repaso';
  const preview = Boolean(previewCourse);
  // Trampas: cada ejercicio empieza en un error del rival; tú tienes que castigarlo.
  const traps = modo === 'trampas';
  const previewAll = preview && todas;
  const srs = modo === 'repaso';
  // Solo el repaso toca el calendario (y deja de hacerlo al repasar los fallos de la sesión).
  let grading = srs;
  const settings = getSettings();
  const prefix = desde && !preview ? desde.split(',') : [];
  // Con `nivel`, solo las líneas de ese nivel del curso (Esencial, Avanzado...).
  const course = nivel != null && !preview ? getCourse(rep.source?.course) : null;
  const levelName = course ? LEVELS[nivel]?.name : null;
  const edges = course ? levelEdges(course, nivel) : null;
  const levelQuery = course ? `&nivel=${nivel}` : '';
  const scope = preview
    ? previewAll || traps ? allLines(rep) : allLines(rep).slice(0, 1)
    : allLines(rep).filter(
        (line) =>
          line.length > prefix.length &&
          prefix.every((uci, i) => line[i].move.uci === uci) &&
          (!edges || line.every((s) => edges.has(`${s.from}|${s.move.uci}`))),
      );
  // En el repaso, cada línea acaba donde empieza lo que aún no has aprendido: eso va en las lecciones.
  const lines = srs ? learnedPart(rep, scope) : scope;

  // Temporizadores protegidos: si salimos de la vista no se ejecutan.
  let alive = true;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      if (alive) fn();
    }, ms);
    timers.add(t);
  };
  // Igual, pero solo si seguimos en la misma línea (al saltar líneas rápido no se mezclan).
  const laterInLine = (fn, ms) => {
    const owner = cur;
    later(() => {
      if (cur === owner) fn();
    }, ms);
  };

  const trapList = traps ? trapExercises(rep, lines) : [];
  const trapStart = trapStarts(trapList);
  // En el repaso, las posiciones que te salen en tus partidas de Chess.com van primero.
  const priority = modo === 'repaso' ? gamePriority() : null;

  const plan = coursePlan(previewCourse ?? getCourse(rep.source?.course));

  const session = {
    correct: 0,
    wrong: 0,
    lines: 0,
    queue: traps ? shuffle(trapList.map((t) => t.line)) : modo === 'libre' ? shuffle(lines.slice()) : modo === 'errores' ? weakLines(rep, lines) : preview ? lines.slice() : null,
    skipped: new Set(),
    mistakes: new Map(), // "posición|jugada" → { line, idx, played }
    retry: false, // repasando los fallos de esta sesión
    assist: preview && !previewAll && !traps, // en la prueba de la línea principal, la primera vuelta es con ayuda
    seen: new Set(), // al practicar un curso sin añadirlo: posiciones ya enseñadas en esta sesión
  };
  // Las líneas salen de una cola (y las falladas vuelven al final) salvo en el repaso.
  const queued = () => !srs || session.retry;
  // Estado de la línea en curso.
  let cur = null;

  // ---------- Interfaz ----------
  const boardEl = h('div', { class: 'board' });
  const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
  const comment = h('div', { class: 'train-comment' });
  const openingEl = h('div', { class: 'opening-name' });
  const moveText = h('p', { class: 'line-text' });
  const dots = h('div', { class: 'line-dots', title: 'Tus jugadas en esta línea' });
  const counters = h('div', { class: 'chips' });
  const summary = h('div', { class: 'train-summary' });
  const [modeName, modeHelp] = previewAll
    ? ['Práctica', `Todas las líneas del nivel ${LEVELS[previewLevel].name}: cada jugada nueva se enseña primero. No se añade a tus repertorios.`]
    : MODES[modo];
  const modeText = h('span', { class: 'chip mode-chip', title: modeHelp },
    modeName, prefix.length ? ' · desde la posición elegida' : '');
  const hintBtn = h('button', { class: 'btn', onClick: showHint, title: 'Primero te marca la pieza; si vuelves a pulsar, la jugada (atajo: H)' }, icon('bulb'), 'Pista');
  const nextBtn = h('button', { class: 'btn primary', hidden: true, onClick: nextLine, title: 'Atajo: Enter' }, 'Siguiente línea →');
  const skipBtn = h('button', { class: 'btn', hidden: preview && !previewAll && !traps, onClick: skipLine, title: 'Atajo: S' }, icon('skip'), 'Saltar');
  const repeatBtn = h('button', { class: 'btn', onClick: repeatLine, title: 'Vuelve a jugar esta línea desde el principio (atajo: R)' }, icon('repeat'), 'Repetir');
  const baseActions = [nextBtn, hintBtn, repeatBtn, skipBtn];
  const actions = h('div', { class: 'actions' }, baseActions);
  // Cabecera: arriba del todo en el móvil, encima del panel en el ordenador.
  const head = h('div', { class: 'panel-head' },
    h('div', { class: 'head-links' },
      preview
        ? h('a', { href: `#/apertura/${previewCourse.id}`, class: 'back' }, `← ${previewCourse.name}`)
        : h('a', { href: todo ? '#/' : `#/apertura/${rep.id}`, class: 'back' }, todo ? '← Hoy' : `← ${rep.name}`),
    ),
    h('h1', null, h('span', { class: `side-dot ${rep.color}`, title: `Con ${rep.color === 'white' ? 'blancas' : 'negras'}` }), rep.name),
    h('div', { class: 'head-chips' },
      modeText,
      levelName ? h('span', { class: 'chip due' }, `Nivel ${levelName}`) : null,
      counters,
    ),
  );
  const lineCard = h('div', { class: 'card' }, h('div', { class: 'card-row' }, h('h3', null, 'Línea'), dots), openingEl, moveText);
  const panel = h('div', { class: 'panel glass' },
    feedback,
    comment,
    lineCard,
    actions,
    summary,
    ideasCard(),
    h('button', { type: 'button', class: 'link-btn keys-hint', onClick: showShortcuts }, 'Atajos de teclado (?)'),
  );

  // La idea y los planes de la apertura, para leerlos mientras entrenas.
  function ideasCard() {
    const course = previewCourse ?? getCourse(rep.source?.course);
    const plan = course && coursePlan(course);
    if (!plan) return null;
    return h('details', { class: 'card ideas-card' },
      h('summary', null, h('h3', { class: 'inline' }, 'Idea y planes')),
      h('p', null, plan.idea),
      h('ul', null, plan.plans.map((p) => h('li', null, h('strong', null, `${p.title}. `), p.why))),
    );
  }

  // «Ver jugada»: con él activado, cada turno tuyo muestra la flecha de la jugada.
  // Empieza desactivado al entrenar (repaso, errores) y activado al practicar (Ajustes puede cambiarlo);
  // el botón lo cambia solo para esta sesión.
  const practicing = modo === 'libre' || previewAll;
  let showMoves = Boolean(practicing ? settings.showMovesPractice : settings.showMovesTrain);
  const movesBtn = h('button', {
    type: 'button',
    class: 'icon-btn moves-toggle',
    title: 'Mostrar u ocultar la flecha de la jugada que toca (atajo: V). Al practicar empieza activado; al entrenar, no.',
    'aria-pressed': String(showMoves),
    onClick: () => toggleMoves(),
  }, icon('eye'), h('span', null, 'Ver jugada'));

  // Navegación por las jugadas de la línea: mirar atrás no cambia nada.
  let viewPly = null; // jugada que estás mirando (null = la posición actual)
  let liveShapes = []; // flechas de la posición actual, para recuperarlas al volver
  const navBtns = {
    first: h('button', { class: 'icon-btn', title: 'Principio de la línea (Inicio)', onClick: () => view(0) }, icon('first')),
    back: h('button', { class: 'icon-btn', title: 'Jugada anterior (←)', onClick: () => step(-1) }, icon('back')),
    forward: h('button', { class: 'icon-btn', title: 'Jugada siguiente (→)', onClick: () => step(1) }, icon('forward')),
    last: h('button', { class: 'icon-btn', title: 'Posición actual (Fin)', onClick: () => view(null) }, icon('last')),
  };
  const navNote = h('p', { class: 'muted small nav-note', hidden: true },
    'Estás viendo una jugada anterior. Pulsa la última flecha (o Fin) para volver a la posición actual.');

  root.append(h('section', { class: 'layout with-head' },
    head,
    h('div', { class: 'board-col' },
      h('div', { class: 'tray glass' }, boardEl),
      h('div', { class: 'board-controls glass' },
        navBtns.back,
        navBtns.forward,
        h('button', { class: 'icon-btn', title: 'Girar el tablero (F)', onClick: () => board.toggleOrientation() }, icon('flip')),
        movesBtn,
        h('button', {
          type: 'button',
          class: 'icon-btn play-engine',
          title: 'Sigue la partida contra el motor desde esta posición',
          onClick: playFromHere,
        }, icon('play'), h('span', null, 'Jugar')),
      ),
      navNote,
    ),
    panel,
  ));
  loadOpenings();

  const board = createBoard(boardEl, {
    orientation: rep.color,
    fen: START_FEN,
    movable: { free: false, color: undefined, showDests: true, events: { after: onUserMove } },
  });

  const FEEDBACK_ICONS = { ok: 'check', bad: 'x', warn: 'alert', info: 'bulb' };
  function say(text, kind = 'neutral') {
    fill(feedback, FEEDBACK_ICONS[kind] ? icon(FEEDBACK_ICONS[kind]) : null, h('span', null, text));
    feedback.dataset.kind = kind;
  }

  function flash(kind) {
    boardEl.classList.remove('flash-ok', 'shake');
    void boardEl.offsetWidth; // reinicia la animación
    boardEl.classList.add(kind);
  }

  function updateCounters() {
    const s = scopeStats(rep, lines, { fromIndex: prefix.length });
    let progress;
    if (preview && !previewAll && !traps) progress = h('span', { class: 'chip' }, session.assist ? 'Primera vuelta: con ayuda' : 'Ahora tú, sin ayuda');
    else if (srs && !session.retry) {
      progress = [
        h('span', { class: `chip ${s.due ? 'due' : ''}` }, `${s.due} para repasar`),
      ];
    } else {
      const playing = cur && cur.idx < cur.line.length ? 1 : 0;
      progress = h('span', { class: 'chip', title: 'Línea actual y total de esta sesión' },
        `Línea ${Math.max(session.lines + playing, 1)}/${session.lines + playing + session.queue.length}`);
    }
    fill(counters,
      progress,
      h('span', { class: 'chip ok' }, icon('check'), String(session.correct)),
      h('span', { class: 'chip bad' }, icon('x'), String(session.wrong)),
    );
  }

  function updateLineText() {
    const played = cur.line.slice(0, cur.idx);
    const shown = shownPly();
    fill(moveText, played.length
      ? played.map((s, i) => h('button', {
          type: 'button',
          class: `mv ${i + 1 === shown ? 'on' : ''}`,
          title: 'Ver esta posición',
          onClick: () => view(i + 1),
        }, stepLabel(rep, s, i === 0, san)))
      : '—');
    const opening = openingForPath(played);
    fill(openingEl, opening ? [h('span', { class: 'eco' }, opening.eco), ' ', opening.name] : null);
    updateNav();
  }

  // Un punto por cada jugada tuya de la línea: acierto, fallo, aprendida, la actual o pendiente.
  function updateDots() {
    if (!cur) return fill(dots);
    fill(dots, cur.line.map((step, i) => {
      if (i < Math.max(prefix.length, cur.start) || !isUserTurn(rep, step.from)) return null;
      const state = cur.results[i] ?? (i === cur.idx && cur.awaiting ? 'current' : 'todo');
      return h('span', { class: `ldot ${state}` });
    }));
  }

  // ---------- Navegación por la línea ----------
  const shownPly = () => viewPly ?? cur?.idx ?? 0;

  // Flechas de la posición actual: si estás mirando atrás, se guardan para cuando vuelvas.
  function setShapes(shapes) {
    liveShapes = shapes;
    if (viewPly === null) board.setAutoShapes(shapes);
  }

  // Muestra la posición tras `ply` jugadas de la línea; null (o la última) vuelve a la actual.
  function view(ply) {
    if (!cur) return;
    if (ply === null || ply >= cur.idx) {
      if (viewPly === null) return;
      viewPly = null;
      const last = cur.line[cur.idx - 1];
      syncBoard(last ? squaresOf(last.move.uci) : undefined, cur.awaiting);
      board.setAutoShapes(liveShapes);
    } else {
      viewPly = Math.max(0, ply);
      const chess = new Chess();
      for (const s of cur.line.slice(0, viewPly)) {
        const [from, to] = squaresOf(s.move.uci);
        chess.move({ from, to, promotion: s.move.uci[4] });
      }
      const last = cur.line[viewPly - 1];
      board.set({
        fen: chess.fen(),
        turnColor: colorToMove(chess),
        lastMove: last ? squaresOf(last.move.uci) : undefined,
        check: chess.inCheck(),
        movable: { color: undefined, dests: new Map() },
      });
      board.setAutoShapes([]);
    }
    updateLineText();
  }

  function step(delta) {
    if (cur) view(shownPly() + delta);
  }

  function updateNav() {
    const ply = shownPly();
    navBtns.first.disabled = navBtns.back.disabled = !cur || ply <= 0;
    navBtns.forward.disabled = navBtns.last.disabled = !cur || viewPly === null;
    navNote.hidden = viewPly === null;
    boardEl.classList.toggle('viewing', viewPly !== null);
  }

  // Sigue contra el motor desde la posición que ves en el tablero.
  function playFromHere() {
    const chess = new Chess();
    const upTo = cur ? shownPly() : 0;
    for (const s of (cur?.line ?? []).slice(0, upTo)) {
      const [from, to] = squaresOf(s.move.uci);
      chess.move({ from, to, promotion: s.move.uci[4] });
    }
    location.hash = `#/jugar?fen=${encodeURIComponent(chess.fen())}&color=${rep.color}`;
  }

  // ---------- Elección de líneas ----------
  function pickLine() {
    if (queued()) return session.queue.shift() ?? null;
    return pickSrsLine(rep, lines, {
      prefixLength: prefix.length,
      skipped: session.skipped,
      priority,
    });
  }

  function nextLine() {
    const line = pickLine();
    if (!line) return finish();
    startLine(line);
  }

  // Vuelve a jugar la línea actual (o la que acabas de terminar) desde el principio.
  function repeatLine() {
    if (!cur) return;
    startLine(cur.line);
    say('Otra vez desde el principio.', 'info');
  }

  function startLine(line) {
    nextBtn.hidden = true;
    nextBtn.textContent = 'Siguiente línea →';
    cur = {
      line,
      idx: 0,
      chess: new Chess(),
      awaiting: false,
      hinted: false,
      hintLevel: 0,
      failed: false,
      lineFailed: false,
      assist: session.assist,
      results: [], // por jugada: 'ok', 'bad' o 'learn'
      start: trapStart.get(lineId(line)) ?? 0, // trampas: lo anterior al error del rival se juega solo
    };
    fill(comment);
    viewPly = null;
    liveShapes = [];
    board.set({
      fen: START_FEN,
      turnColor: 'white',
      lastMove: undefined,
      check: false,
      movable: { color: undefined, dests: new Map() },
      drawable: { autoShapes: [] },
    });
    hintBtn.disabled = false;
    skipBtn.disabled = false;
    updateCounters();
    updateLineText();
    updateDots();
    if (!feedback.textContent.startsWith('Otra vez')) say(rep.color === 'white' ? 'Empiezas tú.' : 'El rival empieza…');
    laterInLine(advance, 350);
  }

  // ¿Esta jugada tuya se puede jugar sola? (ajuste "saltar las que ya sabes")
  function isKnownAndNotDue(step) {
    if (!grading || !settings.skipKnown) return false;
    const card = rep.cards[step.from];
    return Boolean(card) && card.due > Date.now();
  }

  function advance() {
    const { line, idx } = cur;
    if (idx >= line.length) return lineDone();
    const step = line[idx];
    const auto = idx < Math.max(prefix.length, cur.start) || !isUserTurn(rep, step.from) || isKnownAndNotDue(step);
    if (auto) {
      // Jugada del rival, del tramo inicial elegido o que ya sabes: se juega sola.
      const fast = idx < Math.max(prefix.length, cur.start) || isUserTurn(rep, step.from);
      laterInLine(() => {
        playStep(step);
        cur.idx++;
        updateLineText();
        advance();
      }, fast ? 160 : settings.opponentDelay);
      return;
    }
    awaitUser(step);
  }

  function playStep(step) {
    const [from, to] = squaresOf(step.move.uci);
    const move = cur.chess.move({ from, to, promotion: step.move.uci[4] });
    playMove(move);
    syncBoard([from, to], false);
    showComment(step.move);
  }

  function syncBoard(lastMove, movable) {
    const chess = cur.chess;
    if (viewPly !== null) {
      viewPly = null;
      board.setAutoShapes(liveShapes);
      updateNav();
    }
    board.set({
      fen: chess.fen(),
      turnColor: colorToMove(chess),
      lastMove,
      check: chess.inCheck(),
      movable: movable ? { color: rep.color, dests: destsFor(chess) } : { color: undefined, dests: new Map() },
    });
  }

  function showComment(move) {
    fill(comment, move.comment ? h('p', null, move.comment) : null);
  }

  function awaitUser(step) {
    cur.awaiting = true;
    updateDots();
    cur.hinted = false;
    cur.showing = false;
    cur.hintLevel = 0;
    cur.failed = false;
    const last = cur.line[cur.idx - 1];
    syncBoard(last ? squaresOf(last.move.uci) : undefined, true);
    if (cur.assist || (previewAll && !session.seen.has(step.from))) {
      // Jugada nueva (o primera vuelta de la prueba): se enseña primero.
      cur.hinted = true;
      setShapes([arrow(step.move.uci, 'green')]);
      const label = stepLabel(rep, step, true, san);
      say(cur.assist ? `Juega ${label} (flecha verde).` : `Jugada nueva: memoriza ${label} y juégala.`, 'info');
      // La explicación se muestra antes de jugarla, para aprender la idea y no solo la jugada.
      if (step.move.comment) comment.append(h('p', { class: 'learn' }, step.move.comment));
    } else if (showMoves) {
      showCurrentMove(step);
    } else if (traps && cur.idx === cur.start + 1) {
      setShapes([]);
      say('El rival acaba de equivocarse: ¿cómo lo castigas?', 'warn');
    } else {
      setShapes([]);
      say(last ? `El rival ha jugado ${stepLabel(rep, last, true, san)}. ¿Qué respondes?` : '¿Cómo empiezas?');
    }
  }

  // Enseña la jugada que toca (interruptor «Ver jugada»): no cuenta como acierto ni como fallo.
  function showCurrentMove(step) {
    cur.hinted = true;
    cur.showing = true;
    setShapes([arrow(step.move.uci, 'green')]);
    say(`Juega ${stepLabel(rep, step, true, san)} (flecha verde).`, 'info');
    if (step.move.comment && !comment.querySelector('.learn')) {
      comment.append(h('p', { class: 'learn' }, step.move.comment));
    }
  }

  function toggleMoves() {
    showMoves = !showMoves;
    movesBtn.setAttribute('aria-pressed', String(showMoves));
    if (!cur?.awaiting) return;
    view(null);
    const step = cur.line[cur.idx];
    if (showMoves && (!cur.hinted || cur.showing)) showCurrentMove(step);
    else if (!showMoves && cur.showing) {
      setShapes([]);
      comment.querySelector('.learn')?.remove();
      say('Tu turno: ¿qué jugarías aquí?');
    }
  }

  function onUserMove(orig, dest) {
    if (!cur?.awaiting) return;
    const step = cur.line[cur.idx];
    const move = tryMove(cur.chess, orig, dest);
    if (!move) return syncBoard(undefined, true);
    const uci = uciOf(move);

    if (uci === step.move.uci) {
      cur.awaiting = false;
      const clean = !cur.failed && !cur.hinted;
      cur.results[cur.idx] = clean ? 'ok' : cur.failed ? 'bad' : 'learn';
      session.seen.add(step.from);
      updateDots();
      gradeSuccess(step);
      setShapes([]);
      syncBoard([move.from, move.to], false);
      showComment(step.move);
      if (clean) {
        play('correct');
        flash('flash-ok');
        say('¡Correcto!', 'ok');
      } else {
        playMove(move);
        say(`Bien: ${san(step.move.san)}.`, 'ok');
      }
      cur.idx++;
      updateLineText();
      updateCounters();
      advance();
      return;
    }

    cur.chess.undo();
    const prev = cur.line[cur.idx - 1];
    const prevMove = prev ? squaresOf(prev.move.uci) : undefined;
    const alternative = rep.positions[step.from].moves.find((m) => m.uci === uci);
    if (alternative) {
      say(`${san(move.san)} también está en tu repertorio, pero esta línea sigue con otra jugada. Prueba otra vez.`, 'warn');
      syncBoard(prevMove, true);
      return;
    }
    play('wrong');
    flash('shake');
    buzz();
    if (cur.hinted && !cur.failed) {
      say(`${cur.assist || cur.showing ? 'Fíjate en la flecha' : 'Es una jugada nueva'}: juega ${san(step.move.san)} (flecha verde).`, 'info');
    } else {
      registerFailure(step, move.san);
      say(`Aquí toca ${stepLabel(rep, step, true, san)}. Juégala para seguir.`, 'bad');
      fill(comment,
        step.move.comment ? h('p', { class: 'reason' }, step.move.comment) : null,
        whyButton({
          fen: cur.chess.fen(), wrongUci: uci, wrongSan: move.san, rightUci: step.move.uci,
          onShapes: (shapes) => cur?.awaiting && cur.line[cur.idx] === step && setShapes(shapes),
        }));
    }
    syncBoard(prevMove, true);
    setShapes([arrow(step.move.uci, 'green')]);
  }

  // La prueba de un curso no cuenta en tu historial.
  function answer(ok) {
    if (!preview) noteAnswer(ok);
  }

  function gradeSuccess(step) {
    if (cur.failed) return;
    if (cur.hinted) return; // con la flecha a la vista no cuenta: seguirá pendiente
    session.correct++;
    answer(true);
    if (!grading) return;
    const card = rep.cards[step.from];
    if (card && card.due <= Date.now()) {
      gradeCorrect(card);
      save();
    }
  }

  // `played`: la jugada equivocada (SAN), o null si pediste pista.
  function registerFailure(step, played = null) {
    if (cur.failed) return;
    cur.failed = true;
    cur.results[cur.idx] = 'bad';
    updateDots();
    cur.lineFailed = true;
    session.wrong++;
    session.mistakes.set(`${step.from}|${step.move.uci}`, { line: cur.line, idx: cur.idx, played });
    answer(false);
    updateCounters();
    if (!grading) return;
    const card = (rep.cards[step.from] ??= newCard());
    gradeWrong(card);
    save();
  }

  // Pista en dos pasos: primero la pieza que hay que mover y, si hace falta, la jugada.
  function showHint() {
    if (!cur?.awaiting) return;
    view(null);
    const step = cur.line[cur.idx];
    const [from] = squaresOf(step.move.uci);
    if (!cur.hinted && !cur.failed && cur.hintLevel === 0) {
      cur.hintLevel = 1;
      registerFailure(step);
      setShapes([{ orig: from, brush: 'green' }]);
      say(`Pista: mueve ${pieceHint(cur.chess.get(from)?.type)}. Si pulsas otra vez Pista, verás la jugada. Cuenta como fallo.`, 'warn');
      return;
    }
    cur.hintLevel = 2;
    setShapes([arrow(step.move.uci, 'green')]);
    if (!cur.hinted) say(`Pista: ${stepLabel(rep, step, true, san)}.`, 'warn');
    if (step.move.comment) fill(comment, h('p', { class: 'reason' }, step.move.comment));
  }

  function skipLine() {
    if (!cur || (preview && !previewAll && !traps)) return;
    session.skipped.add(lineId(cur.line));
    cur.awaiting = false;
    nextLine();
  }

  function lineDone() {
    session.lines++;
    hintBtn.disabled = true;
    skipBtn.disabled = true;
    nextBtn.hidden = false;
    if (preview && session.assist) {
      // Prueba: después de verla con ayuda, la juegas tú solo.
      session.assist = false;
      session.queue.push(cur.line);
      updateCounters();
      play('done');
      nextBtn.textContent = 'Ahora sin ayuda →';
      say('¡Línea completada! Ahora juégala tú sin flechas.', 'ok');
      nextBtn.focus();
      return;
    }
    if (queued() && cur.lineFailed) session.queue.push(cur.line); // se repite al final
    updateCounters();
    if (cur.lineFailed) {
      say('Línea completada, con algún fallo. Volverá a salir pronto.', 'warn');
      nextBtn.focus();
    } else {
      play('done');
      say('Línea completa, sin fallos', 'ok');
      if (plan && posKey(cur.chess.fen()) === posKey(plan.fen)) {
        const item = plan.plans[session.lines % plan.plans.length];
        board.setAutoShapes(planShapes(item));
        fill(comment, h('p', { class: 'reason' }, h('strong', null, `Y ahora, tu plan: ${item.title}. `), item.why));
      }
      laterInLine(() => {
        if (!nextBtn.hidden) nextLine();
      }, comment.textContent ? 3200 : 1300);
    }
  }

  // Siguiente repertorio con algo pendiente (para "Repasar todo").
  function nextPendingRep() {
    const reps = getData().repertoires;
    const idx = reps.findIndex((r) => r.id === rep.id);
    return reps.slice(idx + 1).find((r) => {
      return repStats(r).due > 0;
    });
  }

  // ---------- Resumen de la sesión ----------
  function mistakesCard() {
    const list = [...session.mistakes.values()];
    if (!list.length) return null;
    return h('div', { class: 'card mistakes' },
      h('h3', null, `Tus fallos en esta sesión (${list.length})`),
      h('ol', { class: 'mistake-list' }, list.map(mistakeItem)),
    );
  }

  function mistakeItem({ line, idx, played }) {
    const step = line[idx];
    const start = Math.max(0, idx - 4);
    const context = line.slice(start, idx).map((s, i) => stepLabel(rep, s, i === 0, san)).join(' ');
    const ruta = line.slice(0, idx).map((s) => s.move.uci).join(',');
    return h('li', null,
      h('span', { class: 'mistake-context' }, start ? '… ' : '', context || 'Al empezar'),
      ' → ',
      h('strong', null, stepLabel(rep, step, true, san)),
      h('span', { class: 'muted small' }, played ? ` · jugaste ${san(played)}` : ' · pediste pista'),
      preview ? null : [' ', h('a', { class: 'small', href: `#/editar/${rep.id}?ruta=${ruta}`, title: 'Ver la posición en el editor' }, 'Ver')],
    );
  }

  function retryMistakes() {
    session.queue = uniqueLines([...session.mistakes.values()].map((m) => m.line));
    Object.assign(session, { correct: 0, wrong: 0, lines: 0, retry: true, mistakes: new Map() });
    grading = false;
    modeText.textContent = 'Repaso de fallos';
    modeText.title = 'Las líneas en las que has fallado en esta sesión. No cambia tus fechas de repaso.';
    fill(actions, baseActions);
    fill(summary);
    feedback.textContent = '';
    nextLine();
  }

  function finish() {
    cur = null;
    updateDots();
    viewPly = null;
    updateNav();
    board.set({ movable: { color: undefined, dests: new Map() }, drawable: { autoShapes: [] } });
    const total = session.correct + session.wrong;
    const pct = total ? Math.round((session.correct / total) * 100) : 0;
    const nextDue = Object.values(rep.cards).reduce((min, c) => Math.min(min, c.due), Infinity);
    fill(counters);
    fill(comment);
    fill(openingEl);
    fill(moveText);
    lineCard.hidden = true;
    fill(summary, mistakesCard());

    if (preview) return finishPreview();

    let text;
    if (traps && !trapList.length) text = 'Este repertorio no tiene trampas explicadas todavía. Los cursos de gambitos tienen muchas.';
    else if (!scope.length) text = 'No hay líneas para entrenar aquí. Añade jugadas en el editor.';
    else if (!session.lines && session.skipped.size) text = 'Has saltado todas las líneas pendientes.';
    else if (!session.lines) {
      text = modo === 'errores'
        ? 'No tienes errores pendientes en este repertorio.'
        : srs ? 'No tienes nada que repasar por ahora.' : 'No quedan líneas.';
    } else {
      text = `Sesión terminada: ${session.lines} ${session.lines === 1 ? 'línea' : 'líneas'}, ${pct}% de aciertos.`;
      play('done');
    }
    say(text, 'ok');

    const nextRep = todo ? nextPendingRep() : null;
    const mistakes = session.mistakes.size;
    // El siguiente paso más útil va primero: el siguiente repertorio, tus fallos o seguir con la sesión de hoy.
    if (srs && session.lines) noteToday('reviews');
    const step = todo && !nextRep ? nextStep() : null;
    const lesson = srs && !step ? nextLesson(rep, buildLessons(rep)) : -1;
    const next = nextRep
      ? h('a', { class: 'btn primary', href: `#/entrenar/${nextRep.id}?todo=1` }, `Siguiente: ${nextRep.name}`, icon('arrow'))
      : mistakes
        ? h('button', { class: 'btn primary', onClick: retryMistakes, title: 'Vuelve a jugar ahora las líneas en las que has fallado' }, icon('repeat'), `Repasar mis fallos (${mistakes})`)
        : step
          ? h('a', { class: 'btn primary', href: step.href }, `Siguiente: ${STEP_NAMES[step.id].toLowerCase()}`, icon('arrow'))
          : lesson >= 0
            ? h('a', { class: 'btn primary', href: `#/leccion/${rep.id}/${lesson + 1}` }, 'Aprender la siguiente lección', icon('arrow'))
            : null;
    const again = srs
      ? h('a', { class: 'btn', href: `#/entrenar/${rep.id}?modo=libre${levelQuery}`, title: 'Todas las líneas en orden aleatorio, sin tocar tus fechas de repaso' }, icon('target'), 'Practicar todo')
      : h('button', { class: 'btn', onClick: restart }, icon('repeat'), 'Otra vuelta');
    const home = h('a', { class: `btn ${next ? 'ghost' : 'primary'}`, href: '#/' }, nextRep ? 'Terminar' : 'Volver al inicio');
    const repeatAgain = lines.length && !nextRep && !step ? again : null;
    fill(actions, next ? [next, repeatAgain, home] : [home, repeatAgain]);
    if (srs && Number.isFinite(nextDue)) {
      fill(comment, h('p', { class: 'muted' }, `Próximo repaso de este repertorio: ${describeDue(nextDue)}.`));
    }
    // En "Repasar todo" se pasa solo al siguiente, salvo que haya fallos que quieras repasar.
    if (nextRep && !mistakes) {
      say(`${text} Ahora sigue "${nextRep.name}"…`, 'ok');
      later(() => {
        location.hash = `#/entrenar/${nextRep.id}?todo=1`;
      }, 2500);
    }
  }

  function finishPreview() {
    if (!lines.length) return say('Este curso no tiene líneas.', 'warn');
    if (traps && !trapList.length) return say('Este curso no tiene trampas explicadas todavía.', 'warn');
    play('done');
    const what = previewAll || traps ? `${traps ? 'Trampas' : 'Práctica'} terminada: ${session.lines} ${session.lines === 1 ? 'ejercicio' : 'ejercicios'}` : 'Prueba terminada';
    say(session.wrong
      ? `${what}, con ${session.wrong} ${session.wrong === 1 ? 'fallo' : 'fallos'}.`
      : `${what} sin fallos.`, 'ok');
    const owned = ownedFrom(previewCourse.id);
    const stats = levelStats(previewCourse);
    fill(comment, h('p', { class: 'muted' },
      `El curso tiene ${stats[0].lines} líneas en el nivel ${LEVELS[0].name}`,
      stats.length > 1 ? ` y ${stats[stats.length - 1].lines} en el ${LEVELS[stats.length - 1].name}` : '',
      '. Si lo añades, lo aprenderás en lecciones cortas.'));
    fill(actions,
      owned
        ? h('a', { class: 'btn primary', href: `#/apertura/${owned.id}` }, 'Ir a sus lecciones', icon('arrow'))
        : h('button', {
            class: 'btn primary',
            onClick: () => {
              const added = addCourse(previewCourse, previewLevel);
              toast(`"${previewCourse.name}" añadido (${LEVELS[previewLevel].name})`, 'ok');
              location.hash = `#/leccion/${added.id}/1`;
            },
          }, 'Aprenderla en lecciones', icon('arrow')),
      h('button', { class: 'btn', onClick: restart }, icon('repeat'), previewAll ? 'Otra vuelta' : 'Probar otra vez'),
      h('a', { class: 'btn ghost', href: `#/apertura/${previewCourse.id}` }, 'Volver a la apertura'),
    );
  }

  function restart() {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  function showShortcuts() {
    openDialog('Atajos de teclado',
      h('dl', { class: 'shortcuts' },
        SHORTCUTS.flatMap(([key, text]) => [h('dt', null, h('kbd', null, key)), h('dd', null, text)])),
    );
  }

  function onKey(e) {
    if (e.target.closest?.('input, textarea, dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (e.key === 'Enter' && !nextBtn.hidden) {
      e.preventDefault();
      nextLine();
    } else if (key === 'h') {
      showHint();
    } else if (key === 'r') {
      repeatLine();
    } else if (key === 's' && !skipBtn.disabled) {
      skipLine();
    } else if (e.key === '?') {
      showShortcuts();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      view(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      view(null);
    } else if (key === 'f') {
      board.toggleOrientation();
    } else if (key === 'v') {
      toggleMoves();
    }
  }
  document.addEventListener('keydown', onKey);

  nextLine();

  return () => {
    alive = false;
    timers.forEach(clearTimeout);
    document.removeEventListener('keydown', onKey);
    board.destroy();
  };
}
