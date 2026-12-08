import {
  interpretarDias,
  interpretarTop3,
  validarIdDeReuniao,
  validarIdDePlanta,
  validarNivelDeEscalonamento,
  validarNivelDeReuniao,
  validarPlantaIdDeReunioes,
  validarStatusDePiap,
} from './validacao.js';

describe('validarPlantaIdDeReunioes', () => {
  it.each([[undefined], [null], [''], ['   ']])('%j é parâmetro ausente', (texto) => {
    expect(validarPlantaIdDeReunioes(texto)).toEqual({ ok: true, valor: null });
  });

  it.each([
    ['1', 1],
    [' 12 ', 12],
    ['007', 7],
    ['2147483647', 2147483647],
  ])('aceita %j como %s', (texto, id) => {
    expect(validarPlantaIdDeReunioes(texto)).toEqual({ ok: true, valor: { tipo: 'id', id } });
  });

  it.each([['abc'], ['-1'], ['1.5'], ['1 2'], ['1;DROP']])('rejeita %j com o texto original', (texto) => {
    expect(validarPlantaIdDeReunioes(texto)).toEqual({
      ok: false,
      erro: { erro: 'plantaId inválido', valor_recebido: texto },
    });
  });

  it('devolve o valor recebido sem aparar espaços', () => {
    expect(validarPlantaIdDeReunioes(' x ')).toEqual({
      ok: false,
      erro: { erro: 'plantaId inválido', valor_recebido: ' x ' },
    });
  });

  it.each([['2147483648'], ['99999999999999999999999']])(
    'id %s só com dígitos é válido, mas fora da faixa de integer: inexistente',
    (texto) => {
      expect(validarPlantaIdDeReunioes(texto)).toEqual({ ok: true, valor: { tipo: 'inexistente' } });
    },
  );

  it('zeros à esquerda não empurram o id para fora da faixa', () => {
    expect(validarPlantaIdDeReunioes('0000000000000000000005')).toEqual({
      ok: true,
      valor: { tipo: 'id', id: 5 },
    });
  });
});

describe('validarNivelDeReuniao', () => {
  it.each([[undefined], [''], ['  ']])('%j é ausente', (texto) => {
    expect(validarNivelDeReuniao(texto)).toEqual({ ok: true, valor: null });
  });

  it.each([
    ['n1', 'N1'],
    [' N3 ', 'N3'],
    ['N5', 'N5'],
  ])('aceita %j como %s', (texto, nivel) => {
    expect(validarNivelDeReuniao(texto)).toEqual({ ok: true, valor: nivel });
  });

  it.each([['N0'], ['N6'], ['N10'], ['X1'], ['1']])('rejeita %j', (texto) => {
    expect(validarNivelDeReuniao(texto)).toEqual({
      ok: false,
      erro: { erro: 'nivel inválido', valores_aceitos: ['N1', 'N2', 'N3', 'N4', 'N5'] },
    });
  });
});

describe('validarIdDeReuniao', () => {
  it('aceita só dígitos', () => {
    expect(validarIdDeReuniao('42')).toEqual({ ok: true, valor: { tipo: 'id', id: 42 } });
    expect(validarIdDeReuniao(' 42 ')).toEqual({ ok: true, valor: { tipo: 'id', id: 42 } });
  });

  it.each([[''], ['  '], ['abc'], ['-3'], ['1.0'], [undefined]])('rejeita %j', (texto) => {
    expect(validarIdDeReuniao(texto)).toEqual({ ok: false, erro: { erro: 'ID de reunião inválido' } });
  });

  it('id acima de integer é inexistente, não erro', () => {
    expect(validarIdDeReuniao('2147483648')).toEqual({ ok: true, valor: { tipo: 'inexistente' } });
  });
});

describe('validarIdDePlanta (dashboard)', () => {
  it('aceita só dígitos', () => {
    expect(validarIdDePlanta('1')).toEqual({ ok: true, valor: { tipo: 'id', id: 1 } });
  });

  it.each([[''], ['x'], ['-1'], [undefined]])('rejeita %j', (texto) => {
    expect(validarIdDePlanta(texto)).toEqual({ ok: false, erro: { erro: 'ID de planta inválido' } });
  });

  it('id acima de integer é inexistente (o legado dava 500 em int.Parse)', () => {
    expect(validarIdDePlanta('3000000000')).toEqual({ ok: true, valor: { tipo: 'inexistente' } });
  });
});

describe('interpretarDias', () => {
  it.each([
    ['1', 1],
    ['10', 10],
    ['30', 30],
    [' 7 ', 7],
    ['+5', 5],
    ['05', 5],
  ])('%j -> %s', (texto, esperado) => {
    expect(interpretarDias(texto)).toBe(esperado);
  });

  it.each([
    [undefined],
    [null],
    [''],
    ['  '],
    ['0'],
    ['31'],
    ['-5'],
    ['5.0'],
    ['abc'],
    ['1e1'],
    ['99999999999'],
  ])('%j cai para 10, sem erro', (texto) => {
    expect(interpretarDias(texto)).toBe(10);
  });
});

describe('validarStatusDePiap', () => {
  it.each([[undefined], [''], ['  ']])('%j é ausente', (texto) => {
    expect(validarStatusDePiap(texto)).toEqual({ ok: true, valor: null });
  });

  it.each([
    ['aberto', 'ABERTO'],
    [' em_andamento ', 'EM_ANDAMENTO'],
    ['N1', 'N1'],
  ])('aceita %j como %s', (texto, esperado) => {
    expect(validarStatusDePiap(texto)).toEqual({ ok: true, valor: esperado });
  });

  it.each([["x'; DROP"], ['em andamento'], ['a-b'], ['açao']])('rejeita %j', (texto) => {
    expect(validarStatusDePiap(texto)).toEqual({ ok: false, erro: { erro: 'Filtro de status inválido' } });
  });
});

describe('interpretarTop3', () => {
  it.each([
    ['true', true],
    ['1', true],
    ['SIM', true],
    [' Sim ', true],
    ['false', false],
    ['0', false],
    ['nao', false],
    ['NAO', false],
  ])('%j -> %s', (texto, esperado) => {
    expect(interpretarTop3(texto)).toBe(esperado);
  });

  it.each([[undefined], [''], ['talvez'], ['não'], ['2'], ['yes']])('%j é ignorado', (texto) => {
    expect(interpretarTop3(texto)).toBeNull();
  });
});

describe('validarNivelDeEscalonamento', () => {
  it.each([['nivelOrigem'], ['nivelDestino']] as const)('%s: aceita, normaliza e rejeita', (campo) => {
    expect(validarNivelDeEscalonamento(campo, undefined)).toEqual({ ok: true, valor: null });
    expect(validarNivelDeEscalonamento(campo, ' n2 ')).toEqual({ ok: true, valor: 'N2' });
    expect(validarNivelDeEscalonamento(campo, 'N6')).toEqual({
      ok: false,
      erro: { erro: `${campo} inválido` },
    });
  });
});
