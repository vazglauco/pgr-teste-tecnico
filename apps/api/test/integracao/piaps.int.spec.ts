import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { RespostaPiaps } from '@cr-digital/contratos';
import { chamar, consultasFeitasPor, criarAppDeTeste } from '../suporte/app-de-teste.js';
import {
  carregarGabarito,
  chavesForaDeOrdem,
  diferencasDeFormato,
  semDiagnostico,
} from '../suporte/contrato.js';

describe('GET /api/piaps', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await criarAppDeTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('contrato com o legado', () => {
    it.each([
      ['piaps', '/api/piaps'],
      ['piaps-aberto-top3', '/api/piaps?status=ABERTO&top3=true'],
    ])('%s: mesmo formato, mesma ordem de campos e mesmos valores', async (gabarito, url) => {
      const esperado = carregarGabarito<RespostaPiaps>(gabarito);
      const resposta = await chamar<RespostaPiaps>(app, url);

      expect(resposta.status).toBe(200);
      expect(diferencasDeFormato(resposta.corpo, esperado)).toEqual([]);
      expect(chavesForaDeOrdem(resposta.corpo, esperado)).toEqual([]);
      expect(semDiagnostico(resposta.corpo)).toEqual(semDiagnostico(esperado));
    });
  });

  describe('consultas ao banco', () => {
    it('faz 1 consulta (o legado fazia 45), com o mesmo número em consultas_sql e no banco', async () => {
      let corpo: RespostaPiaps | undefined;
      const feitas = await consultasFeitasPor(app, async () => {
        corpo = (await chamar<RespostaPiaps>(app, '/api/piaps')).corpo;
      });

      expect(corpo?.consultas_sql).toBe(1);
      expect(feitas).toBe(1);
    });

    it('com filtros, com ou sem resultado, continua em 1 consulta', async () => {
      for (const url of ['/api/piaps?status=EM_TRATATIVA&top3=true', '/api/piaps?status=NAO_EXISTE']) {
        expect((await chamar<RespostaPiaps>(app, url)).corpo.consultas_sql).toBe(1);
      }
    });
  });

  describe('filtros', () => {
    it('devolve no máximo 12 problemas, ordenados por id', async () => {
      const { corpo } = await chamar<RespostaPiaps>(app, '/api/piaps');
      const ids = corpo.itens.map((i) => i.id);

      expect(corpo.total).toBe(12);
      expect(ids).toEqual([...ids].sort((a, b) => a - b));
    });

    it('status aceita minúsculas e espaços', async () => {
      const { corpo } = await chamar<RespostaPiaps>(app, '/api/piaps?status=%20aberto%20');

      expect(corpo.total).toBe(12);
      expect(corpo.itens.every((i) => i.status === 'ABERTO')).toBe(true);
    });

    it.each([
      ['false', false],
      ['0', false],
      ['nao', false],
      ['true', true],
      ['1', true],
      ['SIM', true],
    ])('top3=%s filtra por top3=%s', async (valor, esperado) => {
      const { corpo } = await chamar<RespostaPiaps>(app, `/api/piaps?top3=${valor}`);

      expect(corpo.total).toBeGreaterThan(0);
      expect(corpo.itens.every((i) => i.top3 === esperado)).toBe(true);
    });

    it('top3 desconhecido é ignorado, como no legado', async () => {
      const semFiltro = await chamar<RespostaPiaps>(app, '/api/piaps');
      const ignorado = await chamar<RespostaPiaps>(app, '/api/piaps?top3=talvez');

      expect(ignorado.status).toBe(200);
      expect(semDiagnostico(ignorado.corpo)).toEqual(semDiagnostico(semFiltro.corpo));
    });

    it('status sem nenhum problema devolve lista vazia', async () => {
      const { status, corpo } = await chamar<RespostaPiaps>(app, '/api/piaps?status=NAO_EXISTE');

      expect(status).toBe(200);
      expect(corpo).toMatchObject({ total: 0, itens: [] });
    });

    it('barra no final da URL é aceita', async () => {
      const { status, corpo } = await chamar<RespostaPiaps>(app, '/api/piaps/?status=ABERTO&top3=true');

      expect(status).toBe(200);
      expect(semDiagnostico(corpo)).toEqual(
        semDiagnostico(carregarGabarito<RespostaPiaps>('piaps-aberto-top3')),
      );
    });
  });

  describe('comentários: os 5 mais recentes, em ordem estável', () => {
    it('piap 61 tem comentários no mesmo dia: o desempate é o id, do maior para o menor', async () => {
      const { corpo } = await chamar<RespostaPiaps>(app, '/api/piaps?status=EM_TRATATIVA&top3=true');
      const piap = corpo.itens.find((i) => i.id === 61);

      expect(piap).toBeDefined();
      const comentarios = piap!.comentarios;
      expect(comentarios.length).toBeGreaterThan(1);
      for (let i = 1; i < comentarios.length; i++) {
        const anterior = comentarios[i - 1]!;
        const atual = comentarios[i]!;
        const emOrdem =
          anterior.criado_em > atual.criado_em ||
          (anterior.criado_em === atual.criado_em && anterior.id > atual.id);
        expect(emOrdem).toBe(true);
      }
    });

    it('nunca passa de 5 comentários por problema', async () => {
      const { corpo } = await chamar<RespostaPiaps>(app, '/api/piaps?status=ABERTO&top3=false');

      expect(corpo.itens.every((i) => i.comentarios.length <= 5)).toBe(true);
    });
  });

  describe('erros', () => {
    it('status com caracteres inválidos: 400 com a mensagem do legado', async () => {
      const { status, corpo } = await chamar(app, '/api/piaps?status=ABERTO;drop');

      expect(status).toBe(400);
      expect(corpo).toEqual({ erro: 'Filtro de status inválido' });
    });

    it('chave repetida vira "ABERTO,CONCLUIDO" e é rejeitada, como no legado', async () => {
      const { status, corpo } = await chamar(app, '/api/piaps?status=ABERTO&status=CONCLUIDO');

      expect(status).toBe(400);
      expect(corpo).toEqual({ erro: 'Filtro de status inválido' });
    });

    it('tentativa de injeção de SQL é só um texto inválido', async () => {
      const { status } = await chamar(app, `/api/piaps?status=${encodeURIComponent("ABERTO' OR '1'='1")}`);

      expect(status).toBe(400);
    });

    it('erro de validação não consulta o banco', async () => {
      expect(await consultasFeitasPor(app, () => chamar(app, '/api/piaps?status=a-b'))).toBe(0);
    });
  });
});
