import { Injectable } from '@nestjs/common';

/**
 * Contadores do processo expostos no /health, como no legado:
 * consultas feitas desde a subida e o instante da última requisição.
 * É o único estado em memória da aplicação, e é de propósito.
 */
@Injectable()
export class EstatisticasService {
  private consultas = 0;
  private ultimaRequisicao: Date | null = null;

  registrarConsulta(): void {
    this.consultas += 1;
  }

  registrarRequisicao(): void {
    this.ultimaRequisicao = new Date();
  }

  get consultasAcumuladas(): number {
    return this.consultas;
  }

  get ultimaRequisicaoEm(): string | null {
    return this.ultimaRequisicao?.toISOString() ?? null;
  }
}
