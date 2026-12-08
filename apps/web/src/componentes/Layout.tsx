import { NavLink, Outlet } from 'react-router';
import { useSaude } from '../api/consultas';

const SECOES = [
  { para: '/', rotulo: 'Reuniões', fim: true },
  { para: '/painel', rotulo: 'Painel da planta', fim: false },
  { para: '/piaps', rotulo: 'PIAPs', fim: false },
  { para: '/escalonamentos', rotulo: 'Escalonamentos', fim: false },
];

function IndicadorDeSaude() {
  const saude = useSaude();
  const noAr = saude.data?.status === 'ok';
  const texto = saude.isPending ? 'Verificando API…' : noAr ? 'API no ar' : 'API fora do ar';
  const cor = saude.isPending ? 'bg-linha' : noAr ? 'bg-verde' : 'bg-vermelho';
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-petroleo-claro">
      <span aria-hidden="true" className={`inline-block size-2.5 rounded-full ${cor}`} />
      {texto}
    </p>
  );
}

const estiloLink = ({ isActive }: { isActive: boolean }) =>
  `block border-l-4 px-4 py-2.5 text-lg font-semibold ${
    isActive
      ? 'border-amarelo bg-petroleo-escuro text-white'
      : 'border-transparent text-petroleo-claro hover:bg-petroleo-escuro/60'
  }`;

export function Layout() {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="flex flex-col bg-petroleo lg:sticky lg:top-0 lg:h-screen">
        <div className="px-4 py-4 text-white">
          <p className="text-2xl font-bold tracking-tight">CR Digital</p>
          <p className="text-sm text-petroleo-claro">Controle de rituais de gestão</p>
        </div>
        <nav aria-label="Seções" className="flex flex-wrap lg:flex-col">
          {SECOES.map((s) => (
            <NavLink key={s.para} to={s.para} end={s.fim} className={estiloLink}>
              {s.rotulo}
            </NavLink>
          ))}
        </nav>
        <div className="px-4 py-3 lg:mt-auto">
          <IndicadorDeSaude />
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
