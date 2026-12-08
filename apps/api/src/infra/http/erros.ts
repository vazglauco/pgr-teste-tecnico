import { HttpException, HttpStatus } from '@nestjs/common';
import type { RespostaErro } from '@cr-digital/contratos';

/**
 * Erro com o corpo exato que o cliente deve receber.
 * O filtro global devolve o corpo sem alterar nada, o que garante
 * as mesmas mensagens de erro do legado (D1).
 */
export class ErroHttp extends HttpException {
  constructor(status: HttpStatus, corpo: RespostaErro) {
    super(corpo, status);
  }

  get corpo(): RespostaErro {
    return this.getResponse() as RespostaErro;
  }
}

export const requisicaoInvalida = (corpo: RespostaErro) => new ErroHttp(HttpStatus.BAD_REQUEST, corpo);
export const naoEncontrado = (corpo: RespostaErro) => new ErroHttp(HttpStatus.NOT_FOUND, corpo);
