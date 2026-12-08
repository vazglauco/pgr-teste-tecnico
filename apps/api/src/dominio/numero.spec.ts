import { converterNumeroEmTexto, valorEfetivo } from './numero.js';

describe('converterNumeroEmTexto', () => {
  it.each([
    ['80.25', 80.25],
    ['80,25', 80.25],
    ['  80,25  ', 80.25],
    ['-3.5', -3.5],
    ['-3,5', -3.5],
    ['0', 0],
    ['85', 85],
    ['007', 7],
  ])('converte %j em %s', (texto, esperado) => {
    expect(converterNumeroEmTexto(texto)).toBe(esperado);
  });

  it.each([
    [null],
    [undefined],
    [''],
    ['   '],
    ['abc'],
    ['1,000.5'],
    ['1.2.3'],
    ['80,'],
    ['.5'],
    ['+5'],
    ['1e3'],
    ['8 0'],
  ])('devolve null para %j', (texto) => {
    expect(converterNumeroEmTexto(texto)).toBeNull();
  });

  it('vírgula é decimal: "80,25" não vira 8025 como no double.TryParse do legado', () => {
    expect(converterNumeroEmTexto('80,25')).not.toBe(8025);
  });
});

describe('valorEfetivo', () => {
  it('usa o override quando é numérico', () => {
    expect(valorEfetivo(70, '80.25')).toBe(80.25);
    expect(valorEfetivo(70, '80,25')).toBe(80.25);
  });

  it('override zero vale (não cai para o real)', () => {
    expect(valorEfetivo(70, '0')).toBe(0);
  });

  it.each([[null], [''], ['  '], ['lixo']])('sem override utilizável (%j) usa o real', (override) => {
    expect(valorEfetivo(70, override)).toBe(70);
  });

  it('real nulo vira 0, como no legado', () => {
    expect(valorEfetivo(null, null)).toBe(0);
    expect(valorEfetivo(null, '12')).toBe(12);
  });
});
