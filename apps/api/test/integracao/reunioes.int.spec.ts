import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { RespostaErro, RespostaReunioes } from '@cr-digital/contratos';
import { chamar, consultasFeitasPor, criarAppDeTeste } from '../suporte/app-de-teste.js';
import {
  carregarGabarito,
  chavesForaDeOrdem,
  diferencasDeFormato,
  semDiagnostico,
} from '../suporte/contrato.js';

describe('GET /api/reunioes', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await criarAppDeTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  const horaDeInicio = (inicio: string): number => Number(inicio.slice(11, 13));

  describe('contrato com o legado', () => {
    it.each([
      ['reunioes', '/api/reunioes'],
      ['reunioes-planta1', '/api/reunioes?plantaId=1'],
      ['reunioes-n5-turnoC', '/api/reunioes?nivel=N5&turno=C'],
    ])('%s: mesmo formato, mesma ordem de campos e mesmos valores', async (gabarito, url) => {
      const esperado = carregarGabarito<RespostaReunioes>(gabarito);
      const resposta = await chamar<RespostaReunioes>(app, url);

      expect(resposta.status).toBe(200);
      expect(diferencasDeFormato(resposta.corpo, esperado)).toEqual([]);
      expect(chavesForaDeOrdem(resposta.corpo, esperado)).toEqual([]);
      expect(semDiagnostico(resposta.corpo)).toEqual(semDiagnostico(esperado));
    });
  });

  describe('consultas ao banco', () => {
    it('faz 1 consulta (o legado fazia 61), com o mesmo número em consultas_sql e no banco', async () => {
      let corpo: RespostaReunioes | undefined;
      const feitas = await consultasFeitasPor(app, async () => {
        corpo = (await chamar<RespostaReunioes>(app, '/api/reunioes')).corpo;
      });

      expect(corpo?.consultas_sql).toBe(1);
      expect(feitas).toBe(1);
      expect(Number.isInteger(corpo?.tempo_ms)).toBe(true);
    });

    it('não cresce com o filtro nem com a página cheia', async () => {
      for (const url of [
        '/api/reunioes?plantaId=3',
        '/api/reunioes?nivel=N1&turno=B',
        '/api/reunioes?plantaId=999',
      ]) {
        expect((await chamar<RespostaReunioes>(app, url)).corpo.consultas_sql).toBe(1);
      }
    });
  });

  describe('filtros', () => {
    it('devolve no máximo 12 reuniões, ordenadas por id', async () => {
      const { corpo } = await chamar<RespostaReunioes>(app, '/api/reunioes');
      const ids = corpo.itens.map((i) => i.id);

      expect(corpo.total).toBe(12);
      expect(ids).toEqual([...ids].sort((a, b) => a - b));
    });

    it('plantaId filtra pela planta', async () => {
      const { corpo } = await chamar<RespostaReunioes>(app, '/api/reunioes?plantaId=3');

      expect(corpo.total).toBeGreaterThan(0);
      expect(corpo.itens.every((i) => i.planta_id === 3)).toBe(true);
      expect(corpo.itens.every((i) => i.planta_nome?.endsWith('(PL-03)'))).toBe(true);
    });

    it('nivel aceita minúscula e espaços', async () => {
      const { corpo } = await chamar<RespostaReunioes>(app, '/api/reunioes?nivel=%20n2%20');

      expect(corpo.total).toBe(12);
      expect(corpo.itens.every((i) => i.nivel === 'N2')).toBe(true);
    });

    it.each([
      ['A', 6, 14],
      ['manha', 6, 14],
      ['B', 14, 22],
      ['TARDE', 14, 22],
    ])('turno %s: reuniões que começam entre %is e %is', async (turno, de, ate) => {
      const { corpo } = await chamar<RespostaReunioes>(app, `/api/reunioes?turno=${turno}`);

      expect(corpo.total).toBeGreaterThan(0);
      expect(corpo.itens.every((i) => horaDeInicio(i.inicio) >= de && horaDeInicio(i.inicio) < ate)).toBe(
        true,
      );
    });

    it('turno C (noite) pega 22h até 6h; "noite" é o mesmo turno', async () => {
      const a = await chamar<RespostaReunioes>(app, '/api/reunioes?turno=C');
      const b = await chamar<RespostaReunioes>(app, '/api/reunioes?turno=noite');

      expect(a.corpo.total).toBeGreaterThan(0);
      expect(a.corpo.itens.every((i) => horaDeInicio(i.inicio) >= 22 || horaDeInicio(i.inicio) < 6)).toBe(
        true,
      );
      expect(semDiagnostico(b.corpo)).toEqual(semDiagnostico(a.corpo));
    });

    it('turno desconhecido é ignorado, como no legado', async () => {
      const semFiltro = await chamar<RespostaReunioes>(app, '/api/reunioes');
      const ignorado = await chamar<RespostaReunioes>(app, '/api/reunioes?turno=madrugada');

      expect(ignorado.status).toBe(200);
      expect(semDiagnostico(ignorado.corpo)).toEqual(semDiagnostico(semFiltro.corpo));
    });

    it('parâmetro vazio ou só com espaços vale como ausente', async () => {
      const semFiltro = await chamar<RespostaReunioes>(app, '/api/reunioes');
      const vazios = await chamar<RespostaReunioes>(app, '/api/reunioes?plantaId=&nivel=%20&turno=');

      expect(semDiagnostico(vazios.corpo)).toEqual(semDiagnostico(semFiltro.corpo));
    });

    it('planta sem reuniões devolve lista vazia, não erro', async () => {
      const { status, corpo } = await chamar<RespostaReunioes>(app, '/api/reunioes?plantaId=999');

      expect(status).toBe(200);
      expect(corpo).toMatchObject({ total: 0, itens: [] });
    });

    it('plantaId acima do limite do integer é uma planta que não existe: lista vazia, sem consultar o banco', async () => {
      let corpo: RespostaReunioes | undefined;
      const feitas = await consultasFeitasPor(app, async () => {
        corpo = (await chamar<RespostaReunioes>(app, '/api/reunioes?plantaId=2147483648')).corpo;
      });

      expect(corpo).toMatchObject({ total: 0, consultas_sql: 0, itens: [] });
      expect(feitas).toBe(0);
    });

    it('o id mais alto do integer ainda é consultado normalmente', async () => {
      const { status, corpo } = await chamar<RespostaReunioes>(app, '/api/reunioes?plantaId=2147483647');

      expect(status).toBe(200);
      expect(corpo.total).toBe(0);
      expect(corpo.consultas_sql).toBe(1);
    });

    it('barra no final da URL é aceita', async () => {
      const { status, corpo } = await chamar<RespostaReunioes>(app, '/api/reunioes/?plantaId=1');

      expect(status).toBe(200);
      expect(semDiagnostico(corpo)).toEqual(
        semDiagnostico(carregarGabarito<RespostaReunioes>('reunioes-planta1')),
      );
    });
  });

  describe('erros', () => {
    it('nivel inválido: 400 idêntico ao legado', async () => {
      const { status, corpo } = await chamar(app, '/api/reunioes?nivel=N9');

      expect(status).toBe(400);
      expect(corpo).toEqual(carregarGabarito('erro-nivel-invalido'));
    });

    it('plantaId inválido: 400 com o valor recebido', async () => {
      const { status, corpo } = await chamar<RespostaErro>(app, '/api/reunioes?plantaId=abc');

      expect(status).toBe(400);
      expect(corpo).toEqual({ erro: 'plantaId inválido', valor_recebido: 'abc' });
    });

    it('plantaId negativo ou decimal também é inválido', async () => {
      expect((await chamar(app, '/api/reunioes?plantaId=-1')).status).toBe(400);
      expect((await chamar(app, '/api/reunioes?plantaId=1.5')).status).toBe(400);
    });

    it('chave repetida vira "N1,N2" e é rejeitada, como no legado', async () => {
      const { status, corpo } = await chamar(app, '/api/reunioes?nivel=N1&nivel=N2');

      expect(status).toBe(400);
      expect(corpo).toEqual(carregarGabarito('erro-nivel-invalido'));
    });

    it('plantaId repetido devolve o valor recebido junto, com vírgula', async () => {
      const { status, corpo } = await chamar(app, '/api/reunioes?plantaId=1&plantaId=2');

      expect(status).toBe(400);
      expect(corpo).toEqual({ erro: 'plantaId inválido', valor_recebido: '1,2' });
    });

    it('erro de validação não consulta o banco', async () => {
      const feitas = await consultasFeitasPor(app, () => chamar(app, '/api/reunioes?nivel=N9'));

      expect(feitas).toBe(0);
    });
  });
});
