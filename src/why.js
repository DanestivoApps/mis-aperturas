// Por qué una jugada no es la buena: Stockfish busca el castigo y se cuenta en una frase.
import { Chess } from 'chess.js';
import { h, fill } from './dom.js';
import { icon } from './icons.js';
import { analyse } from './engine.js';
import { moveFromUci, squaresOf } from './chess-utils.js';
import { scoreValue, winPercent, formatEval } from './game-review.js';
import { san } from './notation.js';

const TAKEN = { p: 'un peón', n: 'un caballo', b: 'un alfil', r: 'una torre', q: 'la dama' };

const flip = ({ cp = null, mate = null }) => ({ cp: cp == null ? null : -cp, mate: mate == null ? null : -mate });

// Frase a partir de lo que dice el motor. `wrong` y `right`: evaluación para ti tras cada jugada;
// `reply`: mejor respuesta del rival a la tuya ({ san, captured }).
export function whyText({ played, best, wrong, right, reply }) {
  const drop = winPercent(right) - winPercent(wrong);
  const evals = `(${formatEval(wrong, true)} para ti, en vez de ${formatEval(right, true)})`; // más es mejor para ti, juegues con lo que juegues
  if (wrong.mate != null && wrong.mate < 0) {
    const n = Math.abs(wrong.mate);
    return `Tras ${played} te dan mate${n > 1 ? ` en ${n}` : ''}, empezando por ${reply.san}.`;
  }
  if (drop < 4) {
    return `${played} también es buena ${evals}. Tu repertorio usa ${best} para llevarte siempre a posiciones que conoces.`;
  }
  const how = reply ? `El rival responde ${reply.san}${reply.captured ? ` y se lleva ${TAKEN[reply.captured]}` : ''}. ` : '';
  if (drop < 10) return `${played} no pierde, pero te deja peor ${evals}. ${how}`.trim();
  return `${how}Con ${played} ${scoreValue(wrong) < -150 ? 'te quedas claramente peor' : scoreValue(right) > 50 ? 'pierdes tu ventaja' : 'te quedas peor'} ${evals}.`;
}

// Analiza las dos jugadas desde la misma posición. Devuelve { text, shapes }.
export async function explainMistake({ fen, wrongUci, rightUci }) {
  const play = (uci) => {
    const chess = new Chess(fen);
    const move = moveFromUci(chess, uci);
    return { chess, move };
  };
  const a = play(wrongUci);
  const b = play(rightUci);
  const over = (chess) => (chess.isCheckmate() ? { mate: 1 } : { cp: 0 });
  const wrongRaw = a.chess.isGameOver() ? null : await analyse(a.chess.fen(), 14);
  const rightRaw = b.chess.isGameOver() ? null : await analyse(b.chess.fen(), 14);
  const wrong = wrongRaw ? flip(wrongRaw) : over(a.chess);
  const right = rightRaw ? flip(rightRaw) : over(b.chess);
  const answer = wrongRaw?.best ? moveFromUci(a.chess, wrongRaw.best) : null;
  const text = whyText({
    played: san(a.move.san),
    best: san(b.move.san),
    wrong,
    right,
    reply: answer ? { san: san(answer.san), captured: answer.captured } : null,
  });
  const [wf, wt] = squaresOf(wrongUci);
  const shapes = [{ orig: wf, dest: wt, brush: 'red' }];
  if (answer) shapes.push({ orig: answer.from, dest: answer.to, brush: 'yellow' });
  return { text, shapes };
}

// Botón que explica un fallo. `onShapes` recibe las flechas (tu jugada en rojo, el castigo en amarillo).
export function whyButton({ fen, wrongUci, wrongSan, rightUci, onShapes }) {
  const box = h('div', { class: 'why' });
  const btn = h('button', {
    type: 'button',
    class: 'btn small',
    onClick: async () => {
      btn.disabled = true;
      fill(btn, 'Buscando la respuesta del rival…');
      try {
        const { text, shapes } = await explainMistake({ fen, wrongUci, rightUci });
        if (!box.isConnected) return;
        fill(box, h('p', null, text), h('p', { class: 'muted small' }, 'En rojo, tu jugada; en amarillo, la respuesta.'));
        onShapes?.(shapes);
      } catch {
        fill(box, h('p', { class: 'muted small' }, 'No se pudo cargar el motor. ¿Estás sin conexión?'));
      }
    },
  }, icon('bulb'), `¿Por qué no ${san(wrongSan)}?`);
  box.append(btn);
  return box;
}
