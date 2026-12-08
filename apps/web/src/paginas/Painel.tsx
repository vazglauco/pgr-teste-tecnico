import type { KpiDoSnapshot, Snapshot } from '@cr-digital/contratos';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { useDashboard } from '../api/consultas';
import { BarraDeFiltros, Selecao } from '../componentes/Filtros';
import { Resultado } from '../componentes/Estados';
import { Etiqueta, Pagina, estiloCabecalho, estiloCelula, estiloTabela } from '../componentes/Pagina';
import { Semaforo } from '../componentes/Semaforo';
import { agruparFotosPorDia } from '../lib/agruparFotosPorDia';
import { OPCOES_FOTOS, PLANTAS, lerFotos } from '../lib/filtros';
import { formatarData, formatarRotulo, formatarValor, pluralizar } from '../lib/formato';

const TENDENCIAS: Record<string, { rotulo: string; simbolo: string }> = {
  MELHORA: { rotulo: 'Melhora', simbolo: '▲' },
  QUEDA: { rotulo: 'Queda', simbolo: '▼' },
  ESTAVEL: { rotulo: 'Estável', simbolo: '■' },
};

function Tendencia({ valor }: { valor: string }) {
  const t = TENDENCIAS[valor];
  return (
    <span data-tendencia={valor} className="inline-flex items-center gap-1 font-semibold">
      <span aria-hidden="true">{t?.simbolo ?? ''}</span>
      {t?.rotulo ?? formatarRotulo(valor)}
    </span>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div>
      <dt className="text-sm font-semibold text-tinta-suave">{rotulo}</dt>
      <dd className="numerico text-2xl font-bold">{formatarValor(valor, '%')}</dd>
    </div>
  );
}

const TIPOS_PERIODO: Record<string, string> = {
  DIA: 'Dia',
  MES: 'Mês',
  TRIMESTRE: 'Trimestre',
  SEMANA: 'Semana',
  ANO: 'Ano',
};

function LinhaKpi({ k }: { k: KpiDoSnapshot }) {
  const temOverride = k.override_valor !== null;
  return (
    <tr className={temOverride ? 'bg-destaque' : undefined}>
      <td className={`${estiloCelula} font-semibold`}>{k.nome}</td>
      <td className={`${estiloCelula} numerico text-right text-lg font-bold`}>
        {formatarValor(k.valor_efetivo, k.unidade)}
        {temOverride && (
          <span className="block text-xs font-semibold">
            ajustado (medido {formatarValor(k.real, k.unidade)})
          </span>
        )}
      </td>
      <td className={`${estiloCelula} numerico text-right`}>{formatarValor(k.meta, k.unidade)}</td>
      <td className={estiloCelula}>{TIPOS_PERIODO[k.tipo_periodo] ?? formatarRotulo(k.tipo_periodo)}</td>
      <td className={estiloCelula}>
        <Semaforo valor={k.semaforo} />
      </td>
    </tr>
  );
}

/**
 * Indicadores do dia (D4): a medição mais recente de cada indicador na planta e no dia.
 * Como dependem só da planta e da data, são iguais em todas as fotos do mesmo dia:
 * a API repete a lista em cada foto (contrato do legado), e a tela mostra uma vez por dia.
 */
function IndicadoresDoDia({ kpis }: { kpis: KpiDoSnapshot[] }) {
  return (
    <div className="mb-4 border border-linha bg-chapa">
      <h3 className="border-b border-linha bg-white px-4 py-2 font-bold">
        Indicadores do dia{' '}
        <span className="font-normal text-tinta-suave">(medição mais recente de cada um)</span>
      </h3>
      {kpis.length === 0 ? (
        <p className="border-t border-linha px-4 py-3 text-tinta-suave">Nenhum indicador medido neste dia.</p>
      ) : (
        <div className="overflow-x-auto border-t border-linha">
          <table className={estiloTabela}>
            <thead>
              <tr>
                <th className={estiloCabecalho}>Indicador</th>
                <th className={`${estiloCabecalho} text-right`}>Valor efetivo</th>
                <th className={`${estiloCabecalho} text-right`}>Meta</th>
                <th className={estiloCabecalho}>Período</th>
                <th className={estiloCabecalho}>Semáforo</th>
              </tr>
            </thead>
            <tbody>
              {kpis.map((k) => (
                <LinhaKpi key={k.medicao_id} k={k} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CartaoDeFoto({ foto }: { foto: Snapshot }) {
  return (
    <article className="border border-linha bg-chapa" aria-label={`Foto ${foto.id}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-linha bg-white px-4 py-2">
        <h3 className="numerico font-bold">Foto {foto.id}</h3>
        <div className="flex items-center gap-3">
          {foto.recalculado && <Etiqueta destaque>Recalculada</Etiqueta>}
          <Tendencia valor={foto.tendencia} />
        </div>
      </header>
      <dl className="grid grid-cols-2 gap-3 px-4 py-3 sm:grid-cols-4">
        <Numero rotulo="Delay" valor={foto.delay} />
        <Numero rotulo="Speed Loss" valor={foto.speed_loss} />
        <Numero rotulo="Waste" valor={foto.waste} />
        <Numero rotulo="OEE" valor={foto.oee} />
      </dl>
    </article>
  );
}

export function PainelRedirect() {
  return <Navigate to="/painel/1" replace />;
}

export function Painel() {
  const { plantaId = '1' } = useParams();
  const [params, setParams] = useSearchParams();
  const navegar = useNavigate();
  const fotos = lerFotos(params.get('fotos'));
  const consulta = useDashboard(plantaId, fotos);

  const opcoesFotos = OPCOES_FOTOS.includes(fotos)
    ? OPCOES_FOTOS
    : [...OPCOES_FOTOS, fotos].sort((a, b) => a - b);

  return (
    <Pagina
      titulo={
        consulta.data
          ? `${consulta.data.planta.nome} (${consulta.data.planta.codigo})`
          : `Painel da planta ${plantaId}`
      }
      subtitulo="Fotos do painel agrupadas por dia. Dentro de cada dia, a ordem é a da API: mais recente primeiro."
    >
      <BarraDeFiltros>
        <Selecao
          id="planta"
          rotulo="Planta"
          valor={plantaId}
          opcoes={PLANTAS.map((p) => ({ valor: String(p), rotulo: `Planta ${p}` }))}
          aoMudar={(v) => navegar({ pathname: `/painel/${v}`, search: params.toString() })}
        />
        <Selecao
          id="fotos"
          rotulo="Quantidade de fotos (não é número de dias)"
          valor={String(fotos)}
          opcoes={opcoesFotos.map((n) => ({ valor: String(n), rotulo: pluralizar(n, 'foto', 'fotos') }))}
          aoMudar={(v) => setParams({ fotos: v }, { replace: true })}
        />
      </BarraDeFiltros>

      <Resultado
        consulta={consulta}
        vazio={(d) => d.snapshots.length === 0}
        tituloVazio="Sem fotos para esta planta"
        textoVazio="A planta não tem fotos do painel registradas."
      >
        {(dados) => {
          const dias = agruparFotosPorDia(dados.snapshots);
          return (
            <>
              <p className="mb-3 text-tinta-suave">
                {pluralizar(dados.snapshots.length, 'foto', 'fotos')} em{' '}
                {pluralizar(dias.length, 'dia', 'dias')}. Uma foto por reunião; um mesmo dia pode ter várias.
              </p>
              {dias.map((d) => (
                <section key={d.dia} aria-label={formatarData(d.dia)} className="mb-8">
                  <h2 className="numerico mb-2 border-b-4 border-petroleo pb-1 text-2xl font-bold">
                    {formatarData(d.dia)} — {pluralizar(d.fotos.length, 'foto', 'fotos')}
                  </h2>
                  <IndicadoresDoDia kpis={d.fotos[0]?.kpis ?? []} />
                  <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                    {d.fotos.map((f) => (
                      <CartaoDeFoto key={f.id} foto={f} />
                    ))}
                  </div>
                </section>
              ))}
            </>
          );
        }}
      </Resultado>
    </Pagina>
  );
}
