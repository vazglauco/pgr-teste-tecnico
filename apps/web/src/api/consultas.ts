import type {
  RespostaDashboard,
  RespostaEscalonamentos,
  RespostaPiaps,
  RespostaReunioes,
  RespostaResumoReuniao,
  SaudeErro,
  SaudeOk,
} from '@cr-digital/contratos';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { buscar, ErroDaApi } from './cliente';

export interface FiltroReunioes {
  plantaId?: string;
  nivel?: string;
  turno?: string;
}
export interface FiltroPiaps {
  status?: string;
  top3?: string;
}
export interface FiltroEscalonamentos {
  nivelOrigem?: string;
  nivelDestino?: string;
}

/** O servidor respondeu (4xx ou 5xx): mostra o erro e deixa o botão "Tentar de novo". Só falha de rede tenta uma vez sozinha. */
function tentarDeNovo(tentativas: number, erro: Error): boolean {
  if (erro instanceof ErroDaApi && erro.status > 0) return false;
  return tentativas < 1;
}

export function useReunioes(filtro: FiltroReunioes) {
  return useQuery({
    queryKey: ['reunioes', filtro],
    queryFn: ({ signal }) => buscar<RespostaReunioes>('/api/reunioes', { ...filtro }, signal),
    retry: tentarDeNovo,
    placeholderData: keepPreviousData,
  });
}

export function useResumoReuniao(id: string) {
  return useQuery({
    queryKey: ['resumo', id],
    queryFn: ({ signal }) =>
      buscar<RespostaResumoReuniao>(`/api/reunioes/${encodeURIComponent(id)}/resumo`, undefined, signal),
    retry: tentarDeNovo,
  });
}

export function useDashboard(plantaId: string, fotos: number) {
  return useQuery({
    queryKey: ['dashboard', plantaId, fotos],
    // O parâmetro da API se chama "dias", mas conta fotos (D6).
    queryFn: ({ signal }) =>
      buscar<RespostaDashboard>(`/api/dashboard/${encodeURIComponent(plantaId)}`, { dias: fotos }, signal),
    retry: tentarDeNovo,
    placeholderData: keepPreviousData,
  });
}

export function usePiaps(filtro: FiltroPiaps) {
  return useQuery({
    queryKey: ['piaps', filtro],
    queryFn: ({ signal }) => buscar<RespostaPiaps>('/api/piaps', { ...filtro }, signal),
    retry: tentarDeNovo,
    placeholderData: keepPreviousData,
  });
}

export function useEscalonamentos(filtro: FiltroEscalonamentos) {
  return useQuery({
    queryKey: ['escalonamentos', filtro],
    queryFn: ({ signal }) => buscar<RespostaEscalonamentos>('/api/escalonamentos', { ...filtro }, signal),
    retry: tentarDeNovo,
    placeholderData: keepPreviousData,
  });
}

export function useSaude() {
  return useQuery({
    queryKey: ['saude'],
    queryFn: ({ signal }) => buscar<SaudeOk | SaudeErro>('/health', undefined, signal),
    retry: false,
    refetchInterval: 30_000,
  });
}
