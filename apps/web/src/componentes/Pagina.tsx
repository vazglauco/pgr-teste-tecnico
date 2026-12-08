import type { ReactNode } from 'react';

export function Pagina({
  titulo,
  subtitulo,
  children,
}: {
  titulo: string;
  subtitulo?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <header className="mb-4">
        <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
        {subtitulo && <p className="mt-1 max-w-3xl text-tinta-suave">{subtitulo}</p>}
      </header>
      {children}
    </section>
  );
}

export function Secao({
  titulo,
  children,
  detalhe,
}: {
  titulo: string;
  children: ReactNode;
  detalhe?: ReactNode;
}) {
  return (
    <section className="mb-6 border border-linha bg-chapa">
      <h2 className="flex items-baseline justify-between gap-4 border-b border-linha bg-petroleo-claro px-4 py-2 text-xl font-bold">
        <span>{titulo}</span>
        {detalhe && <span className="numerico text-base font-semibold text-petroleo-escuro">{detalhe}</span>}
      </h2>
      <div className="p-4">{children}</div>
    </section>
  );
}

export const estiloTabela = 'w-full border-collapse text-left';
export const estiloCabecalho = 'border-b-2 border-tinta px-3 py-2 text-sm font-bold text-tinta-suave';
export const estiloCelula = 'border-b border-linha px-3 py-2 align-top';

export function Etiqueta({ children, destaque }: { children: ReactNode; destaque?: boolean }) {
  return (
    <span
      className={`inline-block rounded-sm border px-1.5 py-0.5 text-sm font-semibold whitespace-nowrap ${
        destaque ? 'border-tinta bg-destaque' : 'border-linha bg-concreto'
      }`}
    >
      {children}
    </span>
  );
}
