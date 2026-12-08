import type { IndicadorDaReuniao, RespostaResumoReuniao } from '@cr-digital/contratos';
import { Link, useParams } from 'react-router';
import { ErroDaApi } from '../api/cliente';
import { useResumoReuniao } from '../api/consultas';
import { Carregando, ErroConsulta, Vazio } from '../componentes/Estados';
import { Etiqueta, Pagina, Secao, estiloCabecalho, estiloCelula, estiloTabela } from '../componentes/Pagina';
import { Semaforo } from '../componentes/Semaforo';
import {
  formatarData,
  formatarDataHora,
  formatarHora,
  formatarMinutosSegundos,
  formatarRotulo,
  formatarValor,
  pluralizar,
} from '../lib/formato';

function Indicador({ i }: { i: IndicadorDaReuniao }) {
  const temOverride = i.override_valor !== null;
  return (
    <tr className={temOverride ? 'bg-destaque' : undefined}>
      <td className={`${estiloCelula} font-semibold`}>{i.nome}</td>
      <td className={`${estiloCelula} numerico text-right text-xl font-bold`}>
        {formatarValor(i.valor_efetivo, i.unidade)}
      </td>
      <td className={`${estiloCelula} numerico text-right`}>{formatarValor(i.real, i.unidade)}</td>
      <td className={`${estiloCelula} numerico text-right`}>{formatarValor(i.acumulado, i.unidade)}</td>
      <td className={estiloCelula}>
        {temOverride ? (
          <Etiqueta destaque>Valor ajustado: {formatarValor(i.override_valor, i.unidade)}</Etiqueta>
        ) : (
          <span className="text-tinta-suave">Valor medido</span>
        )}
      </td>
      <td className={estiloCelula}>{formatarRotulo(i.origem)}</td>
      <td className={estiloCelula}>
        <Semaforo valor={i.semaforo} />
      </td>
    </tr>
  );
}

function Conteudo({ dados }: { dados: RespostaResumoReuniao }) {
  const { reuniao } = dados;
  const nomePlanta = reuniao.planta?.nome ?? `Planta ${reuniao.planta_id}`;
  return (
    <>
      <div className="mb-6 border border-linha bg-chapa p-4">
        <p className="text-sm text-tinta-suave">
          <Link to="/" className="text-petroleo underline">
            Reuniões
          </Link>{' '}
          / Reunião {reuniao.id}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          {nomePlanta}
          {reuniao.planta?.codigo ? ` (${reuniao.planta.codigo})` : ''} — {reuniao.nivel}
        </h1>
        <p className="numerico mt-1 text-lg">
          {formatarData(reuniao.data_reuniao)}, {reuniao.dia_semana}, {formatarHora(reuniao.inicio)} às{' '}
          {formatarHora(reuniao.fim)} · <Etiqueta>{formatarRotulo(reuniao.status)}</Etiqueta>
        </p>
        <p className="mt-3 max-w-4xl">{reuniao.resumo_texto}</p>
      </div>

      <Secao
        titulo="Participantes"
        detalhe={`${dados.participantes.filter((p) => p.presente).length} de ${dados.participantes.length} presentes`}
      >
        {dados.participantes.length === 0 ? (
          <p className="text-tinta-suave">Nenhum participante registrado.</p>
        ) : (
          <table className={estiloTabela}>
            <thead>
              <tr>
                <th className={estiloCabecalho}>Nome</th>
                <th className={estiloCabecalho}>Cargo</th>
                <th className={estiloCabecalho}>Papel</th>
                <th className={estiloCabecalho}>Presença</th>
              </tr>
            </thead>
            <tbody>
              {dados.participantes.map((p) => (
                <tr key={p.pessoa_id}>
                  <td className={estiloCelula}>{p.nome}</td>
                  <td className={estiloCelula}>{p.cargo ?? '—'}</td>
                  <td className={estiloCelula}>{p.papel}</td>
                  <td className={estiloCelula}>
                    {p.presente ? (
                      <span className="font-semibold">Presente</span>
                    ) : (
                      <Etiqueta destaque>Ausente</Etiqueta>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Secao>

      <Secao
        titulo="Pilares"
        detalhe={`Total ${formatarMinutosSegundos(dados.tempo_total_pilares_segundos)}`}
      >
        {dados.pilares.length === 0 ? (
          <p className="text-tinta-suave">Nenhum pilar cronometrado.</p>
        ) : (
          <table className={estiloTabela}>
            <thead>
              <tr>
                <th className={estiloCabecalho}>Ordem</th>
                <th className={estiloCabecalho}>Pilar</th>
                <th className={`${estiloCabecalho} text-right`}>Tempo (mm:ss)</th>
                <th className={estiloCabecalho}>Observação</th>
              </tr>
            </thead>
            <tbody>
              {[...dados.pilares]
                .sort((a, b) => a.ordem - b.ordem)
                .map((p) => (
                  <tr key={p.pilar_id}>
                    <td className={`${estiloCelula} numerico`}>{p.ordem}</td>
                    <td className={`${estiloCelula} font-semibold`}>{p.descricao}</td>
                    <td className={`${estiloCelula} numerico text-right`}>
                      {formatarMinutosSegundos(p.timer_segundos)}
                    </td>
                    <td className={estiloCelula}>{p.observacao}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </Secao>

      <Secao titulo="Indicadores">
        {dados.indicadores.length === 0 ? (
          <p className="text-tinta-suave">Nenhum indicador medido nesta reunião.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={estiloTabela}>
              <thead>
                <tr>
                  <th className={estiloCabecalho}>Indicador</th>
                  <th className={`${estiloCabecalho} text-right`}>Valor efetivo</th>
                  <th className={`${estiloCabecalho} text-right`}>Realizado</th>
                  <th className={`${estiloCabecalho} text-right`}>Acumulado</th>
                  <th className={estiloCabecalho}>Ajuste</th>
                  <th className={estiloCabecalho}>Origem</th>
                  <th className={estiloCabecalho}>Semáforo</th>
                </tr>
              </thead>
              <tbody>
                {dados.indicadores.map((i) => (
                  <Indicador key={i.id} i={i} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>

      <Secao titulo="Planos de ação" detalhe={pluralizar(dados.planos_acao.length, 'plano', 'planos')}>
        {dados.planos_acao.length === 0 ? (
          <p className="text-tinta-suave">Nenhum plano de ação nesta reunião.</p>
        ) : (
          <ul className="space-y-3">
            {dados.planos_acao.map((p) => (
              <li key={p.id} className="border border-linha bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{p.descricao}</p>
                  <Semaforo valor={p.semaforo} />
                </div>
                <p className="numerico mt-1 text-sm text-tinta-suave">
                  Dono: {p.dono?.nome ?? 'sem dono'}
                  {p.dono?.cargo ? ` (${p.dono.cargo})` : ''} · Prazo {formatarData(p.prazo)} ·{' '}
                  {formatarRotulo(p.status)}
                  {/* A marca "concluído" só aparece quando diverge do status (ex.: status EM_ANDAMENTO marcado como concluído) */}
                  {p.concluido && p.status?.toUpperCase() !== 'CONCLUIDO' ? ' · marcado como concluído' : ''}
                </p>
                {p.comentarios.length > 0 && (
                  <ul className="mt-2 space-y-1 border-l-4 border-linha pl-3 text-sm">
                    {p.comentarios.map((c, idx) => (
                      <li key={idx}>
                        <span className="numerico text-tinta-suave">{formatarDataHora(c.criado_em)}</span>{' '}
                        {c.texto}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="PIAPs" detalhe={pluralizar(dados.piaps.length, 'PIAP', 'PIAPs')}>
        {dados.piaps.length === 0 ? (
          <p className="text-tinta-suave">Nenhum PIAP aberto nesta reunião.</p>
        ) : (
          <ul className="space-y-3">
            {dados.piaps.map((p) => (
              <li key={p.id} className="border border-linha bg-white p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{p.problema ?? 'Sem descrição do problema'}</p>
                  {p.top3 && <Etiqueta destaque>Top 3</Etiqueta>}
                  <Etiqueta>{formatarRotulo(p.status)}</Etiqueta>
                </div>
                <p className="mt-1 text-sm">
                  <strong>Impacto:</strong> {p.impacto ?? '—'}
                </p>
                <p className="text-sm">
                  <strong>Ação imediata:</strong> {p.acao_imediata ?? '—'}
                </p>
                {p.escalonamentos.length > 0 && (
                  <ul className="mt-2 space-y-1 border-l-4 border-petroleo pl-3 text-sm">
                    {p.escalonamentos.map((e) => (
                      <li key={e.id}>
                        <strong>
                          {e.nivel_origem} → {e.nivel_destino}
                        </strong>
                        : {e.motivo}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Comentários" detalhe={pluralizar(dados.comentarios.length, 'comentário', 'comentários')}>
        {dados.comentarios.length === 0 ? (
          <p className="text-tinta-suave">Nenhum comentário.</p>
        ) : (
          <ul className="space-y-2">
            {dados.comentarios.map((c) => (
              <li key={c.id}>
                <span className="numerico text-sm text-tinta-suave">{formatarDataHora(c.criado_em)}</span>{' '}
                <strong>{c.autor}</strong>: {c.texto ?? '—'}
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </>
  );
}

export function ResumoReuniao() {
  const { id = '' } = useParams();
  const consulta = useResumoReuniao(id);

  if (consulta.isPending) return <Carregando texto="Carregando o resumo da reunião…" />;
  if (consulta.isError) {
    const erro = consulta.error;
    if (erro instanceof ErroDaApi && erro.status === 404) {
      return (
        <Pagina titulo="Resumo da reunião">
          <Vazio titulo="Reunião não encontrada">
            Não existe reunião com o código {id}.{' '}
            <Link to="/" className="text-petroleo underline">
              Voltar para a lista de reuniões
            </Link>
          </Vazio>
        </Pagina>
      );
    }
    return <ErroConsulta erro={erro} aoTentarNovamente={() => void consulta.refetch()} />;
  }
  return <Conteudo dados={consulta.data} />;
}
