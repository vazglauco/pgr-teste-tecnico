import type { RespostaDashboard, RespostaReunioes } from '@cr-digital/contratos';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router';
import { afterEach, vi } from 'vitest';
import { Rotas } from '../App';

function gabarito<T>(nome: string): T {
  const caminho = resolve(__dirname, '../../../../docs/auditoria/baseline/respostas', nome);
  return JSON.parse(readFileSync(caminho, 'utf8')) as T;
}

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Simula o fetch: cada entrada responde a URLs que começam com o prefixo dado. */
function simularApi(rotas: Record<string, () => Response>) {
  const chamadas: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: RequestInfo | URL) => {
      const url = String(entrada);
      chamadas.push(url);
      const chave = Object.keys(rotas).find((prefixo) => url.startsWith(prefixo));
      if (!chave) return json({ erro: 'rota não simulada' }, 404);
      return rotas[chave]!();
    }),
  );
  return chamadas;
}

function renderizar(caminho: string) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={[caminho]}>
        <Rotas />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const saude = () =>
  json({
    status: 'ok',
    servico: 'cr-digital',
    banco: 'postgres',
    ultimaRequisicaoEm: null,
    consultasAcumuladas: 0,
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('tela de reuniões', () => {
  it('mostra carregando e depois a tabela com os dados do gabarito', async () => {
    const dados = gabarito<RespostaReunioes>('reunioes.json');
    simularApi({ '/health': saude, '/api/reunioes': () => json(dados) });
    renderizar('/');

    expect(screen.getByText('Carregando…')).toBeInTheDocument();

    const primeira = dados.itens[0]!;
    expect((await screen.findAllByText(primeira.planta_nome!)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('13/02/2026').length).toBeGreaterThan(0);
    expect(screen.getByText(/no máximo 12 reuniões/)).toBeInTheDocument();
    expect(screen.queryByText('Carregando…')).not.toBeInTheDocument();
  });

  it('envia os filtros da URL para a API', async () => {
    const chamadas = simularApi({
      '/health': saude,
      '/api/reunioes': () => json(gabarito('reunioes-n5-turnoC.json')),
    });
    renderizar('/?nivel=N5&turno=C');
    await screen.findByRole('table');
    const url = chamadas.find((c) => c.startsWith('/api/reunioes'))!;
    expect(url).toContain('nivel=N5');
    expect(url).toContain('turno=C');
  });

  it('mostra a mensagem do servidor e tenta de novo ao clicar no botão', async () => {
    let tentativa = 0;
    simularApi({
      '/health': saude,
      '/api/reunioes': () => {
        tentativa += 1;
        return tentativa === 1
          ? json({ erro: 'Erro interno', id_requisicao: 'abc-123' }, 500)
          : json(gabarito('reunioes.json'));
      },
    });
    renderizar('/');

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText('Erro interno')).toBeInTheDocument();
    expect(within(alerta).getByText('abc-123')).toBeInTheDocument();

    await userEvent.click(within(alerta).getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('mostra o estado vazio quando não há reuniões', async () => {
    simularApi({
      '/health': saude,
      '/api/reunioes': () => json({ total: 0, tempo_ms: 1, consultas_sql: 1, itens: [] }),
    });
    renderizar('/');
    expect(await screen.findByText('Nenhuma reunião encontrada')).toBeInTheDocument();
  });
});

describe('resumo da reunião', () => {
  it('mostra "Reunião não encontrada" no 404', async () => {
    simularApi({
      '/health': saude,
      '/api/reunioes/999999/resumo': () => json({ erro: 'reunião não encontrada' }, 404),
    });
    renderizar('/reunioes/999999');
    expect(await screen.findByText('Reunião não encontrada')).toBeInTheDocument();
  });

  it('exibe indicadores, pilares com tempo e o semáforo vindo da API', async () => {
    simularApi({ '/health': saude, '/api/reunioes/1/resumo': () => json(gabarito('resumo-1.json')) });
    renderizar('/reunioes/1');
    expect(await screen.findByRole('heading', { name: 'Indicadores' })).toBeInTheDocument();
    expect(screen.getAllByText('Amarelo').length).toBeGreaterThan(0);
    expect(screen.getByText('01:36')).toBeInTheDocument();
  });
});

describe('painel da planta', () => {
  it('agrupa as fotos por dia e pede N fotos (parâmetro dias)', async () => {
    const dados = gabarito<RespostaDashboard>('dashboard-1.json');
    const chamadas = simularApi({ '/health': saude, '/api/dashboard/1': () => json(dados) });
    renderizar('/painel/1?fotos=10');

    expect(await screen.findByRole('heading', { name: /31\/12\/2026 — 3 fotos/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /30\/12\/2026 — 4 fotos/ })).toBeInTheDocument();
    expect(chamadas.find((c) => c.startsWith('/api/dashboard/1'))).toContain('dias=10');
    expect(screen.getByLabelText(/não é número de dias/)).toBeInTheDocument();
  });
});
