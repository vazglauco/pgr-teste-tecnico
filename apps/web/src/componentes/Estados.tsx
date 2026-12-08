import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ErroDaApi } from '../api/cliente';

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div role="status" aria-live="polite" className="border border-linha bg-chapa p-6">
      <p className="mb-4 text-lg font-semibold text-tinta-suave">{texto}</p>
      <div aria-hidden="true" className="space-y-2">
        {[100, 90, 95, 70].map((largura, i) => (
          <div key={i} className="h-5 animate-pulse bg-linha" style={{ width: `${largura}%` }} />
        ))}
      </div>
    </div>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-tinta-suave bg-chapa p-8">
      <p className="text-xl font-semibold">{titulo}</p>
      {children && <p className="mt-1 text-tinta-suave">{children}</p>}
    </div>
  );
}

export function ErroConsulta({ erro, aoTentarNovamente }: { erro: Error; aoTentarNovamente: () => void }) {
  const idRequisicao = erro instanceof ErroDaApi ? erro.idRequisicao : undefined;
  const status = erro instanceof ErroDaApi && erro.status > 0 ? erro.status : null;
  return (
    <div role="alert" className="border-2 border-vermelho bg-chapa p-6">
      <p className="text-xl font-semibold text-vermelho">Não foi possível carregar os dados</p>
      <p className="mt-2 text-lg">{erro.message}</p>
      {(status !== null || idRequisicao) && (
        <p className="numerico mt-1 text-sm text-tinta-suave">
          {status !== null && <>Código HTTP {status}. </>}
          {idRequisicao && (
            <>
              Identificador da requisição: <code>{idRequisicao}</code>
            </>
          )}
        </p>
      )}
      <button type="button" onClick={aoTentarNovamente} className={`${estiloBotao} mt-4`}>
        Tentar de novo
      </button>
    </div>
  );
}

export const estiloBotao =
  'inline-block cursor-pointer bg-petroleo px-4 py-2 font-semibold text-white hover:bg-petroleo-escuro';

interface PropsResultado<T> {
  consulta: UseQueryResult<T, Error>;
  /** Decide se a resposta chegou, mas sem nada para mostrar. */
  vazio: (dados: T) => boolean;
  tituloVazio: string;
  textoVazio?: ReactNode;
  children: (dados: T) => ReactNode;
}

/** Os três estados de toda tela: carregando, erro (com nova tentativa) e vazio. */
export function Resultado<T>({ consulta, vazio, tituloVazio, textoVazio, children }: PropsResultado<T>) {
  if (consulta.isError) {
    return <ErroConsulta erro={consulta.error} aoTentarNovamente={() => void consulta.refetch()} />;
  }
  if (consulta.isPending) return <Carregando />;
  const dados = consulta.data;
  if (vazio(dados)) return <Vazio titulo={tituloVazio}>{textoVazio}</Vazio>;
  return (
    <div
      aria-busy={consulta.isFetching}
      className={consulta.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    >
      {consulta.isPlaceholderData && (
        <p role="status" className="mb-2 text-sm font-semibold text-tinta-suave">
          Atualizando…
        </p>
      )}
      {children(dados)}
    </div>
  );
}
