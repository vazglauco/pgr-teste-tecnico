import { useState } from 'react';
import { Link } from 'react-router';
import { usePiaps } from '../api/consultas';
import { BarraDeFiltros, Campo, Selecao, estiloControle, useFiltrosNaUrl } from '../componentes/Filtros';
import { Resultado, estiloBotao } from '../componentes/Estados';
import { Etiqueta, Pagina } from '../componentes/Pagina';
import { formatarDataHora, formatarRotulo, pluralizar } from '../lib/formato';

const OPCOES_TOP3 = [
  { valor: 'true', rotulo: 'Somente Top 3' },
  { valor: 'false', rotulo: 'Fora do Top 3' },
];

function FiltroStatus({ valor, aoAplicar }: { valor: string; aoAplicar: (valor: string) => void }) {
  const [texto, setTexto] = useState(valor);
  return (
    <>
      <Campo id="status" rotulo="Status (ex.: ABERTO, EM_TRATATIVA)">
        <input
          id="status"
          className={estiloControle}
          value={texto}
          onChange={(e) => setTexto(e.target.value.toUpperCase())}
          autoComplete="off"
          spellCheck={false}
        />
      </Campo>
      <button type="button" className={`${estiloBotao} h-10`} onClick={() => aoAplicar(texto.trim())}>
        Aplicar status
      </button>
    </>
  );
}

export function Piaps() {
  const { params, definir, limpar } = useFiltrosNaUrl();
  const status = params.get('status') ?? '';
  const top3 = params.get('top3') ?? '';
  const consulta = usePiaps({ status, top3 });

  return (
    <Pagina
      titulo="PIAPs"
      subtitulo="Problemas, impactos e ações imediatas registrados nas reuniões, com os escalonamentos e os comentários mais recentes."
    >
      <BarraDeFiltros aoLimpar={status || top3 ? limpar : undefined}>
        <FiltroStatus key={status} valor={status} aoAplicar={(v) => definir('status', v)} />
        <Selecao
          id="top3"
          rotulo="Top 3"
          valor={top3}
          textoTodos="Todos"
          opcoes={OPCOES_TOP3}
          aoMudar={(v) => definir('top3', v)}
        />
      </BarraDeFiltros>

      <Resultado
        consulta={consulta}
        vazio={(d) => d.itens.length === 0}
        tituloVazio="Nenhum PIAP encontrado"
        textoVazio="Nenhum PIAP atende aos filtros escolhidos. Limpe os filtros ou confira o status digitado."
      >
        {(dados) => (
          <>
            <p className="mb-2 text-sm text-tinta-suave">
              {pluralizar(dados.itens.length, 'PIAP', 'PIAPs')}. A API devolve no máximo 12 por consulta, sem
              paginação.
            </p>
            <ul className="grid gap-4 xl:grid-cols-2">
              {dados.itens.map((p) => (
                <li key={p.id} className="border border-linha bg-chapa">
                  <article aria-label={`PIAP ${p.id}`}>
                    <header className="flex flex-wrap items-center gap-2 border-b border-linha bg-white px-4 py-2">
                      <h2 className="numerico text-lg font-bold">PIAP {p.id}</h2>
                      <Etiqueta>{formatarRotulo(p.status)}</Etiqueta>
                      {p.top3 && <Etiqueta destaque>Top 3</Etiqueta>}
                      {p.go_and_see && <Etiqueta>Go &amp; See</Etiqueta>}
                      {p.suporte_solicitado && <Etiqueta>Suporte solicitado</Etiqueta>}
                    </header>
                    <div className="space-y-1 px-4 py-3">
                      <p className="text-lg font-semibold">{p.problema}</p>
                      <p>
                        <strong>Impacto:</strong> {p.impacto}
                      </p>
                      <p>
                        <strong>Ação imediata:</strong> {p.acao_imediata}
                      </p>
                      <p className="numerico text-sm text-tinta-suave">
                        {p.criado_por?.nome ?? 'Autor não informado'}
                        {p.criado_por?.cargo ? ` (${p.criado_por.cargo})` : ''} ·{' '}
                        {formatarDataHora(p.criado_em)} · Planta {p.planta_id} ·{' '}
                        <Link to={`/reunioes/${p.reuniao_id}`} className="text-petroleo underline">
                          Reunião {p.reuniao_id}
                        </Link>
                      </p>
                    </div>
                    {p.escalonamentos.length > 0 && (
                      <div className="border-t border-linha px-4 py-3">
                        <h3 className="mb-1 font-bold">Escalonamentos</h3>
                        <ul className="space-y-1 text-sm">
                          {p.escalonamentos.map((e) => (
                            <li key={e.id}>
                              <strong>
                                {e.nivel_origem} → {e.nivel_destino}
                              </strong>{' '}
                              <span className="numerico text-tinta-suave">
                                {formatarDataHora(e.criado_em)}
                              </span>
                              : {e.motivo}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="border-t border-linha px-4 py-3">
                      <h3 className="mb-1 font-bold">Comentários recentes</h3>
                      {p.comentarios.length === 0 ? (
                        <p className="text-sm text-tinta-suave">Sem comentários.</p>
                      ) : (
                        <ul className="space-y-1 text-sm">
                          {p.comentarios.slice(0, 5).map((c) => (
                            <li key={c.id}>
                              <span className="numerico text-tinta-suave">
                                {formatarDataHora(c.criado_em)}
                              </span>{' '}
                              <strong>{c.autor}</strong>: {c.texto ?? '—'}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          </>
        )}
      </Resultado>
    </Pagina>
  );
}
