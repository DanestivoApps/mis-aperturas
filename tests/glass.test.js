import { describe, it, expect } from 'vitest';
import { bend, edge, isSlow, canRefract } from '../src/glass.js';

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
