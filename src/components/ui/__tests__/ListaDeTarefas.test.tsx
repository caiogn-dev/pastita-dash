/**
 * A faixa "Agora" do molde Central de comando: tarefa com contagem e UM botão
 * que leva até lá. Nasceu para o Início (14/12) e serve às outras centrais.
 */
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { ListaDeTarefas, type Tarefa } from '../ListaDeTarefas';

const tarefa = (extra: Partial<Tarefa> = {}): Tarefa => ({
  chave: 'pix',
  titulo: 'PIX pendente',
  contagem: 2,
  detalhe: 'R$ 84,00',
  tom: 'warning',
  acao: { rotulo: 'Ver pedidos', onClick: jest.fn() },
  ...extra,
});

describe('ListaDeTarefas', () => {
  it('cada tarefa mostra quantos, o que é e um botão que diz de qual tarefa é', async () => {
    const abrir = jest.fn();
    render(<ListaDeTarefas rotulo="Para fazer agora" tarefas={[tarefa({ acao: { rotulo: 'Ver pedidos', onClick: abrir } })]} />);

    const lista = screen.getByRole('list', { name: 'Para fazer agora' });
    const [linha] = within(lista).getAllByRole('listitem');
    expect(linha).toHaveTextContent('2');
    expect(linha).toHaveTextContent('PIX pendente');
    expect(linha).toHaveTextContent('R$ 84,00');

    const botoes = within(linha).getAllByRole('button');
    expect(botoes).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Ver pedidos: PIX pendente (2)' }));
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it('o tom pinta o número com token do tema', () => {
    render(<ListaDeTarefas rotulo="Agora" tarefas={[tarefa({ tom: 'danger', contagem: 3 })]} />);
    expect(screen.getByText('3')).toHaveClass('text-danger-token');
  });

  it('tarefa sem número mostra o sinal de atenção no lugar', () => {
    render(<ListaDeTarefas rotulo="Agora" tarefas={[tarefa({ contagem: undefined, titulo: 'Endereço da loja' })]} />);
    expect(screen.getByRole('img', { name: 'Atenção' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver pedidos: Endereço da loja' })).toBeInTheDocument();
  });

  it('sem tarefa, desenha o vazio da tela; sem vazio, nada', () => {
    const { rerender, container } = render(
      <ListaDeTarefas rotulo="Agora" tarefas={[]} vazio={<p>Tudo em dia</p>} />,
    );
    expect(screen.getByText('Tudo em dia')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();

    rerender(<ListaDeTarefas rotulo="Agora" tarefas={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('carregando: esqueleto no formato das linhas, marcado como ocupado, sem botão', () => {
    render(<ListaDeTarefas rotulo="Agora" tarefas={[tarefa()]} carregando linhasDoEsqueleto={4} />);
    const lista = screen.getByRole('list', { name: 'Agora' });
    expect(lista).toHaveAttribute('aria-busy', 'true');
    expect(lista.querySelectorAll('li')).toHaveLength(4);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('usa só tokens do tema', () => {
    const { container } = render(<ListaDeTarefas rotulo="Agora" tarefas={[tarefa()]} />);
    expect(container.innerHTML).not.toMatch(/-(red|gray|zinc|yellow|amber|green)-\d{2,3}|dark:|text-white/);
  });
});
