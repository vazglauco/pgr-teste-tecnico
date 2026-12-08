import { render, screen } from '@testing-library/react';
import { Semaforo } from './Semaforo';

describe('Semaforo', () => {
  it.each([
    ['VERDE', 'Verde', 'semaforo-verde'],
    ['AMARELO', 'Amarelo', 'semaforo-amarelo'],
    ['VERMELHO', 'Vermelho', 'semaforo-vermelho'],
  ])('%s mostra o texto "%s" e a classe %s', (valor, rotulo, classe) => {
    render(<Semaforo valor={valor} />);
    const el = screen.getByText(rotulo).closest('[data-semaforo]');
    expect(el).toHaveAttribute('data-semaforo', valor);
    expect(el).toHaveClass(classe);
  });

  it('não depende só da cor: o texto é sempre exibido', () => {
    render(<Semaforo valor="AMARELO" />);
    expect(screen.getByText('Amarelo')).toBeVisible();
  });

  it('valor desconhecido aparece como veio, sem cor de semáforo', () => {
    render(<Semaforo valor="ROXO" />);
    expect(screen.getByText('ROXO')).toHaveClass('semaforo-desconhecido');
  });
});
