import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { RespostaEscalonamentos } from '@cr-digital/contratos';
import { chamar, consultasFeitasPor, criarAppDeTeste } from '../suporte/app-de-teste.js';
import {
  carregarGabarito,
  chavesForaDeOrdem,
  diferencasDeFormato,
  semDiagnostico,
} from '../suporte/contrato.js';

describe('GET /api/escalonamentos', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await criarAppDeTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('contrato com o legado', () => {
    it.each([
      ['escalonamentos', '/api/escalonamentos'],
      ['escalonamentos-n3', '/api/escalonamentos?nivelOrigem=N3'],
    ])('%s: mesmo formato, mesma ordem de campos e mesmos valores', async (gabarito, url) => {
      const esperado = carregarGabarito<RespostaEscalonamentos>(gabarito);
      const resposta = await chamar<RespostaEscalonamentos>(app, url);

      expect(resposta.status).toBe(200);
      expect(diferencasDeFormato(resposta.corpo, esperado)).toEqual([]);
      expect(chavesForaDeOrdem(resposta.corpo, esperado)).toEqual([]);
      expect(semDiagnostico(resposta.corpo)).toEqual(semDiagnostico(esperado));
    });
  });

  describe('consultas ao banco', () => {
    it('faz 1 consulta (o legado fazia 20 a 28), com o mesmo número em consultas_sql e no banco', async () => {
      let corpo: RespostaEscalonamentos | undefined;
      const feitas = await consultasFeitasPor(app, async () => {
        corpo = (await chamar<RespostaEscalonamentos>(app, '/api/escalonamentos')).corpo;
      });

      expect(corpo?.consultas_sql).toBe(1);
      expect(feitas).toBe(1);
    });

    it('o número não depende de quais telas foram abertas antes (o legado variava entre 20 e 28)', async () => {
      await chamar(app, '/api/piaps');
      await chamar(app, '/api/reunioes');
      const primeira = await chamar<RespostaEscalonamentos>(app, '/api/escalonamentos?nivelOrigem=N2');
      const segunda = await chamar<RespostaEscalonamentos>(app, '/api/escalonamentos?nivelOrigem=N2');

      expect(primeira.corpo.consultas_sql).toBe(1);
      expect(segunda.corpo.consultas_sql).toBe(1);
    });
  });

  describe('filtros', () => {
    it('devolve no máximo 15 escalonamentos, ordenados por id', async () => {
      const { corpo } = await chamar<RespostaEscalonamentos>(app, '/api/escalonamentos');
      const ids = corpo.itens.map((i) => i.id);

      expect(corpo.total).toBe(15);
      expect(ids).toEqual([...ids].sort((a, b) => a - b));
    });

    it('nivelOrigem e nivelDestino juntos, em minúscula', async () => {
      const { corpo } = await chamar<RespostaEscalonamentos>(
        app,
        '/api/escalonamentos?nivelOrigem=n3&nivelDestino=n4',
      );

      expect(corpo.total).toBe(15);
      expect(corpo.itens.every((i) => i.nivel_origem === 'N3' && i.nivel_destino === 'N4')).toBe(true);
    });

    it('combinação que não existe (N1 para N5) devolve lista vazia', async () => {
      const { status, corpo } = await chamar<RespostaEscalonamentos>(
        app,
        '/api/escalonamentos?nivelOrigem=N1&nivelDestino=N5',
      );

      expect(status).toBe(200);
      expect(corpo).toMatchObject({ total: 0, itens: [] });
    });

    it('escalonamento_anterior aponta para o registro de campo_escalonado_id', async () => {
      const { corpo } = await chamar<RespostaEscalonamentos>(
        app,
        '/api/escalonamentos?nivelOrigem=N2&nivelDestino=N3',
      );
      const encadeados = corpo.itens.filter((i) => i.campo_escalonado_id !== null);

      expect(encadeados.length).toBeGreaterThan(0);
      for (const item of encadeados) {
        expect(item.escalonamento_anterior).toMatchObject({ id: item.campo_escalonado_id });
        expect(Object.keys(item.escalonamento_anterior!)).toEqual(['id', 'nivel_origem', 'nivel_destino']);
      }
      for (const item of corpo.itens.filter((i) => i.campo_escalonado_id === null)) {
        expect(item.escalonamento_anterior).toBeNull();
      }
    });

    it('piap_resumo traz o problema do escalonamento', async () => {
      const { corpo } = await chamar<RespostaEscalonamentos>(app, '/api/escalonamentos');

      expect(corpo.itens.every((i) => i.piap_resumo?.planta_id !== undefined)).toBe(true);
      expect(corpo.itens[0]?.piap_resumo?.problema).toContain('#1 ');
    });

    it('barra no final da URL é aceita', async () => {
      const { status, corpo } = await chamar<RespostaEscalonamentos>(
        app,
        '/api/escalonamentos/?nivelOrigem=N3',
      );

      expect(status).toBe(200);
      expect(semDiagnostico(corpo)).toEqual(
        semDiagnostico(carregarGabarito<RespostaEscalonamentos>('escalonamentos-n3')),
      );
    });
  });

  describe('erros', () => {
    it('nivelOrigem inválido: 400', async () => {
      const { status, corpo } = await chamar(app, '/api/escalonamentos?nivelOrigem=N9');

      expect(status).toBe(400);
      expect(corpo).toEqual({ erro: 'nivelOrigem inválido' });
    });

    it('nivelDestino inválido: 400', async () => {
      const { status, corpo } = await chamar(app, '/api/escalonamentos?nivelDestino=X');

      expect(status).toBe(400);
      expect(corpo).toEqual({ erro: 'nivelDestino inválido' });
    });

    it('com os dois inválidos, o erro é o da origem (o legado valida a origem primeiro)', async () => {
      const { corpo } = await chamar(app, '/api/escalonamentos?nivelOrigem=N9&nivelDestino=X');

      expect(corpo).toEqual({ erro: 'nivelOrigem inválido' });
    });

    it('chave repetida vira "N1,N2" e é rejeitada, como no legado', async () => {
      const { status, corpo } = await chamar(app, '/api/escalonamentos?nivelOrigem=N1&nivelOrigem=N2');

      expect(status).toBe(400);
      expect(corpo).toEqual({ erro: 'nivelOrigem inválido' });
    });

    it('erro de validação não consulta o banco', async () => {
      expect(await consultasFeitasPor(app, () => chamar(app, '/api/escalonamentos?nivelOrigem=N9'))).toBe(0);
    });
  });
});
