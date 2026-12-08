import type { Snapshot } from '@cr-digital/contratos';
import { agruparFotosPorDia } from './agruparFotosPorDia';

function foto(id: number, periodo: string): Snapshot {
  return {
    id,
    planta_id: 1,
    periodo,
    delay: 0,
    speed_loss: 0,
    waste: 0,
    oee: 0,
    tendencia: 'ESTAVEL',
    recalculado: false,
    kpis: [],
  };
}

describe('agruparFotosPorDia', () => {
  it('devolve lista vazia para entrada vazia', () => {
    expect(agruparFotosPorDia([])).toEqual([]);
  });

  it('conta as fotos de cada dia e preserva a ordem dos dias e das fotos', () => {
    const entrada = [
      foto(9, '2026-12-31'),
      foto(8, '2026-12-31'),
      foto(7, '2026-12-31'),
      foto(6, '2026-12-30'),
      foto(5, '2026-12-30'),
      foto(4, '2026-12-29'),
    ];
    const dias = agruparFotosPorDia(entrada);
    expect(dias.map((d) => [d.dia, d.fotos.length])).toEqual([
      ['2026-12-31', 3],
      ['2026-12-30', 2],
      ['2026-12-29', 1],
    ]);
    expect(dias[0]?.fotos.map((f) => f.id)).toEqual([9, 8, 7]);
  });

  it('agrupa dias repetidos não adjacentes no lugar da primeira aparição', () => {
    const dias = agruparFotosPorDia([foto(1, '2026-12-02'), foto(2, '2026-12-01'), foto(3, '2026-12-02')]);
    expect(dias.map((d) => d.dia)).toEqual(['2026-12-02', '2026-12-01']);
    expect(dias[0]?.fotos.map((f) => f.id)).toEqual([1, 3]);
  });

  it('não altera a lista recebida', () => {
    const entrada = [foto(1, '2026-12-02'), foto(2, '2026-12-01')];
    agruparFotosPorDia(entrada);
    expect(entrada.map((f) => f.id)).toEqual([1, 2]);
  });
});
