/**
 * O `?` do painel: abre de qualquer tela, lista o que a tela registrou e
 * não abre com o cursor num campo (ali `?` é o caractere).
 */
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { CentralDeAtalhos, ModalDeAtalhos } from '../ModalDeAtalhos';
import { useAtalho } from '../../../hooks/useAtalho';

const TelaDeClientes: React.FC = () => {
  useAtalho('/', () => {}, { descricao: 'Buscar cliente' });
  useAtalho(['j', 'ArrowDown'], () => {}, { descricao: 'Próximo cliente', grupo: 'Ficha' });
  return <input aria-label="Buscar" />;
};

describe('CentralDeAtalhos', () => {
  it('`?` abre o modal com os atalhos da tela e o Ctrl+K do painel', () => {
    render(<><TelaDeClientes /><CentralDeAtalhos /></>);
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });

    const modal = screen.getByRole('dialog', { name: 'Atalhos' });
    expect(within(modal).getByText('Buscar cliente')).toBeInTheDocument();
    expect(within(modal).getByText('Próximo cliente')).toBeInTheDocument();
    expect(within(modal).getByText('Buscar no painel')).toBeInTheDocument();
    // Duas teclas para a mesma ação: "J ou ↓".
    const linha = within(modal).getByText('Próximo cliente').closest('li') as HTMLElement;
    expect(within(linha).getByText('J')).toBeInTheDocument();
    expect(within(linha).getByText('↓')).toBeInTheDocument();
  });

  it('não abre com o cursor num campo', () => {
    render(<><TelaDeClientes /><CentralDeAtalhos /></>);
    fireEvent.keyDown(screen.getByLabelText('Buscar'), { key: '?', shiftKey: true });
    expect(screen.queryByRole('dialog', { name: 'Atalhos' })).not.toBeInTheDocument();
  });

  it('`?` de novo e Esc fecham', () => {
    render(<CentralDeAtalhos />);
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
    expect(screen.getByRole('dialog', { name: 'Atalhos' })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
    expect(screen.queryByRole('dialog', { name: 'Atalhos' })).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: '?', shiftKey: true });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Atalhos' })).not.toBeInTheDocument();
  });
});

describe('ModalDeAtalhos', () => {
  it('tela sem atalho próprio diz isso em uma linha e mostra os do painel', () => {
    render(<ModalDeAtalhos aberto onFechar={() => {}} fixos={[{ teclas: ['mod+k'], descricao: 'Buscar no painel' }]} />);
    expect(screen.getByText('Nenhum atalho nesta tela')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Painel' })).toBeInTheDocument();
  });
});
