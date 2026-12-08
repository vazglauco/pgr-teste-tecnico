import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Diagnostico } from '@cr-digital/contratos';
import { chamar, criarAppDeTeste } from '../suporte/app-de-teste.js';

/**
 * `consultas_sql` e `tempo_ms` vêm de um contexto (AsyncLocalStorage) aberto por requisição.
 * Aqui se confirma que ele chega até o acesso ao banco e que requisições simultâneas
 * não misturam as contagens.
 */
describe('diagnóstico da requisição (tempo_ms e consultas_sql)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await criarAppDeTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  const ROTAS: Array<[url: string, consultas: number]> = [
    ['/api/reunioes', 1],
    ['/api/reunioes/1/resumo', 1],
    ['/api/dashboard/1', 2],
    ['/api/dashboard/2?dias=30', 2],
    ['/api/piaps', 1],
    ['/api/escalonamentos', 1],
  ];

  it.each(ROTAS)('%s informa %i consulta(s)', async (url, consultas) => {
    const { corpo } = await chamar<Diagnostico>(app, url);

    expect(corpo.consultas_sql).toBe(consultas);
    expect(Number.isInteger(corpo.tempo_ms)).toBe(true);
    expect(corpo.tempo_ms).toBeGreaterThanOrEqual(0);
  });

  it('requisições simultâneas não misturam as contagens', async () => {
    const pedidos = Array.from({ length: 10 }, () => ROTAS).flat();
    const respostas = await Promise.all(pedidos.map(([url]) => chamar<Diagnostico>(app, url)));

    respostas.forEach((resposta, i) => {
      expect(resposta.corpo.consultas_sql).toBe(pedidos[i]![1]);
    });
  });
});
