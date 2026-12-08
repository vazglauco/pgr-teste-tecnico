import { Controller, Get, HttpStatus, Inject, Logger, Res } from '@nestjs/common';
import type { SaudeErro, SaudeOk } from '@cr-digital/contratos';
import type { FastifyReply } from 'fastify';
import { sql } from 'kysely';
import { BANCO, type Banco } from '../../infra/banco/banco.module.js';
import { EstatisticasService } from '../../infra/contexto/estatisticas.service.js';

export const NOME_SERVICO = 'cr-digital-api';

@Controller()
export class SaudeController {
  private readonly logger = new Logger(SaudeController.name);

  constructor(
    @Inject(BANCO) private readonly banco: Banco,
    private readonly estatisticas: EstatisticasService,
  ) {}

  /**
   * Verificação para sondas de monitoramento.
   * Banco fora responde 503 (serviço indisponível); o legado respondia 500 (D13).
   */
  @Get('health')
  async verificar(@Res({ passthrough: true }) resposta: FastifyReply): Promise<SaudeOk | SaudeErro> {
    try {
      await sql`select 1`.execute(this.banco);
      return {
        status: 'ok',
        servico: NOME_SERVICO,
        banco: 'postgres',
        ultimaRequisicaoEm: this.estatisticas.ultimaRequisicaoEm,
        consultasAcumuladas: this.estatisticas.consultasAcumuladas,
      };
    } catch (erro) {
      this.logger.warn(
        `Banco indisponível no health: ${erro instanceof Error ? erro.message : String(erro)}`,
      );
      void resposta.status(HttpStatus.SERVICE_UNAVAILABLE);
      return {
        status: 'erro',
        servico: NOME_SERVICO,
        banco: 'offline',
        detalhe: 'Banco de dados indisponível',
      };
    }
  }
}
