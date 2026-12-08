import { Link } from 'react-router';
import { useEscalonamentos } from '../api/consultas';
import { BarraDeFiltros, Selecao, useFiltrosNaUrl } from '../componentes/Filtros';
import { Resultado } from '../componentes/Estados';
import { Etiqueta, Pagina } from '../componentes/Pagina';
import { formatarDataHora, formatarRotulo, pluralizar } from '../lib/formato';
import { NIVEIS } from '../lib/filtros';

const OPCOES_NIVEL = NIVEIS.map((n) => ({ valor: n, rotulo: n }));

export function Escalonamentos() {
  const { params, definir, limpar } = useFiltrosNaUrl();
  const nivelOrigem = params.get('nivelOrigem') ?? '';
  const nivelDestino = params.get('nivelDestino') ?? '';
  const consulta = useEscalonamentos({ nivelOrigem, nivelDestino });

  return (
    <Pagina
      titulo="Escalonamentos"
      subtitulo="Trilha de subida dos PIAPs entre os níveis N1 a N5, com o motivo de cada escalonamento."
    >
      <BarraDeFiltros aoLimpar={nivelOrigem || nivelDestino ? limpar : undefined}>
        <Selecao
          id="origem"
          rotulo="Nível de origem"
          valor={nivelOrigem}
          textoTodos="Qualquer origem"
          opcoes={OPCOES_NIVEL}
          aoMudar={(v) => definir('nivelOrigem', v)}
        />
        <Selecao
          id="destino"
          rotulo="Nível de destino"
          valor={nivelDestino}
          textoTodos="Qualquer destino"
          opcoes={OPCOES_NIVEL}
          aoMudar={(v) => definir('nivelDestino', v)}
        />
      </BarraDeFiltros>

      <Resultado
        consulta={consulta}
        vazio={(d) => d.itens.length === 0}
        tituloVazio="Nenhum escalonamento encontrado"
        textoVazio="Nenhum escalonamento atende aos filtros escolhidos. Limpe os filtros ou escolha outros níveis."
      >
        {(dados) => (
          <>
            <p className="mb-2 text-sm text-tinta-suave">
              {pluralizar(dados.itens.length, 'escalonamento', 'escalonamentos')}. A API devolve no máximo 15
              por consulta, sem paginação.
            </p>
            <ul className="space-y-3">
              {dados.itens.map((e) => (
                <li key={e.id} className="border border-linha bg-chapa p-4">
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <p className="numerico text-2xl font-bold">
                      {e.nivel_origem} → {e.nivel_destino}
                    </p>
                    <p className="numerico text-tinta-suave">{formatarDataHora(e.criado_em)}</p>
                    <p className="numerico text-sm text-tinta-suave">Escalonamento {e.id}</p>
                  </div>
                  <p className="mt-1">{e.motivo}</p>
                  {e.escalonamento_anterior && (
                    <p className="mt-1 text-sm">
                      <strong>Escalonamento anterior:</strong> {e.escalonamento_anterior.nivel_origem ?? '—'}{' '}
                      → {e.escalonamento_anterior.nivel_destino ?? '—'} (código {e.escalonamento_anterior.id})
                    </p>
                  )}
                  <p className="mt-2 border-t border-linha pt-2 text-sm">
                    <strong>PIAP {e.piap_id}</strong>
                    {e.piap_resumo ? (
                      <>
                        : {e.piap_resumo.problema ?? 'sem descrição'}{' '}
                        <Etiqueta>{formatarRotulo(e.piap_resumo.status)}</Etiqueta> · Planta{' '}
                        {e.piap_resumo.planta_id}
                      </>
                    ) : (
                      ': resumo indisponível'
                    )}{' '}
                    ·{' '}
                    <Link to="/piaps" className="text-petroleo underline">
                      Ver PIAPs
                    </Link>
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Resultado>
    </Pagina>
  );
}
