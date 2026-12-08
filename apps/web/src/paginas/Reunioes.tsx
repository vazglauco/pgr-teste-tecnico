import { Link, useNavigate } from 'react-router';
import { useReunioes } from '../api/consultas';
import { BarraDeFiltros, Selecao, useFiltrosNaUrl } from '../componentes/Filtros';
import { Etiqueta, Pagina, estiloCabecalho, estiloCelula, estiloTabela } from '../componentes/Pagina';
import { Resultado } from '../componentes/Estados';
import { formatarData, formatarHora, formatarRotulo } from '../lib/formato';
import { NIVEIS, PLANTAS, TURNOS } from '../lib/filtros';

export function Reunioes() {
  const { params, definir, limpar } = useFiltrosNaUrl();
  const plantaId = params.get('plantaId') ?? '';
  const nivel = params.get('nivel') ?? '';
  const turno = params.get('turno') ?? '';
  const consulta = useReunioes({ plantaId, nivel, turno });
  const navegar = useNavigate();

  return (
    <Pagina
      titulo="Reuniões"
      subtitulo="Rituais de gestão por planta, nível e turno. Selecione uma reunião para ver o resumo."
    >
      <BarraDeFiltros aoLimpar={plantaId || nivel || turno ? limpar : undefined}>
        <Selecao
          id="planta"
          rotulo="Planta"
          valor={plantaId}
          textoTodos="Todas as plantas"
          opcoes={PLANTAS.map((p) => ({ valor: String(p), rotulo: `Planta ${p}` }))}
          aoMudar={(v) => definir('plantaId', v)}
        />
        <Selecao
          id="nivel"
          rotulo="Nível"
          valor={nivel}
          textoTodos="Todos os níveis"
          opcoes={NIVEIS.map((n) => ({ valor: n, rotulo: n }))}
          aoMudar={(v) => definir('nivel', v)}
        />
        <Selecao
          id="turno"
          rotulo="Turno"
          valor={turno}
          textoTodos="Todos os turnos"
          opcoes={TURNOS.map((t) => ({ valor: t.valor, rotulo: t.rotulo }))}
          aoMudar={(v) => definir('turno', v)}
        />
      </BarraDeFiltros>

      <Resultado
        consulta={consulta}
        vazio={(d) => d.itens.length === 0}
        tituloVazio="Nenhuma reunião encontrada"
        textoVazio="Nenhuma reunião atende aos filtros escolhidos. Limpe os filtros ou escolha outra combinação."
      >
        {(dados) => (
          <>
            <p className="mb-2 text-sm text-tinta-suave">
              A API devolve no máximo 12 reuniões por consulta, sem paginação. Use os filtros para chegar à
              reunião que procura.
            </p>
            <div className="overflow-x-auto border border-linha bg-chapa">
              <table className={estiloTabela}>
                <thead>
                  <tr>
                    <th className={estiloCabecalho}>Data</th>
                    <th className={estiloCabecalho}>Dia da semana</th>
                    <th className={estiloCabecalho}>Planta</th>
                    <th className={estiloCabecalho}>Nível</th>
                    <th className={estiloCabecalho}>Horário</th>
                    <th className={estiloCabecalho}>Status</th>
                    <th className={`${estiloCabecalho} text-right`}>Presentes</th>
                    <th className={`${estiloCabecalho} text-right`}>PIAPs</th>
                    <th className={`${estiloCabecalho} text-right`}>Planos abertos</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.itens.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => navegar(`/reunioes/${r.id}`)}
                      className="cursor-pointer hover:bg-petroleo-claro"
                    >
                      <td className={`${estiloCelula} font-semibold`}>
                        <Link to={`/reunioes/${r.id}`} className="text-petroleo underline">
                          {formatarData(r.data_reuniao)}
                        </Link>
                      </td>
                      <td className={estiloCelula}>{r.dia_semana}</td>
                      <td className={estiloCelula}>{r.planta_nome ?? `Planta ${r.planta_id}`}</td>
                      <td className={estiloCelula}>
                        <Etiqueta>{r.nivel}</Etiqueta>
                      </td>
                      <td className={`${estiloCelula} numerico`}>
                        {formatarHora(r.inicio)} às {formatarHora(r.fim)}
                      </td>
                      <td className={estiloCelula}>{formatarRotulo(r.status)}</td>
                      <td className={`${estiloCelula} numerico text-right`}>
                        {r.total_presentes}/{r.total_participantes}
                      </td>
                      <td className={`${estiloCelula} numerico text-right`}>{r.total_piaps}</td>
                      <td className={`${estiloCelula} numerico text-right`}>
                        {r.total_planos_abertos > 0 ? (
                          <Etiqueta destaque>{r.total_planos_abertos}</Etiqueta>
                        ) : (
                          0
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Resultado>
    </Pagina>
  );
}
