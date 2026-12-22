import { describe, it, expect } from 'vitest';
import { bend, edge, fade, slices, isSlow, canRefract } from '../src/glass.js';

describe('refracción del borde', () => {
  it('dobla más cuanto más cerca del borde y nada en el centro', () => {
    const at = [0.05, 0.2, 0.4, 0.6, 0.8].map((t) => bend(t, 30, 40));
    expect([...at].sort((a, b) => b - a)).toEqual(at);
    expect(at[0]).toBeGreaterThan(10);
    expect(bend(1, 30, 40)).toBe(0);
    expect(bend(1.5, 30, 40)).toBe(0);
  });

  it('un vidrio más grueso dobla más, y sin grosor no hay lente', () => {
    expect(bend(0.2, 30, 60)).toBeGreaterThan(bend(0.2, 30, 20));
    expect(bend(0.2, 30, 0)).toBe(0);
    expect(Number.isFinite(bend(0, 30, 40))).toBe(true);
  });
});

describe('distancia al borde', () => {
  it('en los lados apunta hacia dentro', () => {
    expect(edge(2, 50, 200, 100, 20)).toMatchObject({ d: 2, nx: 1 });
    expect(edge(198, 50, 200, 100, 20)).toMatchObject({ d: 2, nx: -1 });
    expect(edge(100, 3, 200, 100, 20)).toMatchObject({ d: 3, ny: 1 });
    expect(edge(100, 97, 200, 100, 20)).toMatchObject({ d: 3, ny: -1 });
  });

  it('en las esquinas sigue la curva, y fuera de ella es negativa', () => {
    const inside = edge(10, 10, 200, 100, 20);
    expect(inside.d).toBeCloseTo(20 - Math.hypot(10, 10));
    expect(Math.hypot(inside.nx, inside.ny)).toBeCloseTo(1);
    expect(edge(1, 1, 200, 100, 20).d).toBeLessThan(0);
  });
});

describe('trozos del mapa', () => {
  const covers = (parts, x, y) => parts.some(({ to }) => x >= to.x && x < to.x + to.w && y >= to.y && y < to.y + to.h);
  const drawn = (parts) => parts.reduce((sum, { from }) => sum + from.w * from.h, 0);

  it('cubren la pieza entera sin salirse, sea cual sea su forma', () => {
    for (const [w, h, r, bezel] of [[380, 600, 32, 28], [380, 66, 33, 17], [56, 56, 28, 18], [132, 44, 22, 15], [1120, 3000, 32, 28]]) {
      const parts = slices(w, h, r, bezel);
      for (let x = 0; x < w; x += 3) for (let y = 0; y < h; y += 3) expect(covers(parts, x, y), `${w}x${h} en ${x},${y}`).toBe(true);
      for (const { to } of parts) {
        expect(to.x >= 0 && to.y >= 0).toBe(true);
        expect(to.x + to.w).toBeLessThanOrEqual(w);
        expect(to.y + to.h).toBeLessThanOrEqual(h);
      }
    }
  });

  it('dibujan una parte mínima de las tarjetas grandes: es lo que las hace fluidas', () => {
    expect(drawn(slices(380, 600, 32, 28))).toBeLessThan((380 * 600) / 30);
    expect(drawn(slices(1120, 3000, 32, 28))).toBeLessThan((1120 * 3000) / 300);
    expect(slices(380, 66, 33, 17)).toHaveLength(3); // la barra de abajo del móvil
    expect(slices(56, 56, 28, 18)).toHaveLength(1);
  });

  it('el centro queda esmerilado del todo y el borde, limpio', () => {
    expect([fade(-1), fade(0), fade(0.5), fade(1), fade(3)]).toEqual([0, 0, 0.5, 1, 1]);
  });
});

describe('equipos justos', () => {
  it('solo cuenta como lento si la mayoría de los fotogramas lo son', () => {
    const fps = (ms, n) => Array(n).fill(ms);
    expect(isSlow(fps(16, 60))).toBe(false);
    expect(isSlow([...fps(16, 40), ...fps(200, 10)])).toBe(false); // algún tirón suelto
    expect(isSlow(fps(60, 40))).toBe(true);
    expect(isSlow(fps(60, 10))).toBe(false); // muy pocos datos
  });

  it('fuera del navegador no hay refracción', () => {
    expect(canRefract()).toBe(false);
  });
});
