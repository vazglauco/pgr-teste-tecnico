import { planoEstaEmAberto } from './plano-de-acao.js';

describe('planoEstaEmAberto', () => {
  it.each([
    [false, 'ABERTO', true],
    [false, 'EM_ANDAMENTO', true],
    [false, 'atrasado', true],
    [false, null, true],
    [false, '', true],
    [false, 'CONCLUIDO', false],
    [false, 'concluido', false],
    [false, 'CANCELADO', false],
    [false, 'cancelado', false],
    [true, 'ABERTO', false],
    [true, null, false],
    [true, 'CONCLUIDO', false],
  ])('concluido=%s status=%j -> %s', (concluido, status, esperado) => {
    expect(planoEstaEmAberto({ concluido, status })).toBe(esperado);
  });

  it('não apara espaços do status, como o legado (GerenciadorCrDigital.cs:306)', () => {
    expect(planoEstaEmAberto({ concluido: false, status: ' CONCLUIDO ' })).toBe(true);
  });
});
