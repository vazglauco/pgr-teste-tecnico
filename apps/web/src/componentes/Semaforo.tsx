import type { Semaforo as CorDoSemaforo } from '@cr-digital/contratos';

interface Aparencia {
  rotulo: string;
  simbolo: string;
  classes: string;
}

/** Cor + forma + texto: o semáforo nunca depende só da cor (acessibilidade). */
const APARENCIA: Record<CorDoSemaforo, Aparencia> = {
  VERDE: { rotulo: 'Verde', simbolo: '●', classes: 'semaforo-verde bg-verde text-white' },
  AMARELO: { rotulo: 'Amarelo', simbolo: '▲', classes: 'semaforo-amarelo bg-amarelo text-tinta' },
  VERMELHO: { rotulo: 'Vermelho', simbolo: '■', classes: 'semaforo-vermelho bg-vermelho text-white' },
};

/**
 * Mostra o semáforo exatamente como a API devolveu (D2): a regra de cor
 * vive no servidor e o front não recalcula nada. Valor desconhecido aparece
 * como texto neutro.
 */
export function Semaforo({ valor }: { valor: string }) {
  const aparencia = APARENCIA[valor as CorDoSemaforo];
  const base =
    'inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-sm font-semibold whitespace-nowrap';
  if (!aparencia) {
    return (
      <span data-semaforo={valor} className={`${base} semaforo-desconhecido bg-linha text-tinta`}>
        {valor}
      </span>
    );
  }
  return (
    <span data-semaforo={valor} className={`${base} ${aparencia.classes}`}>
      <span aria-hidden="true">{aparencia.simbolo}</span>
      {aparencia.rotulo}
    </span>
  );
}
