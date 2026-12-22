// Aspecto de la app: claro u oscuro, el fondo y el cristal.
import { getSettings } from './store.js';
import { refreshGlass } from './glass.js';

export const THEMES = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

// Fondos. Sus tonos están en styles/base.css; aquí, el tablero que va a juego con cada uno.
export const SCENES = {
  laguna: { name: 'Laguna', light: '#f1e7d5', dark: '#5b9896' },
  nogal: { name: 'Nogal', light: '#f3e0c2', dark: '#b08159' },
  ciruela: { name: 'Ciruela', light: '#f3e4e2', dark: '#a87592' },
  grafito: { name: 'Grafito', light: '#e9ebee', dark: '#8794a3' },
};

export const GLASS = [
  { value: 'auto', label: 'Automático' },
  { value: 'completo', label: 'Completo' },
  { value: 'ligero', label: 'Ligero' },
];

export function applyTheme(settings = getSettings()) {
  const root = document.documentElement;
  if (settings.theme === 'light' || settings.theme === 'dark') root.dataset.theme = settings.theme;
  else delete root.dataset.theme;
  root.dataset.scene = SCENES[settings.scene] ? settings.scene : 'laguna';
  refreshGlass(); // el tinte de cada pieza va dentro de su filtro
  // La barra del navegador (o del móvil) toma el color del fondo.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = toHex(getComputedStyle(root).backgroundColor);
}

// Los navegadores devuelven oklch(...) tal cual, y theme-color no siempre lo entiende: se pinta un punto y se lee.
function toHex(color) {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  return `#${[...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

export function watchSystemTheme() {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
}
