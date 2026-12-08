import { Controller, Get, Query } from '@nestjs/common';
import type { RespostaEscalonamentos } from '@cr-digital/contratos';
import { validarNivelDeEscalonamento } from '../../dominio/validacao.js';
import { requisicaoInvalida } from '../../infra/http/erros.js';
import { type ParametroDeQuery, textoDeQuery } from '../../infra/http/parametros.js';
import { EscalonamentosConsulta } from './escalonamentos.consulta.js';
import { montarListaDeEscalonamentos } from './montar-lista-de-escalonamentos.js';

@Controller('api/escalonamentos')
export class EscalonamentosController {
  constructor(private readonly escalonamentos: EscalonamentosConsulta) {}

  @Get()
  async listar(
    @Query('nivelOrigem') origemQuery: ParametroDeQuery,
    @Query('nivelDestino') destinoQuery: ParametroDeQuery,
  ): Promise<RespostaEscalonamentos> {
    // O legado valida a origem antes do destino: se os dois estão errados, o erro é o da origem
    const origem = validarNivelDeEscalonamento('nivelOrigem', textoDeQuery(origemQuery));
    if (!origem.ok) throw requisicaoInvalida(origem.erro);
    const destino = validarNivelDeEscalonamento('nivelDestino', textoDeQuery(destinoQuery));
    if (!destino.ok) throw requisicaoInvalida(destino.erro);

    const linhas = await this.escalonamentos.listar({
      nivelOrigem: origem.valor,
      nivelDestino: destino.valor,
    });
    return montarListaDeEscalonamentos(linhas);
  }
}
