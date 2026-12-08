import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { RespostaDashboard, Snapshot } from '@cr-digital/contratos';
import { chamar, consultasFeitasPor, criarAppDeTeste } from '../suporte/app-de-teste.js';
import { consultarBanco } from '../suporte/banco-direto.js';
import {
  carregarGabarito,
  chavesForaDeOrdem,
  diferencasDeFormato,
  semDiagnostico,
} from '../suporte/contrato.js';

/** O painel sem os `kpis` das fotos: tudo o que o legado já mostrava certo e não muda. */
function semKpis(resposta: RespostaDashboard): unknown {
  const { snapshots, ...resto } = semDiagnostico(resposta);
  return { ...resto, snapshots: snapshots.map(({ kpis: _kpis, ...foto }) => foto) };
}

describe('GET /api/dashboard/:plantaId', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await criarAppDeTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('contrato com o legado', () => {
    it.each([
      ['dashboard-1', '/api/dashboard/1'],
      ['dashboard-1-dias30', '/api/dashboard/1?dias=30'],
      ['exemplo-oee-dashboard-1', '/api/dashboard/1'],
    ])('%s: mesmo formato e mesma ordem de campos', async (gabarito, url) => {
      const esperado = carregarGabarito<RespostaDashboard>(gabarito);
      const resposta = await chamar<RespostaDashboard>(app, url);

      expect(resposta.status).toBe(200);
      expect(diferencasDeFormato(resposta.corpo, esperado)).toEqual([]);
      expect(chavesForaDeOrdem(resposta.corpo, esperado)).toEqual([]);
    });

    it.each([
      ['dashboard-1', '/api/dashboard/1'],
      ['dashboard-1-dias30', '/api/dashboard/1?dias=30'],
    ])(
      '%s: planta, fotos, tendência e recalculado iguais; só os kpis mudam (D4 e D5)',
      async (gabarito, url) => {
        const esperado = carregarGabarito<RespostaDashboard>(gabarito);
        const { corpo } = await chamar<RespostaDashboard>(app, url);

        expect(semKpis(corpo)).toEqual(semKpis(esperado));
      },
    );

    it('cada kpi que o legado também mostrava tem os mesmos valores e a mesma cor', async () => {
      const esperado = carregarGabarito<RespostaDashboard>('dashboard-1-dias30');
      const { corpo } = await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30');
      let comparados = 0;

      corpo.snapshots.forEach((foto, i) => {
        for (const kpi of foto.kpis) {
          const antigo = esperado.snapshots[i]!.kpis.find((k) => k.medicao_id === kpi.medicao_id);
          if (!antigo) continue;
          // tipo_periodo pode mudar (D5); o valor da meta é o mesmo em todos os tipos da massa
          expect({ ...kpi, tipo_periodo: antigo.tipo_periodo }).toEqual(antigo);
          comparados++;
        }
      });
      expect(comparados).toBeGreaterThan(0);
    });
  });

  describe('D4: uma medição por indicador, a de maior id do dia', () => {
    it('cada foto tem no máximo 4 kpis, sem indicador repetido e na ordem do indicador', async () => {
      const { corpo } = await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30');

      for (const foto of corpo.snapshots) {
        const indicadores = foto.kpis.map((k) => k.indicador_id);
        expect(foto.kpis.length).toBeLessThanOrEqual(4);
        expect(new Set(indicadores).size).toBe(indicadores.length);
        expect(indicadores).toEqual([...indicadores].sort((a, b) => a - b));
      }
    });

    it('o OEE aparece nos dias em que foi medido (no legado, o indicador sumia em 2,2% dos dias)', async () => {
      const { corpo } = await chamar<RespostaDashboard>(app, '/api/dashboard/1');
      const dia30 = (r: RespostaDashboard): Snapshot => r.snapshots.find((s) => s.periodo === '2026-12-30')!;

      expect(dia30(corpo).kpis.map((k) => k.nome)).toContain('OEE');
      // No gabarito do legado, o dia 31 não mostrava OEE e, no banco, não há OEE medido em 31/12
      expect(
        carregarGabarito<RespostaDashboard>('dashboard-1').snapshots[0]!.kpis.map((k) => k.nome),
      ).not.toContain('OEE');
      expect(corpo.snapshots[0]!.kpis.map((k) => k.nome)).not.toContain('OEE');
    });

    it('a medição escolhida é a de maior id do indicador naquele dia (conferido direto no banco)', async () => {
      const { corpo } = await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30');

      for (const foto of corpo.snapshots) {
        const maiores = await consultarBanco<{ indicador_id: number; maior: number }>(
          `select indicador_id::int, max(id)::int as maior from indicador_valor
           where planta_id = $1 and periodo = $2 group by indicador_id order by indicador_id`,
          [foto.planta_id, foto.periodo],
        );
        expect(foto.kpis.map((k) => [k.indicador_id, k.medicao_id])).toEqual(
          maiores.map((m) => [m.indicador_id, m.maior]),
        );
      }
    });
  });

  describe('D5: meta do dia; na falta dela, a do período mais curto', () => {
    it('tipo_periodo é estável: a mesma chamada devolve sempre o mesmo valor', async () => {
      const primeira = await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30');
      const segunda = await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30');
      const tipos = (r: RespostaDashboard): string[] =>
        r.snapshots.flatMap((s) => s.kpis.map((k) => k.tipo_periodo));

      expect(tipos(primeira.corpo)).toEqual(tipos(segunda.corpo));
    });

    it('o tipo escolhido é o de maior prioridade entre as metas cadastradas (conferido direto no banco)', async () => {
      const { corpo } = await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30');
      const vistos = new Set<string>();

      for (const foto of corpo.snapshots) {
        for (const kpi of foto.kpis) {
          const [melhor] = await consultarBanco<{ tipo_periodo: string; valor: string }>(
            `select tipo_periodo, valor from meta_indicador
             where planta_id = $1 and indicador_id = $2 and periodo = $3
             order by array_position(array['DIA','MES','TRIMESTRE','ANO'], tipo_periodo::text), id desc
             limit 1`,
            [foto.planta_id, kpi.indicador_id, foto.periodo],
          );
          expect(kpi.tipo_periodo).toBe(melhor?.tipo_periodo ?? 'DIA');
          expect(kpi.meta).toBe(Number(melhor?.valor));
          vistos.add(kpi.tipo_periodo);
        }
      }
      // A massa tem dias só com meta mensal e dias com meta diária: os dois caminhos foram exercitados
      expect(vistos.size).toBeGreaterThan(1);
    });
  });

  describe('parâmetro dias (D6): quantidade de fotos, de 1 a 30', () => {
    it.each([
      ['', 10],
      ['?dias=1', 1],
      ['?dias=5', 5],
      ['?dias=30', 30],
      ['?dias=0', 10],
      ['?dias=31', 10],
      ['?dias=-3', 10],
      ['?dias=abc', 10],
      ['?dias=5.5', 10],
      ['?dias=', 10],
      ['?dias=5&dias=6', 10],
    ])('%s devolve %i fotos', async (consulta, quantidade) => {
      const { status, corpo } = await chamar<RespostaDashboard>(app, `/api/dashboard/1${consulta}`);

      expect(status).toBe(200);
      expect(corpo.snapshots).toHaveLength(quantidade);
    });

    it('as fotos vêm da mais recente para a mais antiga (data, depois id)', async () => {
      const { corpo } = await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30');
      const chaves = corpo.snapshots.map((s) => [s.periodo, s.id] as const);
      const esperadas = [...chaves].sort((a, b) => (a[0] === b[0] ? b[1] - a[1] : a[0] < b[0] ? 1 : -1));

      expect(chaves).toEqual(esperadas);
    });
  });

  describe('consultas ao banco', () => {
    it('faz 2 consultas com 10 fotos (o legado fazia 96), com o mesmo número em consultas_sql e no banco', async () => {
      let corpo: RespostaDashboard | undefined;
      const feitas = await consultasFeitasPor(app, async () => {
        corpo = (await chamar<RespostaDashboard>(app, '/api/dashboard/1')).corpo;
      });

      expect(corpo?.consultas_sql).toBe(2);
      expect(feitas).toBe(2);
    });

    it('continua em 2 com 30 fotos (o legado fazia 272) e com 1 foto', async () => {
      expect((await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30')).corpo.consultas_sql).toBe(2);
      expect((await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=1')).corpo.consultas_sql).toBe(2);
    });

    it('planta inexistente custa 1 consulta (só a planta)', async () => {
      expect(await consultasFeitasPor(app, () => chamar(app, '/api/dashboard/999'))).toBe(1);
    });
  });

  describe('erros', () => {
    it('planta inexistente: 404 idêntico ao legado', async () => {
      const { status, corpo } = await chamar(app, '/api/dashboard/999');

      expect(status).toBe(404);
      expect(corpo).toEqual(carregarGabarito('erro-dashboard-inexistente'));
    });

    it('id que não é número: 400', async () => {
      const { status, corpo } = await chamar(app, '/api/dashboard/abc');

      expect(status).toBe(400);
      expect(corpo).toEqual({ erro: 'ID de planta inválido' });
    });

    it('id acima do limite do integer: 404 sem consultar o banco (o legado respondia 500)', async () => {
      let resposta: Awaited<ReturnType<typeof chamar>> | undefined;
      const feitas = await consultasFeitasPor(app, async () => {
        resposta = await chamar(app, '/api/dashboard/2147483648');
      });

      expect(resposta?.status).toBe(404);
      expect(resposta?.corpo).toEqual(carregarGabarito('erro-dashboard-inexistente'));
      expect(feitas).toBe(0);
    });

    it('barra no final da URL é aceita', async () => {
      const { status, corpo } = await chamar<RespostaDashboard>(app, '/api/dashboard/1/?dias=3');

      expect(status).toBe(200);
      expect(corpo.snapshots).toHaveLength(3);
    });
  });
});
