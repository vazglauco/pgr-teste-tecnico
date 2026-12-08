import { Injectable, NestMiddleware } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { executarNoContexto } from './contexto-requisicao.js';
import { EstatisticasService } from './estatisticas.service.js';

/** Abre o contexto da requisição (início e contador de consultas) para tudo o que vier depois. */
@Injectable()
export class ContextoRequisicaoMiddleware implements NestMiddleware {
  constructor(private readonly estatisticas: EstatisticasService) {}

  use(_req: IncomingMessage, _res: ServerResponse, next: () => void): void {
    this.estatisticas.registrarRequisicao();
    executarNoContexto(next);
  }
}
