import type { Semaforo } from '@cr-digital/contratos';
import { calcularSemaforo } from './semaforo.js';

const delay = [4, 8] as const;
const speedLoss = [5, 10] as const;
const waste = [2.5, 5] as const;
const oee = [85, 75] as const;

type Caso = [indicador: string, limites: readonly [number, number], valor: number, esperado: Semaforo];

const casos: Caso[] = [
  ['OEE', oee, 85, 'VERDE'],
  ['OEE', oee, 84.99, 'AMARELO'],
  ['OEE', oee, 75, 'AMARELO'],
  ['OEE', oee, 74.99, 'VERMELHO'],
  ['OEE', oee, 100, 'VERDE'],
  ['OEE', oee, 0, 'VERMELHO'],
  ['Delay', delay, 0, 'VERDE'],
  ['Delay', delay, 4, 'VERDE'],
  ['Delay', delay, 4.01, 'AMARELO'],
  ['Delay', delay, 8, 'AMARELO'],
  ['Delay', delay, 8.01, 'VERMELHO'],
  ['Speed Loss', speedLoss, 5, 'VERDE'],
  ['Speed Loss', speedLoss, 5.01, 'AMARELO'],
  ['Speed Loss', speedLoss, 10, 'AMARELO'],
  ['Speed Loss', speedLoss, 10.01, 'VERMELHO'],
  ['Waste', waste, 2.5, 'VERDE'],
  ['Waste', waste, 2.51, 'AMARELO'],
  ['Waste', waste, 5, 'AMARELO'],
  ['Waste', waste, 5.01, 'VERMELHO'],
];

describe('calcularSemaforo', () => {
  it.each(casos)('%s com limites %j: valor %s -> %s', (_indicador, [verde, amarelo], valor, esperado) => {
    expect(calcularSemaforo(valor, verde, amarelo)).toBe(esperado);
  });

  it('medição 1540: OEE 80,25 é AMARELO (o resumo do legado dizia VERDE)', () => {
    expect(calcularSemaforo(80.25, 85, 75)).toBe('AMARELO');
  });

  it('limites iguais valem como "menor é melhor"', () => {
    expect(calcularSemaforo(3, 3, 3)).toBe('VERDE');
    expect(calcularSemaforo(3.1, 3, 3)).toBe('VERMELHO');
  });
});
