import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';

/** Filtros que vivem na query string: recarregar ou compartilhar a URL mantém a seleção. */
export function useFiltrosNaUrl() {
  const [params, setParams] = useSearchParams();
  const definir = (chave: string, valor: string) => {
    setParams(
      (anterior) => {
        const proximo = new URLSearchParams(anterior);
        if (valor) proximo.set(chave, valor);
        else proximo.delete(chave);
        return proximo;
      },
      { replace: true },
    );
  };
  return { params, definir, limpar: () => setParams({}, { replace: true }) };
}

const estiloControle = 'h-10 min-w-40 border border-tinta-suave bg-white px-2 text-base text-tinta';

export function Campo({ rotulo, id, children }: { rotulo: string; id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-tinta-suave">
        {rotulo}
      </label>
      {children}
    </div>
  );
}

interface Opcao {
  valor: string;
  rotulo: string;
}

export function Selecao({
  id,
  rotulo,
  valor,
  opcoes,
  textoTodos,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: readonly Opcao[];
  /** Quando informado, adiciona a opção vazia (sem filtro) com este texto. */
  textoTodos?: string;
  aoMudar: (valor: string) => void;
}) {
  return (
    <Campo rotulo={rotulo} id={id}>
      <select id={id} className={estiloControle} value={valor} onChange={(e) => aoMudar(e.target.value)}>
        {textoTodos !== undefined && <option value="">{textoTodos}</option>}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </Campo>
  );
}

export function BarraDeFiltros({ children, aoLimpar }: { children: ReactNode; aoLimpar?: () => void }) {
  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      aria-label="Filtros"
      className="mb-4 flex flex-wrap items-end gap-4 border border-linha bg-chapa p-4"
    >
      {children}
      {aoLimpar && (
        <button
          type="button"
          onClick={aoLimpar}
          className="h-10 cursor-pointer border border-petroleo px-3 font-semibold text-petroleo hover:bg-petroleo-claro"
        >
          Limpar filtros
        </button>
      )}
    </form>
  );
}

export { estiloControle };
