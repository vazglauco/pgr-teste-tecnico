import type { Semaforo } from '@cr-digital/contratos';

/**
 * Semáforo único do resumo e do painel (D2).
 *
 * O legado decidia a direção pelo nome "OEE" e errava no resumo
 * (GerenciadorCrDigital.cs:691; a regra certa está em MotorIndicadoresLegado.cs:454).
 * Aqui a direção sai dos limites cadastrados: verde acima do amarelo significa
 * "maior é melhor"; caso contrário, "menor é melhor". Para os 4 indicadores atuais
 * o resultado é idêntico ao do painel.
 */
export function calcularSemaforo(valor: number, limiteVerde: number, limiteAmarelo: number): Semaforo {
  if (limiteVerde > limiteAmarelo) {
    if (valor >= limiteVerde) return 'VERDE';
    if (valor >= limiteAmarelo) return 'AMARELO';
    return 'VERMELHO';
  }
  if (valor <= limiteVerde) return 'VERDE';
  if (valor <= limiteAmarelo) return 'AMARELO';
  return 'VERMELHO';
}
