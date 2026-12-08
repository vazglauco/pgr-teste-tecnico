import { chavesForaDeOrdem, diferencasDeFormato, semDiagnostico } from './contrato.js';

describe('comparador de contrato', () => {
  it('aceita valores diferentes com a mesma estrutura', () => {
    expect(
      diferencasDeFormato(
        { id: 1, nome: 'A', itens: [{ x: true }] },
        { id: 2, nome: 'B', itens: [{ x: false }] },
      ),
    ).toEqual([]);
  });

  it('aponta campo ausente e campo a mais', () => {
    expect(diferencasDeFormato({ id: 1, extra: 'x' }, { id: 1, nome: 'A' })).toEqual([
      '$.nome: campo ausente',
      '$.extra: campo a mais',
    ]);
  });

  it('aponta tipo diferente, inclusive dentro de listas', () => {
    expect(diferencasDeFormato({ itens: [{ valor: '1' }] }, { itens: [{ valor: 1 }] })).toEqual([
      '$.itens[].valor: esperado number, recebido string',
    ]);
  });

  it('aceita null de qualquer lado, porque null não informa o tipo', () => {
    expect(diferencasDeFormato({ override: 4.5, dono: null }, { override: null, dono: { id: 1 } })).toEqual(
      [],
    );
  });

  it('usa todos os itens do gabarito para conhecer o formato de uma lista', () => {
    const gabarito = { itens: [{ anterior: null }, { anterior: { id: 4 } }] };
    expect(diferencasDeFormato({ itens: [{ anterior: { id: '4' } }] }, gabarito)).toEqual([
      '$.itens[].anterior.id: esperado number, recebido string',
    ]);
  });

  it('aceita lista vazia de qualquer lado', () => {
    expect(diferencasDeFormato({ itens: [] }, { itens: [{ id: 1 }] })).toEqual([]);
  });
});

describe('comparador de ordem das chaves', () => {
  it('aceita a mesma ordem, mesmo com valores diferentes', () => {
    expect(chavesForaDeOrdem({ a: 1, b: [{ x: 1, y: 2 }] }, { a: 9, b: [{ x: 3, y: 4 }] })).toEqual([]);
  });

  it('aponta chaves em outra ordem, inclusive dentro de listas', () => {
    expect(chavesForaDeOrdem({ b: 1, a: 2 }, { a: 1, b: 2 })).toEqual(['$: ordem b,a (esperado a,b)']);
    expect(chavesForaDeOrdem({ itens: [{ y: 1, x: 2 }] }, { itens: [{ x: 1, y: 2 }] })).toEqual([
      '$.itens[0]: ordem y,x (esperado x,y)',
    ]);
  });
});

describe('semDiagnostico', () => {
  it('remove tempo_ms e consultas_sql e mantém o resto', () => {
    expect(semDiagnostico({ total: 1, tempo_ms: 5, consultas_sql: 1, itens: [] })).toEqual({
      total: 1,
      itens: [],
    });
  });
});
