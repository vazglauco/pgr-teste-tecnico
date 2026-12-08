import { carregarConfiguracao, ConfiguracaoInvalida } from './configuracao.js';

describe('carregarConfiguracao', () => {
  it('usa os padrões do legado quando só a senha é informada', () => {
    const config = carregarConfiguracao({ PGR_DB_PASSWORD: 'segredo' });

    expect(config).toEqual({
      porta: 3000,
      banco: {
        host: 'localhost',
        porta: 55432,
        nome: 'pgr_teste',
        usuario: 'pgr_dev',
        senha: 'segredo',
        poolMaximo: 10,
      },
      log: { nivel: 'info', formato: 'json' },
    });
  });

  it('converte números vindos como texto do ambiente', () => {
    const config = carregarConfiguracao({ PGR_DB_PASSWORD: 'x', PORT: '8080', PGR_DB_POOL_MAX: '25' });

    expect(config.porta).toBe(8080);
    expect(config.banco.poolMaximo).toBe(25);
  });

  it('exige a senha do banco (o legado tinha uma senha padrão no código)', () => {
    expect(() => carregarConfiguracao({})).toThrow(ConfiguracaoInvalida);
  });

  it('lista todos os problemas de uma vez', () => {
    let erro: unknown;
    try {
      carregarConfiguracao({ PORT: 'abc', PGR_DB_PORT: '70000', LOG_FORMATO: 'xml' });
    } catch (e) {
      erro = e;
    }

    expect(erro).toBeInstanceOf(ConfiguracaoInvalida);
    const campos = (erro as ConfiguracaoInvalida).problemas.map((p) => p.split(':')[0]);
    expect(campos).toEqual(expect.arrayContaining(['PORT', 'PGR_DB_PORT', 'PGR_DB_PASSWORD', 'LOG_FORMATO']));
  });
});
