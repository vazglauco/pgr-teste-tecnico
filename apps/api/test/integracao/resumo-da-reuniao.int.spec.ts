import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { RespostaDashboard, RespostaResumoReuniao } from '@cr-digital/contratos';
import { chamar, consultasFeitasPor, criarAppDeTeste } from '../suporte/app-de-teste.js';
import {
  carregarGabarito,
  chavesForaDeOrdem,
  diferencasDeFormato,
  semDiagnostico,
} from '../suporte/contrato.js';

describe('GET /api/reunioes/:id/resumo', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await criarAppDeTeste();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('contrato com o legado', () => {
    it.each([
      ['resumo-1', '/api/reunioes/1/resumo'],
      ['resumo-106', '/api/reunioes/106/resumo'],
    ])('%s: mesmo formato, mesma ordem de campos e mesmos valores', async (gabarito, url) => {
      const esperado = carregarGabarito<RespostaResumoReuniao>(gabarito);
      const resposta = await chamar<RespostaResumoReuniao>(app, url);

      expect(resposta.status).toBe(200);
      expect(diferencasDeFormato(resposta.corpo, esperado)).toEqual([]);
      expect(chavesForaDeOrdem(resposta.corpo, esperado)).toEqual([]);
      expect(semDiagnostico(resposta.corpo)).toEqual(semDiagnostico(esperado));
    });

    it('a reunião 106 cobre plano com problema escalonado (formato dos itens aninhados)', async () => {
      const { corpo } = await chamar<RespostaResumoReuniao>(app, '/api/reunioes/106/resumo');

      expect(corpo.piaps[0]?.escalonamentos).toHaveLength(1);
      expect(corpo.planos_acao).toHaveLength(1);
    });

    describe('diferença documentada (D2): o semáforo do OEE entre 75% e 85% é AMARELO', () => {
      it('medição 1540 (OEE 80,25): o legado dizia VERDE no resumo; agora é AMARELO', async () => {
        const esperado = carregarGabarito<RespostaResumoReuniao>('exemplo-oee-resumo-1540');
        const { corpo } = await chamar<RespostaResumoReuniao>(app, '/api/reunioes/1540/resumo');
        const antes = esperado.indicadores.find((i) => i.id === 1540);
        const depois = corpo.indicadores.find((i) => i.id === 1540);

        expect(antes).toMatchObject({ nome: 'OEE', valor_efetivo: 80.25, semaforo: 'VERDE' });
        expect(depois).toMatchObject({ nome: 'OEE', valor_efetivo: 80.25, semaforo: 'AMARELO' });
      });

      it('é a única diferença de valor da reunião 1540 em relação ao gabarito', async () => {
        const esperado = carregarGabarito<RespostaResumoReuniao>('exemplo-oee-resumo-1540');
        const { corpo } = await chamar<RespostaResumoReuniao>(app, '/api/reunioes/1540/resumo');
        const corrigido = structuredClone(esperado);
        corrigido.indicadores.find((i) => i.id === 1540)!.semaforo = 'AMARELO';

        expect(diferencasDeFormato(corpo, esperado)).toEqual([]);
        expect(semDiagnostico(corpo)).toEqual(semDiagnostico(corrigido));
      });

      it('resumo e painel dão a mesma cor para a mesma medição', async () => {
        const resumo = await chamar<RespostaResumoReuniao>(app, '/api/reunioes/1540/resumo');
        const painel = await chamar<RespostaDashboard>(app, '/api/dashboard/1?dias=30');
        const doPainel = painel.corpo.snapshots.flatMap((s) => s.kpis);
        const emComum = resumo.corpo.indicadores.filter((i) => doPainel.some((k) => k.medicao_id === i.id));

        expect(emComum.length).toBeGreaterThan(0);
        for (const indicador of emComum) {
          expect(doPainel.find((k) => k.medicao_id === indicador.id)).toMatchObject({
            valor_efetivo: indicador.valor_efetivo,
            semaforo: indicador.semaforo,
          });
        }
      });
    });
  });

  describe('consultas ao banco', () => {
    it('faz 1 consulta (o legado fazia 28 a 33), com o mesmo número em consultas_sql e no banco', async () => {
      let corpo: RespostaResumoReuniao | undefined;
      const feitas = await consultasFeitasPor(app, async () => {
        corpo = (await chamar<RespostaResumoReuniao>(app, '/api/reunioes/106/resumo')).corpo;
      });

      expect(corpo?.consultas_sql).toBe(1);
      expect(feitas).toBe(1);
    });

    it('reunião com mais itens (planos, problemas, comentários) continua em 1 consulta', async () => {
      const { corpo } = await chamar<RespostaResumoReuniao>(app, '/api/reunioes/1540/resumo');

      expect(corpo.indicadores).toHaveLength(4);
      expect(corpo.consultas_sql).toBe(1);
    });

    it('404 também custa 1 consulta, como no legado', async () => {
      const feitas = await consultasFeitasPor(app, () => chamar(app, '/api/reunioes/999999/resumo'));

      expect(feitas).toBe(1);
    });
  });

  describe('montagem', () => {
    it('tempo_total_pilares_segundos é a soma dos pilares', async () => {
      const { corpo } = await chamar<RespostaResumoReuniao>(app, '/api/reunioes/1/resumo');

      expect(corpo.tempo_total_pilares_segundos).toBe(
        corpo.pilares.reduce((soma, p) => soma + p.timer_segundos, 0),
      );
    });

    it('as listas saem em ordem estável: pilares por ordem, o resto por id', async () => {
      const { corpo } = await chamar<RespostaResumoReuniao>(app, '/api/reunioes/106/resumo');
      const crescente = (valores: number[]): boolean =>
        valores.every((v, i) => i === 0 || v > valores[i - 1]!);

      expect(crescente(corpo.pilares.map((p) => p.ordem))).toBe(true);
      expect(crescente(corpo.participantes.map((p) => p.pessoa_id))).toBe(true);
      expect(crescente(corpo.comentarios.map((c) => c.id))).toBe(true);
      expect(crescente(corpo.indicadores.map((i) => i.id))).toBe(true);
    });

    it('zeros à esquerda valem o número', async () => {
      const a = await chamar<RespostaResumoReuniao>(app, '/api/reunioes/0001/resumo');

      expect(a.status).toBe(200);
      expect(semDiagnostico(a.corpo)).toEqual(
        semDiagnostico(carregarGabarito<RespostaResumoReuniao>('resumo-1')),
      );
    });

    it('barra no final da URL é aceita', async () => {
      expect((await chamar(app, '/api/reunioes/1/resumo/')).status).toBe(200);
    });
  });

  describe('erros', () => {
    it('id que não é número: 400 idêntico ao legado', async () => {
      const { status, corpo } = await chamar(app, '/api/reunioes/abc/resumo');

      expect(status).toBe(400);
      expect(corpo).toEqual(carregarGabarito('erro-resumo-id-invalido'));
    });

    it('reunião inexistente: 404 idêntico ao legado', async () => {
      const { status, corpo } = await chamar(app, '/api/reunioes/999999/resumo');

      expect(status).toBe(404);
      expect(corpo).toEqual(carregarGabarito('erro-resumo-inexistente'));
    });

    it('id acima do limite do integer: 404 sem consultar o banco (o legado passava o número ao SQL)', async () => {
      let resposta: Awaited<ReturnType<typeof chamar>> | undefined;
      const feitas = await consultasFeitasPor(app, async () => {
        resposta = await chamar(app, '/api/reunioes/99999999999999999999/resumo');
      });

      expect(resposta?.status).toBe(404);
      expect(resposta?.corpo).toEqual(carregarGabarito('erro-resumo-inexistente'));
      expect(feitas).toBe(0);
    });

    it('id negativo ou decimal é inválido (400)', async () => {
      expect((await chamar(app, '/api/reunioes/-1/resumo')).status).toBe(400);
      expect((await chamar(app, '/api/reunioes/1.5/resumo')).status).toBe(400);
    });
  });
});
