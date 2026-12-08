import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Route, Routes } from 'react-router';
import { Layout } from './componentes/Layout';
import { Vazio } from './componentes/Estados';
import { Escalonamentos } from './paginas/Escalonamentos';
import { Painel, PainelRedirect } from './paginas/Painel';
import { Piaps } from './paginas/Piaps';
import { Reunioes } from './paginas/Reunioes';
import { ResumoReuniao } from './paginas/ResumoReuniao';

export function criarQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  });
}

export function Rotas() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Reunioes />} />
        <Route path="reunioes/:id" element={<ResumoReuniao />} />
        <Route path="painel" element={<PainelRedirect />} />
        <Route path="painel/:plantaId" element={<Painel />} />
        <Route path="piaps" element={<Piaps />} />
        <Route path="escalonamentos" element={<Escalonamentos />} />
        <Route
          path="*"
          element={
            <Vazio titulo="Página não encontrada">
              <Link to="/" className="text-petroleo underline">
                Voltar para as reuniões
              </Link>
            </Vazio>
          }
        />
      </Route>
    </Routes>
  );
}

export function App({ queryClient }: { queryClient?: QueryClient }) {
  const [padrao] = useState(criarQueryClient);
  return (
    <QueryClientProvider client={queryClient ?? padrao}>
      <Rotas />
    </QueryClientProvider>
  );
}
