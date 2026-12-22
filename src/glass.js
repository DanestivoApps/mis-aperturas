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

const svg = (tag, attrs = {}, ...children) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
};

// ---------- El mapa ----------
// El navegador vuelve a mandar el filtro a la gráfica en cada fotograma, con sus imágenes y una vez por cada uso.
// Eso, y no el cálculo, es lo que hacía lento el cristal. Por eso aquí todo es pequeño: el centro no dobla nada
// y cada lado es igual en toda su longitud, así que bastan las esquinas y unas tiras de un píxel que se estiran.
// El esmerilado del centro no va en el filtro: es un desenfoque normal con máscara (ver glass.css).
const OVERLAP = 1; // px que las tiras pasan por debajo de las esquinas, para que no haya juntas

// Trozos del mapa: `from` es la zona que se dibuja; `to`, dónde va colocada.
export function slices(w, h, r, bezel) {
  const c = Math.ceil(Math.max(r, bezel)) + OVERLAP;
  const box = (x, y, bw, bh) => ({ x, y, w: bw, h: bh });
  const whole = (part) => ({ from: part, to: part });
  if (w <= 2 * c + 2) return [whole(box(0, 0, w, h))];
  const inner = c - OVERLAP;
  const column = { from: box(Math.floor(w / 2), 0, 1, h), to: box(inner, 0, w - 2 * inner, h) };
  if (h <= 2 * c + 2) return [column, whole(box(0, 0, c, h)), whole(box(w - c, 0, c, h))]; // píldora
  const row = { from: box(0, Math.floor(h / 2), w, 1), to: box(0, inner, w, h - 2 * inner) };
  return [column, row, ...[[0, 0], [w - c, 0], [0, h - c], [w - c, h - c]].map(([x, y]) => whole(box(x, y, c, c)))];
}

const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
const ctx = canvas?.getContext('2d', { willReadFrequently: true }); // en memoria: solo se usa para sacar la imagen
function paint(w, h, pixel) {
  canvas.width = w;
  canvas.height = h;
  const img = ctx.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) pixel(x, y, img.data, i);
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

const cache = new Map(); // imágenes ya calculadas, por forma
function cached(key, make) {
  if (!cache.has(key)) {
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    cache.set(key, make());
  }
  return cache.get(key);
}

function lensMap({ w, h, r, bezel, depth }) {
  const kind = [r, bezel, depth].join('/');
  const { table, max } = cached(`tabla/${kind}`, () => {
    const values = Float32Array.from({ length: 257 }, (_, i) => bend(i / 256, bezel, depth));
    const top = Math.max(...values) || 1;
    return { max: top, table: values.map((v) => (v / top) * 127) };
  });
  const parts = slices(w, h, r, bezel).map(({ from, to }) => {
    // Una esquina es igual en todas las piezas con la misma curva, tengan el tamaño que tengan.
    const corner = from === to && from.w === from.h && from.w < w && from.h < h;
    const key = corner ? ['esquina', kind, from.x > 0, from.y > 0, from.w] : ['trozo', kind, w, h, from.x, from.y, from.w, from.h];
    const url = cached(key.join('/'), () => paint(from.w, from.h, (x, y, px, i) => {
      const e = edge(from.x + x + 0.5, from.y + y + 0.5, w, h, r);
      const m = table[Math.max(0, Math.min(256, Math.round((e.d / bezel) * 256)))];
      px[i] = 128 + e.nx * m;
      px[i + 1] = 128 + e.ny * m;
      px[i + 2] = 128;
      px[i + 3] = 255;
    }));
    return { ...to, url };
  });
  return { scale: max * 2, parts };
}

// Máscara del centro esmerilado: 0 en el borde, 1 donde acaba el bisel. Es tan suave que se dibuja en pequeño
// y se estira entera; por nueve partes se notarían las juntas. Se pinta una vez, no en cada fotograma.
export const fade = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function centreMask({ w, h, r, bezel }) {
  return cached(['máscara', w, h, r, bezel].join('/'), () => {
    const step = Math.max(1, bezel / 10);
    const [mw, mh] = [Math.ceil(w / step), Math.ceil(h / step)];
    // Es simétrica: se calcula un cuarto y se copia a los otros tres.
    const [hw, hh] = [Math.ceil(mw / 2), Math.ceil(mh / 2)];
    const quarter = new Uint8Array(hw * hh);
    for (let y = 0; y < hh; y++) {
      for (let x = 0; x < hw; x++) quarter[y * hw + x] = 255 * fade(edge(((x + 0.5) * w) / mw, ((y + 0.5) * h) / mh, w, h, r).d / bezel);
    }
    const url = paint(mw, mh, (x, y, px, i) => { px[i + 3] = quarter[Math.min(y, mh - 1 - y) * hw + Math.min(x, mw - 1 - x)]; });
    return `url(${url})`;
  });
}

// El canto: una línea fina que brilla arriba a la izquierda y abajo a la derecha, donde da la luz.
const EDGE = 1.3;
let shine = null; // colores del brillo con el tema de ahora
function rimColors() {
  shine ??= ['--rim', '--rim-dim'].map((name) => {
    const probe = document.createElement('i');
    probe.style.cssText = `position:absolute;visibility:hidden;color:var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  return shine;
}

function edgeLine({ w, h, r }) {
  const [rim, dim] = rimColors();
  return cached(['edge', w, h, r, rim, dim].join('/'), () => {
    const angle = (142 * Math.PI) / 180;
    const [dx, dy] = [Math.sin(angle), -Math.cos(angle)];
    const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    const stops = [[0, rim], [0.26, dim], [0.48, 'rgb(255 255 255 / 0)'], [0.72, dim], [1, rim]].map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
    const line = `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${w / 2 - dx * half}" y1="${h / 2 - dy * half}" x2="${w / 2 + dx * half}" y2="${h / 2 + dy * half}">${stops}</linearGradient>`
      + `<rect x="${EDGE / 2}" y="${EDGE / 2}" width="${w - EDGE}" height="${h - EDGE}" rx="${Math.max(0, r - EDGE / 2)}" fill="none" stroke="url(#g)" stroke-width="${EDGE}"/>`;
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" preserveAspectRatio="none">${line}</svg>`)}")`;
  });
}

let defs = null;
let count = 0;
const filters = new Map(); // clave → { id, node, users }

function buildFilter(id, opts) {
  const { w, h, clear, chroma } = opts;
  const { scale, parts } = lensMap(opts);
  const f = svg('filter', {
    id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB',
  });
  const add = (tag, attrs, ...children) => f.append(svg(tag, attrs, ...children));
  parts.forEach((p, i) => add('feImage', {
    href: p.url, x: p.x, y: p.y, width: p.w, height: p.h, preserveAspectRatio: 'none', result: parts.length > 1 ? `p${i}` : 'map',
  }));
  if (parts.length > 1) add('feMerge', { result: 'map' }, ...parts.map((_, i) => svg('feMergeNode', { in: `p${i}` })));
  const shift = (k, result) => add('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: scale * k, xChannelSelector: 'R', yChannelSelector: 'G', result });
  if (chroma) {
    // El vidrio separa un poco los colores: el rojo se dobla menos, el azul más, y el verde queda en medio.
    shift(1 - chroma, 'less');
    shift(1 + chroma, 'more');
    add('feColorMatrix', { in: 'less', type: 'matrix', values: '1 0 0 0 0  0 .5 0 0 0  0 0 0 0 0  0 0 0 1 0', result: 'warm' });
    add('feColorMatrix', { in: 'more', type: 'matrix', values: '0 0 0 0 0  0 .5 0 0 0  0 0 1 0 0  0 0 0 1 0', result: 'cold' });
    add('feComposite', { in: 'warm', in2: 'cold', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0 });
  } else shift(1, 'lens');
  if (clear) add('feGaussianBlur', { stdDeviation: clear });
  return f;
}

function acquire(opts) {
  const key = JSON.stringify(opts);
  let entry = filters.get(key);
  if (!entry) {
    if (!defs) {
      defs = svg('defs');
      document.body.append(svg('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' }, defs));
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
const live = new Map(); // elemento → { filter, timer, waiting }

// Qué vidrio necesita la pieza. Solo lee.
function measure(el) {
  const w = Math.round(el.offsetWidth);
  const h = Math.round(el.offsetHeight);
  if (!w || !h) return null;
  const style = getComputedStyle(el);
  const param = (name) => parseFloat(style.getPropertyValue(name)) || 0;
  return {
    shape: {
      w,
      h,
      r: Math.round(Math.min(parseFloat(style.borderTopLeftRadius) || 0, w / 2, h / 2)),
      bezel: Math.min(param('--bezel'), w / 2, h / 2),
    },
    lens: { depth: param('--depth'), clear: param('--clear'), chroma: param('--chroma') },
    frost: param('--frost') > 0,
  };
}

// Se lo pone. Solo escribe.
function dress(el, glass) {
  const state = live.get(el);
  const old = state.filter;
  state.filter = acquire({ ...glass.shape, ...glass.lens });
  if (state.filter !== old) el.style.setProperty('--lens', `url(#${state.filter.id})`);
  if (glass.frost) {
    el.style.setProperty('--centre', centreMask(glass.shape));
    el.style.setProperty('--edge', edgeLine(glass.shape));
    el.dataset.lens = 'frost';
  } else delete el.dataset.lens;
  release(old);
}

// Primero se leen todas y luego se escriben todas: alternar obliga al navegador a recalcular la página cada vez.
function refract(els) {
  const list = els.filter((el) => live.has(el)).map((el) => [el, measure(el)]).filter(([, glass]) => glass);
  if (!list.length) return;
  rimColors();
  for (const [el, glass] of list) {
    live.get(el).waiting = false;
    dress(el, glass);
  }
}

// Lo que está lejos de la pantalla se prepara al acercarse, no al abrirla.
const MARGIN = 500;
const near = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
  refract(entries.filter((e) => e.isIntersecting && live.get(e.target)?.waiting).map((e) => e.target));
}, { rootMargin: `${MARGIN}px` });
const isNear = (el) => {
  const box = el.getBoundingClientRect();
  return box.bottom > -MARGIN && box.top < innerHeight + MARGIN;
};

// La primera medida es inmediata; si la pieza está cambiando de tamaño, se espera a que pare.
const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => {
  const now = [];
  for (const { target } of entries) {
    const state = live.get(target);
    if (!state) continue;
    clearTimeout(state.timer);
    if (state.filter) state.timer = setTimeout(refract, 90, [target]);
    else if (isNear(target)) now.push(target);
    else state.waiting = true;
  }
  refract(now);
});

const pieces = (node) => (node.nodeType !== 1 ? [] : [...(node.classList.contains('glass') ? [node] : []), ...node.querySelectorAll('.glass')]);

function watch(node) {
  for (const el of pieces(node)) {
    if (live.has(el)) continue;
    live.set(el, { filter: null, timer: 0, waiting: false });
    sizes.observe(el);
    near.observe(el);
  }
}

function forget(node, always = false) {
  for (const el of pieces(node)) {
    const state = live.get(el);
    if (!state || (el.isConnected && !always)) continue;
    clearTimeout(state.timer);
    sizes.unobserve(el);
    near.unobserve(el);
    release(state.filter);
    live.delete(el);
    ['--lens', '--centre', '--edge'].forEach((name) => el.style.removeProperty(name));
    delete el.dataset.lens;
  }
}

// Al cambiar de tema cambia el brillo del canto.
export function refreshGlass() {
  shine = null;
  refract([...live].filter(([, state]) => state.filter).map(([el]) => el));
}

let observer = null;

// 'completo': con refracción (si el navegador puede). 'ligero': solo color y brillo, para equipos justos.
// 'auto': completo, pero si la pantalla va a tirones al desplazarla baja un escalón: primero quita la
// refracción y deja el esmerilado; si aún no basta, pasa a ligero.
export function setGlass(mode) {
  const step = mode === 'auto' ? Number(sessionStorage.getItem(SLOW_KEY)) || 0 : 0;
  const lite = mode === 'ligero' || step >= 2;
  const root = document.documentElement;
  root.classList.toggle('lite', lite);
  const on = !lite && step === 0 && canRefract();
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
  watching = mode === 'auto' && !lite;
}

// ---------- Si el equipo no puede con ello ----------
const SLOW_KEY = 'mis-aperturas.cristal-lento';
const SLOW_FRAME = 40; // ms por fotograma: menos de 25 por segundo se nota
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
      sessionStorage.setItem(SLOW_KEY, document.documentElement.classList.contains('refracts') ? '1' : '2');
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
