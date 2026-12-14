/**
 * Trilha do assistente (extraída do Novo pedido): o que cada passo decidiu,
 * o passo atual, e voltar a qualquer passo feito.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { Trilha, type PassoDaTrilha } from '../Trilha';

type Passo = 'cliente' | 'itens' | 'entrega' | 'pagamento';

const PASSOS: PassoDaTrilha<Passo>[] = [
  { id: 'cliente', titulo: 'Cliente', resumo: 'Maria Silva' },
  { id: 'itens', titulo: 'Itens', resumo: '3 itens' },
  { id: 'entrega', titulo: 'Entrega' },
  { id: 'pagamento', titulo: 'Pagamento' },
];

describe('Trilha', () => {
  it('mostra número, título e o que o passo já decidiu; marca o atual', () => {
    render(<Trilha rotulo="Passos do pedido" passos={PASSOS} atual="entrega" onIr={() => {}} />);
    const nav = screen.getByRole('navigation', { name: 'Passos do pedido' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1. Cliente: Maria Silva (feito)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^3\. Entrega/ })).toHaveAttribute('aria-current', 'step');
    // Passo sem decisão ainda: travessão, não buraco.
    expect(screen.getAllByText('—').length).toBe(2);
  });

  it('clicar num passo feito volta a ele; passo à frente não abre', () => {
    const onIr = jest.fn();
    render(<Trilha passos={PASSOS} atual="itens" onIr={onIr} />);
    fireEvent.click(screen.getByRole('button', { name: /^1\. Cliente/ }));
    expect(onIr).toHaveBeenCalledWith('cliente');
    const frente = screen.getByRole('button', { name: /^4\. Pagamento/ });
    expect(frente).toBeDisabled();
    fireEvent.click(frente);
    expect(onIr).toHaveBeenCalledTimes(1);
  });

  it('passo marcado como feito à frente do atual também abre', () => {
    const onIr = jest.fn();
    const passos = PASSOS.map((p) => (p.id === 'pagamento' ? { ...p, feito: true } : p));
    render(<Trilha passos={passos} atual="cliente" onIr={onIr} />);
    fireEvent.click(screen.getByRole('button', { name: /^4\. Pagamento/ }));
    expect(onIr).toHaveBeenCalledWith('pagamento');
  });

  it('`livre` deixa pular para qualquer passo (Novo pedido)', () => {
    const onIr = jest.fn();
    render(<Trilha passos={PASSOS} atual="cliente" onIr={onIr} navegacao="livre" />);
    fireEvent.click(screen.getByRole('button', { name: /^3\. Entrega/ }));
    expect(onIr).toHaveBeenCalledWith('entrega');
  });

  it('passo anterior com pendência não ganha ✓ e diz que falta algo', () => {
    const passos = PASSOS.map((p) => (p.id === 'cliente' ? { ...p, pendente: true } : p));
    render(<Trilha passos={passos} atual="itens" onIr={() => {}} />);
    const botao = screen.getByRole('button', { name: '1. Cliente: Maria Silva (falta algo)' });
    expect(botao).toBeEnabled();
  });

  it('sem passos, nada', () => {
    const { container } = render(<Trilha passos={[]} atual="x" onIr={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
