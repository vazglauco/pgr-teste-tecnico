import { diferencasDeFormato } from './contrato.js';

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
