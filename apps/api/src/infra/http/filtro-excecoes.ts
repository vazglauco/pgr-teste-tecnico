import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { RespostaErro } from '@cr-digital/contratos';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ErroHttp } from './erros.js';

/**
 * Converte qualquer exceção na resposta de erro do contrato (D13):
 *
 * - ErroHttp: devolve o corpo exatamente como foi montado (400/404 do legado);
 * - rota inexistente: 404 {erro: "Rota não encontrada", caminho};
 * - qualquer outra coisa: 500 {erro: "Erro interno", id_requisicao}.
 *   O detalhe técnico vai só para o log, nunca para o cliente.
 */
@Catch()
export class FiltroExcecoes implements ExceptionFilter {
  private readonly logger = new Logger(FiltroExcecoes.name);

  catch(excecao: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const requisicao = http.getRequest<FastifyRequest>();
    const resposta = http.getResponse<FastifyReply>();
    const { status, corpo } = this.traduzir(excecao, requisicao);

    if (status >= 500) {
      this.logger.error(
        { err: excecao, id_requisicao: corpo.id_requisicao, rota: requisicao.url },
        'Erro inesperado ao processar a requisição',
      );
    }

    void resposta.status(status).send(corpo);
  }

  traduzir(excecao: unknown, requisicao: FastifyRequest): { status: number; corpo: RespostaErro } {
    if (excecao instanceof ErroHttp) {
      return { status: excecao.getStatus(), corpo: excecao.corpo };
    }

    if (excecao instanceof HttpException && excecao.getStatus() === HttpStatus.NOT_FOUND) {
      return {
        status: HttpStatus.NOT_FOUND,
        corpo: { erro: 'Rota não encontrada', caminho: caminhoSemConsulta(requisicao.url) },
      };
    }

    if (excecao instanceof HttpException && excecao.getStatus() < 500) {
      return { status: excecao.getStatus(), corpo: { erro: excecao.message } };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      // Mesmo id do log e do cabeçalho x-request-id
      corpo: { erro: 'Erro interno', id_requisicao: String(requisicao.id) },
    };
  }
}

function caminhoSemConsulta(url: string): string {
  const fim = url.indexOf('?');
  return fim === -1 ? url : url.slice(0, fim);
}
