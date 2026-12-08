import { horaPertenceAoTurno, interpretarTurno } from './turno.js';

describe('interpretarTurno', () => {
  it.each([
    ['A', 'A'],
    ['a', 'A'],
    ['manha', 'A'],
    ['MANHA', 'A'],
    [' Manha ', 'A'],
    ['B', 'B'],
    ['tarde', 'B'],
    ['C', 'C'],
    ['Noite', 'C'],
  ])('%j -> %s', (texto, esperado) => {
    expect(interpretarTurno(texto)).toBe(esperado);
  });

  it.each([[undefined], [null], [''], ['  '], ['D'], ['manhã'], ['madrugada']])(
    '%j é ignorado (sem filtro, sem erro)',
    (texto) => {
      expect(interpretarTurno(texto)).toBeNull();
    },
  );
});

describe('horaPertenceAoTurno', () => {
  it.each([
    [5, 'A', false],
    [6, 'A', true],
    [13, 'A', true],
    [14, 'A', false],
    [13, 'B', false],
    [14, 'B', true],
    [21, 'B', true],
    [22, 'B', false],
    [21, 'C', false],
    [22, 'C', true],
    [23, 'C', true],
    [0, 'C', true],
    [5, 'C', true],
    [6, 'C', false],
  ] as const)('hora %i no turno %s -> %s', (hora, turno, esperado) => {
    expect(horaPertenceAoTurno(hora, turno)).toBe(esperado);
  });

  it('cada hora do dia pertence a exatamente um turno', () => {
    for (let hora = 0; hora < 24; hora++) {
      const turnos = (['A', 'B', 'C'] as const).filter((t) => horaPertenceAoTurno(hora, t));
      expect(turnos).toHaveLength(1);
    }
  });
});
