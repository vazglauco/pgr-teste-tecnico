import { tendenciaDoSnapshot } from './tendencia.js';

describe('tendenciaDoSnapshot', () => {
  it.each([
    [{ tendencia: 'MELHORA' }, 'MELHORA'],
    [{ tendencia: 'QUEDA' }, 'QUEDA'],
    [{ tendencia: 'ESTAVEL' }, 'ESTAVEL'],
    [{ trend: 'QUEDA' }, 'QUEDA'],
    [{ tendencia: 'MELHORA', trend: 'QUEDA' }, 'MELHORA'],
    [{}, 'ESTAVEL'],
    [{ outra: 1 }, 'ESTAVEL'],
  ])('%j -> %s', (kpi, esperado) => {
    expect(tendenciaDoSnapshot(kpi)).toBe(esperado);
  });

  it.each([[{ tendencia: '' }], [{ tendencia: '   ' }], [{ tendencia: null }], [{ tendencia: 5 }]])(
    'chave tendencia presente mas inútil (%j) dá ESTAVEL, sem cair para trend',
    (kpi) => {
      expect(tendenciaDoSnapshot({ ...kpi, trend: 'QUEDA' })).toBe('ESTAVEL');
    },
  );

  it('trend vazia dá ESTAVEL', () => {
    expect(tendenciaDoSnapshot({ trend: '' })).toBe('ESTAVEL');
  });

  it.each([[null], [undefined], ['texto'], [42], [true], [[]], [[{ tendencia: 'QUEDA' }]]])(
    '%j (não é objeto) -> ESTAVEL',
    (kpi) => {
      expect(tendenciaDoSnapshot(kpi)).toBe('ESTAVEL');
    },
  );
});
