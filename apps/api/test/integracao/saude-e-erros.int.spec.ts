import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { SaudeErro, SaudeOk } from '@cr-digital/contratos';
import { chamar, criarAppDeTeste } from '../suporte/app-de-teste.js';
import { carregarGabarito, diferencasDeFormato } from '../suporte/contrato.js';

describe('saúde e respostas gerais da API', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await criarAppDeTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('responde 200 com o mesmo formato do legado', async () => {
      const resposta = await chamar<SaudeOk>(app, '/health');

      expect(resposta.status).toBe(200);
      expect(diferencasDeFormato(resposta.corpo, carregarGabarito('health'))).toEqual([]);
      expect(resposta.corpo).toMatchObject({ status: 'ok', servico: 'cr-digital-api', banco: 'postgres' });
    });

    it('conta as consultas feitas desde a subida', async () => {
      const antes = (await chamar<SaudeOk>(app, '/health')).corpo.consultasAcumuladas;
      const depois = (await chamar<SaudeOk>(app, '/health')).corpo.consultasAcumuladas;

      expect(depois).toBe(antes + 1);
    });

    it('aceita barra no final, como o legado', async () => {
      expect((await chamar(app, '/health/')).status).toBe(200);
    });

    it('responde 503 quando o banco está fora (o legado respondia 500)', async () => {
      const semBanco = await criarAppDeTeste({ PGR_DB_HOST: '127.0.0.1', PGR_DB_PORT: '1' });
      try {
        const resposta = await chamar<SaudeErro>(semBanco, '/health');

        expect(resposta.status).toBe(503);
        expect(resposta.corpo).toEqual({
          status: 'erro',
          servico: 'cr-digital-api',
          banco: 'offline',
          detalhe: 'Banco de dados indisponível',
        });
      } finally {
        await semBanco.close();
      }
    });
  });

  describe('identificação da requisição', () => {
    it('gera um id e devolve no cabeçalho x-request-id', async () => {
      const resposta = await chamar(app, '/health');

      expect(resposta.cabecalhos['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('reaproveita o id enviado pelo cliente', async () => {
      const resposta = await chamar(app, '/health', { cabecalhos: { 'x-request-id': 'chamada-123' } });

      expect(resposta.cabecalhos['x-request-id']).toBe('chamada-123');
    });

    it('envia x-content-type-options: nosniff, como o legado', async () => {
      expect((await chamar(app, '/health')).cabecalhos['x-content-type-options']).toBe('nosniff');
    });
  });

  describe('erros gerais', () => {
    it('rota inexistente: 404 idêntico ao legado', async () => {
      const resposta = await chamar(app, '/api/nao-existe');

      expect(resposta.status).toBe(404);
      expect(resposta.corpo).toEqual(carregarGabarito('erro-rota-inexistente'));
    });

    it('método diferente de GET: 405 idêntico ao legado', async () => {
      const resposta = await chamar(app, '/api/reunioes', { metodo: 'POST' });

      expect(resposta.status).toBe(405);
      expect(resposta.corpo).toEqual(carregarGabarito('erro-metodo-post'));
    });

    it('405 vale para qualquer caminho, mesmo inexistente', async () => {
      const resposta = await chamar(app, '/qualquer/coisa', { metodo: 'DELETE' });

      expect(resposta.status).toBe(405);
      expect(resposta.corpo).toEqual({ erro: 'Método não permitido', metodo_recebido: 'DELETE' });
    });
  });
});
