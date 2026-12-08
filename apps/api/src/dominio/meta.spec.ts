import { escolherMeta, type LinhaDeMeta } from './meta.js';

const linha = (id: number, valor: string | null, tipo_periodo: string | null): LinhaDeMeta => ({
  id,
  valor,
  tipo_periodo,
});

describe('escolherMeta', () => {
  it('sem linhas: meta padrão do indicador com tipo DIA', () => {
    expect(escolherMeta([], 85)).toEqual({ meta: 85, tipo_periodo: 'DIA' });
  });

  it('prioridade DIA > MES > TRIMESTRE > ANO, independente da ordem e dos ids', () => {
    const linhas = [
      linha(4, '40', 'ANO'),
      linha(3, '30', 'TRIMESTRE'),
      linha(1, '10', 'DIA'),
      linha(2, '20', 'MES'),
    ];
    expect(escolherMeta(linhas, 99)).toEqual({ meta: 10, tipo_periodo: 'DIA' });
    expect(
      escolherMeta(
        linhas.filter((l) => l.tipo_periodo !== 'DIA'),
        99,
      ),
    ).toEqual({ meta: 20, tipo_periodo: 'MES' });
    expect(escolherMeta(linhas.slice(0, 2), 99)).toEqual({ meta: 30, tipo_periodo: 'TRIMESTRE' });
    expect(escolherMeta(linhas.slice(0, 1), 99)).toEqual({ meta: 40, tipo_periodo: 'ANO' });
  });

  it('empate no mesmo tipo: vale o maior id', () => {
    expect(escolherMeta([linha(5, '1', 'DIA'), linha(9, '2', 'DIA'), linha(7, '3', 'DIA')], 99)).toEqual({
      meta: 2,
      tipo_periodo: 'DIA',
    });
  });

  it('tipo desconhecido fica depois de ANO', () => {
    expect(escolherMeta([linha(9, '1', 'SEMANA'), linha(1, '2', 'ANO')], 99)).toEqual({
      meta: 2,
      tipo_periodo: 'ANO',
    });
    expect(escolherMeta([linha(9, '1', 'SEMANA')], 99)).toEqual({ meta: 1, tipo_periodo: 'SEMANA' });
  });

  it('tipo é comparado sem diferenciar maiúsculas nem espaços', () => {
    expect(escolherMeta([linha(1, '1', ' dia '), linha(2, '2', 'MES')], 99)).toEqual({
      meta: 1,
      tipo_periodo: 'DIA',
    });
  });

  it('valor escolhido não numérico: usa a meta padrão, mantendo o tipo da linha (legado :305)', () => {
    expect(escolherMeta([linha(1, 'abc', 'MES')], 85)).toEqual({ meta: 85, tipo_periodo: 'MES' });
    expect(escolherMeta([linha(1, null, 'DIA')], 85)).toEqual({ meta: 85, tipo_periodo: 'DIA' });
  });

  it('não pula para outra linha quando o valor da escolhida é inválido', () => {
    expect(escolherMeta([linha(1, 'abc', 'DIA'), linha(2, '7', 'MES')], 85)).toEqual({
      meta: 85,
      tipo_periodo: 'DIA',
    });
  });

  it.each([[null], [''], ['  ']])('tipo %j na linha vira DIA', (tipo) => {
    expect(escolherMeta([linha(1, '8', tipo)], 99)).toEqual({ meta: 8, tipo_periodo: 'DIA' });
  });

  it('aceita vírgula decimal no valor', () => {
    expect(escolherMeta([linha(1, '2,5', 'DIA')], 99)).toEqual({ meta: 2.5, tipo_periodo: 'DIA' });
  });
});
