import { kpisDoSnapshot } from './kpis-do-snapshot.js';

describe('kpisDoSnapshot', () => {
  it('lista vazia devolve vazia', () => {
    expect(kpisDoSnapshot([])).toEqual([]);
  });

  it('fica com a medição de maior id de cada indicador, ordenada por indicador_id', () => {
    const medicoes = [
      { id: 10, indicador_id: 4 },
      { id: 3, indicador_id: 1 },
      { id: 12, indicador_id: 1 },
      { id: 7, indicador_id: 2 },
      { id: 11, indicador_id: 4 },
      { id: 5, indicador_id: 1 },
    ];
    expect(kpisDoSnapshot(medicoes)).toEqual([
      { id: 12, indicador_id: 1 },
      { id: 7, indicador_id: 2 },
      { id: 11, indicador_id: 4 },
    ]);
  });

  it('mantém os demais campos do item e não altera a entrada', () => {
    const medicoes = [
      { id: 2, indicador_id: 1, real: 3 },
      { id: 1, indicador_id: 1, real: 9 },
    ];
    const copia = structuredClone(medicoes);
    expect(kpisDoSnapshot(medicoes)).toEqual([{ id: 2, indicador_id: 1, real: 3 }]);
    expect(medicoes).toEqual(copia);
  });

  it('devolve no máximo um item por indicador', () => {
    const medicoes = Array.from({ length: 51 }, (_, i) => ({ id: i + 1, indicador_id: (i % 4) + 1 }));
    expect(kpisDoSnapshot(medicoes).map((m) => m.indicador_id)).toEqual([1, 2, 3, 4]);
  });
});
