import { Controller, Get, Param, Query } from '@nestjs/common';
import type { RespostaDashboard } from '@cr-digital/contratos';
import { interpretarDias, validarIdDePlanta } from '../../dominio/validacao.js';
import { naoEncontrado, requisicaoInvalida } from '../../infra/http/erros.js';
import { type ParametroDeQuery, textoDeQuery } from '../../infra/http/parametros.js';
import { DashboardConsulta } from './dashboard.consulta.js';
import { montarDashboard } from './montar-dashboard.js';

@Controller('api/dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardConsulta) {}

  /** `dias` é a quantidade de fotos (1 a 30; fora disso, 10), não de dias (D6). */
  @Get(':plantaId')
  async consultar(
    @Param('plantaId') plantaIdTexto: string,
    @Query('dias') diasQuery: ParametroDeQuery,
  ): Promise<RespostaDashboard> {
    const id = validarIdDePlanta(plantaIdTexto);
    if (!id.ok) throw requisicaoInvalida(id.erro);
    // Id acima de `integer` não existe na base: 404 sem consultar o banco (D14)
    if (id.valor.tipo === 'inexistente') throw naoEncontrado({ erro: 'Planta não encontrada' });

    const planta = await this.dashboard.buscarPlanta(id.valor.id);
    if (!planta) throw naoEncontrado({ erro: 'Planta não encontrada' });

    const snapshots = await this.dashboard.buscarSnapshots(
      planta.id,
      interpretarDias(textoDeQuery(diasQuery)),
    );
    return montarDashboard(planta, snapshots);
  }
}
