import { Controller, Get, Query } from '@nestjs/common';
import type { RespostaPiaps } from '@cr-digital/contratos';
import { interpretarTop3, validarStatusDePiap } from '../../dominio/validacao.js';
import { requisicaoInvalida } from '../../infra/http/erros.js';
import { type ParametroDeQuery, textoDeQuery } from '../../infra/http/parametros.js';
import { montarListaDePiaps } from './montar-lista-de-piaps.js';
import { PiapsConsulta } from './piaps.consulta.js';

@Controller('api/piaps')
export class PiapsController {
  constructor(private readonly piaps: PiapsConsulta) {}

  @Get()
  async listar(
    @Query('status') statusQuery: ParametroDeQuery,
    @Query('top3') top3Query: ParametroDeQuery,
  ): Promise<RespostaPiaps> {
    const status = validarStatusDePiap(textoDeQuery(statusQuery));
    if (!status.ok) throw requisicaoInvalida(status.erro);

    const linhas = await this.piaps.listar({
      status: status.valor,
      top3: interpretarTop3(textoDeQuery(top3Query)),
    });
    return montarListaDePiaps(linhas);
  }
}
