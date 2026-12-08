import { Controller, Get, Param, Query } from '@nestjs/common';
import type { RespostaResumoReuniao, RespostaReunioes } from '@cr-digital/contratos';
import { interpretarTurno } from '../../dominio/turno.js';
import {
  validarIdDeReuniao,
  validarNivelDeReuniao,
  validarPlantaIdDeReunioes,
} from '../../dominio/validacao.js';
import { naoEncontrado, requisicaoInvalida } from '../../infra/http/erros.js';
import { type ParametroDeQuery, textoDeQuery } from '../../infra/http/parametros.js';
import { montarListaDeReunioes } from './montar-lista-de-reunioes.js';
import { montarResumoDaReuniao } from './montar-resumo-da-reuniao.js';
import { ReunioesConsulta } from './reunioes.consulta.js';
import { ResumoConsulta } from './resumo.consulta.js';

@Controller('api/reunioes')
export class ReunioesController {
  constructor(
    private readonly reunioes: ReunioesConsulta,
    private readonly resumo: ResumoConsulta,
  ) {}

  @Get()
  async listar(
    @Query('plantaId') plantaIdQuery: ParametroDeQuery,
    @Query('nivel') nivelQuery: ParametroDeQuery,
    @Query('turno') turnoQuery: ParametroDeQuery,
  ): Promise<RespostaReunioes> {
    const planta = validarPlantaIdDeReunioes(textoDeQuery(plantaIdQuery));
    if (!planta.ok) throw requisicaoInvalida(planta.erro);
    const nivel = validarNivelDeReuniao(textoDeQuery(nivelQuery));
    if (!nivel.ok) throw requisicaoInvalida(nivel.erro);
    const turno = interpretarTurno(textoDeQuery(turnoQuery));

    // Id maior que `integer` não existe na base: lista vazia, sem consultar o banco (D14)
    const idDaPlanta = planta.valor;
    if (idDaPlanta?.tipo === 'inexistente') return montarListaDeReunioes([]);

    const linhas = await this.reunioes.listar({
      plantaId: idDaPlanta?.id ?? null,
      nivel: nivel.valor,
      turno,
    });
    return montarListaDeReunioes(linhas);
  }

  @Get(':id/resumo')
  async resumir(@Param('id') idTexto: string): Promise<RespostaResumoReuniao> {
    const id = validarIdDeReuniao(idTexto);
    if (!id.ok) throw requisicaoInvalida(id.erro);
    if (id.valor.tipo === 'inexistente') throw naoEncontrado({ erro: 'Reunião não encontrada' });

    const linha = await this.resumo.buscar(id.valor.id);
    if (!linha) throw naoEncontrado({ erro: 'Reunião não encontrada' });
    return montarResumoDaReuniao(linha);
  }
}
