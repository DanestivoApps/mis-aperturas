// Lista de planes de una apertura: al pulsar uno, el tablero dibuja el camino de la pieza.
import { h } from '../dom.js';
import { planShapes } from '../plans.js';

export function planList(plan, board, { start = 0 } = {}) {
  const buttons = plan.plans.map((item) =>
    h('button', { type: 'button', class: 'plan-item', 'aria-pressed': 'false', onClick: () => { show(item); reveal(); } },
      h('strong', null, item.title),
      h('span', null, item.why),
    ));
  function show(item) {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(plan.plans[i] === item)));
    board.setAutoShapes(planShapes(item));
  }
  // En el móvil el tablero puede haberse quedado arriba: se vuelve a poner a la vista.
  function reveal() {
    const el = board.state.dom.elements.wrap;
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (start != null && plan.plans[start]) show(plan.plans[start]);
  return h('div', { class: 'plan-list' }, buttons);
}
