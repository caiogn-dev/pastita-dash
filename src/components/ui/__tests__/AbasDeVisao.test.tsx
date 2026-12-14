/**
 * AbasDeVisao — as abas de uma tabela indexada (molde M3), cada uma com a
 * contagem do seu grupo.
 *
 * A contagem é a promessa da aba: "Parando 4" diz o que vai aparecer antes do
 * clique. Por isso zero aparece (ninguém parando é informação) e número
 * desconhecido NÃO aparece — "0" enquanto carrega leria como "ninguém".
 */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { AbasDeVisao } from '../AbasDeVisao';

const ABAS = [
  { id: 'todos', rotulo: 'Todos', contagem: 12 },
  { id: 'parando', rotulo: 'Parando', contagem: 4, tom: 'perigo' as const },
  { id: 'sumidos', rotulo: 'Sumidos', contagem: 0, tom: 'perigo' as const },
  { id: 'nunca', rotulo: 'Nunca compraram' },
];

function montar(ativa = 'todos', onMudar = jest.fn()) {
  render(<AbasDeVisao abas={ABAS} ativa={ativa} onMudar={onMudar} ariaLabel="Grupos de clientes" idDoPainel="painel" />);
  return onMudar;
}

it('é uma lista de abas com nome, e a ativa é a única selecionada', () => {
  montar('parando');
  expect(screen.getByRole('tablist', { name: 'Grupos de clientes' })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Parando/ })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getAllByRole('tab').filter((t) => t.getAttribute('aria-selected') === 'true')).toHaveLength(1);
  expect(screen.getByRole('tab', { name: /Parando/ })).toHaveAttribute('aria-controls', 'painel');
});

it('mostra a contagem, inclusive zero; sem número quando ainda não se sabe', () => {
  montar();
  expect(screen.getByRole('tab', { name: /Parando/ })).toHaveTextContent('4');
  expect(screen.getByRole('tab', { name: /Sumidos/ })).toHaveTextContent('0');
  expect(screen.getByRole('tab', { name: 'Nunca compraram' })).toHaveTextContent(/^Nunca compraram$/);
});

it('clique troca a aba', () => {
  const onMudar = montar();
  fireEvent.click(screen.getByRole('tab', { name: /Parando/ }));
  expect(onMudar).toHaveBeenCalledWith('parando');
});

it('setas, Home e End andam pelas abas; só a ativa entra no Tab', () => {
  const onMudar = montar('parando');
  const ativa = screen.getByRole('tab', { name: /Parando/ });
  expect(ativa).toHaveAttribute('tabindex', '0');
  expect(screen.getByRole('tab', { name: /Todos/ })).toHaveAttribute('tabindex', '-1');
  fireEvent.keyDown(ativa, { key: 'ArrowRight' });
  expect(onMudar).toHaveBeenLastCalledWith('sumidos');
  fireEvent.keyDown(ativa, { key: 'ArrowLeft' });
  expect(onMudar).toHaveBeenLastCalledWith('todos');
  fireEvent.keyDown(ativa, { key: 'End' });
  expect(onMudar).toHaveBeenLastCalledWith('nunca');
  fireEvent.keyDown(ativa, { key: 'Home' });
  expect(onMudar).toHaveBeenLastCalledWith('todos');
});

it('o espaço à direita recebe a busca na mesma linha', () => {
  render(
    <AbasDeVisao abas={ABAS} ativa="todos" onMudar={jest.fn()} ariaLabel="Grupos" fim={<input aria-label="Buscar" />} />,
  );
  expect(screen.getByRole('textbox', { name: 'Buscar' })).toBeInTheDocument();
});
