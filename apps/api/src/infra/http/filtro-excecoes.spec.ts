import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { naoEncontrado, requisicaoInvalida } from './erros.js';
import { FiltroExcecoes } from './filtro-excecoes.js';

describe('FiltroExcecoes', () => {
  const filtro = new FiltroExcecoes();
  const requisicao = { url: '/api/nao-existe?x=1', id: 'req-abc' } as unknown as FastifyRequest;

  it('devolve exatamente o corpo de um erro de validação (mesma mensagem do legado)', () => {
    const erro = requisicaoInvalida({
      erro: 'nivel inválido',
      valores_aceitos: ['N1', 'N2', 'N3', 'N4', 'N5'],
    });

    expect(filtro.traduzir(erro, requisicao)).toEqual({
      status: 400,
      corpo: { erro: 'nivel inválido', valores_aceitos: ['N1', 'N2', 'N3', 'N4', 'N5'] },
    });
  });

  it('devolve exatamente o corpo de um "não encontrado" de negócio', () => {
    expect(filtro.traduzir(naoEncontrado({ erro: 'Reunião não encontrada' }), requisicao)).toEqual({
      status: 404,
      corpo: { erro: 'Reunião não encontrada' },
    });
  });

  it('traduz rota inexistente para o formato do legado, sem a query string', () => {
    expect(filtro.traduzir(new NotFoundException('Cannot GET /api/nao-existe'), requisicao)).toEqual({
      status: 404,
      corpo: { erro: 'Rota não encontrada', caminho: '/api/nao-existe' },
    });
  });

  it('mantém outros erros 4xx com a mensagem no campo erro', () => {
    expect(filtro.traduzir(new BadRequestException('JSON inválido'), requisicao)).toEqual({
      status: 400,
      corpo: { erro: 'JSON inválido' },
    });
  });

  it('nunca expõe o detalhe de um erro inesperado; devolve o id da requisição', () => {
    const resultado = filtro.traduzir(new Error('connection to server at "10.0.0.5" failed'), requisicao);

    expect(resultado).toEqual({ status: 500, corpo: { erro: 'Erro interno', id_requisicao: 'req-abc' } });
    expect(JSON.stringify(resultado.corpo)).not.toContain('10.0.0.5');
  });
});
