// Cristal líquido: el borde de cada pieza se comporta como una lente y dobla de verdad lo que tiene detrás.
//
// Para cada tamaño de pieza se calcula un mapa: cuánto se desvía la luz en cada punto del bisel según la ley
// de Snell (vidrio, n = 1,5; perfil de «squircle» convexo). Ese mapa alimenta un filtro SVG de desplazamiento
// que se aplica con `backdrop-filter`. Solo Chromium (Chrome, Edge, Android) sabe usar filtros SVG ahí;
// en Safari y Firefox queda el cristal esmerilado con sus brillos, sin la refracción.

const NS = 'http://www.w3.org/2000/svg';
const INDEX = 1.5;

export const canRefract = () =>
  typeof CSS !== 'undefined' && CSS.supports?.('backdrop-filter', 'url(#a)') && /Chrom(e|ium)\//.test(navigator.userAgent);

// Desvío de la luz (px) a una distancia `t` del borde: 0 = borde, 1 = fin del bisel.
export function bend(t, bezel, depth) {
  if (t >= 1) return 0;
  const u = 1 - Math.max(t, 0.001);
  const height = (1 - u ** 4) ** 0.25;
  const slope = (u ** 3 / (1 - u ** 4) ** 0.75) * (bezel ? depth / bezel : 0);
  const incoming = Math.atan(slope);
  const refracted = Math.asin(Math.sin(incoming) / INDEX);
  return (height * depth + depth) * Math.tan(incoming - refracted);
}

// Distancia al borde (positiva dentro) y dirección hacia dentro en un rectángulo de esquinas redondeadas.
export function edge(x, y, w, h, r) {
  const px = x - w / 2;
  const py = y - h / 2;
  const qx = Math.abs(px) - (w / 2 - r);
  const qy = Math.abs(py) - (h / 2 - r);
  if (qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy) || 1;
    return { d: r - len, nx: (-Math.sign(px) * qx) / len, ny: (-Math.sign(py) * qy) / len };
  }
  return qx > qy ? { d: r - qx, nx: -Math.sign(px), ny: 0 } : { d: r - qy, nx: 0, ny: -Math.sign(py) };
}

const maps = new Map(); // mapas ya calculados, por forma

function lensMap(w, h, r, bezel, depth) {
  const key = [w, h, r, bezel, depth].join('/');
  if (maps.has(key)) return maps.get(key);
  // A media resolución: el mapa es suave y así cuesta la cuarta parte.
  const s = w * h > 40000 ? 0.5 : 1;
  const cw = Math.max(2, Math.round(w * s));
  const ch = Math.max(2, Math.round(h * s));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(cw, ch);
  const table = Float32Array.from({ length: 129 }, (_, i) => bend(i / 128, bezel, depth));
  const max = Math.max(...table) || 1;
  const px = img.data;
  for (let j = 0, i = 0; j < ch; j++) {
    for (let k = 0; k < cw; k++, i += 4) {
      let dx = 0;
      let dy = 0;
      let rim = 0; // 1 en el borde, 0 en el centro: dónde el cristal se ve nítido
      const x = (k + 0.5) / s;
      const y = (j + 0.5) / s;
      // El centro no se toca: solo se calcula la franja del bisel (y las esquinas).
      if (x < bezel + r || y < bezel + r || x > w - bezel - r || y > h - bezel - r) {
        const e = edge(x, y, w, h, r);
        if (e.d < bezel) {
          const m = table[Math.max(0, Math.min(128, Math.round((e.d / bezel) * 128)))] / max;
          dx = e.nx * m;
          dy = e.ny * m;
          const t = Math.max(0, Math.min(1, e.d / bezel));
          rim = 1 - t * t * (3 - 2 * t);
        }
      }
      px[i] = 128 + dx * 127;
      px[i + 1] = 128 + dy * 127;
      px[i + 2] = rim * 255;
      px[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = { url: canvas.toDataURL(), scale: max * 2 };
  maps.set(key, map);
  if (maps.size > 80) maps.delete(maps.keys().next().value);
  return map;
}

let defs = null;
let count = 0;
const filters = new Map(); // clave → { id, node, users }

const svg = (tag, attrs) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

function buildFilter(id, { w, h, r, bezel, depth, clear, frost, chroma, tint }) {
  const map = lensMap(w, h, r, bezel, depth);
  const f = svg('filter', {
    id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB',
  });
  f.append(svg('feImage', { href: map.url, x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }));
  const add = (tag, attrs) => f.append(svg(tag, attrs));
  const shift = (from, scale, result) => add('feDisplacementMap', { in: from, in2: 'map', scale, xChannelSelector: 'R', yChannelSelector: 'G', result });
  if (clear) add('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: clear, result: 'sharp' });
  const sharp = clear ? 'sharp' : 'SourceGraphic';
  if (chroma) {
    // El vidrio separa un poco los colores: cada canal se dobla con una fuerza distinta.
    const only = ['1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0'];
    [1 - chroma, 1, 1 + chroma].forEach((k, n) => {
      shift(sharp, map.scale * k, `d${n}`);
      add('feColorMatrix', { in: `d${n}`, type: 'matrix', values: only[n], result: `c${n}` });
    });
    add('feBlend', { in: 'c0', in2: 'c1', mode: 'screen', result: 'c01' });
    add('feBlend', { in: 'c01', in2: 'c2', mode: 'screen', result: 'lens' });
  } else shift(sharp, map.scale, 'lens');
  if (!frost) return f;
  // El centro va esmerilado y teñido para que el texto se lea; el borde, nítido y claro, que es donde se ve la lente.
  add('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: frost, result: 'soft' });
  add('feColorMatrix', { in: 'map', type: 'matrix', values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0', result: 'rim' });
  add('feComposite', { in: 'lens', in2: 'rim', operator: 'in', result: 'edge' });
  add('feComposite', { in: 'edge', in2: 'soft', operator: 'over', result: 'glass' });
  add('feFlood', { 'flood-color': tint, result: 'tint' });
  add('feColorMatrix', { in: 'map', type: 'matrix', values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -0.85 0 0.85', result: 'inside' });
  add('feComposite', { in: 'tint', in2: 'inside', operator: 'in', result: 'body' });
  add('feComposite', { in: 'body', in2: 'glass', operator: 'over' });
  return f;
}

function acquire(opts) {
  const key = JSON.stringify(opts);
  let entry = filters.get(key);
  if (!entry) {
    if (!defs) {
      const host = svg('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' });
      defs = host;
      document.body.append(host);
    }
    const id = `glass-${++count}`;
    entry = { id, key, users: 0, node: buildFilter(id, opts) };
    defs.append(entry.node);
    filters.set(key, entry);
  }
  entry.users++;
  return entry;
}

function release(entry) {
  if (!entry || --entry.users > 0) return;
  entry.node.remove();
  filters.delete(entry.key);
}

// Cada pieza (clase `glass`) dice en el CSS cómo es su vidrio:
// `--bezel`: ancho del borde curvo; `--depth`: grosor (más grosor, más desvío);
// `--clear` y `--frost`: desenfoque en el borde y en el centro; `--chroma`: separación de colores.
const TALLEST = 2400; // px: más alta que esto, la pieza va solo esmerilada (el mapa sería enorme)
const live = new Map(); // elemento → { filter, timer }

function refract(el) {
  const state = live.get(el);
  if (!state) return;
  const w = Math.round(el.offsetWidth);
  const h = Math.round(el.offsetHeight);
  if (!w || !h) return;
  const old = state.filter;
  state.filter = null;
  if (h <= TALLEST) {
    const style = getComputedStyle(el);
    const param = (name) => parseFloat(style.getPropertyValue(name)) || 0;
    state.filter = acquire({
      w,
      h,
      r: Math.round(Math.min(parseFloat(style.borderTopLeftRadius) || 0, w / 2, h / 2)),
      bezel: Math.min(param('--bezel'), w / 2, h / 2),
      depth: param('--depth'),
      clear: param('--clear'),
      frost: param('--frost'),
      chroma: param('--chroma'),
      tint: param('--frost') ? style.getPropertyValue('--body').trim() : '',
    });
  }
  if (state.filter !== old) {
    if (state.filter) el.style.setProperty('--lens', `url(#${state.filter.id})`);
    else el.style.removeProperty('--lens');
  }
  release(old);
}

// La primera medida es inmediata; si la pieza está cambiando de tamaño, se espera a que pare.
const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const state = live.get(target);
    if (!state) continue;
    clearTimeout(state.timer);
    if (state.filter) state.timer = setTimeout(refract, 90, target);
    else refract(target);
  }
});

const pieces = (node) => (node.nodeType !== 1 ? [] : [...(node.classList.contains('glass') ? [node] : []), ...node.querySelectorAll('.glass')]);

function watch(node) {
  for (const el of pieces(node)) {
    if (live.has(el)) continue;
    live.set(el, { filter: null, timer: 0 });
    sizes.observe(el);
  }
}

function forget(node, always = false) {
  for (const el of pieces(node)) {
    const state = live.get(el);
    if (!state || (el.isConnected && !always)) continue;
    clearTimeout(state.timer);
    sizes.unobserve(el);
    release(state.filter);
    live.delete(el);
    el.style.removeProperty('--lens');
  }
}

// Al cambiar de fondo cambian los tintes: se rehacen los filtros.
export const refreshGlass = () => [...live.keys()].forEach(refract);

let observer = null;

// 'completo': con refracción (si el navegador puede). 'ligero': solo color y brillo, para equipos justos.
// 'auto': completo, salvo que la pantalla vaya a tirones al desplazarla.
export function setGlass(mode) {
  const slow = mode === 'auto' && sessionStorage.getItem(SLOW_KEY) === '1';
  const lite = mode === 'ligero' || slow;
  const root = document.documentElement;
  root.classList.toggle('lite', lite);
  const on = !lite && canRefract();
  root.classList.toggle('refracts', on);
  if (on && !observer) {
    observer = new MutationObserver((records) => {
      for (const r of records) {
        r.removedNodes.forEach((n) => forget(n));
        r.addedNodes.forEach(watch);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    watch(document.body);
  } else if (!on && observer) {
    observer.disconnect();
    observer = null;
    forget(document.body, true);
  }
  watching = mode === 'auto' && on;
}

// ---------- Si el equipo no puede con ello ----------
const SLOW_KEY = 'mis-aperturas.cristal-lento';
const SLOW_FRAME = 45; // ms por fotograma: por debajo de unos 22 por segundo se nota
let watching = false;
let sampling = false;

export const isSlow = (deltas) => deltas.length >= 30 && [...deltas].sort((a, b) => a - b)[deltas.length >> 1] > SLOW_FRAME;

function sampleScroll() {
  if (!watching || sampling) return;
  sampling = true;
  const deltas = [];
  let lastScroll = performance.now();
  let before = 0;
  const onScroll = () => (lastScroll = performance.now());
  window.addEventListener('scroll', onScroll, { passive: true });
  const frame = (now) => {
    if (before) deltas.push(now - before);
    before = now;
    if (now - lastScroll < 200 && deltas.length < 90) return requestAnimationFrame(frame);
    window.removeEventListener('scroll', onScroll);
    sampling = false;
    if (!document.hidden && isSlow(deltas)) {
      sessionStorage.setItem(SLOW_KEY, '1');
      setGlass('auto');
    }
  };
  requestAnimationFrame(frame);
}

// ---------- La luz sigue al dedo ----------
function light(e) {
  const el = e.target.closest?.('.btn.primary, .nav, .tile');
  if (!el) return;
  const box = el.getBoundingClientRect();
  el.style.setProperty('--px', `${Math.round(e.clientX - box.left)}px`);
  el.style.setProperty('--py', `${Math.round(e.clientY - box.top)}px`);
}

export function startGlass(mode) {
  setGlass(mode);
  window.addEventListener('scroll', sampleScroll, { passive: true });
  document.addEventListener('pointermove', light, { passive: true });
  document.addEventListener('pointerdown', light, { passive: true });
}
